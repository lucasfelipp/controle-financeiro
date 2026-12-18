import { NavLink } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Logo } from "./Logo";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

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

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user } = useAuth();

  return (
    <>
      {/* Overlay escuro no mobile quando aberto */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-30 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-gray-200
          px-4 py-6 flex flex-col
          transform transition-transform duration-200 ease-out
          md:static md:translate-x-0 md:z-auto
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <div className="flex items-center justify-between mb-8 pl-2 pr-1">
          <div className="flex items-center gap-2.5">
            <Logo className="w-9 h-9 flex-shrink-0" />
            <div className="text-lg font-semibold leading-tight">
              <span className="text-green-700">Finanças</span>{" "}
              <span className="text-gray-800">Pessoais</span>
            </div>
          </div>
          {/* Botão de fechar (só mobile) */}
          <button
            onClick={onClose}
            className="md:hidden text-gray-400 hover:text-gray-700 text-2xl leading-none"
            aria-label="Fechar menu"
          >
            ×
          </button>
        </div>

        <nav className="space-y-1 flex-1 overflow-y-auto">
          {links
            .filter((l) => !l.adminOnly || user?.is_admin)
            .map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                onClick={onClose}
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
    </>
  );
}