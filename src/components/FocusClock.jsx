import { focusProgress } from '../lib/momentum'
import { fmtMin, fmtDur } from '../lib/util'

export function EyeIcon({off=false,size=22}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {off?<><path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7M6.3 6.7C3.5 8.6 2 12 2 12s3.6 7 10 7c1.6 0 3-.4 4.3-1.1M10 5.2c.6-.1 1.3-.2 2-.2 6.4 0 10 7 10 7s-1 2-2.7 3.8"/></>:<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>}
  </svg>
}

export function FocusToggle({active,onToggle}){
  return <button type="button" className={'focus-toggle'+(active?' active':'')} onClick={onToggle}
    aria-label={active?'Sair do modo foco':'Entrar no modo foco'} aria-pressed={active} title={active?'Sair do modo foco (Esc)':'Entrar no modo foco'}>
    <EyeIcon off={active}/><span className="focus-toggle-tooltip" aria-hidden="true">{active?'Sair do modo foco · Esc':'Modo foco'}</span>
  </button>
}

export default function FocusClock({elapsed,pausedSeconds,plannedMinutes,running,paused}){
  const {percent,remaining,reached,hasTarget}=focusProgress(elapsed,plannedMinutes)
  const time=[Math.floor(elapsed/3600),Math.floor(elapsed/60)%60,elapsed%60].map(n=>String(n).padStart(2,'0')).join(':')
  return <div className={'focus-clock focus-clock--dial'+(running?' running':paused?' paused':' ready')}>
    <div className="focus-dial" style={{'--focus-progress':percent+'%'}}>
      <div className="focus-dial-track" role={hasTarget?'progressbar':undefined} aria-label={hasTarget?'Progresso em relação ao tempo planejado':undefined} aria-valuemin={hasTarget?0:undefined} aria-valuemax={hasTarget?100:undefined} aria-valuenow={hasTarget?Math.round(percent):undefined} aria-hidden={hasTarget?undefined:true}/>
      <div className="focus-dial-core">
        <span className="focus-clock-label"><i className={running?'running':paused?'paused':''}/>{running?'Em atividade':paused?'Em pausa':'Pronto para iniciar'}</span>
        <span className="focus-digits" role="timer" aria-label="Tempo em atividade">{time}</span>
        <span className="focus-dial-target">{hasTarget?fmtMin(plannedMinutes)+' planejados':'Sem duração planejada'}</span>
      </div>
    </div>
    <div className="focus-clock-details">
      <div><span>Tempo previsto restante</span><strong>{hasTarget?reached?'Tempo atingido':fmtDur(remaining):'—'}</strong></div>
      <div><span>Tempo em pausa</span><strong>{fmtDur(pausedSeconds)}</strong></div>
    </div>
  </div>
}
