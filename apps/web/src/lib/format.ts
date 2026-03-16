export function formatCLP(amount: number): string {
  if (amount === 0) return "$0";
  return `$${amount.toLocaleString("es-CL")}`;
}

/** Convert "YYYY-MM-DD" → "DD/MM/YYYY" */
export function formatDateCL(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

const SHORT_MONTHS = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

/** Convert "YYYY-MM-DD" → "Mar 26, 2026" (short month + day + year) */
export function formatDateLong(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const month = Number.parseInt(parts[1] as string, 10);
  const day = Number.parseInt(parts[2] as string, 10);
  const year = parts[0];
  if (month < 1 || month > 12 || Number.isNaN(day)) return iso;
  return `${SHORT_MONTHS[month - 1]} ${day}, ${year}`;
}

/** Convert "YYYY-MM-DD" → "Feb 19" (short month + day) */
export function formatDateShort(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const month = Number.parseInt(parts[1] as string, 10);
  const day = Number.parseInt(parts[2] as string, 10);
  if (month < 1 || month > 12 || Number.isNaN(day)) return iso;
  return `${SHORT_MONTHS[month - 1]} ${day}`;
}
