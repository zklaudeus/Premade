export function formatCLP(amount: number): string {
  if (amount === 0) return "$0";
  return `$${amount.toLocaleString("es-CL")}`;
}
