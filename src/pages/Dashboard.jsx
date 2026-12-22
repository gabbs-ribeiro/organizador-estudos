import { useCallback, useEffect, useRef, useState } from 'react'
import { tasks, quests, goals, quiz } from '../services/api'
import { today, iso, weekStart, addDays, DIA_FULL, fmtMin, TASK_CATS } from '../lib/util'
import { nextMilestone, missionKey, missionTask, milestones } from '../lib/quests'
import { Greeting } from '../components/HeroInfo'
import TaskItem from '../components/TaskItem'
import Goals from '../components/Goals'
import { Achievement, Meter, MetricIcon, useAchievement } from '../components/Momentum'
import { weeklyMomentum, progressPercent } from '../lib/momentum'
import { FocusToggle } from '../components/FocusClock'
import PageSkeleton from '../components/PageSkeleton'

const valid = t => !['adiada','nao_realizada'].includes(t.status)
const active = t => ['em_andamento','pausada'].includes(t.status)
const sum = (rows,field) => rows.reduce((a,r)=>a+(r[field]||0),0)
export default function Dashboard({ goto, active: visible=true, focus=false, setFocus }) {
  const [week,setWeek]=useState([]), [logs,setLogs]=useState([]), [questions,setQuestions]=useState([]), [doneSkills,setDoneSkills]=useState(new Set())
  const [err,setErr]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[quick,setQuick]=useState(false),[showDone,setShowDone]=useState(false)
  const [goalSummary,setGoalSummary]=useState({count:null,practiceMinutes:0})
  const {toast,celebrate,dismiss}=useAchievement()
  const [historyReady,setHistoryReady]=useState(false)
  const [reviewReady,setReviewReady]=useState(false)
  const [roadReady,setRoadReady]=useState(false)
  const reportGoals=useCallback((count,practiceMinutes)=>setGoalSummary(prev=>prev.count===count&&prev.practiceMinutes===practiceMinutes?prev:{count,practiceMinutes}),[])
  const loadSequence=useRef(0)
  const taskRevision=useRef(0)
  const load=useCallback(async()=>{
    const s=weekStart(), d=today(), sequence=++loadSequence.current, revision=taskRevision.current
    const supplementary=Promise.allSettled([goals.logs(iso(addDays(s,-7)),iso(addDays(s,6))),quiz.list(),quests.list()])
    try {
      const range=()=>tasks.range(iso(addDays(s,-14)),iso(addDays(s,6)))
      let w=await range()
      // Preserve the original routine-generation behavior to avoid recreating rescheduled tasks.
      if(!w.some(t=>t.task_date===d)){await tasks.generateDays(s,iso,d);w=await range()}
      if(sequence===loadSequence.current&&revision===taskRevision.current){setWeek(w);setErr('')}
    } catch(e){if(sequence===loadSequence.current)setErr(e.message)}
    finally{if(sequence===loadSequence.current)setLoading(false)}
    const results=await supplementary
    if(sequence!==loadSequence.current)return
    if(results[0].status==='fulfilled'){setLogs(results[0].value);setHistoryReady(true)}
    if(results[1].status==='fulfilled'){setQuestions(results[1].value);setReviewReady(true)}
    if(results[2].status==='fulfilled'){setDoneSkills(new Set(results[2].value.map(r=>r.task_key)));setRoadReady(true)}
    const failed=results.find(r=>r.status==='rejected'); if(failed)setErr(failed.reason.message)
  },[])
  useEffect(()=>{if(visible)load()},[load,visible])
  // A successful task mutation updates this screen immediately; other tabs revalidate on activation.
  const taskChanged=useCallback((id,patch,task)=>{
    taskRevision.current++
    const s=weekStart(),first=iso(addDays(s,-14)),last=iso(addDays(s,6))
    setWeek(rows=>rows.map(row=>row.id===id?{...row,...patch}:row).filter(row=>row.task_date>=first&&row.task_date<=last))
    if(patch.status==='concluida')celebrate('Atividade concluída!',task.title+(task.category!=='descanso'&&patch.actual_minutes>0?' · '+fmtMin(patch.actual_minutes)+' registrados':''))
  },[celebrate])
  if(loading)return <PageSkeleton title="Hoje" variant="dashboard"/>
  const d=new Date(),t0=today(),s=weekStart()
  const todays=week.filter(t=>t.task_date===t0&&valid(t))
  const studies=todays.filter(t=>t.category!=='descanso'), finished=todays.filter(t=>t.status==='concluida')
  const pending=todays.filter(t=>t.status!=='concluida'), sorted=[...pending].sort((a,b)=>Number(active(b))-Number(active(a)))
  const planned=sum(studies,'est_minutes'), taskMinutes=sum(studies,'actual_minutes'), practiceMinutes=goalSummary.count===null?sum(logs.filter(l=>l.log_date===t0),'actual_minutes'):goalSummary.practiceMinutes, total=taskMinutes+practiceMinutes
  const minutesLeft=sum(studies.filter(t=>t.status!=='concluida'),'est_minutes')
  const late=week.filter(t=>t.status==='adiada'||(t.task_date<t0&&['pendente','em_andamento','pausada'].includes(t.status)))
  const due=questions.filter(q=>q.next_review<=t0&&q.last_answered!==t0).length, reviewed=questions.filter(q=>q.last_answered===t0).length
  const next=nextMilestone(doneSkills), scheduled=next&&todays.some(t=>missionKey(t.description)===next.key)
  const {days,current:weekTotal,previous,difference,daysActive,elapsedDays}=weeklyMomentum(week,logs,s,t0,goalSummary.count===null?null:practiceMinutes)
  const max=Math.max(60,...days.map(x=>x.minutes))
  const agendaPct=progressPercent(finished.length,todays.length), skills=milestones.filter(m=>doneSkills.has(m.key)).length
  const reviewTotal=due+reviewed
  const allDone=todays.length>0&&!pending.length
  const comparison=historyReady&&previous>0
  const addMission=async()=>{if(!next||busy)return;setBusy(true);setErr('');try{const rows=await tasks.range(t0,t0);if(!rows.some(t=>valid(t)&&missionKey(t.description)===next.key))await tasks.add(missionTask(next,t0));await load()}catch(e){setErr(e.message)}finally{setBusy(false)}}
  const quickAdd=async e=>{e.preventDefault();const form=new FormData(e.target);const title=form.get('title').trim();if(!title)return;setBusy(true);try{await tasks.add({title,task_date:t0,category:form.get('category'),est_minutes:+form.get('minutes')});setQuick(false);await load()}catch(e){setErr(e.message)}finally{setBusy(false)}}
  return <>
    <header className="prod-header"><div><p className="prod-kicker">{DIA_FULL[d.getDay()]}, {d.toLocaleDateString('pt-BR',{day:'numeric',month:'long'})}</p>{focus?<h1>Modo foco</h1>:<Greeting/>}</div><FocusToggle active={focus} onToggle={()=>setFocus(!focus)}/></header>
    {err&&<p className="err" role="alert">{err}</p>}
    {!focus&&<div className="prod-stats momentum-stats">
      <article className="card prod-stat tone-blue"><span className="metric-heading"><span>Estudo hoje</span><span className="metric-icon"><MetricIcon name="time"/></span></span><strong>{fmtMin(total)}</strong><Meter value={taskMinutes} target={planned} label="Tempo de atividades frente ao planejado" tone="blue"/><small>{fmtMin(taskMinutes)} nas atividades · {fmtMin(practiceMinutes)} prática</small><small className="metric-context">{planned>0?fmtMin(planned)+' previstos na agenda':'Planeje uma atividade para hoje'}</small></article>
      <article className={'card prod-stat tone-green'+(allDone?' metric-complete':'')}><span className="metric-heading"><span>Agenda concluída</span><span className="metric-icon"><MetricIcon name="check"/></span></span><strong>{finished.length}<small> / {todays.length}</small></strong><Meter value={finished.length} target={todays.length} label="Atividades concluídas"/><small>{allDone?'Agenda finalizada!':todays.length?agendaPct+'% concluído · '+pending.length+' em aberto':'Nenhuma atividade planejada'}</small><small className="metric-context">{allDone?'Você fez o que planejou.':pending.length?'Uma atividade de cada vez.':'Organize seu dia no mural.'}</small></article>
      <button className={'card prod-stat prod-stat-button tone-amber'+(reviewReady&&due===0&&reviewed>0?' metric-complete':'')} onClick={()=>goto('revisao')}><span className="metric-heading"><span>Revisão espaçada</span><span className="metric-icon"><MetricIcon name="review"/></span></span><strong>{reviewReady?due:'—'}<small> pendentes</small></strong><Meter value={reviewed} target={reviewTotal} label="Progresso das revisões" tone="amber"/><small>{reviewReady?reviewed+' respondidas hoje':'Carregando revisões…'}</small><small className="metric-context">{reviewReady?(due>0?'Revisar agora ↗':reviewed>0?'Revisões em dia ✓':'Nenhuma revisão prevista'):'Abrir revisão ↗'}</small></button>
      <button className="card prod-stat prod-stat-button tone-violet" onClick={()=>goto('missoes')}><span className="metric-heading"><span>Roadmap</span><span className="metric-icon"><MetricIcon name="route"/></span></span><strong>{roadReady?skills:'—'}<small> / {milestones.length}</small></strong><Meter value={skills} target={milestones.length} label="Habilidades validadas" tone="violet"/><small>{roadReady?progressPercent(skills,milestones.length)+'% das habilidades validadas':'Carregando progresso…'}</small><small className="metric-context">Explorar minha trilha ↗</small></button>
    </div>}
    {!focus&&roadReady&&next&&<section className="prod-next card tone-violet"><div className="prod-next-main"><span className="next-label"><span className="metric-icon"><MetricIcon name="spark"/></span><span>Próximo passo · {next.phase}</span></span><h2>{next.t}</h2><p>{next.evidence}</p></div><div className="prod-next-actions"><button className="primary" onClick={addMission} disabled={busy||scheduled}>{scheduled?'Na agenda de hoje':'+ Planejar '+fmtMin(next.minutes)}</button><button className="ghost" onClick={()=>goto('missoes')}>Ver roadmap</button></div></section>}
    <section className={'prod-agenda'+(focus?' focus-agenda':'')}>
      <div className="row between wrap"><div><h2>{focus?'Uma atividade de cada vez':'Minha agenda'}</h2><p className="small muted">{pending.length?(focus?finished.length+' de '+todays.length+' atividades concluídas':fmtMin(minutesLeft)+' previstos nas atividades abertas'):'Tudo planejado para hoje está concluído.'}</p></div>{focus&&todays.length>0&&<div className="focus-agenda-progress"><span>{agendaPct}% da agenda</span><Meter value={finished.length} target={todays.length} label="Atividades do dia concluídas"/></div>}{(!focus||!pending.length)&&<button className="ghost" onClick={()=>setQuick(!quick)}>{quick?'Cancelar':'+ Nova tarefa'}</button>}</div>
      {quick&&(!focus||!pending.length)&&<form className="card prod-quick" onSubmit={quickAdd}><input name="title" required placeholder="O que você quer fazer?" aria-label="Título"/><select name="category" aria-label="Matéria">{Object.entries(TASK_CATS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><select name="minutes" aria-label="Duração" defaultValue="30">{[15,25,30,45,60,90,120].map(n=><option key={n} value={n}>{n} min</option>)}</select><button className="primary" disabled={busy}>Adicionar</button></form>}
      {sorted.length?<ul className="list">{(focus?[sorted[0]]:sorted).map(t=><TaskItem key={t.id} t={t} onChange={taskChanged} onError={setErr} visible={visible} focus={focus}/>)}</ul>:(focus?<div className={'card focus-empty'+(allDone?' agenda-success':'')}><span className="metric-icon tone-green"><MetricIcon name={allDone?'check':'time'}/></span><h2>{allDone?'Dia concluído!':'Agenda livre'}</h2><p className="muted">{allDone?'Você concluiu o que planejou. Aproveite o descanso.':'Escolha uma atividade que faça sentido para hoje.'}</p><button className="ghost" onClick={()=>setFocus(false)}>Voltar ao painel</button></div>:<p className={'card muted'+(allDone?' agenda-success':'')}>{todays.length?'Bom trabalho! Você concluiu o que planejou. Aproveite o descanso.':'Agenda livre. Escolha uma atividade que faça sentido para hoje.'}</p>)}
      {!focus&&finished.length>0&&<><button className="prod-disclosure" aria-expanded={showDone} onClick={()=>setShowDone(!showDone)}>{showDone?'−':'+'} {finished.length} concluída(s)</button>{showDone&&<ul className="list">{finished.map(t=><TaskItem key={t.id} t={t} onChange={taskChanged} onError={setErr} visible={visible}/>)}</ul>}</>}
    </section>
    <div style={{display:focus?'none':undefined}}><Goals onError={setErr} onSummary={reportGoals} onCelebrate={celebrate} active={visible&&!focus}/></div>
    {!focus&&<><section className="card prod-week tone-blue"><div className="row between wrap"><div><p className="prod-kicker">SEMANA ATUAL</p><h2>{fmtMin(weekTotal)} de estudo</h2><p className="muted small">{daysActive} {daysActive===1?'dia':'dias'} com estudo registrado</p></div><button className="ghost" onClick={()=>goto('semana')}>Ver semana ↗</button></div>
      <div className="week-momentum"><span className="week-consistency"><span className="week-dots" aria-hidden="true">{days.map(day=><i key={day.date} className={day.minutes>0?'studied':day.date===t0?'current':day.date>t0?'future':''}/>)}</span><span>{daysActive} de {elapsedDays} dias decorridos com registro</span></span>{comparison&&<span className={'week-comparison'+(difference>0?' positive':'')}><span>{difference>0?'↗ +'+fmtMin(difference):difference<0?'−'+fmtMin(-difference):'Mesmo tempo'}</span> vs. mesmo período da semana anterior</span>}</div>
      <div className="prod-chart" aria-label="Horas por dia">{days.map(x=><div key={x.date} className={(x.date===t0?'current ':'')+(x.date>t0?'future':'')}><span>{x.minutes?fmtMin(x.minutes):'—'}</span><div className="prod-chart-track"><i style={{height:x.minutes?Math.max(5,x.minutes/max*100)+'%':'0%'}}/></div><small>{x.label.slice(0,3)}</small></div>)}</div><p className="muted small">Tempo registrado é uma referência, não uma meta obrigatória. Descanso também faz parte.</p></section>
    {late.length>0&&<details className="card prod-external"><summary>{late.length} pendência(s) de dias anteriores</summary><p className="muted small">Remarque ou descarte o que não é mais prioridade.</p><ul className="list">{late.map(t=><TaskItem key={t.id} t={t} onChange={taskChanged} onError={setErr} visible={visible}/>)}</ul></details>}</>}
    <Achievement toast={toast} dismiss={dismiss}/>
  </>
}
