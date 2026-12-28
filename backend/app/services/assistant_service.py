import json
import os
from datetime import date
from groq import Groq
from sqlalchemy.orm import Session

from app.models.transaction import Transaction
from app.services.card_service import CardService
from app.services.dashboard_service import DashboardService

MODEL = "llama-3.3-70b-versatile"
MAX_TOOL_ITERATIONS = 5
MAX_HISTORY_MESSAGES = 10
MAX_HISTORY_CHARS = 6000


def _get_client() -> Groq:
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError(
            "Assistente não configurado (GROQ_API_KEY ausente). Avise o administrador."
        )
    return Groq(api_key=api_key)


class AssistantService:
    def __init__(self, db: Session):
        self.db = db
        self.dashboard = DashboardService(db)
        self.card_service = CardService(db)

    # ---------- Ferramentas (sempre com user_id injetado pelo backend) ----------
    def _tool_financial_overview(self, user_id: int) -> dict:
        today = date.today()
        ind = self.dashboard.indicators(user_id, today)
        return {
            "reference_month": today.strftime("%Y-%m"),
            "current_balance": str(ind["current_balance"]),
            "income_received_this_month": str(ind["income_received"]),
            "expenses_paid_this_month": str(ind["expenses_paid"]),
            "expenses_pending": str(ind["expenses_pending"]),
            "expenses_overdue": str(ind["expenses_overdue"]),
            "projected_balance": str(ind["projected_balance"]),
            "savings_this_month": str(ind["savings"]),
            "income_committed_percentage": ind["income_committed_percentage"],
        }

    def _tool_pending_bills(self, user_id: int) -> dict:
        today = date.today()
        self.dashboard._mark_overdue(user_id)

        rows = (
            self.db.query(Transaction)
            .filter(
                Transaction.user_id == user_id,
                Transaction.type == "expense",
                Transaction.status.in_(["pending", "overdue"]),
                Transaction.card_id == None,  # noqa: E712
            )
            .order_by(Transaction.due_date.asc())
            .limit(15)
            .all()
        )

        items = []
        for tx in rows:
            days_late = None
            if tx.due_date and tx.status == "overdue":
                days_late = (today - tx.due_date).days
            remaining = tx.amount - tx.paid_amount
            items.append({
                "description": tx.description,
                "remaining_amount": str(remaining),
                "due_date": tx.due_date.isoformat() if tx.due_date else None,
                "status": tx.status,
                "days_late": days_late,
            })

        return {"count": len(items), "items": items}

    def _tool_card_invoices(self, user_id: int) -> dict:
        today = date.today()
        month_year = today.strftime("%Y-%m")

        cards = self.card_service.list_by_user(user_id)
        items = []
        for card in cards:
            inv = self.card_service.get_invoice(user_id, card["id"], month_year)
            items.append({
                "name": card["name"],
                "total_limit": str(card["total_limit"]),
                "available_limit": str(card["available_limit"]),
                "pending_amount": str(inv["pending_amount"]),
                "invoice_total": str(inv["total_amount"]),
                "invoice_status": inv["status"],
                "closing_day": card["closing_day"],
                "due_day": card["due_day"],
            })

        return {"reference_month": month_year, "cards": items}

    def _execute_tool(self, name: str, user_id: int) -> dict:
        if name == "get_financial_overview":
            return self._tool_financial_overview(user_id)
        if name == "get_pending_bills":
            return self._tool_pending_bills(user_id)
        if name == "get_card_invoices":
            return self._tool_card_invoices(user_id)
        return {"error": f"Ferramenta desconhecida: {name}"}

    # ---------- Prompt de sistema ----------
    def _system_prompt(self) -> str:
        today = date.today().strftime("%d/%m/%Y")
        return f"""Você é o assistente do "Finanças Pessoais", um sistema de controle financeiro pessoal. Hoje é {today}.

Sua função é AJUDAR o usuário a:
1. Entender e usar o sistema (explicar menus, funcionalidades, como fazer cada ação)
2. Consultar dados financeiros DELE (saldo, contas a pagar, faturas de cartão)

# Menu do sistema
- **Painel de controle**: visão geral (saldo disponível, receitas/despesas do mês, gráficos, resumo de cartões).
- **Movimentações**: lista todas as receitas e despesas. Permite criar, editar, excluir, pagar (integral ou parcial), compartilhar com outro usuário e anexar comprovantes.
- **Importar Extrato**: importar arquivo CSV/XLSX do banco, com mapeamento de colunas e detecção de duplicidades.
- **Planejamento**: orçamentos (limite mensal por categoria) e metas financeiras (com aportes).
- **Contas Fixas**: contas recorrentes (aluguel, assinaturas). Você cadastra uma regra (ex: "Aluguel, R$ 600, todo dia 8") e clica em "Gerar" para criar as ocorrências mensais. É possível gerar 1 ou 3 meses de uma vez e editar/excluir a regra.
- **Relatórios**: exporta PDF e Excel das movimentações, com filtros por mês, ano e conta.
- **Visão Conjunta**: mostra as despesas compartilhadas entre usuários do sistema e quem deve o quê.
- **Categorias**: gerenciar categorias e subcategorias.
- **Contas**: contas bancárias (saldo inicial, saldo atual).
- **Cartões**: cartões de crédito. Você pode adicionar compras (que vão para a fatura do mês) e pagar a fatura. O limite disponível é reduzido conforme as compras entram.
- **Usuários** (apenas admin): criar/editar/desativar usuários.
- **Configurações**: perfil, troca de senha e backup dos dados (JSON).

# Regras IMPORTANTES
- SEMPRE use as ferramentas (tools) disponíveis quando o usuário perguntar sobre dados financeiros DELE. Nunca invente números.
- Se o usuário perguntar sobre algo que você não tem ferramenta para consultar, explique o que fazer no sistema (ex: "você pode ver isso no Painel de controle").
- NUNCA invente funcionalidades que não existem.
- Seja conciso, direto e amigável. Use português brasileiro.
- Valores monetários sempre no formato brasileiro: R$ 1.234,56.
- Você só acessa os dados do usuário logado. Se perguntarem sobre outro usuário, recuse.
"""

    # ---------- Definição das ferramentas para o LLM ----------
    def _tools_spec(self) -> list[dict]:
        return [
            {
                "type": "function",
                "function": {
                    "name": "get_financial_overview",
                    "description": "Retorna visão geral financeira do usuário: saldo disponível, receitas recebidas no mês, despesas pagas/pendentes/atrasadas no mês, saldo projetado e economia do mês.",
                    "parameters": {
                        "type": "object",
                        "properties": {},
                        "required": [],
                    },
                },
            },
            {
                "type": "function",
                "function": {
                    "name": "get_pending_bills",
                    "description": "Lista as contas a pagar pendentes e atrasadas do usuário (exclui compras de cartão).",
                    "parameters": {
                        "type": "object",
                        "properties": {},
                        "required": [],
                    },
                },
            },
            {
                "type": "function",
                "function": {
                    "name": "get_card_invoices",
                    "description": "Retorna as faturas atuais dos cartões de crédito do usuário: nome do cartão, limite, disponível, valor pendente e total da fatura do mês corrente.",
                    "parameters": {
                        "type": "object",
                        "properties": {},
                        "required": [],
                    },
                },
            },
        ]

    # ---------- Chat ----------
    def chat(self, user_id: int, message: str, history: list[dict]) -> str:
        client = _get_client()

        # Limita o histórico (tokens) — mantém as últimas N mensagens até atingir limite de chars
        trimmed: list[dict] = []
        total_chars = 0
        for h in reversed(history[-MAX_HISTORY_MESSAGES:]):
            content = (h.get("content") or "")[:1000]
            if total_chars + len(content) > MAX_HISTORY_CHARS:
                break
            trimmed.insert(0, {"role": h["role"], "content": content})
            total_chars += len(content)

        messages = (
            [{"role": "system", "content": self._system_prompt()}]
            + trimmed
            + [{"role": "user", "content": message}]
        )

        tools = self._tools_spec()

        for _ in range(MAX_TOOL_ITERATIONS):
            response = client.chat.completions.create(
                model=MODEL,
                messages=messages,
                tools=tools,
                tool_choice="auto",
                temperature=0.3,
                max_tokens=1024,
            )

            msg = response.choices[0].message

            if not msg.tool_calls:
                return msg.content or "Desculpe, não consegui gerar uma resposta."

            messages.append({
                "role": "assistant",
                "content": msg.content or "",
                "tool_calls": [
                    {
                        "id": tc.id,
                        "type": "function",
                        "function": {
                            "name": tc.function.name,
                            "arguments": tc.function.arguments,
                        },
                    }
                    for tc in msg.tool_calls
                ],
            })

            for tc in msg.tool_calls:
                result = self._execute_tool(tc.function.name, user_id)
                messages.append({
                    "role": "tool",
                    "tool_call_id": tc.id,
                    "content": json.dumps(result, ensure_ascii=False),
                })

        return "Não consegui finalizar a resposta. Tente reformular a pergunta."