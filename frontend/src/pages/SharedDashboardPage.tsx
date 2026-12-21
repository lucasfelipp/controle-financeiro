import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { formatBRL, formatDateBR } from "../lib/format";
import { useAuth } from "../contexts/AuthContext";
import type {
  SharedDashboard,
  PairBalance,
  SharedExpenseItem,
} from "../types";

function StatCard({
  label,
  value,
  color = "text-gray-900",
  sub,
}: {
  label: string;
  value: string;
  color?: string;
  sub?: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 md:p-6 shadow-sm">
      <p className="text-xs md:text-sm font-medium text-gray-500 mb-1 md:mb-2">
        {label}
      </p>
      <p className={`text-lg md:text-2xl font-semibold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

export function SharedDashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<SharedDashboard | null>(null);
  const [balances, setBalances] = useState<PairBalance[]>([]);
  const [expenses, setExpenses] = useState<SharedExpenseItem[]>([]);
  const [filterMonth, setFilterMonth] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api.get("/shared/dashboard"),
      api.get("/shared/balances"),
    ])
      .then(([d, b]) => {
        setDashboard(d.data);
        setBalances(b.data);
      })
      .catch(() => setError("Erro ao carregar visão conjunta."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const url = filterMonth
      ? `/shared/expenses?month=${filterMonth}`
      : "/shared/expenses";
    api.get(url).then((r) => setExpenses(r.data)).catch(() => {});
  }, [filterMonth]);

  if (loading)
    return <div className="p-4 text-gray-500">Carregando...</div>;
  if (error)
    return (
      <div className="p-4 text-red-600 bg-red-50 rounded-lg">{error}</div>
    );
  if (!dashboard) return null;

  const myNet = Number(dashboard.my_net_balance);
  const netCard =
    myNet > 0.01
      ? {
          label: "Saldo a acertar",
          value: `${formatBRL(myNet)} a receber`,
          color: "text-green-600",
          sub: "os outros devem a você",
        }
      : myNet < -0.01
      ? {
          label: "Saldo a acertar",
          value: `${formatBRL(Math.abs(myNet))} a pagar`,
          color: "text-red-600",
          sub: "você deve aos outros",
        }
      : {
          label: "Saldo a acertar",
          value: formatBRL(0),
          color: "text-gray-600",
          sub: "tudo equilibrado",
        };

  return (
    <div className="max-w-6xl mx-auto space-y-4 md:space-y-8">
      <div>
        <h1 className="text-xl md:text-2xl font-semibold text-gray-900">
          Visão Conjunta
        </h1>
        <p className="text-xs md:text-sm text-gray-500 mt-1">
          Contas compartilhadas entre os usuários — apenas o que foi dividido.
        </p>
      </div>

      {/* Bloco 1 — Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <StatCard
          label="Total das Contas Compartilhadas"
          value={formatBRL(dashboard.shared_expenses_total)}
          sub={`${dashboard.shared_expenses_count} despesa(s)`}
        />
        <StatCard
          label="Sua Parte"
          value={formatBRL(dashboard.my_total_share)}
          color="text-red-600"
          sub="o que cabe a você"
        />
        <StatCard
          label="Parte do Outro"
          value={formatBRL(dashboard.others_total_share)}
          color="text-gray-800"
          sub="o que cabe ao outro"
        />
        <StatCard
          label={netCard.label}
          value={netCard.value}
          color={netCard.color}
          sub={netCard.sub}
        />
      </div>

      {/* Bloco 2 — Lista detalhada */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 md:p-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-b border-gray-200">
          <h2 className="text-base md:text-lg font-semibold text-gray-800">
            Despesas Compartilhadas
          </h2>
          <div className="flex items-center gap-2 flex-wrap">
            <label className="text-xs md:text-sm text-gray-500">Filtrar:</label>
            <input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-green-500 flex-1 sm:flex-none min-w-0"
            />
            {filterMonth && (
              <button
                onClick={() => setFilterMonth("")}
                className="text-xs text-gray-500 hover:text-gray-700 underline"
              >
                ver todas
              </button>
            )}
          </div>
        </div>

        {expenses.length === 0 ? (
          <div className="text-center text-gray-500 py-10 text-sm">
            Nenhuma despesa compartilhada
            {filterMonth ? ` no mês ${filterMonth}` : ""} ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
                <tr>
                  <th className="px-3 md:px-6 py-3 font-medium">Data</th>
                  <th className="px-3 md:px-6 py-3 font-medium">Descrição</th>
                  <th className="px-3 md:px-6 py-3 font-medium">Pago por</th>
                  <th className="px-3 md:px-6 py-3 font-medium text-right">
                    Total
                  </th>
                  <th className="px-3 md:px-6 py-3 font-medium text-right">
                    Sua parte
                  </th>
                  <th className="px-3 md:px-6 py-3 font-medium text-right">
                    Parte do outro
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {expenses.map((e) => {
                  const isMe = e.paid_by_user_id === user?.id;
                  return (
                    <tr key={e.transaction_id} className="hover:bg-gray-50">
                      <td className="px-3 md:px-6 py-3 text-gray-500 whitespace-nowrap">
                        {formatDateBR(e.transaction_date)}
                      </td>
                      <td className="px-3 md:px-6 py-3 font-medium text-gray-900">
                        {e.description}
                      </td>
                      <td className="px-3 md:px-6 py-3 text-gray-700 whitespace-nowrap">
                        {e.paid_by_user_name}
                        {isMe && (
                          <span className="text-green-700 text-xs ml-1">
                            (você)
                          </span>
                        )}
                      </td>
                      <td className="px-3 md:px-6 py-3 text-right text-gray-700 whitespace-nowrap">
                        {formatBRL(e.total_amount)}
                      </td>
                      <td className="px-3 md:px-6 py-3 text-right font-semibold text-red-600 whitespace-nowrap">
                        {formatBRL(e.my_share)}
                      </td>
                      <td className="px-3 md:px-6 py-3 text-right text-gray-700 whitespace-nowrap">
                        {formatBRL(e.others_share)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bloco 3 — Quem deve o quê */}
      <div className="bg-white p-4 md:p-6 rounded-xl border border-gray-200 shadow-sm">
        <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-3 md:mb-4">
          Quem deve o quê
        </h2>
        {balances.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">
            Tudo equilibrado! Nenhuma pendência entre os usuários.
          </p>
        ) : (
          <ul className="space-y-3">
            {balances.map((b, idx) => (
              <li
                key={idx}
                className="flex items-center justify-between p-3 md:p-4 bg-orange-50 border border-orange-100 rounded-lg flex-wrap gap-2"
              >
                <div className="text-sm">
                  <span className="font-medium text-gray-800">
                    {b.from_user_name}
                  </span>
                  <span className="text-gray-500 mx-2">deve</span>
                  <span className="font-semibold text-orange-700">
                    {formatBRL(b.amount)}
                  </span>
                  <span className="text-gray-500 mx-2">para</span>
                  <span className="font-medium text-gray-800">
                    {b.to_user_name}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Bloco 4 — Por participante */}
      {dashboard.per_user.length > 0 && (
        <div className="bg-white p-4 md:p-6 rounded-xl border border-gray-200 shadow-sm">
          <h2 className="text-base md:text-lg font-semibold text-gray-800 mb-3 md:mb-4">
            Por Participante (somente contas compartilhadas)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-gray-500 border-b border-gray-200">
                <tr>
                  <th className="pb-3">Nome</th>
                  <th className="pb-3 text-right">Pagou</th>
                  <th className="pb-3 text-right">Deveria pagar</th>
                  <th className="pb-3 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dashboard.per_user.map((u) => {
                  const net = Number(u.net_balance);
                  return (
                    <tr key={u.user_id}>
                      <td className="py-2 md:py-3 font-medium text-gray-800 whitespace-nowrap">
                        {u.name}{" "}
                        <span className="text-xs text-gray-500">
                          @{u.username}
                        </span>
                        {u.user_id === user?.id && (
                          <span className="text-green-700 text-xs ml-1">
                            (você)
                          </span>
                        )}
                      </td>
                      <td className="py-2 md:py-3 text-right text-gray-700 whitespace-nowrap">
                        {formatBRL(u.paid_amount)}
                      </td>
                      <td className="py-2 md:py-3 text-right text-gray-700 whitespace-nowrap">
                        {formatBRL(u.share_amount)}
                      </td>
                      <td
                        className={`py-2 md:py-3 text-right font-semibold whitespace-nowrap ${
                          net > 0.01
                            ? "text-green-700"
                            : net < -0.01
                            ? "text-red-700"
                            : "text-gray-600"
                        }`}
                      >
                        {net > 0.01 && "+"}
                        {formatBRL(u.net_balance)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-400 mt-3">
            Saldo positivo = essa pessoa pagou mais do que a parte dela (os
            outros devem a ela). Negativo = ela deve aos outros.
          </p>
        </div>
      )}
    </div>
  );
}