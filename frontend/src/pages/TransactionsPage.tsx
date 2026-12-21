import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { formatDateBR, todayISO, currentMonthISO } from "../lib/format";
import { ShareModal } from "../components/ShareModal";
import { AttachmentsModal } from "../components/AttachmentsModal";
import type {
  Transaction,
  Account,
  Category,
  Card,
  SharedReceivedItem,
  TransactionSuggestion,
} from "../types";

export function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [receivedShares, setReceivedShares] = useState<SharedReceivedItem[]>([]);

  const [view, setView] = useState<"mine" | "shared">("mine");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [cardId, setCardId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"debit" | "credit">("debit");
  const [date, setDate] = useState(todayISO());

  const [filterMonth, setFilterMonth] = useState(currentMonthISO());
  const [filterStatus, setFilterStatus] = useState("all");

  const [payingId, setPayingId] = useState<number | null>(null);
  const [paymentValue, setPaymentValue] = useState("");

  const [sharingTx, setSharingTx] = useState<Transaction | null>(null);
  const [attachingTx, setAttachingTx] = useState<Transaction | null>(null);

  const [suggestions, setSuggestions] = useState<TransactionSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadData() {
    try {
      const [txRes, accRes, catRes, cardRes, sharesRes] = await Promise.all([
        api.get("/transactions"),
        api.get("/accounts"),
        api.get("/categories"),
        api.get("/cards"),
        api.get("/shares/received"),
      ]);
      setTransactions(txRes.data);
      setAccounts(accRes.data);
      setCategories(catRes.data);
      setCards(cardRes.data);
      setReceivedShares(sharesRes.data);
      if (accRes.data.length > 0 && !accountId) {
        setAccountId(accRes.data[0].id.toString());
      }
    } catch {
      setError("Erro ao carregar dados.");
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!showSuggestions) return;
    const trimmed = description.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timeout = setTimeout(() => {
      api
        .get(`/transactions/suggestions?q=${encodeURIComponent(trimmed)}`)
        .then((r) => setSuggestions(r.data))
        .catch(() => setSuggestions([]));
    }, 300);
    return () => clearTimeout(timeout);
  }, [description, showSuggestions]);

  function applySuggestion(s: TransactionSuggestion) {
    setDescription(s.description);
    setType(s.type);
    if (s.category_id) setCategoryId(s.category_id.toString());
    else setCategoryId("");
    setSuggestions([]);
    setShowSuggestions(false);
  }

  function resetForm() {
    setEditingId(null);
    setDescription("");
    setAmount("");
    setType("expense");
    setCategoryId("");
    setCardId("");
    setPaymentMethod("debit");
    setDate(todayISO());
    setSuggestions([]);
    setShowSuggestions(false);
  }

  function handleEditClick(tx: Transaction) {
    setEditingId(tx.id);
    setDescription(tx.description);
    setAmount(tx.amount);
    setType(tx.type);
    setAccountId(tx.account_id.toString());
    setCategoryId(tx.category_id ? tx.category_id.toString() : "");
    setCardId(tx.card_id ? tx.card_id.toString() : "");
    setPaymentMethod(tx.card_id ? "credit" : "debit");
    setDate(tx.transaction_date.split("T")[0]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (paymentMethod === "credit" && !cardId) {
      setError("Selecione um cartão para a compra no crédito.");
      return;
    }
    if (paymentMethod === "debit" && !accountId) {
      setError("Selecione uma conta bancária.");
      return;
    }

    setLoading(true);

    const isCredit = paymentMethod === "credit";

    const payload = {
      description,
      amount,
      type,
      account_id: Number(accountId),
      category_id: categoryId ? Number(categoryId) : null,
      card_id: isCredit && cardId ? Number(cardId) : null,
      transaction_date: date,
      competence_date: date,
      due_date: isCredit ? null : date,
    };

    try {
      if (editingId) {
        await api.put(`/transactions/${editingId}`, payload);
      } else {
        await api.post("/transactions", payload);
      }
      resetForm();
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao salvar movimentação.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("Tem certeza que deseja excluir esta movimentação?"))
      return;
    try {
      await api.delete(`/transactions/${id}`);
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao excluir.");
    }
  }

  async function confirmPayment(id: number) {
    try {
      await api.post(`/transactions/${id}/pay`, {
        payment_date: todayISO(),
        amount: paymentValue ? paymentValue : null,
      });
      setPayingId(null);
      setPaymentValue("");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao pagar.");
    }
  }

  const filteredTransactions = transactions.filter((tx) => {
    const matchesMonth = tx.transaction_date.startsWith(filterMonth);
    const matchesStatus =
      filterStatus === "all" ? true : tx.status === filterStatus;
    return matchesMonth && matchesStatus;
  });

  const filteredCategories = categories.filter((c) => c.type === type);

  function statusLabel(status: string) {
    if (status === "paid") return "Pago";
    if (status === "received") return "Recebido";
    if (status === "overdue") return "Atrasado";
    if (status === "cancelled") return "Cancelado";
    return "Pendente";
  }

  function statusBadgeClass(status: string) {
    if (status === "paid" || status === "received")
      return "bg-green-100 text-green-800";
    if (status === "overdue") return "bg-red-100 text-red-800";
    if (status === "pending") return "bg-yellow-100 text-yellow-800";
    return "bg-gray-100 text-gray-800";
  }

  return (
    <div className="max-w-6xl mx-auto space-y-4 md:space-y-6">
      {/* ✅ Header empilha no mobile */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <h1 className="text-2xl font-semibold text-gray-900">Movimentações</h1>
        <div className="flex gap-1 bg-gray-100 p-1 rounded-lg self-start sm:self-auto">
          <button
            onClick={() => setView("mine")}
            className={`px-3 md:px-4 py-1.5 text-sm font-medium rounded-md transition ${
              view === "mine"
                ? "bg-white text-green-700 shadow-sm"
                : "text-gray-600 hover:text-gray-800"
            }`}
          >
            Minhas
          </button>
          <button
            onClick={() => setView("shared")}
            className={`px-3 md:px-4 py-1.5 text-sm font-medium rounded-md transition ${
              view === "shared"
                ? "bg-white text-green-700 shadow-sm"
                : "text-gray-600 hover:text-gray-800"
            }`}
          >
            Compartilhadas comigo
            {receivedShares.length > 0 && (
              <span className="ml-1.5 bg-blue-100 text-blue-700 text-xs px-1.5 py-0.5 rounded-full">
                {receivedShares.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
          {error}
        </div>
      )}

      {view === "mine" && (
        <>
          {/* ✅ Form com padding/gap reduzidos no mobile */}
          <form
            onSubmit={handleSubmit}
            className={`bg-white p-3 md:p-4 rounded-xl border shadow-sm grid grid-cols-1 md:grid-cols-6 gap-3 md:gap-4 items-end ${
              editingId
                ? "border-green-400 ring-1 ring-green-400"
                : "border-gray-200"
            }`}
          >
            <div className="md:col-span-2 relative">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Descrição
              </label>
              <input
                required
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                autoComplete="off"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
              />
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
                  {suggestions.map((s, idx) => {
                    const acc = accounts.find((a) => a.id === s.account_id);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applySuggestion(s);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-green-50 border-b border-gray-100 last:border-0"
                      >
                        <div className="text-sm font-medium text-gray-900">
                          {s.description}
                        </div>
                        <div className="text-xs text-gray-500">
                          {s.category_name || "Sem categoria"}
                          {" · "}
                          {s.type === "income" ? "Receita" : "Despesa"}
                          {acc && ` · ${acc.name}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Valor
              </label>
              <input
                required
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tipo
              </label>
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value as "income" | "expense");
                  setCategoryId("");
                }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
              >
                <option value="expense">Despesa</option>
                <option value="income">Receita</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Data
              </label>
              <input
                required
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
              />
            </div>

            {/* ✅ Forma de Pagamento com flex-wrap */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Forma de Pagamento
              </label>
              <div className="flex flex-wrap gap-x-4 gap-y-1 sm:h-[42px] sm:items-center pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="payment_method"
                    checked={paymentMethod === "debit"}
                    onChange={() => {
                      setPaymentMethod("debit");
                      setCardId("");
                    }}
                    className="w-4 h-4 text-green-600 focus:ring-green-500"
                  />
                  <span className="text-sm text-gray-700">Débito / Conta</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="payment_method"
                    checked={paymentMethod === "credit"}
                    onChange={() => setPaymentMethod("credit")}
                    className="w-4 h-4 text-green-600 focus:ring-green-500"
                  />
                  <span className="text-sm text-gray-700">Crédito (Cartão)</span>
                </label>
              </div>
            </div>

            {paymentMethod === "debit" ? (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Conta Bancária
                </label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cartão de Crédito
                </label>
                <select
                  value={cardId}
                  onChange={(e) => setCardId(e.target.value)}
                  required
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
                >
                  <option value="">Selecione um cartão...</option>
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Categoria
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
              >
                <option value="">Sem categoria</option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 flex gap-2">
              <button
                disabled={loading}
                type="submit"
                className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-medium transition-colors"
              >
                {editingId ? "Salvar Alterações" : "Adicionar"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          {/* ✅ Filtros com flex-wrap */}
          <div className="flex flex-wrap gap-2 sm:gap-4 items-center bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
            <span className="text-sm font-medium text-gray-600 hidden sm:inline">
              Filtros:
            </span>
            <input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-green-500 flex-1 sm:flex-none min-w-0"
            />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-green-500 flex-1 sm:flex-none min-w-0"
            >
              <option value="all">Todos os status</option>
              <option value="pending">Apenas Pendentes</option>
              <option value="overdue">Apenas Atrasados</option>
              <option value="paid">Apenas Pagos</option>
              <option value="received">Apenas Recebidos</option>
            </select>
          </div>

          {/* ✅ Tabela com padding mais enxuto no mobile + botões com flex-wrap */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
                <tr>
                  <th className="px-3 md:px-6 py-3 md:py-4 font-medium">
                    Descrição
                  </th>
                  <th className="px-3 md:px-6 py-3 md:py-4 font-medium">
                    Data
                  </th>
                  <th className="px-3 md:px-6 py-3 md:py-4 font-medium">
                    Valor
                  </th>
                  <th className="px-3 md:px-6 py-3 md:py-4 font-medium">
                    Status
                  </th>
                  <th className="px-3 md:px-6 py-3 md:py-4 font-medium text-right">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredTransactions.map((tx) => {
                  const canPay =
                    (tx.status === "pending" || tx.status === "overdue") &&
                    !tx.card_id;
                  return (
                    <tr key={tx.id} className="hover:bg-gray-50">
                      <td className="px-3 md:px-6 py-3 md:py-4 font-medium text-gray-900">
                        <div className="flex items-center gap-2 flex-wrap">
                          {tx.description}
                          {tx.card_id && (
                            <span className="bg-purple-100 text-purple-700 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase">
                              Cartão de Crédito
                            </span>
                          )}
                          {tx.shares_count > 0 && (
                            <span className="bg-blue-100 text-blue-700 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase">
                              Compartilhada ({tx.shares_count})
                            </span>
                          )}
                          {tx.attachments_count > 0 && (
                            <span className="bg-gray-100 text-gray-700 text-[10px] px-2 py-0.5 rounded-full font-bold">
                              📎 {tx.attachments_count}
                            </span>
                          )}
                        </div>
                        {Number(tx.paid_amount) > 0 &&
                          (tx.status === "pending" ||
                            tx.status === "overdue") && (
                            <span className="block text-xs text-gray-500 mt-1">
                              Pago parcial: R$ {tx.paid_amount}
                            </span>
                          )}
                      </td>
                      <td className="px-3 md:px-6 py-3 md:py-4 text-gray-500 whitespace-nowrap">
                        {formatDateBR(tx.transaction_date)}
                      </td>
                      <td
                        className={`px-3 md:px-6 py-3 md:py-4 font-semibold whitespace-nowrap ${
                          tx.type === "income"
                            ? "text-green-600"
                            : "text-red-600"
                        }`}
                      >
                        {tx.type === "income" ? "+" : "-"} R$ {tx.amount}
                      </td>
                      <td className="px-3 md:px-6 py-3 md:py-4">
                        <span
                          className={`px-2.5 py-1 text-xs font-medium rounded-full whitespace-nowrap ${statusBadgeClass(
                            tx.status
                          )}`}
                        >
                          {statusLabel(tx.status)}
                        </span>
                      </td>
                      {/* ✅ Ações com flex-wrap: em mobile pode quebrar em 2 linhas */}
                      <td className="px-3 md:px-6 py-3 md:py-4 text-right">
                        <div className="flex flex-wrap justify-end gap-x-3 gap-y-1">
                          {canPay && payingId !== tx.id && (
                            <button
                              onClick={() => {
                                setPayingId(tx.id);
                                setPaymentValue("");
                              }}
                              className="text-sm font-medium text-green-600 hover:text-green-800"
                            >
                              Pagar
                            </button>
                          )}
                          {tx.type === "expense" && (
                            <button
                              onClick={() => setSharingTx(tx)}
                              className="text-sm font-medium text-purple-600 hover:text-purple-800"
                            >
                              Compartilhar
                            </button>
                          )}
                          <button
                            onClick={() => setAttachingTx(tx)}
                            className="text-sm font-medium text-gray-600 hover:text-gray-800"
                            title="Anexar comprovante"
                          >
                            📎
                          </button>
                          <button
                            onClick={() => handleEditClick(tx)}
                            className="text-sm font-medium text-blue-600 hover:text-blue-800"
                          >
                            Editar
                          </button>
                          <button
                            onClick={() => handleDelete(tx.id)}
                            className="text-sm font-medium text-red-600 hover:text-red-800"
                          >
                            Excluir
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {payingId && (
                  <tr className="bg-green-50 border-t border-green-200">
                    <td colSpan={5} className="px-3 md:px-6 py-3 md:py-4">
                      {/* ✅ Pagamento inline com flex-wrap */}
                      <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                        <span className="text-sm font-medium text-green-800">
                          Valor do pagamento #{payingId}:
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Vazio = pagar tudo"
                          value={paymentValue}
                          onChange={(e) => setPaymentValue(e.target.value)}
                          className="border border-green-300 rounded-lg px-3 py-1.5 text-sm w-32 sm:w-48 focus:ring-2 focus:ring-green-500"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => confirmPayment(payingId)}
                            className="bg-green-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium"
                          >
                            Confirmar
                          </button>
                          <button
                            onClick={() => setPayingId(null)}
                            className="text-gray-500 text-sm hover:underline px-2"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}

                {filteredTransactions.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 md:px-6 py-6 md:py-8 text-center text-gray-500"
                    >
                      Nenhuma movimentação encontrada.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {view === "shared" && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
          {receivedShares.length === 0 ? (
            <div className="text-center text-gray-500 py-12">
              Ninguém compartilhou despesas com você ainda.
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
                <tr>
                  <th className="px-3 md:px-6 py-3 md:py-4 font-medium">
                    Descrição
                  </th>
                  <th className="px-3 md:px-6 py-3 md:py-4 font-medium">
                    Compartilhada por
                  </th>
                  <th className="px-3 md:px-6 py-3 md:py-4 font-medium">
                    Data
                  </th>
                  <th className="px-3 md:px-6 py-3 md:py-4 font-medium text-right">
                    Valor Total
                  </th>
                  <th className="px-3 md:px-6 py-3 md:py-4 font-medium text-right">
                    Sua Parte
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {receivedShares.map((s) => (
                  <tr key={s.transaction_id} className="hover:bg-gray-50">
                    <td className="px-3 md:px-6 py-3 md:py-4 font-medium text-gray-900">
                      {s.description}
                    </td>
                    <td className="px-3 md:px-6 py-3 md:py-4 text-gray-700 whitespace-nowrap">
                      {s.owner_name}{" "}
                      <span className="text-xs text-gray-500">
                        @{s.owner_username}
                      </span>
                    </td>
                    <td className="px-3 md:px-6 py-3 md:py-4 text-gray-500 whitespace-nowrap">
                      {formatDateBR(s.transaction_date)}
                    </td>
                    <td className="px-3 md:px-6 py-3 md:py-4 text-right text-gray-700 whitespace-nowrap">
                      R$ {s.total_amount}
                    </td>
                    <td className="px-3 md:px-6 py-3 md:py-4 text-right font-semibold text-red-600 whitespace-nowrap">
                      R$ {s.my_share}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {sharingTx && (
        <ShareModal
          transaction={sharingTx}
          onClose={() => setSharingTx(null)}
          onSaved={() => {
            setSharingTx(null);
            loadData();
          }}
        />
      )}

      {attachingTx && (
        <AttachmentsModal
          transaction={attachingTx}
          onClose={() => setAttachingTx(null)}
          onChanged={() => loadData()}
        />
      )}
    </div>
  );
}