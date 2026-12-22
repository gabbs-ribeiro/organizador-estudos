import { useEffect, useState } from 'react'
import { quests, tasks } from '../services/api'
import { QUESTS, EXTERNAL, LEVELS, levelIndex, questXp, questMax, totalMax, totalXp, nextMilestone, milestones, missionTask, missionKey } from '../lib/quests'
import { Achievement, Meter, MetricIcon, useAchievement } from '../components/Momentum'
import PageSkeleton from '../components/PageSkeleton'
import { today, fmtMin } from '../lib/util'

export default function Missoes({ goto, active=true }) {
  const [done,setDone] = useState(null), [err,setErr] = useState(''), [msg,setMsg] = useState(''), [busy,setBusy] = useState(false)
  const {toast,celebrate,dismiss}=useAchievement()
  const [scheduled,setScheduled] = useState([]), [filter,setFilter] = useState('todas'), [open,setOpen] = useState({})
  useEffect(() => { if(!active)return; Promise.all([quests.list(),tasks.range(today(),today())]).then(([r,t]) => {setDone(new Set(r.map(x=>x.task_key)));setScheduled(t)}).catch(e=>setErr(e.message)) },[active])
  const toggle = async k => {
    if(busy) return
    setBusy(true); setErr('')
    const adding=!done.has(k)
    try { await quests.set(k,adding); setDone(prev=>{const n=new Set(prev); adding?n.add(k):n.delete(k);return n});if(adding){const m=milestones.find(m=>m.key===k);if(m)celebrate('Habilidade validada!',m.t+' · +'+(m.id==='boss'?30:10)+' XP','violet')} }
    catch(e){setErr(e.message)} finally {setBusy(false)}
  }
  const plan = async m => {
    setBusy(true);setErr('')
    try { const list=await tasks.range(today(),today()); if (!list.some(t=>missionKey(t.description)===m.key && !['adiada','nao_realizada'].includes(t.status))) await tasks.add(missionTask(m,today())); setScheduled(await tasks.range(today(),today()));setMsg('Sessão adicionada ao seu dia. Valide a habilidade quando conseguir demonstrá-la.') }
    catch(e){setErr(e.message)} finally {setBusy(false)}
  }
  if(!done) return err?<p role="alert">{err}</p>:<PageSkeleton title="Roadmap"/>
  const next=nextMilestone(done), count=milestones.filter(m=>done.has(m.key)).length
  const xp=totalXp(done), pct=Math.floor(xp/totalMax*100), level=LEVELS[levelIndex(pct)], nextLevel=LEVELS[levelIndex(pct)+1]
  const marked=m=>scheduled.some(t=>missionKey(t.description)===m.key && !['adiada','nao_realizada'].includes(t.status))
  return <>
    <header className="prod-header"><div><p className="prod-kicker">TRILHA DE CARREIRA</p><h1>Roadmap</h1><p className="muted">Rumo a backend Java · de fundamentos ao primeiro estágio.</p></div><button className="ghost" onClick={()=>goto('hoje')}>Meu dia ↗</button></header>
    {err&&<p className="err" role="alert">{err}</p>}{msg&&<p className="ok" role="status">{msg}</p>}
    <div className="prod-road-head">
      <section className="card prod-road-progress tone-violet"><div className="row between"><span className="muted">Habilidades e entregas validadas</span><span className="metric-icon"><MetricIcon name="route"/></span></div><strong className="prod-big">{count}<small> / {milestones.length}</small></strong><Meter value={xp} target={totalMax} label="Progresso em XP no roadmap" tone="violet"/><div className="row between small muted"><span>{xp} / {totalMax} XP</span><span>{pct}%</span></div><div className="road-level"><strong>{level[1]}</strong><small>{nextLevel?'Próximo marco: '+nextLevel[1]+' · '+nextLevel[0]+'%':'Trilha concluída · continue praticando'}</small></div></section>
      {next && <section className="card prod-next tone-violet"><span className="next-label"><span className="metric-icon"><MetricIcon name="spark"/></span><span>Próximo passo sugerido</span></span><h2>{next.t}</h2><p>{next.evidence}</p><button className="primary" disabled={busy||marked(next)} onClick={()=>plan(next)}>{marked(next)?'Na agenda de hoje':'Planejar '+fmtMin(next.minutes)}</button></section>}
    </div>
    <div className="row wrap prod-filters"><button className={filter==='todas'?'primary':'ghost'} onClick={()=>setFilter('todas')}>Todas as fases</button><button className={filter==='pendentes'?'primary':'ghost'} onClick={()=>setFilter('pendentes')}>A validar</button><button className={filter==='feitas'?'primary':'ghost'} onClick={()=>setFilter('feitas')}>Validadas</button></div>
    <div className="prod-road-list">{QUESTS.map((q,i)=>{
      const entries=milestones.filter(m=>m.phaseId===q.id), n=entries.filter(m=>done.has(m.key)).length, progress=Math.round(questXp(q,done)/questMax(q)*100)
      const visible=entries.filter(m=>filter==='todas'||(filter==='feitas')===done.has(m.key)), expanded=open[q.id]??(q.id===next?.phaseId||filter!=='todas')
      if(!visible.length)return null
      return <section key={q.id} className={'card prod-phase tone-'+(['blue','amber','green','violet','blue'][i])+(q.id===next?.phaseId?' phase-current':'')+(n===entries.length?' phase-complete':'')}>
        <button className="prod-phase-top" aria-expanded={expanded} onClick={()=>setOpen(o=>({...o,[q.id]:!expanded}))}><span className="prod-phase-number">{n===entries.length?'✓':String(i+1).padStart(2,'0')}</span><span className="prod-phase-title"><small>{q.when}</small><strong>{q.title}</strong><span>{q.description}</span></span><span className="prod-phase-count">{n}/{entries.length}<small>{expanded?'−':'+'}</small></span></button>
        <Meter value={progress} target={100} label={'Progresso de '+q.title} tone={n===entries.length?'green':(['blue','amber','green','violet','blue'][i])}/>
        {expanded&&<div className="prod-milestones">{visible.map(m=><article key={m.key} className={'prod-milestone '+(done.has(m.key)?'validated':'')}>
          <input type="checkbox" aria-label={'Validar '+m.t} checked={done.has(m.key)} disabled={busy} onChange={()=>toggle(m.key)}/>
          <div><strong>{m.t}</strong>{m.id==='boss'&&<span className="pill">Entrega</span>}<p className="small muted">{m.evidence}</p></div>
          {!done.has(m.key)&&<button className="ghost small" disabled={busy||marked(m)} onClick={()=>plan(m)}>{marked(m)?'Na agenda':'+ Hoje'}</button>}
        </article>)}</div>}
      </section>
    })}</div>
    <details className="card prod-external"><summary>Conquistas pessoais e marcos anteriores</summary><p className="small muted">Esses registros continuam salvos, mas não condicionam seu progresso técnico.</p>{EXTERNAL.map(([k,t])=><label key={k} className="prod-check"><input type="checkbox" checked={done.has(k)} disabled={busy} onChange={()=>toggle(k)}/>{t}</label>)}</details>
    <Achievement toast={toast} dismiss={dismiss}/>
  </>
}
