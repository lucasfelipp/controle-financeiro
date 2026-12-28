import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { formatBRL } from "../lib/format";
import { useAuth } from "../contexts/AuthContext";
import type { Recurrence, ShareableUser, RecurrenceShareOut } from "../types";

interface Props {
  recurrence: Recurrence;
  onClose: () => void;
  onSaved: () => void;
}

interface Entry {
  user_id: number;
  share_amount: string;
}

export function RecurrenceShareModal({ recurrence, onClose, onSaved }: Props) {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<ShareableUser[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [hasExisting, setHasExisting] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [usersRes, sharesRes] = await Promise.all([
          api.get("/users/shareable"),
          api.get(`/recurrences/${recurrence.id}/shares`),
        ]);
        if (cancelled) return;

        setUsers(usersRes.data);
        const existing: RecurrenceShareOut[] = Array.isArray(sharesRes.data)
          ? sharesRes.data
          : [];

        if (existing.length > 0) {
          setHasExisting(true);
          setEntries(
            existing.map((s) => ({
              user_id: s.user_id,
              share_amount: s.share_amount,
            }))
          );
        } else {
          const me = currentUser!;
          const others = usersRes.data.filter(
            (u: ShareableUser) => u.id !== me.id
          );
          const amount = Number(recurrence.amount);
          if (others.length > 0) {
            const half = (amount / 2).toFixed(2);
            setEntries([
              { user_id: me.id, share_amount: half },
              { user_id: others[0].id, share_amount: half },
            ]);
          } else {
            setEntries([{ user_id: me.id, share_amount: amount.toFixed(2) }]);
          }
        }
      } catch {
        if (!cancelled) setError("Erro ao carregar dados.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [recurrence.id]);

  const showRemoveButton = hasExisting || recurrence.shares_count > 0;

  function updateAmount(userId: number, value: string) {
    setEntries((prev) =>
      prev.map((e) =>
        e.user_id === userId ? { ...e, share_amount: value } : e
      )
    );
  }

  function removeEntry(userId: number) {
    setEntries((prev) => prev.filter((e) => e.user_id !== userId));
  }

  function addEntry(userId: number) {
    if (!userId) return;
    if (entries.some((e) => e.user_id === userId)) return;
    setEntries((prev) => [...prev, { user_id: userId, share_amount: "0.00" }]);
  }

  function splitEqually() {
    if (entries.length === 0) return;
    const amount = Number(recurrence.amount);
    const per = Number((amount / entries.length).toFixed(2));
    const newEntries = entries.map((e, idx) => ({
      ...e,
      share_amount:
        idx === entries.length - 1
          ? (amount - per * (entries.length - 1)).toFixed(2)
          : per.toFixed(2),
    }));
    setEntries(newEntries);
  }

  async function handleSave() {
    setError("");
    if (entries.length < 2) {
      setError("Adicione pelo menos 2 participantes.");
      return;
    }
    const total = entries.reduce((s, e) => s + Number(e.share_amount || 0), 0);
    const recAmount = Number(recurrence.amount);
    if (Math.abs(total - recAmount) > 0.01) {
      setError(
        `A soma das quotas (${formatBRL(total)}) precisa ser igual a ${formatBRL(recAmount)}.`
      );
      return;
    }

    setSaving(true);
    try {
      await api.post(`/recurrences/${recurrence.id}/shares`, {
        share_type: "fixed",
        shares: entries.map((e) => ({
          user_id: e.user_id,
          share_amount: e.share_amount,
        })),
      });
      onSaved();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao salvar compartilhamento.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    if (!window.confirm("Remover o compartilhamento desta conta fixa?")) return;
    setSaving(true);
    try {
      await api.delete(`/recurrences/${recurrence.id}/shares`);
      onSaved();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao remover.");
    } finally {
      setSaving(false);
    }
  }

  const availableUsers = users.filter(
    (u) => !entries.some((e) => e.user_id === u.id)
  );
  const total = entries.reduce((s, e) => s + Number(e.share_amount || 0), 0);
  const recAmount = Number(recurrence.amount);
  const isBalanced = Math.abs(total - recAmount) < 0.01;

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white p-6 rounded-xl">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                Compartilhar Conta Fixa
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                {recurrence.description} —{" "}
                <strong>{formatBRL(recurrence.amount)}</strong>
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
            >
              ×
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
            ℹ️ As quotas definidas aqui serão aplicadas automaticamente aos{" "}
            <strong>lançamentos gerados a partir de agora</strong> (via "Gerar").
            Lançamentos já existentes mantêm o compartilhamento atual — para
            alterá-los, edite-os em Movimentações.
          </div>

          {showRemoveButton && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800">
              ⚠️ Esta conta fixa já possui compartilhamento configurado. Você
              pode ajustar as quotas ou remover.
            </div>
          )}

          {error && (
            <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-sm font-medium text-gray-700">
                Participantes e quotas
              </h3>
              <button
                type="button"
                onClick={splitEqually}
                className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded-lg"
              >
                Dividir igualmente
              </button>
            </div>

            <div className="space-y-2">
              {entries.map((entry) => {
                const u = users.find((x) => x.id === entry.user_id);
                const isMe = entry.user_id === currentUser?.id;
                return (
                  <div key={entry.user_id} className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="text-sm font-medium text-gray-800">
                        {u?.name || "?"}{" "}
                        {isMe && (
                          <span className="text-green-700 text-xs">(você)</span>
                        )}
                        {u && !isMe && (
                          <span className="text-gray-500 text-xs">
                            {" "}
                            @{u.username}
                          </span>
                        )}
                      </div>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      value={entry.share_amount}
                      onChange={(e) =>
                        updateAmount(entry.user_id, e.target.value)
                      }
                      className="w-32 border border-gray-300 rounded-lg px-2 py-1.5 text-sm text-right focus:ring-2 focus:ring-green-500"
                    />
                    <button
                      type="button"
                      onClick={() => removeEntry(entry.user_id)}
                      className="text-red-500 hover:text-red-700 text-sm"
                    >
                      Retirar
                    </button>
                  </div>
                );
              })}
            </div>

            {availableUsers.length > 0 && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Adicionar participante
                </label>
                <select
                  value=""
                  onChange={(e) => addEntry(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500"
                >
                  <option value="">Selecione um usuário...</option>
                  {availableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} (@{u.username})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div
              className={`mt-4 p-3 rounded-lg text-sm ${
                isBalanced
                  ? "bg-green-50 text-green-800"
                  : "bg-yellow-50 text-yellow-800"
              }`}
            >
              Soma das quotas: <strong>{formatBRL(total)}</strong> /{" "}
              {formatBRL(recAmount)}
              {!isBalanced && (
                <span className="ml-2">⚠️ precisa bater com o valor total</span>
              )}
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-gray-200 flex justify-between gap-2 flex-wrap">
          {showRemoveButton && (
            <button
              onClick={handleRemove}
              disabled={saving}
              className="text-sm text-red-600 hover:text-red-800 font-medium px-4 py-2 border border-red-200 rounded-lg hover:bg-red-50"
            >
              🗑 Remover compartilhamento
            </button>
          )}
          <div className="flex gap-2 ml-auto">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !isBalanced || entries.length < 2}
              className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-medium text-sm"
            >
              {saving
                ? "Salvando..."
                : hasExisting
                ? "Atualizar compartilhamento"
                : "Salvar compartilhamento"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}