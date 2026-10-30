import { menuPhoto } from './menuPresentation'
import { previewLineCents } from './previewCart'

type CartItem = { id: string; name: string; price: number; image?: string }

export function CartLine({ item, quantity, instructions, swaminarayan, orderingEnabled, onAdd, onRemove }: {
  instructions?: string; swaminarayan?: boolean; item: CartItem; quantity: number; orderingEnabled: boolean
  onAdd: (id: string) => void; onRemove: (id: string) => void
}) {
  return <div className="cart-line">
    <img className="cart-item-photo" src={menuPhoto(item)} alt={item.name} width="64" height="64" />
    <div className="cart-line-details"><span>{item.name}</span>{swaminarayan && <span className="swaminarayan-badge">Swaminarayan</span>}{instructions && <p className="cart-instructions">Instructions: {instructions}</p>}
      <div className="quantity-controls" role="group" aria-label={`Quantity for ${item.name}`}>
        <button className="quantity-button" onClick={() => onRemove(item.id)} type="button" aria-label={`Remove one ${item.name}`}>−</button>
        <b aria-live="polite" aria-atomic="true"><span className="sr-only">Quantity: </span>{quantity}</b>
        <button className="quantity-button" disabled={!orderingEnabled} onClick={() => onAdd(item.id)} type="button" aria-label={item.id === 'pop' ? 'Choose another Pop flavour' : `Add one ${item.name}`} title={item.id === 'pop' ? 'Choose a flavour for each additional Pop' : undefined}>+</button>
      </div>
      {item.id === 'pop' && <button className="cart-flavour-button" type="button" disabled={!orderingEnabled} onClick={() => onAdd(item.id)}>Add another flavour</button>}
    </div>
    <b>${(previewLineCents(item.price, quantity) / 100).toFixed(2)}</b>
  </div>
}
