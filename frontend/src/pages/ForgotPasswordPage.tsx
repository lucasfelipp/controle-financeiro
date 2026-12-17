import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";

export function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const res = await api.post("/auth/forgot-password", { identifier });
      setMessage(res.data.message);
      setIdentifier("");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao solicitar recuperação.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 max-w-md w-full space-y-4">
        <h1 className="text-2xl font-semibold text-green-700">Recuperar Acesso</h1>
        <p className="text-sm text-gray-600">
          Informe o seu <strong>nome de usuário</strong> ou o <strong>e-mail cadastrado</strong>. Enviaremos as instruções para criar uma nova senha.
        </p>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Usuário ou E-mail</label>
          <input required value={identifier} onChange={(e) => setIdentifier(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500" 
            placeholder="ex: lucasSousa ou lucas@teste.com" />
        </div>
        {error && <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</div>}
        {message && <div className="text-sm text-green-700 bg-green-50 p-3 rounded">{message}</div>}
        <button type="submit" disabled={loading}
          className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white py-2.5 rounded-lg font-medium">
          {loading ? "Enviando..." : "Enviar instruções"}
        </button>
        <div className="text-center pt-2">
          <Link to="/login" className="text-sm text-gray-500 hover:text-green-700 hover:underline">
            ← Voltar para o Login
          </Link>
        </div>
      </form>
    </div>
  );
}