import { useEffect, useRef, useState } from 'react'
import { quests, tasks } from '../services/api'
import { QUESTS, EXTERNAL, LEVELS, XP_TASK, XP_BOSS, levelIndex, questXp, questMax, totalMax, totalXp, roadmapPosition, milestones, missionTask, missionKey } from '../lib/quests'
import { Achievement, Meter, useAchievement } from '../components/Momentum'
import { CampaignMap, SkillTree, SkillDetail, RoadIcon } from '../components/RoadmapMap'
import { phaseSkillSelection } from '../lib/roadmapMap'
import PageSkeleton from '../components/PageSkeleton'
import { today, fmtMin } from '../lib/util'
import './roadmap-map.css'

export default function Missoes({ goto, active=true }) {
  const [done,setDone] = useState(null), [err,setErr] = useState(''), [msg,setMsg] = useState(''), [busy,setBusy] = useState(false)
  const {toast,celebrate,dismiss}=useAchievement()
  const [scheduled,setScheduled] = useState([]), [filter,setFilter] = useState('todas'), [open,setOpen] = useState({})
  const [phaseId,setPhaseId]=useState(null),[skillKey,setSkillKey]=useState(null),[view,setView]=useState('tree')
  const skillWorkspaceRef=useRef(null), detailRef=useRef(null)
  useEffect(() => { if(!active)return; let live=true; Promise.all([quests.list(),tasks.range(today(),today())]).then(([r,t])=>{if(live){setDone(new Set(r.map(x=>x.task_key)));setScheduled(t);setErr('')}}).catch(e=>{if(live)setErr(e.message)});return()=>{live=false} },[active])

  const toggle = async k => {
    if(busy) return
    setBusy(true); setErr(''); setMsg('')
    const adding=!done.has(k)
    try {
      await quests.set(k,adding)
      const updated=new Set(done);adding?updated.add(k):updated.delete(k)
      setDone(updated)
      if(adding){
        const m=milestones.find(m=>m.key===k)
        if(m){
          // Keep the validated mission visible; the next mission is an explicit choice.
          if(view==='tree'){setPhaseId(m.phaseId);setSkillKey(m.key)}
          const completed=milestones.filter(x=>x.phaseId===m.phaseId).every(x=>updated.has(x.key))
          const all=milestones.every(x=>updated.has(x.key))
          const oldLevel=levelIndex(Math.floor(totalXp(done)/totalMax*100))
          const newLevel=levelIndex(Math.floor(totalXp(updated)/totalMax*100))
          celebrate(all?'Campanha concluída!':completed?'Capítulo concluído!':newLevel>oldLevel?'Você subiu de nível!':m.id==='boss'?'Desafio final validado!':'Habilidade validada!',`${m.t} · +${m.id==='boss'?XP_BOSS:XP_TASK} XP`,'green')
        }
      }
    }
    catch(e){setErr(e.message)} finally {setBusy(false)}
  }
  const plan = async m => {
    if(busy)return
    setBusy(true);setErr('');setMsg('')
    try {
      const day=today(), list=await tasks.range(day,day)
      if(!list.some(t=>missionKey(t.description)===m.key&&!['adiada','nao_realizada'].includes(t.status)))await tasks.add(missionTask(m,day))
      setScheduled(await tasks.range(day,day))
      setMsg('Sessão adicionada ao seu dia. Valide a habilidade quando conseguir demonstrá-la.')
    }
    catch(e){setErr(e.message)} finally {setBusy(false)}
  }
  if(!done) return err?<p role="alert">{err}</p>:<PageSkeleton title="Roadmap"/>
  const position=roadmapPosition(done), {next,phases}=position
  const {phase,skill}=phaseSkillSelection(phases,phaseId,skillKey,done,next)
  const phaseInfo=QUESTS.find(q=>q.id===phase?.id)
  const xp=totalXp(done), pct=Math.floor(xp/totalMax*100), lvl=levelIndex(pct), nextLevel=LEVELS[lvl+1]
  const marked=m=>scheduled.some(t=>missionKey(t.description)===m.key&&!['adiada','nao_realizada'].includes(t.status))
  const scrollTo=ref=>requestAnimationFrame(()=>ref.current?.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}))
  const choosePhase=id=>{setPhaseId(id);setSkillKey(null);setView('tree')}
  const chooseSkill=k=>{setSkillKey(k);if(window.matchMedia('(max-width: 750px)').matches)scrollTo(detailRef)}
  const continueMission=()=>{if(!next)return;setPhaseId(next.phaseId);setSkillKey(next.key);setView('tree');scrollTo(skillWorkspaceRef)}

  return <div className="roadmap-campaign-page">
    <header className="prod-header roadmap-page-header"><div><p className="prod-kicker">TRILHA DE CARREIRA</p><h1>Roadmap</h1><p className="muted">Rumo a backend Java · de fundamentos ao primeiro estágio.</p></div><button className="ghost" onClick={()=>goto('hoje')}>Meu dia ↗</button></header>
    {err&&<p className="err" role="alert">{err}</p>}
    {msg&&<p className="road-plan-notice" role="status"><RoadIcon name="check" size={18}/>{msg}<button className="ghost" onClick={()=>goto('hoje')}>Ver agenda ↗</button></p>}
    <CampaignMap position={position} selected={phase?.id} xp={xp} pct={pct} level={{index:lvl,title:LEVELS[lvl][1]}} nextLevel={nextLevel} onSelect={choosePhase} onContinue={continueMission}/>
    <section ref={skillWorkspaceRef} className="road-skills" aria-label="Habilidades da campanha">
      <header className="road-skills-heading"><div><span className="road-mono">{view==='tree'?`CAPÍTULO ${String(phase.index).padStart(2,'0')} · ${phaseInfo?.when}`:'TODOS OS CAPÍTULOS'}</span><h2>{view==='tree'?phase.title:'Habilidades e entregas'}</h2></div>
        <div className="road-view-switch" aria-label="Visualização do roadmap"><button className={view==='tree'?'selected':''} aria-pressed={view==='tree'} onClick={()=>setView('tree')}><RoadIcon name="route" size={15}/> Árvore</button><button className={view==='list'?'selected':''} aria-pressed={view==='list'} onClick={()=>setView('list')}><RoadIcon name="list" size={15}/> Lista</button></div>
      </header>
      {view==='tree'?<>
        <div className="road-phase-context"><p>{phaseInfo?.description}</p><span>{phase.validated}/{phase.total} validadas · {questXp(phaseInfo,done)}/{questMax(phaseInfo)} XP</span></div>
        <div className="skill-workspace">
          <div className="skill-tree-pane">
            <header className="skill-tree-header"><span className="road-mono">SKILL TREE</span><div className="skill-legend"><span><i className="legend-validated"/> Validadas</span><span><i className="legend-current"/> Atual</span><span><i/> A validar</span></div></header>
            <SkillTree phase={phase} selectedSkill={skill} done={done} next={next} onSelect={chooseSkill}/>
            <footer className="skill-tree-footer"><RoadIcon name="route" size={14}/> A ordem é sugerida. Você pode estudar qualquer ramo.</footer>
          </div>
          <SkillDetail skill={skill} phase={phase} done={done} next={next} busy={busy} marked={marked} onPlan={plan} onToggle={toggle} onNext={continueMission} detailRef={detailRef}/>
        </div>
      </>:<>
        <div className="row wrap prod-filters"><button className={filter==='todas'?'primary':'ghost'} onClick={()=>setFilter('todas')}>Todas as fases</button><button className={filter==='pendentes'?'primary':'ghost'} onClick={()=>setFilter('pendentes')}>A validar</button><button className={filter==='feitas'?'primary':'ghost'} onClick={()=>setFilter('feitas')}>Validadas</button></div>
        <div className="prod-road-list">
          {QUESTS.map((q,i)=>{
            const entries=phases.find(p=>p.id===q.id).entries, n=entries.filter(m=>done.has(m.key)).length, progress=Math.round(questXp(q,done)/questMax(q)*100)
            const visible=entries.filter(m=>filter==='todas'||(filter==='feitas')===done.has(m.key)), expanded=open[q.id]??(q.id===phase?.id||filter!=='todas')
            if(!visible.length)return null
            return <section key={q.id} className={'card prod-phase tone-violet'+(q.id===next?.phaseId?' phase-current':'')+(n===entries.length?' phase-complete':'')}>
              <button className="prod-phase-top" aria-expanded={expanded} onClick={()=>setOpen(o=>({...o,[q.id]:!expanded}))}><span className="prod-phase-number">{n===entries.length?'✓':String(i+1).padStart(2,'0')}</span><span className="prod-phase-title"><small>{q.when}</small><strong>{q.title}</strong><span>{q.description}</span></span><span className="prod-phase-count">{n}/{entries.length}<small>{expanded?'−':'+'}</small></span></button>
              <Meter value={progress} target={100} label={'Progresso de '+q.title} tone={n===entries.length?'green':'violet'}/>
              {expanded&&<div className="prod-milestones">{visible.map(m=><article key={m.key} className={'prod-milestone '+(done.has(m.key)?'validated':'')}>
                <input type="checkbox" aria-label={'Validar '+m.t} checked={done.has(m.key)} disabled={busy} onChange={()=>toggle(m.key)}/>
                <div><strong>{m.t}</strong>{m.id==='boss'&&<span className="pill">Desafio final · +{XP_BOSS} XP</span>}<p className="small muted">{m.evidence}</p></div>
                {!done.has(m.key)&&<button className="ghost small" disabled={busy||marked(m)} onClick={()=>plan(m)}>{marked(m)?'Na agenda':'+ Hoje'}</button>}
              </article>)}</div>}
            </section>
          })}
          {((filter==='feitas'&&position.validated===0)||(filter==='pendentes'&&position.validated===position.total))&&<p className="empty">{filter==='feitas'?'Nenhuma habilidade validada ainda.':'Todas as habilidades foram validadas.'}</p>}
        </div>
      </>}
    </section>
    <details className="card prod-external"><summary>Conquistas pessoais e marcos anteriores</summary><p className="small muted">Esses registros continuam salvos, mas não condicionam seu progresso técnico.</p>{EXTERNAL.map(([k,t])=><label key={k} className="prod-check"><input type="checkbox" checked={done.has(k)} disabled={busy} onChange={()=>toggle(k)}/>{t}</label>)}</details>
    <Achievement toast={toast} dismiss={dismiss}/>
  </div>
}
