export function KitchenPickupControls({ minutes, disabled, onSave }: { minutes: number; disabled: boolean; onSave: (minutes: number) => void }) {
  return <section className="kitchen-pickup-controls" aria-labelledby="pickup-controls-title">
    <div><h2 id="pickup-controls-title">Kitchen-wide pickup time</h2><p>Change the wait when the kitchen is busy. Default: 30 minutes.</p></div>
    <form onSubmit={event => { event.preventDefault(); onSave(Number(new FormData(event.currentTarget).get('minutes'))) }}>
      <label>Ready in (minutes)<input key={minutes} type="number" name="minutes" min={15} max={120} step={5} defaultValue={minutes} required disabled={disabled} /></label>
      <button className="button-primary" type="submit" disabled={disabled}>Update all waiting orders</button>
    </form>
    <p className="kitchen-sound-note">Applies to all paid ASAP orders still waiting or preparing: ready in this many minutes from now. New orders use this time after payment verification. Customer trackers update automatically. Ready and picked-up orders stay unchanged.</p>
  </section>
}
