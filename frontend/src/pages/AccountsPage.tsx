import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Account } from "../types";

export function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [initialBalance, setInitialBalance] = useState("0.00");
  const [error, setError] = useState("");

  async function loadAccounts() {
    try {
      const response = await api.get("/accounts");
      setAccounts(response.data);
    } catch (err: any) {
      setError("Erro ao carregar contas.");
    }
  }

  useEffect(() => { loadAccounts(); }, []);

  function resetForm() {
    setEditingId(null);
    setName("");
    setInitialBalance("0.00");
  }

  function handleEditClick(acc: Account) {
    setEditingId(acc.id);
    setName(acc.name);
    setInitialBalance(acc.initial_balance);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      if (editingId) {
        await api.put(`/accounts/${editingId}`, { name, initial_balance: initialBalance });
      } else {
        await api.post("/accounts", { name, initial_balance: initialBalance });
      }
      resetForm();
      loadAccounts();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao salvar conta.");
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("Excluir esta conta? Apenas contas sem movimentações podem ser excluídas.")) return;
    try {
      await api.delete(`/accounts/${id}`);
      loadAccounts();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao excluir conta.");
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Contas Financeiras</h1>
      
      {error && <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</div>}

      <form onSubmit={handleSubmit} className={`bg-white p-4 rounded-xl border shadow-sm flex flex-col md:flex-row gap-4 items-end ${editingId ? 'border-green-400 ring-1 ring-green-400' : 'border-gray-200'}`}>
        <div className="flex-1 w-full">
          <label className="block text-sm font-medium text-gray-700 mb-1">Nome da Conta</label>
          <input required value={name} onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500" 
            placeholder="Ex: C6 Bank, Inter, Nubank..." />
        </div>
        <div className="w-full md:w-48">
          <label className="block text-sm font-medium text-gray-700 mb-1">Saldo Inicial</label>
          <input required type="number" step="0.01" value={initialBalance} onChange={(e) => setInitialBalance(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500" />
        </div>
        <div className="flex gap-2 w-full md:w-auto">
          <button type="submit" className="flex-1 md:flex-none bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-medium transition-colors">
            {editingId ? "Salvar" : "Adicionar"}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium">
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {accounts.map((acc) => (
          <div key={acc.id} className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex justify-between items-start">
            <div>
              <h3 className="font-medium text-gray-900 text-lg">{acc.name}</h3>
              <p className="text-sm text-gray-500 mt-1">Saldo inicial: R$ {acc.initial_balance}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className="h-10 w-10 bg-green-50 rounded-full flex items-center justify-center text-green-700 font-bold">
                {acc.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex gap-2 mt-2">
                <button onClick={() => handleEditClick(acc)} className="text-xs text-blue-600 hover:underline">Editar</button>
                <button onClick={() => handleDelete(acc.id)} className="text-xs text-red-600 hover:underline">Excluir</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}