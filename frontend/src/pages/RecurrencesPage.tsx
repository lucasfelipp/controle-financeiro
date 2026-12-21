import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Recurrence, Account, Category } from "../types";

const formatBRL = (value: string | number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value));
};

export function RecurrencesPage() {
  const [recurrences, setRecurrences] = useState<Recurrence[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [dueDay, setDueDay] = useState("5");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [genMonth, setGenMonth] = useState(new Date().toISOString().slice(0, 7));
  const [genMessage, setGenMessage] = useState("");

  async function loadData() {
    try {
      const [recsRes, accRes, catRes] = await Promise.all([
        api.get("/recurrences"),
        api.get("/accounts"),
        api.get("/categories"),
      ]);
      setRecurrences(recsRes.data);
      setAccounts(accRes.data);
      setCategories(catRes.data);
      if (accRes.data.length > 0 && !accountId)
        setAccountId(accRes.data[0].id.toString());
    } catch {
      setError("Erro ao carregar dados.");
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.post("/recurrences", {
        description,
        amount,
        type,
        account_id: Number(accountId),
        category_id: categoryId ? Number(categoryId) : null,
        due_day: Number(dueDay),
        start_date: new Date().toISOString().split("T")[0],
      });
      setDescription("");
      setAmount("");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao criar conta fixa.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerate() {
    if (!window.confirm(`Deseja gerar as contas fixas para o mês ${genMonth}?`))
      return;
    setGenMessage("");
    try {
      const res = await api.post(`/recurrences/generate/${genMonth}`);
      setGenMessage(res.data.message);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao gerar contas.");
    }
  }

  const filteredCategories = categories.filter((c) => c.type === type);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">
        Contas Recorrentes (Fixas)
      </h1>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
          {error}
        </div>
      )}

      <div className="bg-green-50 border border-green-200 rounded-xl p-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-green-800">
            Gerar Lançamentos do Mês
          </h2>
          <p className="text-sm text-green-700 mt-1">
            Crie automaticamente as contas a pagar e receber deste mês.
          </p>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          <input
            type="month"
            value={genMonth}
            onChange={(e) => setGenMonth(e.target.value)}
            className="border border-green-300 rounded-lg px-3 py-2 w-full md:w-auto focus:ring-2 focus:ring-green-500"
          />
          <button
            onClick={handleGenerate}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
          >
            Gerar
          </button>
        </div>
        {genMessage && (
          <p className="text-sm font-medium text-green-700 w-full md:w-auto">
            {genMessage}
          </p>
        )}
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm grid grid-cols-1 md:grid-cols-6 gap-4 items-end"
      >
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Descrição
          </label>
          <input
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
            placeholder="Ex: Aluguel, Netflix..."
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Valor (R$)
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
            Dia do Vencimento
          </label>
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

        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Conta Base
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

        <div className="md:col-span-2">
          <button
            disabled={loading}
            type="submit"
            className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-medium transition-colors"
          >
            {loading ? "Criando..." : "Criar Regra"}
          </button>
        </div>
      </form>

      {/* ✅ Tabela agora com scroll horizontal */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
            <tr>
              <th className="px-6 py-4 font-medium">Descrição</th>
              <th className="px-6 py-4 font-medium">Valor</th>
              <th className="px-6 py-4 font-medium">Vence dia</th>
              <th className="px-6 py-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {recurrences.map((rec) => (
              <tr key={rec.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 font-medium text-gray-900">
                  {rec.description}
                </td>
                <td
                  className={`px-6 py-4 font-semibold ${
                    rec.type === "income" ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {rec.type === "income" ? "+" : "-"} {formatBRL(rec.amount)}
                </td>
                <td className="px-6 py-4 text-gray-500">{rec.due_day}</td>
                <td className="px-6 py-4">
                  <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
                    Ativa
                  </span>
                </td>
              </tr>
            ))}
            {recurrences.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="px-6 py-8 text-center text-gray-500"
                >
                  Nenhuma conta recorrente cadastrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}