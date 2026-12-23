import { useEffect, useRef, useState } from 'react'
import { XP_BOSS, XP_TASK, totalMax } from '../lib/quests'
import { campaignPoints, skillTreeLayout, SKILL_NODE_OFFSET } from '../lib/roadmapMap'
import { fmtMin } from '../lib/util'
import { Meter } from './Momentum'

const mono = {
  terminal: <><path d="m5 7 5 5-5 5m8 0h6"/></>,
  java: <><path d="M5 11h12v4a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 12h2a2 2 0 0 1 0 4h-2M8 7c-3-3 3-3 1-6m5 6c-3-3 3-3 1-6"/></>,
  spring: <><path d="M20 4c-3 3-10-1-14 5a7 7 0 0 0 11 9c3-4 3-10 3-14ZM4 20c4-6 8-7 12-9"/></>,
  ia: <><circle cx="12" cy="12" r="3"/><circle cx="4" cy="5" r="2"/><circle cx="20" cy="5" r="2"/><circle cx="4" cy="19" r="2"/><circle cx="20" cy="19" r="2"/><path d="m6 7 4 3m4 0 4-3m-4 7 4 3m-8-3-4 3"/></>,
  carreira: <><rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M4 12h16m-10 0v2h4v-2"/></>,
  database: <><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 4 14 4 14 0V6M5 12c0 4 14 4 14 0"/></>,
  web: <><path d="m8 6-5 6 5 6m8-12 5 6-5 6m-3-14-2 16"/></>,
  git: <><circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="7" r="2"/><path d="M6 7v10m12-8a7 7 0 0 1-7 7H6"/></>,
  check: <path d="m5 12 4 4 10-10"/>,
  boss: <><path d="m12 2 3 6 7 4-7 4-3 6-3-6-7-4 7-4z"/><path d="M12 8v8m-4-4h8"/></>,
  plan: <><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-8 2v5m-2.5-2.5h5"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  route: <><circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h9a4 4 0 1 1 0 8H8a3 3 0 1 0 0 6h9"/></>,
  list: <><path d="M9 5h11M9 12h11M9 19h11M4 5h1M4 12h1M4 19h1"/></>,
}
const phaseIcon = id => id === 'cs50' ? 'terminal' : id
const skillIcon = m => m.id === 'boss' ? 'boss' : m.category === 'sql' ? 'database' : m.category === 'git' ? 'git' : m.category === 'java' ? 'java' : m.category === 'spring' ? 'spring' : m.id === 'web' ? 'web' : m.phaseId === 'ia' ? 'ia' : m.phaseId === 'carreira' ? 'carreira' : 'terminal'
export function RoadIcon({ name, size=20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{mono[name] || mono.terminal}</svg>
}
const phaseName = p => campaignPoints.find(point=>point.id===p.id)?.label || p.title
const pointsFor = p => p.x * 10

export function CampaignMap({ position, selected, xp, pct, level, nextLevel, onSelect, onContinue }) {
  const viewport = useRef(null)
  const { phases, phase:currentPhase, next, validated, total } = position
  useEffect(()=>{
    const el = viewport.current
    if(!el || !selected) return
    const node = el.querySelector('[aria-pressed="true"]')
    if(node && el.scrollWidth > el.clientWidth) {
      el.scrollLeft += node.getBoundingClientRect().left - el.getBoundingClientRect().left + node.offsetWidth / 2 - el.clientWidth / 2
    }
  },[selected])
  return <section className="campaign-map" aria-label="Mapa da campanha">
    <header className="campaign-header">
      <div className="campaign-level"><span className="campaign-level-emblem"><RoadIcon name="route" size={22}/></span><div><span className="road-mono">Nível {String(level.index + 1).padStart(2,'0')}</span><h2>{level.title}</h2><p>{validated}/{total} habilidades e entregas</p></div></div>
      <div className="campaign-xp"><div className="campaign-xp-line"><span><strong>{xp}</strong><small> / {totalMax} XP</small></span><span>{pct}%</span></div><Meter value={xp} target={totalMax} label="Progresso total em XP" tone="violet"/><p>{nextLevel ? `Próximo nível: ${nextLevel[1]} · ${nextLevel[0]}%` : 'Trilha concluída'}</p></div>
    </header>
    <div className="campaign-scroll" ref={viewport}>
      <div className="campaign-landscape">
        <svg className="campaign-contours" viewBox="0 0 1000 218" preserveAspectRatio="none" aria-hidden="true">
          {[0,1,2,3,4,5].map(i=><path key={i} d={`M-40 ${70+i*19} Q55 ${-20+i*19} 210 ${55+i*19} T455 ${55+i*19} T705 ${85+i*19} T1050 ${30+i*19}`}/>)}
        </svg>
        <svg viewBox="0 0 1000 218" preserveAspectRatio="none" className="campaign-paths" aria-hidden="true">
          {campaignPoints.slice(0,3).map((p,i)=>{
            const to=campaignPoints[i+1], mid=(pointsFor(p)+pointsFor(to))/2
            const complete=phases.find(phase=>phase.id===p.id)?.percent===100
            return <path key={p.id} className={complete?'route-complete':'route-pending'} d={`M${pointsFor(p)} ${p.y} C${mid} ${p.y} ${mid} ${to.y} ${pointsFor(to)} ${to.y}`} />
          })}
          <path className="route-parallel" d="M500 66 C650 3 750 3 900 66"/>
        </svg>
        {campaignPoints.map(point=>{
          const phase=phases.find(p=>p.id===point.id)
          if(!phase) return null
          const current=phase.id===currentPhase?.id, complete=phase.validated===phase.total, isSelected=selected===phase.id
          return <button key={phase.id} className={`campaign-node${current?' is-current':''}${complete?' is-complete':''}${isSelected?' is-selected':''}`} style={{'--node-x':point.x+'%','--node-y':point.y+'px','--phase-progress':phase.percent+'%'}} aria-pressed={isSelected} aria-label={`${phase.title}, ${phase.validated} de ${phase.total} habilidades${current?', fase atual':''}${point.parallel?', em paralelo':''}`} onClick={()=>onSelect(phase.id)}>
            <span className="campaign-node-status">{current?'VOCÊ ESTÁ AQUI':point.parallel?'EM PARALELO':complete?'CONCLUÍDA':''}</span>
            <span className="campaign-node-ring"><span className="campaign-node-disc"><RoadIcon name={complete?'check':phaseIcon(phase.id)} size={25}/></span></span>
            <span className="campaign-node-name">{phaseName(phase)}</span><span className="campaign-node-count">{phase.validated}/{phase.total} habilidades</span>
          </button>
        })}
      </div>
    </div>
    <footer className="campaign-footer">
      <div className="campaign-next-text"><span className="road-mono">{next?'PRÓXIMA MISSÃO · +'+(next.id==='boss'?XP_BOSS:XP_TASK)+' XP':'CAMPANHA CONCLUÍDA'}</span><strong>{next?.t || 'Todas as habilidades validadas'}</strong></div>
      {next&&<button className="primary campaign-continue" onClick={onContinue}>Continuar missão <RoadIcon name="arrow" size={17}/></button>}
    </footer>
  </section>
}

export function SkillTree({ phase, selectedSkill, done, next, onSelect }) {
  const graph=useRef(null)
  const [columns,setColumns]=useState(2)
  useEffect(()=>{
    const el=graph.current
    if(!el)return
    const update=w=>setColumns(w>=595?4:w>=435?3:2)
    update(el.clientWidth)
    if(!window.ResizeObserver)return
    const observer=new ResizeObserver(([entry])=>update(entry.contentRect.width))
    observer.observe(el)
    return ()=>observer.disconnect()
  },[])
  const layout=skillTreeLayout(phase.entries,columns)
  return <div ref={graph} className="skill-tree-graph" style={{height:layout.height}} aria-label="Árvore de habilidades">
    <svg className="skill-tree-links" viewBox={`0 0 100 ${layout.height}`} preserveAspectRatio="none" aria-hidden="true">
      {layout.edges.map(({from,to})=>{
        const middle=(from.y+to.y)/2
        const completed=done.has(from.mission.key)&&done.has(to.mission.key)
        return <path className={completed?'skill-link-complete':'skill-link'} key={from.mission.key+'-'+to.mission.key} d={`M${from.x} ${from.y} C${from.x} ${middle} ${to.x} ${middle} ${to.x} ${to.y}`}/>
      })}
    </svg>
    {layout.nodes.map(({mission:m,x,y,columns:count})=>{
      const validated=done.has(m.key), selected=selectedSkill?.key===m.key, current=next?.key===m.key, boss=m.id==='boss'
      return <button key={m.key} title={m.t} className={`skill-node${validated?' validated':''}${selected?' selected':''}${current?' current':''}${boss?' boss':''}`} style={{left:x+'%',top:y-SKILL_NODE_OFFSET+'px',width:Math.min(48,100/count-2)+'%'}} aria-pressed={selected} aria-label={`${m.t}, ${validated?'validada':current?'próxima habilidade':'a validar'}${boss?', desafio final':''}`} onClick={()=>onSelect(m.key)}>
        <span className="skill-node-symbol"><RoadIcon name={validated?'check':skillIcon(m)} size={boss?25:21}/></span>
        <span className="skill-node-title">{m.t}</span>
        <span className="skill-node-reward">{boss?'BOSS · ':''}{validated?'Validada':current?'Agora · +'+(boss?XP_BOSS:XP_TASK)+' XP':'+'+(boss?XP_BOSS:XP_TASK)+' XP'}</span>
      </button>
    })}
  </div>
}

export function SkillDetail({ skill, phase, done, next, busy, marked, onPlan, onToggle, onNext, detailRef }) {
  if(!skill)return null
  const validated=done.has(skill.key), boss=skill.id==='boss', isNext=next?.key===skill.key
  return <aside ref={detailRef} className={'skill-detail'+(boss?' boss-detail':'')} aria-label="Detalhes da habilidade selecionada"><div className="skill-detail-inner">
    <div className="skill-detail-top"><span className={'skill-detail-icon'+(validated?' validated':'')}><RoadIcon name={validated?'check':skillIcon(skill)} size={27}/></span><span className={`skill-detail-state${validated?' validated':''}`}>{validated?'VALIDADA':boss?'DESAFIO FINAL':isNext?'MISSÃO ATUAL':'A VALIDAR'}</span></div>
    <p className="skill-detail-chapter">{phase.title}</p>
    <h3>{skill.t}</h3>
    <div className="skill-detail-meta"><span>{fmtMin(skill.minutes)} de estudo</span><span>+{boss?XP_BOSS:XP_TASK} XP</span></div>
    <div className="skill-evidence"><h4>Critério de validação</h4><p>{skill.evidence}</p></div>
    {boss&&<p className="skill-boss-note"><RoadIcon name="boss" size={15}/> Projeto ou entrega que demonstra a evolução desta fase.</p>}
    <div className="skill-actions">
      {!validated&&<button className="primary" onClick={()=>onPlan(skill)} disabled={busy||marked(skill)}><RoadIcon name={marked(skill)?'check':'plan'} size={17}/>{marked(skill)?'Na agenda de hoje':`Planejar ${fmtMin(skill.minutes)}`}</button>}
      <button className={validated?'ghost':'ghost validate-skill'} aria-pressed={validated} aria-label={`${validated?'Desmarcar validação de':'Validar'} ${skill.t}`} onClick={()=>onToggle(skill.key)} disabled={busy}><RoadIcon name="check" size={17}/>{validated?'Desmarcar validação':'Validar habilidade'}</button>
      {validated&&next&&next.key!==skill.key&&<button className="ghost" onClick={onNext}>Próxima missão <RoadIcon name="arrow" size={16}/></button>}
    </div>
    <p className="skill-detail-foot">{validated?'Esta habilidade conta para o XP e o progresso da fase.':'Valide quando conseguir demonstrar o que aprendeu.'}</p>
  </div></aside>
}
