/** Money formatting shared by the brief and the email. */

export function formatMoney(amount: number, currency: string): string {
  const formatted = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount);
  return `${currency} ${formatted}`;
}

/** Position as "#7", or "not in the top 20" for a missing rank. */
export function formatPosition(position: number | null): string {
  return position === null ? 'not in the top 20' : `#${position}`;
}
