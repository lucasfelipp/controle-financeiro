import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Budget, Goal, Category } from "../types";

const formatBRL = (value: string | number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value));
};

export function PlanningPage() {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [budgetCategory, setBudgetCategory] = useState("");
  const [budgetAmount, setBudgetAmount] = useState("");

  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");

  const [contributingId, setContributingId] = useState<number | null>(null);
  const [contributeAmount, setContributeAmount] = useState("");

  const [error, setError] = useState("");

  async function loadData() {
    try {
      const [budRes, goalRes, catRes] = await Promise.all([
        api.get("/budgets"),
        api.get("/goals"),
        api.get("/categories"),
      ]);
      setBudgets(budRes.data);
      setGoals(goalRes.data);
      setCategories(catRes.data);
    } catch {
      setError("Erro ao carregar dados.");
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreateBudget(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post("/budgets", {
        category_id: Number(budgetCategory),
        amount: budgetAmount,
      });
      setBudgetAmount("");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao salvar orçamento.");
    }
  }

  async function handleCreateGoal(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post("/goals", {
        name: goalName,
        target_amount: goalTarget,
        deadline: goalDeadline || null,
      });
      setGoalName("");
      setGoalTarget("");
      setGoalDeadline("");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao criar meta.");
    }
  }

  async function handleContribute(id: number) {
    if (!contributeAmount) return;
    try {
      await api.post(`/goals/${id}/contribute`, { amount: contributeAmount });
      setContributingId(null);
      setContributeAmount("");
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao aportar.");
    }
  }

  const availableCategories = categories.filter(
    (c) => c.type === "expense" && !budgets.some((b) => b.category_id === c.id)
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6 md:space-y-10">
      <h1 className="text-xl md:text-2xl font-semibold text-gray-900">
        Planejamento
      </h1>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
          {error}
        </div>
      )}

      {/* ================= ORÇAMENTOS ================= */}
      <section className="space-y-3 md:space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg md:text-xl font-bold text-gray-800">
              Orçamentos (Limite de Gastos)
            </h2>
            <p className="text-xs md:text-sm text-gray-500">
              Defina limites mensais por categoria.
            </p>
          </div>
        </div>

        {/* Form responsivo: empilha no mobile */}
        <form
          onSubmit={handleCreateBudget}
          className="bg-white p-3 md:p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row gap-3 md:gap-4 md:items-end"
        >
          <div className="flex-1 w-full">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Categoria
            </label>
            <select
              required
              value={budgetCategory}
              onChange={(e) => setBudgetCategory(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
            >
              <option value="">Selecione uma categoria...</option>
              {availableCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full md:w-48">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Limite Mensal (R$)
            </label>
            <input
              required
              type="number"
              step="0.01"
              value={budgetAmount}
              onChange={(e) => setBudgetAmount(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
            />
          </div>
          <button
            type="submit"
            disabled={!budgetCategory}
            className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-medium w-full md:w-auto"
          >
            Definir Limite
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
          {budgets.map((b) => {
            const isDanger = b.percentage >= 100;
            const isWarning = b.percentage >= 85 && !isDanger;
            const barColor = isDanger
              ? "bg-red-500"
              : isWarning
              ? "bg-orange-500"
              : "bg-green-500";

            return (
              <div
                key={b.id}
                className="bg-white p-4 md:p-5 rounded-xl border border-gray-200 shadow-sm"
              >
                <div className="flex justify-between items-center mb-2">
                  <h3 className="font-semibold text-gray-800">
                    {b.category_name}
                  </h3>
                  <span
                    className={`text-sm font-bold ${
                      isDanger ? "text-red-600" : "text-gray-600"
                    }`}
                  >
                    {b.percentage}%
                  </span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2.5 mb-3">
                  <div
                    className={`h-2.5 rounded-full ${barColor}`}
                    style={{ width: `${Math.min(b.percentage, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-500">
                  <span>Gasto: {formatBRL(b.spent_amount)}</span>
                  <span>Limite: {formatBRL(b.amount)}</span>
                </div>
                <div className="mt-3 pt-3 border-t border-gray-100 text-sm text-right">
                  <span
                    className={
                      b.remaining_amount < "0"
                        ? "text-red-600 font-semibold"
                        : "text-green-600 font-semibold"
                    }
                  >
                    {formatBRL(b.remaining_amount)} restantes
                  </span>
                </div>
              </div>
            );
          })}
          {budgets.length === 0 && (
            <div className="col-span-full text-center text-gray-500 py-4">
              Nenhum orçamento definido.
            </div>
          )}
        </div>
      </section>

      <hr className="border-gray-200" />

      {/* ================= METAS ================= */}
      <section className="space-y-3 md:space-y-4">
        <div>
          <h2 className="text-lg md:text-xl font-bold text-gray-800">
            Metas Financeiras
          </h2>
          <p className="text-xs md:text-sm text-gray-500">
            Objetivos de longo prazo e economia.
          </p>
        </div>

        <form
          onSubmit={handleCreateGoal}
          className="bg-white p-3 md:p-4 rounded-xl border border-gray-200 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3 md:gap-4 md:items-end"
        >
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nome da Meta
            </label>
            <input
              required
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
              placeholder="Ex: Viagem, Reserva de Emergência..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Valor Alvo (R$)
            </label>
            <input
              required
              type="number"
              step="0.01"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Prazo (Opcional)
            </label>
            <input
              type="date"
              value={goalDeadline}
              onChange={(e) => setGoalDeadline(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
            />
          </div>
          <div className="md:col-span-4">
            <button
              type="submit"
              className="w-full bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium"
            >
              Criar Meta
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
          {goals.map((g) => (
            <div
              key={g.id}
              className="bg-white p-4 md:p-5 rounded-xl border border-gray-200 shadow-sm"
            >
              <div className="flex justify-between items-start mb-2 gap-2">
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-800 truncate">
                    {g.name}
                  </h3>
                  {g.deadline && (
                    <p className="text-xs text-gray-500">
                      Até {new Date(g.deadline).toLocaleDateString("pt-BR")}
                    </p>
                  )}
                </div>
                <span className="text-sm font-bold text-green-700 flex-shrink-0">
                  {g.percentage}%
                </span>
              </div>

              <div className="w-full bg-gray-100 rounded-full h-3 mb-3">
                <div
                  className="bg-green-500 h-3 rounded-full"
                  style={{ width: `${Math.min(g.percentage, 100)}%` }}
                />
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2 text-sm">
                <span className="text-gray-600">
                  {formatBRL(g.current_amount)} de {formatBRL(g.target_amount)}
                </span>

                {contributingId === g.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.01"
                      placeholder="R$"
                      value={contributeAmount}
                      onChange={(e) => setContributeAmount(e.target.value)}
                      className="w-24 border border-green-300 rounded px-2 py-1 text-sm focus:ring-1 focus:ring-green-500"
                    />
                    <button
                      onClick={() => handleContribute(g.id)}
                      className="text-green-600 font-bold text-sm"
                    >
                      OK
                    </button>
                    <button
                      onClick={() => setContributingId(null)}
                      className="text-gray-400 text-sm"
                    >
                      X
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setContributingId(g.id);
                      setContributeAmount("");
                    }}
                    className="text-sm font-medium text-green-600 hover:text-green-800 bg-green-50 px-3 py-1 rounded-md"
                  >
                    + Aportar
                  </button>
                )}
              </div>
            </div>
          ))}
          {goals.length === 0 && (
            <div className="col-span-full text-center text-gray-500 py-4">
              Nenhuma meta criada.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}