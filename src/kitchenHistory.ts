export function kitchenTime(value: string | null | undefined): string {
  if (!value) return 'Not recorded'
  // SQLite CURRENT_TIMESTAMP has no suffix but is UTC, just like explicit ISO writes.
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? value.replace(' ', 'T') + 'Z' : value
  const date = new Date(normalized)
  if (!Number.isFinite(date.getTime())) return 'Not recorded'
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short' }).format(date)
}
export const kitchenLabel = (value: string | null) => value ? value.replaceAll('_', ' ') : 'No kitchen ticket'
export const cad = (value: number) => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(value / 100)
