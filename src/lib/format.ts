/**
 * Formats an integer amount in FCFA with dot thousand separators (e.g. 5.000 FCFA, 1.000.000 FCFA).
 */
export function formatFCFA(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')} FCFA`;
}
