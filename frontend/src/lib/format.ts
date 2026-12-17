export function formatBRL(value: string | number): string {
  const n = typeof value === "string" ? parseFloat(value) : value;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(isNaN(n) ? 0 : n);
}

/**
 * Formata uma data ISO (YYYY-MM-DD ou YYYY-MM-DDTHH:MM:SS) para DD/MM/YYYY
 * SEM sofrer conversão de fuso horário (evita o bug de voltar 1 dia).
 */
export function formatDateBR(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const onlyDate = dateStr.split("T")[0];
  const parts = onlyDate.split("-");
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

/**
 * Retorna a data de HOJE no formato YYYY-MM-DD usando o fuso local
 * (evita o bug de virar o dia seguinte depois das 21h em Brasília).
 */
export function todayISO(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Retorna o mês atual no formato YYYY-MM usando o fuso local.
 */
export function currentMonthISO(): string {
  return todayISO().slice(0, 7);
}