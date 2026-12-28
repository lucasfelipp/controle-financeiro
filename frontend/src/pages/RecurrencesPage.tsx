import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { RecurrenceShareModal } from "../components/RecurrenceShareModal";
import type { Recurrence, Account, Category } from "../types";

const formatBRL = (value: string | number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value));
};

const formatMonthYear = (ym: string) => {
  const [y, m] = ym.split("-");
  const monthNames = [
    "jan", "fev", "mar", "abr", "mai", "jun",
    "jul", "ago", "set", "out", "nov", "dez",
  ];
  return `${monthNames[parseInt(m) - 1]}/${y}`;
};

export function RecurrencesPage() {
  const [recurrences, setRecurrences] = useState<Recurrence[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  // Form
  const [editingId, setEditingId] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [dueDay, setDueDay] = useState("5");
  const [propagateToPending, setPropagateToPending] = useState(false);

  // Preview do propagate
  const [pendingPreview, setPendingPreview] = useState<{
    count: number;
    months: string[];
  } | null>(null);

  // Gerar
  const [genMonth, setGenMonth] = useState(new Date().toISOString().slice(0, 7));
  const [genMulti, setGenMulti] = useState(false);
  const [genMessage, setGenMessage] = useState("");

  // Compartilhamento
  const [sharingRec, setSharingRec] = useState<Recurrence | null>(null);

  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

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
    if (editingId && propagateToPending) {
      api
        .get(`/recurrences/${editingId}/pending-count`)
        .then((r) => setPendingPreview(r.data))
        .catch(() => setPendingPreview(null));
    } else {
      setPendingPreview(null);
    }
  }, [editingId, propagateToPending]);

  function resetForm() {
    setEditingId(null);
    setDescription("");
    setAmount("");
    setType("expense");
    setCategoryId("");
    setDueDay("5");
    setPropagateToPending(false);
    setPendingPreview(null);
  }

  function handleEditClick(rec: Recurrence) {
    setEditingId(rec.id);
    setDescription(rec.description);
    setAmount(rec.amount);
    setType(rec.type);
    setAccountId(rec.account_id.toString());
    setCategoryId(rec.category_id ? rec.category_id.toString() : "");
    setDueDay(rec.due_day.toString());
    setPropagateToPending(false);
    setSuccessMsg("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);
    try {
      const basePayload = {
        description,
        amount,
        type,
        account_id: Number(accountId),
        category_id: categoryId ? Number(categoryId) : null,
        due_day: Number(dueDay),
      };

      if (editingId) {
        const beforeCount = propagateToPending ? pendingPreview?.count ?? 0 : 0;
        const payload: any = { ...basePayload };
        if (propagateToPending) payload.propagate_to_pending = true;

        await api.put(`/recurrences/${editingId}`, payload);

        if (propagateToPending && beforeCount > 0) {
          setSuccessMsg(
            `Recorrência atualizada. ${beforeCount} lançamento(s) pendente(s) também foram atualizados.`
          );
        } else {
          setSuccessMsg("Recorrência atualizada com sucesso!");
        }
      } else {
        await api.post("/recurrences", {
          ...basePayload,
          start_date: new Date().toISOString().split("T")[0],
        });
        setSuccessMsg("Recorrência criada com sucesso!");
      }
      resetForm();
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao salvar recorrência.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(rec: Recurrence) {
    if (
      !window.confirm(
        "Excluir esta recorrência? Se já houver lançamentos gerados, ela será apenas desativada para preservar o histórico."
      )
    )
      return;

    try {
      const res = await api.delete(`/recurrences/${rec.id}`);
      setSuccessMsg(res.data.message);
      setError("");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao excluir recorrência.");
    }
  }

  async function handleReactivate(id: number) {
    try {
      await api.put(`/recurrences/${id}`, { is_active: true });
      setSuccessMsg("Recorrência reativada!");
      setError("");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao reativar.");
    }
  }

  async function handleGenerate() {
    const months = genMulti ? 3 : 1;
    const label =
      months === 1
        ? `o mês ${genMonth}`
        : `os ${months} meses a partir de ${genMonth}`;
    if (!window.confirm(`Deseja gerar as contas fixas para ${label}?`)) return;

    setGenMessage("");
    try {
      const res = await api.post(
        `/recurrences/generate/${genMonth}?months=${months}`
      );
      setGenMessage(res.data.message);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao gerar contas.");
    }
  }

  const filteredCategories = categories.filter((c) => c.type === type);

  return (
    <div className="max-w-6xl mx-auto space-y-4 md:space-y-6">
      <h1 className="text-xl md:text-2xl font-semibold text-gray-900">
        Contas Recorrentes (Fixas)
      </h1>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="text-sm text-green-700 bg-green-50 p-3 rounded-lg">
          {successMsg}
        </div>
      )}

      {/* Gerar */}
      <div className="bg-green-50 border border-green-200 rounded-xl p-4 md:p-6 space-y-3">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-4">
          <div>
            <h2 className="text-lg font-bold text-green-800">
              Gerar Lançamentos
            </h2>
            <p className="text-sm text-green-700 mt-1">
              Crie automaticamente as contas a pagar e receber.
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
              className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium transition-colors whitespace-nowrap"
            >
              Gerar
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 cursor-pointer text-sm text-green-800">
          <input
            type="checkbox"
            checked={genMulti}
            onChange={(e) => setGenMulti(e.target.checked)}
            className="h-4 w-4 rounded border-green-400 text-green-600 focus:ring-green-500"
          />
          <span>
            Gerar também os <strong>2 meses seguintes</strong> (total: 3 meses)
          </span>
        </label>

        {genMessage && (
          <p className="text-sm font-medium text-green-700">{genMessage}</p>
        )}
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className={`bg-white p-3 md:p-5 rounded-xl border shadow-sm space-y-3 ${
          editingId
            ? "border-green-400 ring-1 ring-green-400"
            : "border-gray-200"
        }`}
      >
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3 md:gap-4 items-end">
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

          <div className="md:col-span-2 flex gap-2">
            <button
              disabled={loading}
              type="submit"
              className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-medium transition-colors"
            >
              {editingId ? "Salvar Alterações" : "Criar Regra"}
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
        </div>

        {editingId && (
          <div className="border-t border-gray-100 pt-3">
            <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
              <input
                type="checkbox"
                checked={propagateToPending}
                onChange={(e) => setPropagateToPending(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
              />
              <span>
                Aplicar alterações também aos{" "}
                <strong>lançamentos pendentes</strong> (já gerados)
              </span>
            </label>
            <p className="text-xs text-gray-500 mt-1 ml-6">
              Lançamentos já pagos ou parcialmente pagos não são alterados. As
              datas de vencimento também não mudam — para alterar a data, exclua
              e gere de novo.
            </p>

            {propagateToPending &&
              pendingPreview &&
              pendingPreview.count > 0 && (
                <div className="mt-2 ml-6 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-xs text-yellow-800">
                  ⚠️ Isso vai atualizar{" "}
                  <strong>
                    {pendingPreview.count} lançamento(s) pendente(s)
                  </strong>{" "}
                  nos meses:
                  <ul className="mt-1 ml-4 list-disc">
                    {pendingPreview.months.map((m) => (
                      <li key={m}>{formatMonthYear(m)}</li>
                    ))}
                  </ul>
                </div>
              )}
            {propagateToPending &&
              pendingPreview &&
              pendingPreview.count === 0 && (
                <div className="mt-2 ml-6 p-2 text-xs text-gray-500 italic">
                  Não há lançamentos pendentes desta recorrência para atualizar.
                </div>
              )}
          </div>
        )}
      </form>

      {/* Tabela */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
            <tr>
              <th className="px-3 md:px-6 py-3 md:py-4 font-medium">
                Descrição
              </th>
              <th className="px-3 md:px-6 py-3 md:py-4 font-medium">Valor</th>
              <th className="px-3 md:px-6 py-3 md:py-4 font-medium">
                Vence dia
              </th>
              <th className="px-3 md:px-6 py-3 md:py-4 font-medium">Status</th>
              <th className="px-3 md:px-6 py-3 md:py-4 font-medium text-right">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {recurrences.map((rec) => (
              <tr key={rec.id} className="hover:bg-gray-50">
                <td className="px-3 md:px-6 py-3 md:py-4 font-medium text-gray-900">
                  <div className="flex items-center gap-2 flex-wrap">
                    {rec.description}
                    {rec.shares_count > 0 && (
                      <span className="bg-blue-100 text-blue-700 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase">
                        Compartilhada ({rec.shares_count})
                      </span>
                    )}
                  </div>
                </td>
                <td
                  className={`px-3 md:px-6 py-3 md:py-4 font-semibold whitespace-nowrap ${
                    rec.type === "income" ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {rec.type === "income" ? "+" : "-"} {formatBRL(rec.amount)}
                </td>
                <td className="px-3 md:px-6 py-3 md:py-4 text-gray-500">
                  {rec.due_day}
                </td>
                <td className="px-3 md:px-6 py-3 md:py-4">
                  <span
                    className={`px-2.5 py-1 text-xs font-medium rounded-full whitespace-nowrap ${
                      rec.is_active
                        ? "bg-green-100 text-green-800"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {rec.is_active ? "Ativa" : "Inativa"}
                  </span>
                </td>
                <td className="px-3 md:px-6 py-3 md:py-4 text-right">
                  <div className="flex flex-wrap justify-end gap-x-3 gap-y-1">
                    {rec.type === "expense" && (
                      <button
                        onClick={() => setSharingRec(rec)}
                        className="text-sm font-medium text-purple-600 hover:text-purple-800"
                      >
                        Compartilhar
                      </button>
                    )}
                    <button
                      onClick={() => handleEditClick(rec)}
                      className="text-sm font-medium text-blue-600 hover:text-blue-800"
                    >
                      Editar
                    </button>
                    {rec.is_active ? (
                      <button
                        onClick={() => handleDelete(rec)}
                        className="text-sm font-medium text-red-600 hover:text-red-800"
                      >
                        Excluir
                      </button>
                    ) : (
                      <button
                        onClick={() => handleReactivate(rec.id)}
                        className="text-sm font-medium text-green-600 hover:text-green-800"
                      >
                        Reativar
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {recurrences.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-3 md:px-6 py-6 md:py-8 text-center text-gray-500"
                >
                  Nenhuma conta recorrente cadastrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {sharingRec && (
        <RecurrenceShareModal
          recurrence={sharingRec}
          onClose={() => setSharingRec(null)}
          onSaved={() => {
            setSharingRec(null);
            loadData();
          }}
        />
      )}
    </div>
  );
}