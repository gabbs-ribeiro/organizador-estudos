import { focusProgress } from '../lib/momentum'
import { fmtMin, fmtDur } from '../lib/util'

// An expressive, borderless eye: the eyelids close rather than switching to a slash.
export function EyeIcon({off=false,size=58}){
  return <svg className={'focus-eye'+(off?' is-closed':'')} width={size} height={size*0.74} viewBox="0 0 64 47" fill="none" aria-hidden="true">
    <g className="focus-eye-open">
      <g className="focus-eye-blink">
        <path d="M3 24C10 12 20 7 32 7c12 0 22 5 29 17-7 11-17 17-29 17S10 35 3 24Z" fill="#d4d7d9"/>
        <path d="M3 24C10 12 20 7 32 7c12 0 22 5 29 17-7 8-17 13-29 13S10 32 3 24Z" fill="#f3f4f2"/>
        <g className="focus-eye-iris">
          <circle cx="32" cy="24" r="13" fill="#4b6c82"/>
          <circle cx="32" cy="24" r="11" fill="#86a4b4"/>
          <circle cx="32" cy="24" r="8.1" fill="#15232c"/>
          <circle cx="35.8" cy="19.7" r="3.6" fill="#fff"/>
          <circle cx="27.7" cy="28" r="1.5" fill="#c4d6df"/>
        </g>
        <path d="M4 23.5C11 13 21 7 32 7c11 0 21 6 28 16.5" stroke="#fff" strokeOpacity=".75" strokeWidth="1.5" strokeLinecap="round"/>
      </g>
    </g>
    <g className="focus-eye-closed" stroke="#e3e6e5" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 20Q32 41 57 20"/>
      <path d="m14 25-5 7m15-2-2 8m18-8 2 8m8-13 5 7" strokeWidth="2.5"/>
    </g>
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
