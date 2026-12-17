import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    api.get("/auth/status").then((r) => setNeedsSetup(!r.data.has_user));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(username, password);
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao entrar.");
    } finally {
      setLoading(false);
    }
  }

  if (needsSetup) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 max-w-md w-full text-center">
          <h1 className="text-2xl font-semibold text-green-700 mb-2">Bem-vindo!</h1>
          <p className="text-gray-600 mb-6">Primeiro acesso — configure seu perfil.</p>
          <Link to="/setup" className="inline-block bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-lg font-medium">
            Configurar sistema
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 max-w-md w-full space-y-4">
        <h1 className="text-2xl font-semibold text-green-700">Entrar</h1>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Usuário</label>
          <input required value={username} onChange={(e) => setUsername(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500" placeholder="ex: lucasSousa" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Senha</label>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500" />
        </div>
        {error && <div className="text-sm text-red-600">{error}</div>}
        <button type="submit" disabled={loading}
          className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white py-2.5 rounded-lg font-medium">
          {loading ? "Entrando…" : "Entrar"}
        </button>
        <div className="text-center pt-2">
          <Link to="/forgot-password" className="text-sm text-green-700 hover:underline font-medium">
            Esqueceu seu login ou senha?
          </Link>
        </div>
      </form>
    </div>
  );
}