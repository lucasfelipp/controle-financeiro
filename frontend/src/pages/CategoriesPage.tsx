import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Category } from "../types";

export function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [error, setError] = useState("");

  async function loadCategories() {
    try {
      const response = await api.get("/categories");
      setCategories(response.data);
    } catch (err: any) {
      setError("Erro ao carregar categorias.");
    }
  }

  useEffect(() => {
    loadCategories();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api.post("/categories", { name, type, parent_id: null });
      setName("");
      loadCategories();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao criar categoria.");
    }
  }

  const expenses = categories.filter(c => c.type === "expense");
  const incomes = categories.filter(c => c.type === "income");

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Categorias</h1>
      
      {error && <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</div>}

      <form onSubmit={handleCreate} className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex gap-4 items-end">
        <div className="flex-1">
          <label className="block text-sm font-medium text-gray-700 mb-1">Nome da Categoria</label>
          <input required value={name} onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500" 
            placeholder="Ex: Alimentação, Salário..." />
        </div>
        <div className="w-40">
          <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
          <select value={type} onChange={(e) => setType(e.target.value as "income" | "expense")}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500">
            <option value="expense">Despesa</option>
            <option value="income">Receita</option>
          </select>
        </div>
        <button type="submit" className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition-colors">
          Adicionar
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="text-lg font-semibold text-red-700 mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-500"></span> Despesas
          </h2>
          <ul className="space-y-2">
            {expenses.map(c => (
              <li key={c.id} className="p-3 bg-gray-50 rounded-lg text-sm font-medium text-gray-700">{c.name}</li>
            ))}
          </ul>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="text-lg font-semibold text-green-700 mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500"></span> Receitas
          </h2>
          <ul className="space-y-2">
            {incomes.map(c => (
              <li key={c.id} className="p-3 bg-gray-50 rounded-lg text-sm font-medium text-gray-700">{c.name}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}