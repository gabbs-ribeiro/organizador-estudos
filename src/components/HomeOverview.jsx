import { MetricIcon, Meter } from './Momentum'
import { fmtMin } from '../lib/util'
import { progressPercent } from '../lib/momentum'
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

export default function HomeOverview({taskMinutes,practiceMinutes,planned,position,roadReady,scheduled,busy,onPlan,onRoadmap,finished,taskCount,reviewReady,due,reviewed,onReview}){
  const total=taskMinutes+practiceMinutes
  const hours=Math.floor(total/60), minutes=String(total%60).padStart(2,'0')
  const agendaPct=progressPercent(finished,taskCount), agendaDone=taskCount>0&&finished===taskCount
  const reviewDone=reviewReady&&due===0&&reviewed>0
  const {next,phase}=position
  return <section className="home-overview" aria-label="Seu estudo e roadmap">
    <div className="home-overview-main">
      <article className="home-study-hero">
        <div className="home-overview-heading"><h2>Estudo hoje</h2><MetricIcon name="time"/></div>
        <div className="home-study-number" aria-label={`${hours} horas e ${minutes} minutos de estudo registrado`}><strong><span>{hours}<small>h</small></span><span>{minutes}<small>min</small></span></strong></div>
        <p className="home-study-caption">Tempo de estudo registrado</p>
        <div className="home-study-breakdown"><div><span>Atividades</span><strong>{fmtMin(taskMinutes)}</strong></div><div><span>Prática</span><strong>{fmtMin(practiceMinutes)}</strong></div></div>
        <div className="home-study-progress">
          <div className="home-progress-label"><span>{planned>0?'Tempo previsto nas atividades':'Sem duração planejada'}</span><strong>{planned>0?fmtMin(planned):'—'}</strong></div>
          {planned>0&&<><Meter value={taskMinutes} target={planned} label="Tempo de atividades frente ao planejado"/><div className="home-progress-foot"><span>{progressPercent(taskMinutes,planned)}% do tempo previsto</span><span>{taskMinutes>=planned?'Tempo previsto atingido':fmtMin(planned-taskMinutes)+' até o previsto'}</span></div></>}
        </div>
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
