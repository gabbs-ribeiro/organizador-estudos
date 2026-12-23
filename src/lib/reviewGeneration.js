import { useCallback, useEffect, useState } from 'react'
import { reviewGeneration } from '../services/api'
export const jobLabel = (job,demo=false) => {
  if(!job)return ''
  return ({pending:'Na fila',processing:'Gerando…',retry:'Nova tentativa agendada',completed:demo?'Simulação concluída':job.generated_count?job.generated_count+' nova(s) pergunta(s)':'Sem novas perguntas',skipped:'Sem conteúdo suficiente / atualizado',failed:'Geração não concluída'})[job.status]||job.status
}
export const jobActive=job=>['pending','processing','retry'].includes(job?.status)
export function useReviewGeneration(active=true){
  const [state,setState]=useState(null),[error,setError]=useState('')
  const refresh=useCallback(async()=>{try{const s=await reviewGeneration.state();setState(s);setError('');return s}catch(e){setError(e.message);return null}},[])
  // Poll only while the page is visible. The real worker does not depend on the browser.
  useEffect(()=>{
    if(!active)return
    let alive=true,timer
    const run=async()=>{
      let delay=30000
      try{
        const s=await reviewGeneration.state();if(!alive)return
        setState(s);setError('')
        if(!s.available)return
        delay=s.jobs.some(jobActive)?5000:15000
      }catch(e){if(alive)setError(e.message)}
      if(alive)timer=setTimeout(run,delay)
    }
    run();return()=>{alive=false;clearTimeout(timer)}
  },[active])
  return {state,error,refresh}
}
