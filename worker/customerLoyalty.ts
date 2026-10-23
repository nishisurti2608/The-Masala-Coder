// Owner-approved extension: six distinct paid orders under the same checkout email.
// SQL adapter used during the Atlas migration; count from saved orders, never payment attempts.
export const loyaltyProjection = `(SELECT COUNT(*) FROM orders loyal
  WHERE loyal.is_test = o.is_test AND loyal.payment_state = 'paid'
  AND lower(trim(loyal.customer_email)) = lower(trim(o.customer_email))
  AND trim(o.customer_email) != '') AS customer_paid_order_count`

export function withCustomerLoyalty(row: Record<string, unknown>): Record<string, unknown> {
  const count = row.customer_paid_order_count
  if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) throw new Error('Customer order count unavailable')
  return { ...row, is_loyal_customer: count > 5 }
}
