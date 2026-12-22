import { useEffect, useState } from "react";
import { api } from "../lib/api";
import {
  formatBRL,
  formatDateBR,
  todayISO,
  currentMonthISO,
} from "../lib/format";
import type { Card, Account, InvoiceSummary, Category } from "../types";

export function CardsPage() {
  const [cards, setCards] = useState<Card[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [limit, setLimit] = useState("");
  const [closingDay, setClosingDay] = useState("1");
  const [dueDay, setDueDay] = useState("10");
  const [color, setColor] = useState("#820ad1");
  const [error, setError] = useState("");

  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [invoice, setInvoice] = useState<InvoiceSummary | null>(null);
  const [invoiceMonth, setInvoiceMonth] = useState(currentMonthISO());
  const [payAccountId, setPayAccountId] = useState("");

  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [purchaseDescription, setPurchaseDescription] = useState("");
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(todayISO());
  const [purchaseCategory, setPurchaseCategory] = useState("");
  const [addingPurchase, setAddingPurchase] = useState(false);

  async function loadData() {
    try {
      const [cardsRes, accRes, catRes] = await Promise.all([
        api.get("/cards"),
        api.get("/accounts"),
        api.get("/categories"),
      ]);
      setCards(cardsRes.data);
      setAccounts(accRes.data);
      setCategories(catRes.data);
      if (accRes.data.length > 0 && !payAccountId) {
        setPayAccountId(accRes.data[0].id.toString());
      }
      if (selectedCard) {
        const fresh = cardsRes.data.find(
          (c: Card) => c.id === selectedCard.id
        );
        if (fresh) setSelectedCard(fresh);
      }
    } catch {
      setError("Erro ao carregar dados.");
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function loadInvoice(cardId: number, month: string) {
    try {
      const res = await api.get(
        `/cards/${cardId}/invoice?month_year=${month}`
      );
      setInvoice(res.data);
    } catch {
      setError("Erro ao carregar fatura.");
    }
  }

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
        name,
        institution: institution || null,
        total_limit: limit,
        closing_day: Number(closingDay),
        due_day: Number(dueDay),
        color,
      });
      setName("");
      setInstitution("");
      setLimit("");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao criar cartão.");
    }
  }

  async function handlePayInvoice() {
    if (
      !selectedCard ||
      !invoice ||
      invoice.status === "paid" ||
      Number(invoice.pending_amount) === 0
    )
      return;

    if (
      !window.confirm(
        `Confirmar o pagamento de ${formatBRL(
          invoice.pending_amount
        )} (valor pendente da fatura) usando a conta bancária?`
      )
    )
      return;

    try {
      await api.post(`/cards/${selectedCard.id}/pay-invoice`, {
        account_id: Number(payAccountId),
        month_year: invoiceMonth,
      });
      await loadInvoice(selectedCard.id, invoiceMonth);
      await loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao pagar fatura.");
    }
  }

  async function handleAddPurchase(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCard) return;
    if (accounts.length === 0) {
      setError("É necessário ter uma conta bancária cadastrada.");
      return;
    }
    setError("");
    setAddingPurchase(true);
    try {
      await api.post("/transactions", {
        description: purchaseDescription,
        amount: purchaseAmount,
        type: "expense",
        account_id: accounts[0].id,
        category_id: purchaseCategory ? Number(purchaseCategory) : null,
        card_id: selectedCard.id,
        transaction_date: purchaseDate,
        competence_date: purchaseDate,
        due_date: null,
      });
      setShowPurchaseModal(false);
      setPurchaseDescription("");
      setPurchaseAmount("");
      setPurchaseDate(todayISO());
      setPurchaseCategory("");
      await loadInvoice(selectedCard.id, invoiceMonth);
      await loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao adicionar compra.");
    } finally {
      setAddingPurchase(false);
    }
  }

  const expenseCategories = categories.filter((c) => c.type === "expense");

  return (
    <div className="max-w-5xl mx-auto space-y-4 md:space-y-6">
      <h1 className="text-xl md:text-2xl font-semibold text-gray-900">
        Meus Cartões
      </h1>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="bg-white p-3 md:p-5 rounded-xl border border-gray-200 shadow-sm grid grid-cols-1 md:grid-cols-6 gap-3 md:gap-4 items-end"
      >
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Nome
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Instituição
          </label>
          <input
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Limite
          </label>
          <input
            required
            type="number"
            step="0.01"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Fecha / Vence
          </label>
          <div className="flex gap-2">
            <input
              required
              type="number"
              min="1"
              max="31"
              value={closingDay}
              onChange={(e) => setClosingDay(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
            />
            <input
              required
              type="number"
              min="1"
              max="31"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Cor
          </label>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-full h-10 border border-gray-300 rounded-lg p-1 cursor-pointer"
          />
        </div>
        <div className="md:col-span-6">
          <button
            type="submit"
            className="w-full bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium"
          >
            Adicionar Cartão
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        {cards.map((card) => {
          const usagePct =
            Number(card.total_limit) > 0
              ? Math.min(
                  (Number(card.used_limit) / Number(card.total_limit)) * 100,
                  100
                )
              : 0;
          return (
            <div
              key={card.id}
              onClick={() => {
                setSelectedCard(card);
                loadInvoice(card.id, invoiceMonth);
              }}
              className={`cursor-pointer rounded-2xl p-4 md:p-6 text-white shadow-lg relative overflow-hidden transition-transform hover:scale-[1.02] ${
                selectedCard?.id === card.id ? "ring-4 ring-green-400" : ""
              }`}
              style={{ backgroundColor: card.color || "#374151" }}
            >
              <div className="flex justify-between items-start mb-3 md:mb-4 relative z-10 gap-2">
                <div className="min-w-0">
                  <h3 className="font-semibold text-base md:text-lg truncate">
                    {card.name}
                  </h3>
                  <p className="text-xs md:text-sm opacity-80 truncate">
                    {card.institution}
                  </p>
                </div>
                <div className="text-right text-[10px] md:text-xs opacity-80 flex-shrink-0">
                  <p>Fecha dia {card.closing_day}</p>
                  <p>Vence dia {card.due_day}</p>
                </div>
              </div>

              <div className="mb-3 md:mb-4 relative z-10">
                <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-[11px] md:text-xs opacity-90 mb-1">
                  <span>Fatura atual: {formatBRL(card.current_invoice_amount)}</span>
                  <span>Disponível: {formatBRL(card.available_limit)}</span>
                </div>
                <div className="w-full bg-black bg-opacity-30 rounded-full h-1.5">
                  <div
                    className="h-1.5 rounded-full bg-white opacity-90"
                    style={{ width: `${usagePct}%` }}
                  />
                </div>
                <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-[10px] md:text-xs opacity-70 mt-1">
                  <span>Pendente: {formatBRL(card.used_limit)}</span>
                  <span>Limite total: {formatBRL(card.total_limit)}</span>
                </div>
              </div>

              <div className="flex justify-between items-end relative z-10">
                <div className="text-xl md:text-2xl font-bold italic opacity-80">
                  VISA
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {selectedCard && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4 md:p-6 mt-4 md:mt-8">
          <div className="flex flex-col md:flex-row justify-between md:items-center gap-3 mb-4 md:mb-6">
            <h2 className="text-lg md:text-xl font-bold text-gray-800">
              Fatura: {selectedCard.name}
            </h2>
            <div className="flex gap-2 items-center flex-wrap">
              <input
                type="month"
                value={invoiceMonth}
                onChange={(e) => setInvoiceMonth(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-green-500 flex-1 md:flex-none min-w-0"
              />
              <button
                onClick={() => setShowPurchaseModal(true)}
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-1.5 rounded-lg text-sm font-medium"
              >
                + Adicionar Compra
              </button>
            </div>
          </div>

          {invoice ? (
            <>
              <div className="flex justify-between items-center bg-gray-50 p-3 md:p-4 rounded-lg border border-gray-100 mb-4 md:mb-6">
                <div>
                  <p className="text-xs md:text-sm text-gray-500">
                    Total da Fatura
                  </p>
                  <p className="text-xl md:text-2xl font-bold text-gray-900">
                    {formatBRL(invoice.total_amount)}
                  </p>
                  {Number(invoice.pending_amount) > 0 &&
                    invoice.status === "open" &&
                    Number(invoice.pending_amount) <
                      Number(invoice.total_amount) && (
                      <p className="text-xs text-orange-600 mt-1">
                        Pendente: {formatBRL(invoice.pending_amount)}
                      </p>
                    )}
                </div>
                <div className="text-right">
                  <p className="text-xs md:text-sm text-gray-500 mb-1">
                    Status
                  </p>
                  <span
                    className={`px-3 py-1 rounded-full text-xs md:text-sm font-medium ${
                      invoice.status === "paid"
                        ? "bg-green-100 text-green-800"
                        : "bg-yellow-100 text-yellow-800"
                    }`}
                  >
                    {invoice.status === "paid" ? "Paga" : "Aberta"}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto mb-4 md:mb-6">
                <table className="w-full text-sm text-left">
                  <thead className="text-gray-500 border-b border-gray-200">
                    <tr>
                      <th className="pb-2">Data</th>
                      <th className="pb-2">Descrição</th>
                      <th className="pb-2 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {invoice.transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2 md:py-3 text-gray-500 whitespace-nowrap">
                          {formatDateBR(tx.date)}
                        </td>
                        <td className="py-2 md:py-3 font-medium text-gray-800">
                          {tx.description}
                        </td>
                        <td className="py-2 md:py-3 text-right font-semibold whitespace-nowrap">
                          {formatBRL(tx.amount)}
                        </td>
                      </tr>
                    ))}
                    {invoice.transactions.length === 0 && (
                      <tr>
                        <td
                          colSpan={3}
                          className="py-4 text-center text-gray-400"
                        >
                          Nenhuma compra nesta fatura. Use "+ Adicionar Compra"
                          acima.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {invoice.status === "open" &&
                Number(invoice.pending_amount) > 0 && (
                  <div className="flex flex-col md:flex-row gap-3 md:gap-4 md:items-end bg-green-50 p-3 md:p-4 rounded-lg border border-green-200">
                    <div className="flex-1 w-full">
                      <label className="block text-sm font-medium text-green-800 mb-1">
                        Pagar com a conta:
                      </label>
                      <select
                        value={payAccountId}
                        onChange={(e) => setPayAccountId(e.target.value)}
                        className="w-full border border-green-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
                      >
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={handlePayInvoice}
                      className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium transition-colors w-full md:w-auto"
                    >
                      Pagar Fatura ({formatBRL(invoice.pending_amount)})
                    </button>
                  </div>
                )}
            </>
          ) : (
            <p className="text-gray-500">Carregando fatura...</p>
          )}
        </div>
      )}

      {showPurchaseModal && selectedCard && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="p-4 md:p-6 border-b border-gray-200">
              <h2 className="text-lg md:text-xl font-semibold text-gray-900">
                Adicionar Compra
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Cartão: <strong>{selectedCard.name}</strong>
              </p>
            </div>
            <form
              onSubmit={handleAddPurchase}
              className="p-4 md:p-6 space-y-3 md:space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Descrição
                </label>
                <input
                  required
                  value={purchaseDescription}
                  onChange={(e) => setPurchaseDescription(e.target.value)}
                  placeholder="Ex: Supermercado, Restaurante..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Valor (R$)
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={purchaseAmount}
                    onChange={(e) => setPurchaseAmount(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Data
                  </label>
                  <input
                    required
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Categoria (Opcional)
                </label>
                <select
                  value={purchaseCategory}
                  onChange={(e) => setPurchaseCategory(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
                >
                  <option value="">Sem categoria</option>
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800">
                💡 A compra vai para a fatura de{" "}
                <strong>
                  {purchaseDate ? purchaseDate.slice(0, 7) : invoiceMonth}
                </strong>{" "}
                e o limite disponível do cartão é reduzido na hora. O saldo da
                conta bancária <strong>não</strong> é afetado até você pagar a
                fatura.
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPurchaseModal(false);
                    setPurchaseDescription("");
                    setPurchaseAmount("");
                    setPurchaseCategory("");
                    setPurchaseDate(todayISO());
                  }}
                  className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 w-full sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={addingPurchase}
                  className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-medium text-sm w-full sm:w-auto"
                >
                  {addingPurchase ? "Adicionando..." : "Adicionar Compra"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}