export type PickupReadiness = {testMode:true;orderingPaused:boolean;kitchenConnected:boolean;acceptingAsap:boolean;stripeConfigured:boolean;prepMinutes:number}
export function isPickupReadiness(value:unknown):value is PickupReadiness {
  if(!value || typeof value!=='object')return false
  const data=value as Record<string,unknown>
  return data.testMode===true && ['orderingPaused','kitchenConnected','acceptingAsap','stripeConfigured'].every(key=>typeof data[key]==='boolean') && typeof data.prepMinutes==='number' && Number.isInteger(data.prepMinutes) && data.prepMinutes>=15 && data.prepMinutes<=120 && data.prepMinutes%5===0
}
export function kitchenClosed(status:PickupReadiness|null):boolean {
  return !!status && (status.orderingPaused || !status.kitchenConnected || !status.acceptingAsap)
}
export function canStartPickup(status:PickupReadiness|null):boolean {
  return !!status && !kitchenClosed(status) && status.stripeConfigured
}
export function pickupAvailabilityText(status:PickupReadiness|null):string {
  return kitchenClosed(status) ? 'Kitchen is closed' : !canStartPickup(status) ? 'Pickup ordering temporarily unavailable' : `ASAP · about ${status!.prepMinutes} mins`
}
