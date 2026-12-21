import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { api } from "../lib/api";
import { formatBRL, formatDateBR } from "../lib/format";
import type { DashboardData, Account } from "../types";
import { useAuth } from "../contexts/AuthContext";

function StatCard({
  label,
  value,
  color = "text-gray-900",
  sub,
}: {
  label: string;
  value: string;
  color?: string;
  sub?: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 md:p-6 shadow-sm">
      <p className="text-xs md:text-sm font-medium text-gray-500 mb-1 md:mb-2">
        {label}
      </p>
      <p className={`text-xl md:text-2xl font-semibold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/accounts").then((res) => setAccounts(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const url = selectedAccount
      ? `/dashboard?account_id=${selectedAccount}`
      : "/dashboard";
    api
      .get(url)
      .then((res) => setData(res.data))
      .catch(() => setError("Erro ao carregar dados do Dashboard."));
  }, [selectedAccount]);

  if (error)
    return <div className="p-4 text-red-600 bg-red-50 rounded-lg">{error}</div>;
  if (!data)
    return <div className="p-4 text-gray-500">Carregando informações...</div>;

  const { indicators, expenses_by_category, monthly_evolution } = data;

  const categoryChartData = expenses_by_category.map((c) => ({
    name: c.category_name,
    total: Number(c.total),
  }));

  const evolutionChartData = monthly_evolution.map((m) => ({
    label: m.label,
    Receitas: Number(m.income),
    Despesas: Number(m.expense),
  }));

  const fixedVal = Number(data.fixed_vs_variable.fixed);
  const variableVal = Number(data.fixed_vs_variable.variable);
  const totalFixedVariable = fixedVal + variableVal || 1;
  const fixedPct = Math.round((fixedVal / totalFixedVariable) * 100);
  const variablePct = 100 - fixedPct;

  const hasShared =
    (data.shared_received && data.shared_received.count > 0) ||
    (data.shared_sent && data.shared_sent.count > 0);

  return (
    <div className="max-w-7xl mx-auto space-y-4 md:space-y-8">
      {/* Cabeçalho + Filtro */}
      <div className="flex flex-col md:flex-row justify-between md:items-end gap-3 md:gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-semibold text-gray-900">
            Olá, {user?.name}!
          </h1>
          <p className="text-gray-500 text-xs md:text-sm mt-1">
            Aqui está o resumo da sua vida financeira hoje.
          </p>
        </div>
        <div className="w-full md:w-64">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Filtrar por Conta
          </label>
          <select
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500 bg-white"
          >
            <option value="">Todas as Contas</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cards Principais — 2 colunas no mobile, 5 no desktop */}
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-5 gap-3 md:gap-4">
        <StatCard
          label="Saldo Disponível"
          value={formatBRL(indicators.current_balance)}
          color={
            Number(indicators.current_balance) >= 0
              ? "text-green-600"
              : "text-red-600"
          }
        />
        <StatCard
          label="Receitas Recebidas (Mês)"
          value={formatBRL(indicators.income_received)}
          color="text-green-600"
        />
        <StatCard
          label="Despesas Pagas (Mês)"
          value={formatBRL(indicators.expenses_paid)}
          color="text-red-600"
        />
        <StatCard
          label="Saldo Projetado"
          value={formatBRL(indicators.projected_balance)}
          color={
            Number(indicators.projected_balance) >= 0
              ? "text-green-600"
              : "text-red-600"
          }
        />
        <StatCard
          label="Renda Comprometida"
          value={`${indicators.income_committed_percentage}%`}
          color={
            indicators.income_committed_percentage > 90
              ? "text-red-600"
              : indicators.income_committed_percentage > 70
              ? "text-orange-500"
              : "text-green-600"
          }
          sub="Despesas / Receitas do mês"
        />
      </div>

      {/* Linha 2: Evolução 6 meses + Fixas x Variáveis / Atenção */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        <div className="bg-white p-4 md:p-6 rounded-xl border border-gray-200 shadow-sm lg:col-span-2">
          <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-3 md:mb-4">
            Evolução Financeira (Últimos 6 Meses)
          </h2>
          <div className="h-56 md:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={evolutionChartData}
                margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#f3f4f6"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#6b7280", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#6b7280", fontSize: 11 }}
                  tickFormatter={(val) => `R$${val}`}
                  width={50}
                />
                <Tooltip
                  formatter={(value) => formatBRL(Number(value))}
                  cursor={{ fill: "#f3f4f6" }}
                  contentStyle={{
                    borderRadius: "8px",
                    border: "none",
                    boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                  }}
                />
                <Legend />
                <Bar dataKey="Receitas" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Despesas" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-4 md:space-y-6">
          <div className="bg-white p-4 md:p-6 rounded-xl border border-gray-200 shadow-sm">
            <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-3 md:mb-4">
              Despesas Fixas x Variáveis
            </h2>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">Fixas (recorrentes)</span>
                  <span className="font-semibold text-gray-800">
                    {formatBRL(fixedVal)}
                  </span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full"
                    style={{ width: `${fixedPct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">Variáveis (avulsas)</span>
                  <span className="font-semibold text-gray-800">
                    {formatBRL(variableVal)}
                  </span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div
                    className="bg-orange-500 h-2 rounded-full"
                    style={{ width: `${variablePct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 md:p-6 rounded-xl border border-gray-200 shadow-sm">
            <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-3 md:mb-4">
              Atenção
            </h2>
            <div className="space-y-3">
              <div className="flex justify-between items-center p-3 bg-yellow-50 rounded-lg border border-yellow-100">
                <span className="text-sm font-medium text-yellow-800">
                  Despesas Pendentes
                </span>
                <span className="font-semibold text-yellow-800">
                  {formatBRL(indicators.expenses_pending)}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 bg-red-50 rounded-lg border border-red-100">
                <span className="text-sm font-medium text-red-800">
                  Despesas Atrasadas
                </span>
                <span className="font-semibold text-red-800">
                  {formatBRL(indicators.expenses_overdue)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Compartilhamento */}
      {hasShared && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
          {data.shared_received && data.shared_received.count > 0 && (
            <div className="bg-white p-4 md:p-6 rounded-xl border border-gray-200 shadow-sm">
              <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-2 md:mb-3">
                Você deve a outros
              </h2>
              <p className="text-2xl md:text-3xl font-semibold text-red-600 mb-1">
                {formatBRL(data.shared_received.total)}
              </p>
              <p className="text-xs text-gray-500 mb-3 md:mb-4">
                em {data.shared_received.count} despesa(s) compartilhada(s) com
                você
              </p>
              <ul className="divide-y divide-gray-100">
                {data.shared_received.items.map((item) => (
                  <li
                    key={item.transaction_id}
                    className="py-2 flex justify-between items-start text-sm"
                  >
                    <div>
                      <p className="font-medium text-gray-800">
                        {item.description}
                      </p>
                      <p className="text-xs text-gray-500">
                        Compartilhada por {item.owner_name} — Total{" "}
                        {formatBRL(item.total_amount)}
                      </p>
                    </div>
                    <span className="font-semibold text-red-600 whitespace-nowrap ml-2">
                      {formatBRL(item.my_share)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.shared_sent && data.shared_sent.count > 0 && (
            <div className="bg-white p-4 md:p-6 rounded-xl border border-gray-200 shadow-sm">
              <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-2 md:mb-3">
                Devem a você
              </h2>
              <p className="text-2xl md:text-3xl font-semibold text-green-600 mb-1">
                {formatBRL(data.shared_sent.total_others_share)}
              </p>
              <p className="text-xs text-gray-500 mb-3 md:mb-4">
                em {data.shared_sent.count} despesa(s) que você compartilhou
              </p>
              <ul className="divide-y divide-gray-100">
                {data.shared_sent.items.map((item) => (
                  <li
                    key={item.transaction_id}
                    className="py-2 flex justify-between items-start text-sm"
                  >
                    <div>
                      <p className="font-medium text-gray-800">
                        {item.description}
                      </p>
                      <p className="text-xs text-gray-500">
                        Você pagou {formatBRL(item.total_amount)} — sua parte{" "}
                        {formatBRL(item.my_portion)}
                      </p>
                    </div>
                    <span className="font-semibold text-green-600 whitespace-nowrap ml-2">
                      {formatBRL(item.others_share)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Linha 3: Despesas por Categoria + Orçamentos em Alerta */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        <div className="bg-white p-4 md:p-6 rounded-xl border border-gray-200 shadow-sm lg:col-span-2">
          <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-3 md:mb-6">
            Despesas por Categoria
          </h2>
          {categoryChartData.length === 0 ? (
            <div className="h-56 md:h-64 flex items-center justify-center text-gray-400">
              Nenhuma despesa registrada neste mês.
            </div>
          ) : (
            <div className="h-56 md:h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryChartData}
                  margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#f3f4f6"
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#6b7280", fontSize: 11 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#6b7280", fontSize: 11 }}
                    tickFormatter={(val) => `R$${val}`}
                    width={50}
                  />
                  <Tooltip
                    formatter={(value) => formatBRL(Number(value))}
                    cursor={{ fill: "#f3f4f6" }}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "none",
                      boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                    }}
                  />
                  <Bar
                    dataKey="total"
                    fill="#047857"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={50}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white p-4 md:p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-3 md:mb-4">
            Orçamentos em Alerta
          </h2>
          {data.budget_alerts.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">
              Nenhum orçamento acima de 70% do limite.
            </p>
          ) : (
            <div className="space-y-3">
              {data.budget_alerts.map((b, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-gray-800">
                      {b.category_name}
                    </span>
                    <span
                      className={`font-semibold ${
                        b.percentage >= 100
                          ? "text-red-600"
                          : "text-orange-600"
                      }`}
                    >
                      {b.percentage}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${
                        b.percentage >= 100 ? "bg-red-500" : "bg-orange-500"
                      }`}
                      style={{ width: `${Math.min(b.percentage, 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500">
                    {formatBRL(b.spent)} de {formatBRL(b.amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Linha 4: Próximos Vencimentos + Últimas Movimentações */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        <div className="bg-white p-4 md:p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-3 md:mb-4">
            Próximos Vencimentos (7 dias)
          </h2>
          {data.upcoming_bills.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">
              Nada vencendo nos próximos 7 dias.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {data.upcoming_bills.map((bill) => (
                <li
                  key={bill.id}
                  className="py-2 md:py-3 flex justify-between items-center text-sm"
                >
                  <div>
                    <p className="font-medium text-gray-800">
                      {bill.description}
                    </p>
                    <p className="text-xs text-gray-500">
                      Vence em {formatDateBR(bill.due_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-red-600">
                      {formatBRL(bill.remaining)}
                    </p>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                        bill.status === "overdue"
                          ? "bg-red-100 text-red-700"
                          : "bg-yellow-100 text-yellow-700"
                      }`}
                    >
                      {bill.status === "overdue" ? "Atrasado" : "Pendente"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white p-4 md:p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-3 md:mb-4">
            Últimas Movimentações
          </h2>
          {data.recent_transactions.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">
              Nenhuma movimentação recente.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {data.recent_transactions.map((tx) => (
                <li
                  key={tx.id}
                  className="py-2 md:py-3 flex justify-between items-center text-sm"
                >
                  <div>
                    <p className="font-medium text-gray-800">{tx.description}</p>
                    <p className="text-xs text-gray-500">
                      {formatDateBR(tx.date)}
                    </p>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap ml-2 ${
                      tx.type === "income" ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"} {formatBRL(tx.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Linha 5: Resumo dos Cartões */}
      {data.cards_summary.length > 0 && (
        <div>
          <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-3 md:mb-4">
            Resumo dos Cartões
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
            {data.cards_summary.map((card) => {
              const limit = Number(card.total_limit) || 1;
              const usedPct = Math.min(
                (Number(card.used_limit) / limit) * 100,
                100
              );
              return (
                <div
                  key={card.card_id}
                  className="bg-white p-4 md:p-5 rounded-xl border border-gray-200 shadow-sm"
                >
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="font-semibold text-gray-800">{card.name}</h3>
                    <span className="text-xs text-gray-500">
                      Limite: {formatBRL(card.total_limit)}
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2 mb-2">
                    <div
                      className="h-2 rounded-full"
                      style={{
                        width: `${usedPct}%`,
                        backgroundColor: card.color || "#047857",
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>Usado: {formatBRL(card.used_limit)}</span>
                    <span>Fatura mês: {formatBRL(card.current_invoice)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}