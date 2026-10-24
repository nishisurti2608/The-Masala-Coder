import {useId,useRef,useState} from 'react'

type Change = {id:string;minutes:number;expectedReadyAt:string;requestId:string}
export function OrderPickupTime({ id, readyAt, disabled, onSave }: {id:string;readyAt:string;disabled:boolean;onSave:(change:Change)=>Promise<boolean>}) {
  const labelId=useId()
  const pending=useRef<Change|null>(null)
  const [remaining]=useState(()=>Math.max(15,Math.min(120,Math.ceil((Date.parse(readyAt)-Date.now())/300000)*5)))
  return <form className="order-pickup-editor" aria-label="Change this order pickup time" onSubmit={async event=>{
    event.preventDefault()
    const minutes=Number(new FormData(event.currentTarget).get('minutes'))
    if (!pending.current || pending.current.minutes !== minutes) pending.current={id,minutes,expectedReadyAt:readyAt,requestId:crypto.randomUUID()}
    if (await onSave(pending.current)) pending.current=null
  }}>
    <label htmlFor={labelId}>This order: ready in (minutes)</label>
    <div><input id={labelId} type="number" name="minutes" min={15} max={120} step={5} defaultValue={remaining} required disabled={disabled}/><button type="submit" className="kitchen-secondary" disabled={disabled}>Update this order</button></div>
    <small>From now · updates only this customer’s pickup estimate.</small>
  </form>
}
