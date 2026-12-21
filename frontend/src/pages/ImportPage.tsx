import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Account } from "../types";

interface ImportPreview {
  filename: string;
  columns: string[];
  rows: Record<string, string>[];
}

export function ImportPage() {
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState("");

  useEffect(() => {
    api.get("/accounts").then((res) => {
      setAccounts(res.data);
      if (res.data.length > 0) setAccountId(res.data[0].id.toString());
    });
  }, []);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    setSuccessMsg("");
    setPreview(null);
    setSelectedFile(file);
    setLoading(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await api.post("/imports/preview", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setPreview(response.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao ler o arquivo.");
      setSelectedFile(null);
    } finally {
      setTimeout(() => {
        setLoading(false);
      }, 500);
      e.target.value = "";
    }
  }

  async function handleConfirm() {
    if (!selectedFile || !accountId) return;
    setImporting(true);
    setError("");
    setSuccessMsg("");

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("account_id", accountId);

    try {
      const response = await api.post("/imports/confirm", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setSuccessMsg(response.data.message);
      setPreview(null);
      setSelectedFile(null);
    } catch (err: any) {
      setError(err.response?.data?.detail || "Erro ao importar os dados.");
    } finally {
      setTimeout(() => {
        setImporting(false);
      }, 500);
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-4 md:space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-semibold text-gray-900">
          Importar Extrato
        </h1>
        <p className="text-xs md:text-sm text-gray-500 mt-1">
          Envie um arquivo .csv ou .xlsx exportado do seu banco para importar as
          movimentações automaticamente.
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

      {/* Área de upload — padding menor no mobile */}
      <div className="bg-white p-5 md:p-8 rounded-xl border-2 border-dashed border-gray-300 text-center hover:bg-gray-50 transition-colors relative">
        <input
          type="file"
          accept=".csv, .xlsx, .xls"
          onChange={handleFileUpload}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          disabled={loading || importing}
        />
        <div className="space-y-2 pointer-events-none">
          <div className="text-green-600 font-medium text-base md:text-lg">
            {loading
              ? "Lendo arquivo..."
              : "Clique aqui para selecionar o arquivo"}
          </div>
          <p className="text-xs md:text-sm text-gray-500">
            Formatos aceitos: .csv, .xlsx (Excel)
          </p>
        </div>
      </div>

      {/* Pré-visualização */}
      {preview && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="bg-green-50 border-b border-green-200 p-3 md:p-4 flex flex-col md:flex-row justify-between md:items-center gap-3">
            <div>
              <h2 className="font-semibold text-green-800 text-sm md:text-base">
                Arquivo Lido: {preview.filename}
              </h2>
              <p className="text-xs md:text-sm text-green-700">
                Mostrando as primeiras linhas. Escolha a conta e confirme.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 md:items-center">
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="border border-green-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-green-500 w-full sm:w-auto"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>

              <button
                onClick={handleConfirm}
                disabled={importing}
                className="bg-green-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-green-700 disabled:opacity-50 transition-colors whitespace-nowrap w-full sm:w-auto"
              >
                {importing ? "Salvando..." : "Confirmar Importação"}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-100 text-gray-600 border-b border-gray-200">
                <tr>
                  {preview.columns.map((col, idx) => (
                    <th
                      key={idx}
                      className="px-3 md:px-4 py-2 md:py-3 font-medium whitespace-nowrap"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {preview.rows.map((row, rowIndex) => (
                  <tr key={rowIndex} className="hover:bg-gray-50">
                    {preview.columns.map((col, colIndex) => (
                      <td
                        key={colIndex}
                        className="px-3 md:px-4 py-2 md:py-3 text-gray-800 whitespace-nowrap"
                      >
                        {row[col] || "-"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}