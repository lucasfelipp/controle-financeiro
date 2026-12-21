import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Account } from "../types";

export function ReportsPage() {
  const currentDate = new Date();
  const [month, setMonth] = useState(
    (currentDate.getMonth() + 1).toString().padStart(2, "0")
  );
  const [year, setYear] = useState(currentDate.getFullYear().toString());
  const [accountId, setAccountId] = useState("");
  const [accounts, setAccounts] = useState<Account[]>([]);

  const [loadingExcel, setLoadingExcel] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    api.get("/accounts").then((res) => setAccounts(res.data)).catch(() => {});
  }, []);

  async function downloadFile(format: "excel" | "pdf") {
    if (format === "excel") setLoadingExcel(true);
    else setLoadingPdf(true);
    setMessage("");

    try {
      const url = `/reports/${format}?month=${month}&year=${year}${
        accountId ? `&account_id=${accountId}` : ""
      }`;
      const response = await api.get(url, { responseType: "blob" });

      const blob = new Blob([response.data]);
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;

      const extension = format === "excel" ? "xlsx" : "pdf";
      link.setAttribute("download", `relatorio_${month}_${year}.${extension}`);

      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      setMessage(`Relatório em ${format.toUpperCase()} gerado com sucesso!`);
    } catch (err) {
      setMessage(`Erro ao gerar o relatório em ${format.toUpperCase()}.`);
    } finally {
      setTimeout(() => {
        setLoadingExcel(false);
        setLoadingPdf(false);
      }, 500);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4 md:space-y-8">
      <h1 className="text-xl md:text-2xl font-semibold text-gray-900">
        Relatórios Financeiros
      </h1>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4 md:p-8 text-center space-y-4 md:space-y-6">
        <div>
          <h2 className="text-base md:text-lg font-bold text-gray-800 mb-2">
            Exportar Movimentações
          </h2>
          <p className="text-xs md:text-sm text-gray-500">
            Selecione o período e a conta desejada.
          </p>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap justify-center items-end gap-3 md:gap-4">
          <div className="text-left flex-1 sm:flex-none min-w-[140px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Mês
            </label>
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 md:px-4 py-2 focus:ring-2 focus:ring-green-500 bg-white"
            >
              <option value="01">Janeiro</option>
              <option value="02">Fevereiro</option>
              <option value="03">Março</option>
              <option value="04">Abril</option>
              <option value="05">Maio</option>
              <option value="06">Junho</option>
              <option value="07">Julho</option>
              <option value="08">Agosto</option>
              <option value="09">Setembro</option>
              <option value="10">Outubro</option>
              <option value="11">Novembro</option>
              <option value="12">Dezembro</option>
            </select>
          </div>
          <div className="text-left flex-1 sm:flex-none min-w-[100px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Ano
            </label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 md:px-4 py-2 focus:ring-2 focus:ring-green-500"
            />
          </div>
          <div className="text-left flex-1 sm:flex-none min-w-[160px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Conta
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 md:px-4 py-2 focus:ring-2 focus:ring-green-500 bg-white"
            >
              <option value="">Todas as Contas</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Botões — empilham no mobile */}
        <div className="flex flex-col sm:flex-row justify-center gap-3 md:gap-4 pt-4 border-t border-gray-100">
          <button
            onClick={() => downloadFile("excel")}
            disabled={loadingExcel || loadingPdf}
            className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 w-full sm:w-auto sm:min-w-[200px]"
          >
            {loadingExcel ? "Gerando..." : "Baixar Planilha (Excel)"}
          </button>

          <button
            onClick={() => downloadFile("pdf")}
            disabled={loadingPdf || loadingExcel}
            className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 w-full sm:w-auto sm:min-w-[200px]"
          >
            {loadingPdf ? "Gerando..." : "Baixar Documento (PDF)"}
          </button>
        </div>

        {message && (
          <div
            className={`text-sm font-medium ${
              message.includes("Erro") ? "text-red-600" : "text-green-700"
            }`}
          >
            {message}
          </div>
        )}
      </div>
    </div>
  );
}