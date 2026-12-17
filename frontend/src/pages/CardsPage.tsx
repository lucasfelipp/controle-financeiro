import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Card, Account, InvoiceSummary } from "../types";

const formatBRL = (value: string | number) => {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value));
};

export function CardsPage() {
  const [cards, setCards] = useState<Card[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  
  // Formulário
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [limit, setLimit] = useState("");
  const [closingDay, setClosingDay] = useState("1");
  const [dueDay, setDueDay] = useState("10");
  const [color, setColor] = useState("#820ad1");
  const [error, setError] = useState("");

  // Faturas
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [invoice, setInvoice] = useState<InvoiceSummary | null>(null);
  const [invoiceMonth, setInvoiceMonth] = useState(new Date().toISOString().slice(0, 7));
  const [payAccountId, setPayAccountId] = useState("");

  async function loadData() {
    try {
      const [cardsRes, accRes] = await Promise.all([
        api.get("/cards"),
        api.get("/accounts")
      ]);
      setCards(cardsRes.data);
      setAccounts(accRes.data);
      if (accRes.data.length > 0 && !payAccountId) setPayAccountId(accRes.data[0].id.toString());
    } catch {
      setError("Erro ao carregar dados.");
    }
  }

  useEffect(() => { loadData(); }, []);

  async function loadInvoice(cardId: number, month: string) {
    try {
      const res = await api.get(`/cards/${cardId}/invoice?month_year=${month}`);
      setInvoice(res.data);
    } catch {
      setError("Erro ao carregar fatura.");
    }
  }

  // Quando o mês muda, atualiza a fatura se tiver um cartão selecionado
  useEffect(() => {
    if (selectedCard) {
      loadInvoice(selectedCard.id, invoiceMonth);
    }
  }, [invoiceMonth, selectedCard]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/cards", {
        name, institution: institution || null, total_limit: limit,
        closing_day: Number(closingDay), due_day: Number(dueDay), color
      });
      setName(""); setInstitution(""); setLimit("");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao criar cartão.");
    }
  }

  async function handlePayInvoice() {
    if (!selectedCard || !invoice || invoice.status === "paid" || Number(invoice.total_amount) === 0) return;
    
    if (!window.confirm(`Confirmar o pagamento da fatura de ${formatBRL(invoice.total_amount)} usando a conta bancária?`)) return;

    try {
      await api.post(`/cards/${selectedCard.id}/pay-invoice`, {
        account_id: Number(payAccountId),
        month_year: invoiceMonth
      });
      loadInvoice(selectedCard.id, invoiceMonth); // Recarrega a fatura (vai vir como paga)
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao pagar fatura.");
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Meus Cartões</h1>
      
      {error && <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</div>}

      <form onSubmit={handleCreate} className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
          <input required value={name} onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Instituição</label>
          <input value={institution} onChange={(e) => setInstitution(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Limite</label>
          <input required type="number" step="0.01" value={limit} onChange={(e) => setLimit(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Fecha / Vence</label>
          <div className="flex gap-2">
            <input required type="number" min="1" max="31" value={closingDay} onChange={(e) => setClosingDay(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500" />
            <input required type="number" min="1" max="31" value={dueDay} onChange={(e) => setDueDay(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Cor</label>
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)}
            className="w-full h-10 border border-gray-300 rounded-lg p-1 cursor-pointer" />
        </div>
        <div className="md:col-span-6">
          <button type="submit" className="w-full bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium">
            Adicionar Cartão
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {cards.map(card => (
          <div key={card.id} 
               onClick={() => { setSelectedCard(card); loadInvoice(card.id, invoiceMonth); }}
               className={`cursor-pointer rounded-2xl p-6 text-white shadow-lg relative overflow-hidden transition-transform hover:scale-[1.02] ${selectedCard?.id === card.id ? 'ring-4 ring-green-400' : ''}`}
               style={{ backgroundColor: card.color || '#374151' }}>
            <div className="flex justify-between items-start mb-8 relative z-10">
              <div>
                <h3 className="font-semibold text-lg">{card.name}</h3>
                <p className="text-sm opacity-80">{card.institution}</p>
              </div>
              <div className="text-right">
                <p className="text-xs opacity-70">Limite</p>
                <p className="font-medium">{formatBRL(card.total_limit)}</p>
              </div>
            </div>
            <div className="flex justify-between items-end relative z-10">
              <div>
                <p className="text-xs opacity-70">Fecha dia {card.closing_day}</p>
                <p className="text-xs opacity-70">Vence dia {card.due_day}</p>
              </div>
              <div className="text-2xl font-bold italic opacity-80">VISA</div>
            </div>
          </div>
        ))}
      </div>

      {/* Painel da Fatura */}
      {selectedCard && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 mt-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-gray-800">Fatura: {selectedCard.name}</h2>
            <input type="month" value={invoiceMonth} onChange={(e) => setInvoiceMonth(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-green-500" />
          </div>

          {invoice ? (
            <>
              <div className="flex justify-between items-center bg-gray-50 p-4 rounded-lg border border-gray-100 mb-6">
                <div>
                  <p className="text-sm text-gray-500">Total da Fatura</p>
                  <p className="text-2xl font-bold text-gray-900">{formatBRL(invoice.total_amount)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500 mb-1">Status</p>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${invoice.status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                    {invoice.status === 'paid' ? 'Paga' : 'Aberta'}
                  </span>
                </div>
              </div>

              <table className="w-full text-sm text-left mb-6">
                <thead className="text-gray-500 border-b border-gray-200">
                  <tr>
                    <th className="pb-2">Data</th>
                    <th className="pb-2">Descrição</th>
                    <th className="pb-2 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {invoice.transactions.map(tx => (
                    <tr key={tx.id}>
                      <td className="py-3 text-gray-500">{new Date(tx.date).toLocaleDateString('pt-BR')}</td>
                      <td className="py-3 font-medium text-gray-800">{tx.description}</td>
                      <td className="py-3 text-right font-semibold">{formatBRL(tx.amount)}</td>
                    </tr>
                  ))}
                  {invoice.transactions.length === 0 && (
                    <tr><td colSpan={3} className="py-4 text-center text-gray-400">Nenhuma compra nesta fatura.</td></tr>
                  )}
                </tbody>
              </table>

              {invoice.status === 'open' && Number(invoice.total_amount) > 0 && (
                <div className="flex gap-4 items-end bg-green-50 p-4 rounded-lg border border-green-200">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-green-800 mb-1">Pagar com a conta:</label>
                    <select value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)}
                      className="w-full border border-green-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500">
                      {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                  <button onClick={handlePayInvoice} className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium transition-colors">
                    Pagar Fatura
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="text-gray-500">Carregando fatura...</p>
          )}
        </div>
      )}
    </div>
  );
}