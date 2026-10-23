export type KitchenView = 'overview' | 'orders' | 'history' | 'email' | 'settings'
export const kitchenViews: { id: KitchenView; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: '◫' },
  { id: 'orders', label: 'Live orders', icon: '▤' },
  { id: 'history', label: 'Order history', icon: '◷' },
  { id: 'email', label: 'Customer emails', icon: '✉' },
  { id: 'settings', label: 'Kitchen settings', icon: '⚙' },
]
