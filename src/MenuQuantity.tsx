export function MenuQuantity({ name, quantity, enabled, closed, onAdd, onRemove }: {
  name: string; quantity: number; enabled: boolean; closed: boolean; onAdd: () => void; onRemove: () => void
}) {
  return quantity > 0 ? <div className="menu-quantity" role="group" aria-label={`Quantity for ${name}`}>
    <button type="button" onClick={onRemove} aria-label={`Remove one ${name}`}>−</button>
    <span aria-live="polite"><b>{quantity}</b> in cart</span>
    <button type="button" disabled={!enabled} onClick={onAdd} aria-label={`Add one ${name}`}>+</button>
  </div> : <button className="add-button" type="button" disabled={!enabled} onClick={onAdd}><span>+</span> {closed ? 'Kitchen is closed' : 'Add to cart'}</button>
}
