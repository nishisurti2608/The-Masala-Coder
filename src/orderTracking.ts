export type OrderStatus = { ready_time_updated_at?: string | null; verified: boolean; order_number: string; payment_state: string; kitchen_status: string | null; requested_ready_at: string | null }
export function trackingStage(status: OrderStatus | null): number {
  if (!status?.verified || status.payment_state !== 'paid') return -1
  return status.kitchen_status === 'picked_up' ? 3 : status.kitchen_status === 'ready' ? 2 : status.kitchen_status === 'preparing' ? 1 : status.kitchen_status === 'new' ? 0 : -1
}
