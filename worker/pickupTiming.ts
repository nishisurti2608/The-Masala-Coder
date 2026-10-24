export function validPrepMinutes(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 15 && value <= 120 && value % 5 === 0
}
export function prepMinutes(settings: Record<string, unknown>): number {
  if (settings.asap_prep_minutes === undefined) return 30
  if (!validPrepMinutes(settings.asap_prep_minutes)) throw new Error('Invalid pickup timing settings')
  return settings.asap_prep_minutes
}
export function pickupReadyAt(minutes: number, now: Date): string {
  if (!validPrepMinutes(minutes)) throw new Error('Invalid pickup time')
  return new Date(now.getTime() + minutes * 60000).toISOString()
}
