import {useEffect,useState} from 'react'
import {isPickupReadiness} from './pickupOrderingState'
import type {PickupReadiness} from './pickupOrderingState'

export function usePickupAvailability(enabled=true) {
  const [status,setStatus]=useState<PickupReadiness|null>(null)
  useEffect(()=>{
    if(!enabled)return
    const controller=new AbortController()
    let timer:ReturnType<typeof setTimeout>
    const check=async()=>{
      try {
        const response=await fetch('/api/test/readiness',{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])})
        const data=await response.json()
        if(!response.ok || !isPickupReadiness(data))throw new Error('Unavailable')
        if(!controller.signal.aborted)setStatus(data)
      }catch {if(!controller.signal.aborted)setStatus(null)}
      if(!controller.signal.aborted)timer=setTimeout(()=>void check(),5000)
    }
    void check()
    return()=>{controller.abort();clearTimeout(timer)}
  },[enabled])
  return enabled?status:null
}
