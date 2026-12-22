import { useEffect, useState } from 'react'
import { quests, tasks } from '../services/api'
import { QUESTS, EXTERNAL, key, questXp, questMax, totalMax, totalXp, nextMilestone, milestones, missionTask, missionKey } from '../lib/quests'
import PageSkeleton from '../components/PageSkeleton'
import { today, fmtMin } from '../lib/util'

export default function Missoes({ goto, active=true }) {
  const [done,setDone] = useState(null), [err,setErr] = useState(''), [msg,setMsg] = useState(''), [busy,setBusy] = useState(false)
  const [scheduled,setScheduled] = useState([]), [filter,setFilter] = useState('todas'), [open,setOpen] = useState({})
  useEffect(() => { if(!active)return; Promise.all([quests.list(),tasks.range(today(),today())]).then(([r,t]) => {setDone(new Set(r.map(x=>x.task_key)));setScheduled(t)}).catch(e=>setErr(e.message)) },[active])
  const toggle = async k => {
    if(busy) return
    setBusy(true); setErr('')
    try { await quests.set(k,!done.has(k)); setDone(prev=>{const n=new Set(prev); n.has(k)?n.delete(k):n.add(k);return n}) }
    catch(e){setErr(e.message)} finally {setBusy(false)}
  }
  const plan = async m => {
    setBusy(true);setErr('')
    try { const list=await tasks.range(today(),today()); if (!list.some(t=>missionKey(t.description)===m.key && !['adiada','nao_realizada'].includes(t.status))) await tasks.add(missionTask(m,today())); setScheduled(await tasks.range(today(),today()));setMsg('Sessão adicionada ao seu dia. Valide a habilidade quando conseguir demonstrá-la.') }
    catch(e){setErr(e.message)} finally {setBusy(false)}
  }
  if(!done) return err?<p role="alert">{err}</p>:<PageSkeleton title="Roadmap"/>
  const next=nextMilestone(done), count=milestones.filter(m=>done.has(m.key)).length
  const pct=Math.floor(totalXp(done)/totalMax*100)
  const marked=m=>scheduled.some(t=>missionKey(t.description)===m.key && !['adiada','nao_realizada'].includes(t.status))
  return <>
    <header className="prod-header"><div><p className="prod-kicker">TRILHA DE CARREIRA</p><h1>Roadmap</h1><p className="muted">Rumo a backend Java · de fundamentos ao primeiro estágio.</p></div><button className="ghost" onClick={()=>goto('hoje')}>Meu dia ↗</button></header>
    {err&&<p className="err" role="alert">{err}</p>}{msg&&<p className="ok" role="status">{msg}</p>}
    <div className="prod-road-head">
      <section className="card prod-road-progress"><span className="muted">Habilidades e entregas validadas</span><strong className="prod-big">{count}<small> / {milestones.length}</small></strong><div className="prod-progress"><i style={{width:pct+'%'}}/></div><div className="row between small muted"><span>{totalXp(done)} XP · {pct}%</span><span>Seu ritmo, sua trilha</span></div></section>
      {next && <section className="card prod-next"><span className="prod-kicker">PRÓXIMO PASSO SUGERIDO</span><h2>{next.t}</h2><p>{next.evidence}</p><button className="primary" disabled={busy||marked(next)} onClick={()=>plan(next)}>{marked(next)?'Na agenda de hoje':'Planejar '+fmtMin(next.minutes)}</button></section>}
    </div>
    <div className="row wrap prod-filters"><button className={filter==='todas'?'primary':'ghost'} onClick={()=>setFilter('todas')}>Todas as fases</button><button className={filter==='pendentes'?'primary':'ghost'} onClick={()=>setFilter('pendentes')}>A validar</button><button className={filter==='feitas'?'primary':'ghost'} onClick={()=>setFilter('feitas')}>Validadas</button></div>
    <div className="prod-road-list">{QUESTS.map((q,i)=>{
      const entries=milestones.filter(m=>m.phaseId===q.id), n=entries.filter(m=>done.has(m.key)).length, progress=Math.round(questXp(q,done)/questMax(q)*100)
      const visible=entries.filter(m=>filter==='todas'||(filter==='feitas')===done.has(m.key)), expanded=open[q.id]??(q.id===next?.phaseId||filter!=='todas')
      if(!visible.length)return null
      return <section key={q.id} className="card prod-phase">
        <button className="prod-phase-top" aria-expanded={expanded} onClick={()=>setOpen(o=>({...o,[q.id]:!expanded}))}><span className="prod-phase-number">{n===entries.length?'✓':String(i+1).padStart(2,'0')}</span><span className="prod-phase-title"><small>{q.when}</small><strong>{q.title}</strong><span>{q.description}</span></span><span className="prod-phase-count">{n}/{entries.length}<small>{expanded?'−':'+'}</small></span></button>
        <div className="prod-progress"><i style={{width:progress+'%'}}/></div>
        {expanded&&<div className="prod-milestones">{visible.map(m=><article key={m.key} className={'prod-milestone '+(done.has(m.key)?'validated':'')}>
          <input type="checkbox" aria-label={'Validar '+m.t} checked={done.has(m.key)} disabled={busy} onChange={()=>toggle(m.key)}/>
          <div><strong>{m.t}</strong>{m.id==='boss'&&<span className="pill">Entrega</span>}<p className="small muted">{m.evidence}</p></div>
          {!done.has(m.key)&&<button className="ghost small" disabled={busy||marked(m)} onClick={()=>plan(m)}>{marked(m)?'Na agenda':'+ Hoje'}</button>}
        </article>)}</div>}
      </section>
    })}</div>
    <details className="card prod-external"><summary>Conquistas pessoais e marcos anteriores</summary><p className="small muted">Esses registros continuam salvos, mas não condicionam seu progresso técnico.</p>{EXTERNAL.map(([k,t])=><label key={k} className="prod-check"><input type="checkbox" checked={done.has(k)} disabled={busy} onChange={()=>toggle(k)}/>{t}</label>)}</details>
  </>
}
