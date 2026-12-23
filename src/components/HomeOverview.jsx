import { useId } from 'react'
import { MetricIcon, Meter } from './Momentum'
import { fmtMin } from '../lib/util'
import { progressPercent, hourglassProgress } from '../lib/momentum'
import '../pages/home-overview.css'

function PhaseTrack({position}){
  const step=88, start=18, end=start+step*position.phases.length
  const point=i=>({x:start+step*i,y:i%2?20:58})
  const segments=position.phases.map((p,i)=>{
    const from=point(i), to=point(i+1), mid=(from.x+to.x)/2
    return {...p,to,d:`M ${from.x} ${from.y} C ${mid} ${from.y}, ${mid} ${to.y}, ${to.x} ${to.y}`,
      current:p.id===position.phase?.id, completed:p.validated===p.total}
  })
  return <div className="home-phase-track" aria-label="Caminho de progresso das fases do roadmap">
    <svg className="home-phase-route" viewBox={`0 0 ${end+18} 78`} role="img" aria-label={segments.map(p=>`${p.title}: ${p.validated} de ${p.total}${p.current?' (fase atual)':''}`).join('; ')}>
      {segments.map(p=><path key={p.id} className="home-route-base" d={p.d}/>)}
      {segments.filter(p=>p.percent>0).map(p=><path key={p.id} className="home-route-fill" d={p.d} pathLength="100" strokeDasharray={`${p.percent} 100`}/>)}
      <circle className="home-route-start" cx={point(0).x} cy={point(0).y} r="3.5"/>
      {segments.filter(p=>p.current).map(p=><path key={p.id} className="home-route-head" d={p.d} pathLength="100" strokeDasharray=".1 100" strokeDashoffset={-p.percent}/>)}
      {segments.map(p=><g key={p.id} className={`home-route-node${p.current?' current':''}${p.completed?' completed':''}`} transform={`translate(${p.to.x} ${p.to.y})`}>
        <title>{p.title} · {p.validated}/{p.total} habilidades{p.current?' · fase atual':''}</title>
        <circle className="home-route-halo" r="13"/>
        <circle className="home-route-disc" r="9"/>
        {p.completed?<path className="home-route-check" d="M -3.5 0 L -1 2.6 L 4 -2.8"/>:<text textAnchor="middle" dominantBaseline="central">{p.index}</text>}
      </g>)}
    </svg>
  </div>
}

const GLASS = 'M24 18 H126 C126 62 111 82 80 108 Q76 112 80 116 C111 142 126 162 126 206 H24 C24 162 39 142 70 116 Q74 112 70 108 C39 82 24 62 24 18 Z'

function StudyHourglass({progress}){
  const id=useId(), clip=id+'-glass', shade=id+'-glass-shade', upper=id+'-upper', lower=id+'-lower', grains=id+'-grains'
  const {hasTarget,percent,upper:topLevel,lower:bottomLevel,ratio}=progress
  const topHeight=94*topLevel, bottomHeight=94*bottomLevel
  return <div className={'home-hourglass'+(hasTarget?'':' no-target')}>
    <svg className="home-hourglass-visual" viewBox="0 0 150 224"
      role={hasTarget?'progressbar':'img'}
      aria-label={hasTarget?'Tempo registrado nas atividades frente ao previsto':'Ampulheta sem duração planejada'}
      aria-valuemin={hasTarget?0:undefined} aria-valuemax={hasTarget?100:undefined} aria-valuenow={hasTarget?percent:undefined}
      aria-valuetext={hasTarget?percent+'% do previsto':undefined}>
      <defs>
        <clipPath id={clip}><path d={GLASS}/></clipPath>
        <linearGradient id={shade} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#353539" stopOpacity=".58"/><stop offset="1" stopColor="#171719" stopOpacity=".35"/></linearGradient>
        <linearGradient id={upper} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#85858c" stopOpacity=".69"/><stop offset="1" stopColor="#45454b" stopOpacity=".85"/></linearGradient>
        <linearGradient id={lower} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#e0e0e5"/><stop offset="1" stopColor="#929299"/></linearGradient>
        <pattern id={grains} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.3" r=".55" fill="#ececf0" opacity=".24"/><circle cx="4" cy="3.8" r=".4" fill="#ececf0" opacity=".17"/></pattern>
      </defs>
      <path d={GLASS} fill={`url(#${shade})`}/>
      <g clipPath={`url(#${clip})`}>
        <rect className="home-sand" x="22" y={112-topHeight} width="106" height={topHeight} fill={`url(#${upper})`}/>
        <rect className="home-sand" x="22" y={112-topHeight} width="106" height={topHeight} fill={`url(#${grains})`}/>
        <rect className="home-sand home-sand-completed" x="22" y={206-bottomHeight} width="106" height={bottomHeight} fill={`url(#${lower})`}/>
        <rect className="home-sand" x="22" y={206-bottomHeight} width="106" height={bottomHeight} fill={`url(#${grains})`}/>
        {hasTarget&&ratio>0&&ratio<1&&<circle cx="75" cy="112" r="1.6" className="home-sand-grain"/>}
      </g>
      <path className="home-glass-outline" d={GLASS}/>
      <path className="home-glass-reflection" d="M31 25 C31 58 44 80 68 104 M82 120 C106 144 118 166 119 198"/>
      <path className="home-glass-rim" d="M18 17 H132 M18 207 H132"/>
    </svg>
    <span className="home-hourglass-label">{hasTarget?<><strong>{percent}%</strong><span>do previsto</span></>:<span>Sem previsão</span>}</span>
  </div>
}

export default function HomeOverview({taskMinutes,practiceMinutes,planned,position,roadReady,scheduled,busy,onPlan,onRoadmap,finished,taskCount,reviewReady,due,reviewed,onReview}){
  const total=taskMinutes+practiceMinutes
  const hours=Math.floor(total/60), minutes=String(total%60).padStart(2,'0')
  const agendaPct=progressPercent(finished,taskCount), agendaDone=taskCount>0&&finished===taskCount
  const reviewDone=reviewReady&&due===0&&reviewed>0
  const studyProgress=hourglassProgress(taskMinutes,planned)
  const {next,phase}=position
  return <section className="home-overview" aria-label="Seu estudo e roadmap">
    <div className="home-overview-main">
      <article className="home-study-hero">
        <header className="home-terminal-bar"><span className="home-terminal-dots" aria-hidden="true"><i/><i/><i/></span><h2>study / today</h2><span className="home-terminal-caption">Estudo hoje</span></header>
        <div className="home-study-main">
          <div className="home-study-copy">
            <div className="home-terminal-command" aria-hidden="true"><span>$</span> study --today</div>
            <div className={'home-study-number'+(hours>=10?' long':'')} aria-label={`${hours} horas e ${minutes} minutos de estudo registrado`}><strong><span>{hours}<small>h</small></span><span>{minutes}<small>m</small></span></strong></div>
            <p className="home-study-caption">Tempo de estudo registrado</p>
          </div>
          <StudyHourglass progress={studyProgress}/>
        </div>
        <div className="home-study-breakdown"><div><span>Planejado</span><strong>{studyProgress.hasTarget?fmtMin(planned):'—'}</strong></div><div><span>Restante nas atividades</span><strong className={studyProgress.reached?'target-reached':''}>{studyProgress.hasTarget?studyProgress.reached?'Atingido ✓':fmtMin(studyProgress.remaining):'—'}</strong></div><div><span>Atividades / prática</span><strong>{fmtMin(taskMinutes)}<small> / {fmtMin(practiceMinutes)}</small></strong></div></div>
      </article>
      <article className="home-road-hero">
        <div className="home-overview-heading"><h2>Meu roadmap</h2><button className="home-text-link" onClick={onRoadmap}>Ver roadmap <span aria-hidden="true">↗</span></button></div>
        {roadReady?<><div className="home-road-location">
          <span className="home-road-kicker"><span className={'home-location-dot'+(!phase?' complete':'')}/>{phase?`Fase ${phase.index} de ${position.phases.length}`:'Todas as fases concluídas'}</span>
          <h3>{phase?.title||'Trilha concluída'}</h3>
        </div>
        <PhaseTrack position={position}/>
        <div className="home-road-progress-label"><span>{phase?`${phase.validated}/${phase.total} nesta fase`:'Todas as habilidades validadas'}</span><strong>{position.validated}/{position.total} no roadmap</strong></div>
        {next?<div className="home-next-skill">
          <div className="home-next-marker"><MetricIcon name="route"/></div>
          <div className="home-next-content"><span>Próxima habilidade · {position.nextIndex} de {phase.total}</span><h4>{next.t}</h4><p>{next.evidence}</p><button className="primary home-plan-button" disabled={busy||scheduled} onClick={onPlan}>{scheduled?'✓ Na agenda de hoje':`+ Planejar ${fmtMin(next.minutes)}`}</button></div>
        </div>:<div className="home-next-skill home-road-complete"><div className="home-next-marker"><MetricIcon name="check"/></div><div className="home-next-content"><h4>Parabéns pela sua evolução.</h4><p>Todas as entregas e habilidades foram validadas.</p></div></div>}</>:<div className="home-road-loading"><span className="muted">Carregando progresso do roadmap…</span><div/><div/></div>}
      </article>
    </div>
    <div className="home-secondary" aria-label="Agenda e revisão">
      <article className="home-secondary-item">
        <span className={'home-secondary-icon'+(agendaDone?' complete':'')}><MetricIcon name="check"/></span><div className="home-secondary-detail"><span>Agenda concluída</span><strong>{finished}<small> / {taskCount} atividades</small></strong></div>
        <div className="home-secondary-progress"><Meter value={finished} target={taskCount} label="Atividades concluídas"/><small>{taskCount?agendaPct+'% concluído':'Sem tarefas'}</small></div>
      </article>
      <button className="home-secondary-item home-review-link" onClick={onReview}>
        <span className={'home-secondary-icon'+(reviewDone?' complete':'')}><MetricIcon name="review"/></span><div className="home-secondary-detail"><span>Revisão espaçada</span><strong>{reviewReady?due:'—'}<small> pendentes</small></strong></div>
        <div className="home-secondary-progress"><small>{reviewReady?(reviewDone?'Em dia ✓':reviewed+' respondidas hoje'):'Carregando…'}</small><span className="home-review-action">Revisar <span aria-hidden="true">↗</span></span></div>
      </button>
    </div>
  </section>
}
