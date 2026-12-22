import { useCallback, useEffect, useState } from 'react'
import { progressPercent } from '../lib/momentum'

const paths = {
  time: <><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></>,
  check: <><rect x="4" y="4" width="16" height="16" rx="5"/><path d="m8 12 3 3 5-6"/></>,
  review: <><path d="M5 10a7 7 0 0 1 12-4l2 2M19 4v4h-4M19 14a7 7 0 0 1-12 4l-2-2M5 20v-4h4"/><path d="M12 9v3l2 1"/></>,
  route: <><circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h9a4 4 0 0 1 0 8H8a3 3 0 0 0 0 6h9"/></>,
  spark: <><path d="m12 3 2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3L12 3Z"/><path d="M19 3v4m-2-2h4"/></>,
}

export function MetricIcon({name}){
  return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

export function Meter({value,target,label,tone='green'}){
  const pct=progressPercent(value,target)
  return <div className={'momentum-meter tone-'+tone} role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-valuetext={pct+'%'}><i style={{width:pct+'%'}}/></div>
}

// Announce only successful user actions, not on mount or when revisiting a page.
export function useAchievement(){
  const [toast,setToast]=useState(null)
  const celebrate=useCallback((title,detail='',tone='green')=>setToast({title,detail,tone,stamp:Date.now()}),[])
  const dismiss=useCallback(()=>setToast(null),[])
  useEffect(()=>{if(!toast)return;const timer=setTimeout(dismiss,5500);return()=>clearTimeout(timer)},[toast,dismiss])
  return {toast,celebrate,dismiss}
}
export function Achievement({toast,dismiss}){
  return <div className="achievement-region" role="status" aria-live="polite" aria-atomic="true">{toast&&<div key={toast.stamp} className={'achievement tone-'+toast.tone}>
    <span className="metric-icon"><MetricIcon name="check"/></span><div><strong>{toast.title}</strong>{toast.detail&&<small>{toast.detail}</small>}</div><button className="achievement-close" type="button" aria-label="Dispensar mensagem" onClick={dismiss}>×</button>
  </div>}</div>
}
