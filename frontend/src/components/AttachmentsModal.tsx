import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { formatBRL } from "../lib/format";
import type { Transaction, Attachment } from "../types";

interface Props {
  transaction: Transaction;
  onClose: () => void;
  onChanged: () => void;
}

export function AttachmentsModal({ transaction, onClose, onChanged }: Props) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function loadAttachments() {
    try {
      const res = await api.get(`/transactions/${transaction.id}/attachments`);
      setAttachments(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao carregar anexos.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAttachments();
  }, [transaction.id]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    setUploading(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      await api.post(`/transactions/${transaction.id}/attachments`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      await loadAttachments();
      onChanged();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao enviar arquivo.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleDownload(att: Attachment) {
    try {
      const response = await api.get(`/attachments/${att.id}/download`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", att.original_filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Erro ao baixar arquivo.");
    }
  }

  async function handleDelete(att: Attachment) {
    if (!window.confirm(`Remover o anexo "${att.original_filename}"?`)) return;
    try {
      await api.delete(`/attachments/${att.id}`);
      await loadAttachments();
      onChanged();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao remover.");
    }
  }

  function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 flex justify-between items-start">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Comprovantes</h2>
            <p className="text-sm text-gray-500 mt-1">
              {transaction.description} — <strong>{formatBRL(transaction.amount)}</strong>
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleFileSelect}
              className="hidden"
              id="attachment-upload"
            />
            <label
              htmlFor="attachment-upload"
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium cursor-pointer transition-colors ${
                uploading
                  ? "bg-gray-300 text-gray-500 cursor-wait"
                  : "bg-green-600 hover:bg-green-700 text-white"
              }`}
            >
              {uploading ? "Enviando..." : "📎 Anexar comprovante"}
            </label>
            <p className="text-xs text-gray-500 mt-2">
              Aceita imagens (JPG, PNG, WebP) e PDF. Máximo 5 MB.
            </p>
          </div>

          {loading ? (
            <div className="text-gray-500 text-center py-4">Carregando...</div>
          ) : attachments.length === 0 ? (
            <div className="text-gray-400 text-center py-6">
              Nenhum comprovante anexado a esta movimentação.
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {attachments.map((att) => (
                <li key={att.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-800 truncate">
                      {att.original_filename}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatSize(att.size_bytes)} ·{" "}
                      {new Date(att.created_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleDownload(att)}
                      className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                    >
                      Baixar
                    </button>
                    <button
                      onClick={() => handleDelete(att)}
                      className="text-sm text-red-600 hover:text-red-800 font-medium"
                    >
                      Excluir
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-6 border-t border-gray-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}