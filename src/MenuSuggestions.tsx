import { useEffect, useRef, useState } from 'react'
import type { ItemPreferences } from './menuChoices.ts'
import { itemChoices, allowsSwaminarayan } from './menuChoices.ts'
import { menuAddonGroups, toggleAddon } from './menuAddons.ts'
import type { AddonSelection } from './menuAddons.ts'
import { menuPhoto } from './menuPresentation'

type Item = { id: string; name: string; price: number; category?: string }
type Common = { enabled: boolean; onClose: () => void }
export function ChoiceDialog({ item, items, enabled, onConfirm, onClose }: Common & { item: Item; items: readonly Item[]; onConfirm: (choice: string | undefined, addons: AddonSelection[], preferences: ItemPreferences) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [choice, setChoice] = useState('')
  const [instructions, setInstructions] = useState('')
  const [swaminarayan, setSwaminarayan] = useState(false)
  const choices = itemChoices(item.id)
  const [selected, setSelected] = useState<string[]>([])
  const groups = menuAddonGroups(item, items)
  const additions = groups.flatMap(group => group.options.filter(option => selected.includes(option.key)))
  const totalCents = Math.round(item.price * 100) + additions.reduce((sum, option) => sum + Math.round(option.price * 100), 0)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="suggestion-dialog" onCancel={onClose} onClose={onClose} aria-labelledby="choice-title">
    <button type="button" className="close-button" onClick={onClose} aria-label="Close choices">×</button>
    <h2 id="choice-title">{item.name}</h2>
    <img className="suggestion-photo" src={menuPhoto(item)} alt={item.name} />
    {choices.length > 0 && <fieldset className="spice-options"><legend>{item.id === 'pop' ? 'Choose your pop' : 'Choose your spice level'}</legend>
      {choices.map(value => <label className="choice-option" key={value}><input type="radio" name="item-choice" value={value} checked={choice === value} onChange={() => setChoice(value)} />{value}</label>)}
    </fieldset>}
    {allowsSwaminarayan(item.id) && <fieldset className="dietary-options"><legend>Swaminarayan available</legend><label><input type="checkbox" checked={swaminarayan} onChange={event => setSwaminarayan(event.target.checked)} /><span>Prepare Swaminarayan</span></label></fieldset>}
    {groups.map(group => <fieldset className="customization-group" key={group.title}>
      <legend>{group.title}</legend><p><span>(Optional)</span> · Select up to {group.limit}</p>
      {group.options.map(option => <label className="customization-option" key={option.key}>
        <input type="checkbox" checked={selected.includes(option.key)} disabled={!enabled || (!selected.includes(option.key) && group.options.filter(entry => selected.includes(entry.key)).length >= group.limit)} onChange={() => setSelected(current => toggleAddon(current, option.key, group))} />
        <span>{option.name}<small>+${option.price.toFixed(2)}</small></span>
      </label>)}
    </fieldset>)}
    <label className="special-instructions"><span>Special instructions <small>(optional)</small></span><textarea maxLength={300} rows={3} value={instructions} onChange={event => setInstructions(event.target.value)} placeholder="Tell the kitchen how you’d like this item prepared" /><small>{instructions.length}/300 · Applies to this item</small></label>
    {groups.length > 0 && <p className="customization-note">Food extras use your selected spice level when available. Prices are before tax; extras and drinks are added as separate cart items.</p>}
    <div className="customization-total"><button className="button-primary" disabled={(choices.length > 0 && !choice) || !enabled} type="button" onClick={() => onConfirm(choice || undefined, additions.map(({ id, choice: option }) => ({ id, ...(option ? { choice: option } : {}) })), { swaminarayan, instructions })}>Add to cart · ${(totalCents / 100).toFixed(2)}</button></div>
  </dialog>
}
export function SuggestionsDialog({ item, items, enabled, onClose, onUpgrade, onAdd }: Common & {
  item: Item; items: readonly Item[]; onUpgrade: (id: string) => void; onAdd: (id: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  const pairId = item.id === 'vada-pav-one' ? 'vada-pav-two' : item.id === 'dabeli-one' ? 'dabeli-two' : undefined
  const upgrade = items.find(entry => entry.id === (pairId ?? (item.id === 'pav-bhaji' ? 'pav-bhaji-tava-pulao' : '')))
  const pulao = items.find(entry => entry.id === 'tava-pulao')
  const savings = upgrade ? Math.round((pairId ? 2 * item.price - upgrade.price : item.price + (pulao?.price ?? 0) - upgrade.price) * 100) : 0
  const showSides = ['pav-bhaji', 'tava-pulao', 'pav-bhaji-tava-pulao'].includes(item.id)
  return <dialog ref={dialog} className="suggestion-dialog" onCancel={onClose} onClose={onClose} aria-labelledby="suggestions-title">
    <button type="button" className="close-button" onClick={onClose} aria-label="Close suggestions">×</button>
    <p className="eyebrow">ADDED TO YOUR CART</p><h2 id="suggestions-title">{item.name}</h2>
    {upgrade && <section className="upgrade-offer"><img className="suggestion-photo" src={menuPhoto(upgrade)} alt={upgrade.name} />
      <h3>{pairId ? 'Make it 2 pieces' : 'Make it a Pav Bhaji + Pulao combo'}</h3>
      <p>{pairId ? `Two pieces for $${upgrade.price.toFixed(2)} — save $${(savings / 100).toFixed(2)} compared with two singles.` : `Pav Bhaji + Tava Pulao for $${upgrade.price.toFixed(2)} — save $${(savings / 100).toFixed(2)} compared with ordering separately.`}</p>
      <button className="button-primary" type="button" disabled={!enabled} onClick={() => onUpgrade(upgrade.id)}>Upgrade for +${(upgrade.price - item.price).toFixed(2)}</button>
      <small>Replaces the one you just added. Drinks and extras are priced separately.</small>
    </section>}
    {showSides && <><h3>Complete your meal</h3><div className="suggestion-addons">{['garlic-chutney', 'pop', 'thums-up', 'tea', 'water'].map(id => items.find(entry => entry.id === id)).filter((entry): entry is Item => !!entry).map(entry => <button disabled={!enabled} type="button" key={entry.id} onClick={() => onAdd(entry.id)}><img src={menuPhoto(entry)} alt="" /><span>{entry.id === 'tea' ? 'Chai' : entry.name}<b>${entry.price.toFixed(2)}</b></span><span aria-hidden="true">+</span></button>)}</div></>}
    <button className="checkout-back" type="button" onClick={onClose}>Continue browsing</button>
  </dialog>
}
