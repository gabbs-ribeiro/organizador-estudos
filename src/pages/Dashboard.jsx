import { useCallback, useEffect, useState } from 'react'
import { tasks, quests, goals, quiz } from '../services/api'
import { today, iso, weekStart, addDays, DIA_FULL, DIAS, fmtMin, TASK_CATS } from '../lib/util'
import { nextMilestone, missionKey, missionTask, milestones } from '../lib/quests'
import { Greeting } from '../components/HeroInfo'
import TaskItem from '../components/TaskItem'
import Goals from '../components/Goals'

const valid = t => !['adiada','nao_realizada'].includes(t.status)
const active = t => ['em_andamento','pausada'].includes(t.status)
const sum = (rows,field) => rows.reduce((a,r)=>a+(r[field]||0),0)
export default function Dashboard({ goto }) {
  const [week,setWeek]=useState([]), [logs,setLogs]=useState([]), [questions,setQuestions]=useState([]), [doneSkills,setDoneSkills]=useState(new Set())
  const [err,setErr]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[focus,setFocus]=useState(false),[quick,setQuick]=useState(false),[showDone,setShowDone]=useState(false)
  const [goalSummary,setGoalSummary]=useState({count:null,practiceMinutes:0})
  const reportGoals=useCallback((count,practiceMinutes)=>setGoalSummary({count,practiceMinutes}),[])
  const load=useCallback(async()=>{
    const s=weekStart(), d=today()
    try {
      const range=()=>tasks.range(iso(addDays(s,-14)),iso(addDays(s,6)))
      let w=await range()
      // Preserve the original routine-generation behavior to avoid recreating rescheduled tasks.
      if(!w.some(t=>t.task_date===d)){await tasks.generateDays(s,iso,d);w=await range()}
      setWeek(w)
    } catch(e){setErr(e.message)}
    finally{setLoading(false)}
    const results=await Promise.allSettled([goals.logs(iso(s),iso(addDays(s,6))),quiz.list(),quests.list()])
    if(results[0].status==='fulfilled')setLogs(results[0].value)
    if(results[1].status==='fulfilled')setQuestions(results[1].value)
    if(results[2].status==='fulfilled')setDoneSkills(new Set(results[2].value.map(r=>r.task_key)))
    const failed=results.find(r=>r.status==='rejected'); if(failed)setErr(failed.reason.message)
  },[])
  useEffect(()=>{load()},[load])
  useEffect(()=>{if(goalSummary.count!==null){const s=weekStart();goals.logs(iso(s),iso(addDays(s,6))).then(setLogs).catch(e=>setErr(e.message))}},[goalSummary])
  if(loading)return <p>Carregando…</p>
  const d=new Date(),t0=today(),s=weekStart()
  const todays=week.filter(t=>t.task_date===t0&&valid(t))
  const studies=todays.filter(t=>t.category!=='descanso'), finished=todays.filter(t=>t.status==='concluida')
  const pending=todays.filter(t=>t.status!=='concluida'), sorted=[...pending].sort((a,b)=>Number(active(b))-Number(active(a)))
  const planned=sum(studies,'est_minutes'), taskMinutes=sum(studies,'actual_minutes'), total=taskMinutes+goalSummary.practiceMinutes
  const minutesLeft=sum(studies.filter(t=>t.status!=='concluida'),'est_minutes')
  const late=week.filter(t=>t.status==='adiada'||(t.task_date<t0&&['pendente','em_andamento','pausada'].includes(t.status)))
  const due=questions.filter(q=>q.next_review<=t0&&q.last_answered!==t0).length, reviewed=questions.filter(q=>q.last_answered===t0).length
  const next=nextMilestone(doneSkills), scheduled=next&&todays.some(t=>missionKey(t.description)===next.key)
  const days=DIAS.map((label,i)=>{const date=iso(addDays(s,i));return {label,date,minutes:sum(week.filter(t=>t.task_date===date&&valid(t)&&t.category!=='descanso'),'actual_minutes')+(date===t0?goalSummary.practiceMinutes:sum(logs.filter(l=>l.log_date===date),'actual_minutes'))}})
  const max=Math.max(60,...days.map(x=>x.minutes)), weekTotal=sum(days,'minutes'), daysActive=days.filter(x=>x.minutes>0).length
  const addMission=async()=>{if(!next||busy)return;setBusy(true);setErr('');try{const rows=await tasks.range(t0,t0);if(!rows.some(t=>valid(t)&&missionKey(t.description)===next.key))await tasks.add(missionTask(next,t0));await load()}catch(e){setErr(e.message)}finally{setBusy(false)}}
  const quickAdd=async e=>{e.preventDefault();const form=new FormData(e.target);const title=form.get('title').trim();if(!title)return;setBusy(true);try{await tasks.add({title,task_date:t0,category:form.get('category'),est_minutes:+form.get('minutes')});setQuick(false);await load()}catch(e){setErr(e.message)}finally{setBusy(false)}}
  return <>
    <header className="prod-header"><div><p className="prod-kicker">{DIA_FULL[d.getDay()].toUpperCase()}, {d.toLocaleDateString('pt-BR',{day:'numeric',month:'long'})}</p><Greeting/></div><button className={focus?'primary':'ghost'} aria-pressed={focus} onClick={()=>setFocus(!focus)}>{focus?'Sair do foco':'Modo foco'}</button></header>
    {err&&<p className="err" role="alert">{err}</p>}
    <div className="prod-stats">
      <article className="card prod-stat"><span>Estudo hoje</span><strong>{fmtMin(total)}</strong><small>{fmtMin(taskMinutes)} atividades · {fmtMin(goalSummary.practiceMinutes)} metas</small></article>
      <article className="card prod-stat"><span>Agenda concluída</span><strong>{finished.length}<small> / {todays.length}</small></strong><div className="prod-progress"><i style={{width:todays.length?finished.length/todays.length*100+'%':'0%'}}/></div><small>{fmtMin(planned)} planejadas</small></article>
      <button className="card prod-stat prod-stat-button" onClick={()=>goto('revisao')}><span>Revisão espaçada <b>↗</b></span><strong>{due}<small> pendentes</small></strong><small>{reviewed} respondidas hoje</small></button>
      <button className="card prod-stat prod-stat-button" onClick={()=>goto('missoes')}><span>Roadmap <b>↗</b></span><strong>{milestones.filter(m=>doneSkills.has(m.key)).length}<small> / {milestones.length}</small></strong><small>Habilidades e entregas</small></button>
    </div>
    {!focus&&next&&<section className="prod-next card"><div className="prod-next-main"><span className="prod-kicker">PRÓXIMO PASSO · {next.phase.toUpperCase()}</span><h2>{next.t}</h2><p>{next.evidence}</p></div><div className="prod-next-actions"><button className="primary" onClick={addMission} disabled={busy||scheduled}>{scheduled?'Na agenda de hoje':'+ Planejar '+fmtMin(next.minutes)}</button><button className="ghost" onClick={()=>goto('missoes')}>Ver roadmap</button></div></section>}
    <section className="prod-agenda">
      <div className="row between wrap"><div><h2>{focus?'Uma atividade de cada vez':'Minha agenda'}</h2><p className="small muted">{pending.length?fmtMin(minutesLeft)+' previstos nas atividades abertas':'Tudo planejado para hoje está concluído.'}</p></div><button className="ghost" onClick={()=>setQuick(!quick)}>{quick?'Cancelar':'+ Nova tarefa'}</button></div>
      {quick&&<form className="card prod-quick" onSubmit={quickAdd}><input name="title" required placeholder="O que você quer fazer?" aria-label="Título"/><select name="category" aria-label="Matéria">{Object.entries(TASK_CATS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><select name="minutes" aria-label="Duração" defaultValue="30">{[15,25,30,45,60,90,120].map(n=><option key={n} value={n}>{n} min</option>)}</select><button className="primary" disabled={busy}>Adicionar</button></form>}
      {sorted.length?<ul className="list">{(focus?[sorted[0]]:sorted).map(t=><TaskItem key={t.id} t={t} onChange={load} onError={setErr}/>)}</ul>:<p className="card muted">{todays.length?'Bom trabalho. Você pode encerrar o dia ou revisar um pouco.':'Agenda livre. Escolha uma atividade que faça sentido para hoje.'}</p>}
      {!focus&&finished.length>0&&<><button className="prod-disclosure" aria-expanded={showDone} onClick={()=>setShowDone(!showDone)}>{showDone?'−':'+'} {finished.length} concluída(s)</button>{showDone&&<ul className="list">{finished.map(t=><TaskItem key={t.id} t={t} onChange={load} onError={setErr}/>)}</ul>}</>}
    </section>
    <div style={{display:focus?'none':undefined}}><Goals onError={setErr} onSummary={reportGoals}/></div>
    {!focus&&<><section className="card prod-week"><div className="row between wrap"><div><p className="prod-kicker">SEMANA ATUAL</p><h2>{fmtMin(weekTotal)} de estudo</h2><p className="muted small">{daysActive} dias com estudo registrado</p></div><button className="ghost" onClick={()=>goto('semana')}>Ver semana ↗</button></div><div className="prod-chart" aria-label="Horas por dia">{days.map(x=><div key={x.date} className={x.date===t0?'current':''}><span>{x.minutes?fmtMin(x.minutes):'—'}</span><div className="prod-chart-track"><i style={{height:x.minutes?Math.max(5,x.minutes/max*100)+'%':'0%'}}/></div><small>{x.label.slice(0,3)}</small></div>)}</div><p className="muted small">Registre o que aprendeu; descanso também faz parte.</p></section>
    {late.length>0&&<details className="card prod-external"><summary>{late.length} pendência(s) de dias anteriores</summary><p className="muted small">Remarque ou descarte o que não é mais prioridade.</p><ul className="list">{late.map(t=><TaskItem key={t.id} t={t} onChange={load} onError={setErr}/>)}</ul></details>}</>}
  </>
}
