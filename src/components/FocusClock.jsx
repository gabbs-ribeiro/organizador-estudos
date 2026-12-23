import { focusProgress } from '../lib/momentum'
import { fmtMin, fmtDur } from '../lib/util'

// A spectral eye: a thin silver silhouette, a dark iris and a tapered closed lid.
export function EyeIcon({off=false,size=58}){
  return <svg className={'focus-eye'+(off?' is-closed':'')} width={size} height={size*0.74} viewBox="0 0 64 47" fill="none" aria-hidden="true">
    <g className="focus-eye-open">
      <g className="focus-eye-blink">
        <path d="M4 23.5C13 13.5 23 10 32 10s19 3.5 28 13.5C51 33.5 41 37 32 37S13 33.5 4 23.5Z" fill="#141516"/>
        <path d="M4 23.5C13 13.5 23 10 32 10s19 3.5 28 13.5" stroke="#c1c5c8" strokeWidth="1.7" strokeLinecap="round"/>
        <path d="M4 23.5C13 33.5 23 37 32 37s19-3.5 28-13.5" stroke="#63686d" strokeWidth="1.15" strokeLinecap="round"/>
        <g className="focus-eye-iris">
          <circle cx="32" cy="23.5" r="10.4" fill="#24282b" stroke="#555c61" strokeWidth=".75"/>
          <circle className="focus-eye-halo" cx="32" cy="23.5" r="7.4" stroke="#d4d8da" strokeWidth="1.6"/>
          <path d="M32 16.1Q39.4 23.5 32 30.9 24.6 23.5 32 16.1Z" fill="#080909"/>
          <path d="M32 18v11" stroke="#747b80" strokeOpacity=".55" strokeWidth=".7" strokeLinecap="round"/>
        </g>
      </g>
    </g>
    <g className="focus-eye-closed">
      <path d="M4 22.8Q32 32 60 22.8Q32 36 4 22.8Z" fill="#b8bfc3"/>
      <path d="M6 23.2Q32 32.4 58 23.2" stroke="#c8cdd0" strokeWidth=".7" strokeLinecap="round" opacity=".65"/>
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
