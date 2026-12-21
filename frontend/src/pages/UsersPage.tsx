import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import type { User } from "../types";

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);

  async function loadUsers() {
    try {
      const res = await api.get("/users");
      setUsers(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao carregar usuários.");
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);
    try {
      await api.post("/users", {
        name,
        username,
        email: email || null,
        password,
        is_admin: isAdmin,
      });
      setSuccessMsg(
        `Usuário "${username}" criado com sucesso! Conta e categorias padrão já foram criadas.`
      );
      setName("");
      setUsername("");
      setEmail("");
      setPassword("");
      setIsAdmin(false);
      loadUsers();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao criar usuário.");
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleAdmin(target: User) {
    if (target.id === currentUser?.id) return;
    try {
      await api.put(`/users/${target.id}`, { is_admin: !target.is_admin });
      loadUsers();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao alterar permissão.");
    }
  }

  async function handleToggleActive(target: User) {
    if (target.id === currentUser?.id) {
      setError("Você não pode desativar sua própria conta.");
      return;
    }
    try {
      if (target.is_active) {
        if (
          !window.confirm(
            `Desativar o acesso de "${target.name}"? O histórico dele será preservado.`
          )
        )
          return;
        await api.delete(`/users/${target.id}`);
      } else {
        await api.put(`/users/${target.id}`, { is_active: true });
      }
      loadUsers();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao atualizar status.");
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">
          Usuários do Sistema
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Área exclusiva do administrador. Cada novo usuário recebe
          automaticamente sua própria Conta Principal e categorias padrão.
        </p>
      </div>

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

      <form
        onSubmit={handleCreate}
        className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm grid grid-cols-1 md:grid-cols-6 gap-4 items-end"
      >
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Nome Completo
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
            placeholder="Ex: Maria Souza"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Usuário (Login)
          </label>
          <input
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
            placeholder="Ex: maria"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            E-mail (Opcional)
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
            placeholder="maria@email.com"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Senha Inicial
          </label>
          <input
            required
            type="password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-green-500"
            placeholder="Mín. 6 caracteres"
          />
        </div>
        <div className="flex items-center gap-2 pb-2">
          <input
            type="checkbox"
            id="isAdmin"
            checked={isAdmin}
            onChange={(e) => setIsAdmin(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
          />
          <label htmlFor="isAdmin" className="text-sm font-medium text-gray-700">
            Admin?
          </label>
        </div>
        <div className="md:col-span-6">
          <button
            disabled={loading}
            type="submit"
            className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-medium transition-colors"
          >
            {loading ? "Criando..." : "Criar Novo Usuário"}
          </button>
        </div>
      </form>

      {/* ✅ Tabela agora com scroll horizontal */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
            <tr>
              <th className="px-6 py-4 font-medium">Nome</th>
              <th className="px-6 py-4 font-medium">Usuário</th>
              <th className="px-6 py-4 font-medium">E-mail</th>
              <th className="px-6 py-4 font-medium">Perfil</th>
              <th className="px-6 py-4 font-medium">Status</th>
              <th className="px-6 py-4 font-medium text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {users.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
                <tr key={u.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">
                    {u.name}{" "}
                    {isSelf && (
                      <span className="text-xs text-green-700 font-normal">
                        (você)
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-gray-600">{u.username}</td>
                  <td className="px-6 py-4 text-gray-500">{u.email || "—"}</td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2.5 py-1 text-xs font-medium rounded-full ${
                        u.is_admin
                          ? "bg-purple-100 text-purple-800"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {u.is_admin ? "Administrador" : "Usuário"}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2.5 py-1 text-xs font-medium rounded-full ${
                        u.is_active
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {u.is_active ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right space-x-3 whitespace-nowrap">
                    {!isSelf && (
                      <>
                        <button
                          onClick={() => handleToggleAdmin(u)}
                          className="text-sm font-medium text-blue-600 hover:text-blue-800"
                        >
                          {u.is_admin ? "Remover Admin" : "Tornar Admin"}
                        </button>
                        <button
                          onClick={() => handleToggleActive(u)}
                          className="text-sm font-medium text-red-600 hover:text-red-800"
                        >
                          {u.is_active ? "Desativar" : "Reativar"}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}