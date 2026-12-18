import { NavLink } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Logo } from "./Logo";

const links = [
  { to: "/dashboard", label: "Painel de controle", adminOnly: false },
  { to: "/transactions", label: "Movimentações", adminOnly: false },
  { to: "/imports", label: "Importar Extrato", adminOnly: false },
  { to: "/planning", label: "Planejamento", adminOnly: false },
  { to: "/recurrences", label: "Contas Fixas", adminOnly: false },
  { to: "/reports", label: "Relatórios", adminOnly: false },
  { to: "/shared", label: "Visão Conjunta", adminOnly: false },
  { to: "/categories", label: "Categorias", adminOnly: false },
  { to: "/accounts", label: "Contas", adminOnly: false },
  { to: "/cards", label: "Cartões", adminOnly: false },
  { to: "/users", label: "Usuários", adminOnly: true },
  { to: "/settings", label: "Configurações", adminOnly: false },
];

export function Sidebar() {
  const { user } = useAuth();

  return (
    <aside className="w-64 bg-white border-r border-gray-200 min-h-screen px-4 py-6 flex flex-col">
      <div className="flex items-center gap-2.5 mb-8 pl-2">
        <Logo className="w-9 h-9 flex-shrink-0" />
        <div className="text-lg font-semibold leading-tight">
          <span className="text-green-700">Finanças</span>{" "}
          <span className="text-gray-800">Pessoais</span>
        </div>
      </div>
      <nav className="space-y-1 flex-1">
        {links
          .filter((l) => !l.adminOnly || user?.is_admin)
          .map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-green-50 text-green-700"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
      </nav>
    </aside>
  );
}