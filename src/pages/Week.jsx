import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { tasks, routines, goals } from '../services/api'
import PageSkeleton from '../components/PageSkeleton'
import Viewer from '../components/Viewer'
import RoutineEdit from '../components/RoutineEdit'
import { dateObject, shiftDate, taskFromPlan } from '../lib/planning'
import { cleanMission, missionKey, missionMarker } from '../lib/quests'
import { iso, today, weekStart, addDays, DIAS, TASK_CATS, STATUS, fmtMin, fmtDur } from '../lib/util'
import { weekBoard } from '../lib/weekBoard'
import './week.css'

const blankForm = () => ({title:'', category:'logica', minutes:30, time:'', description:''})
const shortDate = d => d.toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'})
const fullDate = date => dateObject(date).toLocaleDateString('pt-BR', {weekday:'long', day:'numeric', month:'long'})
const prettyDate = date => fullDate(date).replace(/^./, c => c.toUpperCase())
const metaOf = t => [TASK_CATS[t.category] || t.category, `${fmtMin(t.est_minutes)} previstos`,
  t.actual_minutes != null ? `${fmtMin(t.actual_minutes)} reais` : t.work_seconds > 0 ? `Em atividade ${fmtDur(t.work_seconds)}` : null,
  t.paused_seconds > 0 ? `Pausado ${fmtDur(t.paused_seconds)}` : null].filter(Boolean).join(' · ')

const iconPaths = {
  left: <path d="m15 18-6-6 6-6"/>,
  right: <path d="m9 18 6-6-6-6"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  calendar: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16"/></>,
  check: <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
  note: <><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10zM13 3v7h7M8 14h8m-8 3h5"/></>,
  repeat: <><path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/></>,
}
function Icon({name, size=18}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[name]}</svg>
}
function Meter({label, percent}) {
  return <div className="week-board-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{width:`${percent}%`}}/></div>
}
function Stat({icon, tone, label, value, children}) {
  return <article className={'week-board-stat '+tone}><div className="week-stat-heading"><span className="week-stat-icon"><Icon name={icon}/></span><span>{label}</span></div><strong>{value}</strong>{children}</article>
}
function TaskRow({task:t, saving, onOpen, onEdit, onRemove}) {
  const description = cleanMission(t.description)
  return <li className={`week-task-row c-${t.category}`}>
    <div className="week-task-time"><strong>{t.start_time?.slice(0,5)||'—'}</strong><small>{fmtMin(t.est_minutes||0)}</small></div>
    <div className="week-task-content">
      <div className="week-task-title"><span className="week-category-dot"/><button className="week-title-link" onClick={()=>onOpen(t)}>{t.title}</button></div>
      <div className="week-task-meta"><span>{TASK_CATS[t.category]||t.category}</span><span className={`week-status ${t.status}`}>{STATUS[t.status]||t.status}</span>{t.actual_minutes!=null&&<span>{fmtMin(t.actual_minutes)} registradas</span>}</div>
      {description&&<p>{description}</p>}
      {(t.note_title||t.note_body)&&<button className="week-note-link" onClick={()=>onOpen(t)}><Icon name="note" size={14}/>{t.note_title||'Anotação da atividade'}</button>}
    </div>
    <div className="week-task-actions">
      {t.status==='pendente'?<><button className="ghost" disabled={saving} onClick={()=>onEdit(t)}>Editar</button><button className="week-delete" disabled={saving} onClick={()=>onRemove(t)} aria-label={`Excluir ${t.title}`}>Excluir</button></>:<button className="ghost" onClick={()=>onOpen(t)}>Ver</button>}
    </div>
  </li>
}
export default function Week({active=true}) {
  const [selected,setSelected] = useState(today)
  const startDate = iso(weekStart(dateObject(selected)))
  const start = useMemo(()=>dateObject(startDate),[startDate])
  const [data,setData] = useState(null)
  const [loadError,setLoadError] = useState(null)
  const [err,setErr] = useState(''), [msg,setMsg] = useState('')
  const [view,setView] = useState(null), [editing,setEditing] = useState(null)
  const [showForm,setShowForm] = useState(false), [editingTask,setEditingTask] = useState(null), [saving,setSaving] = useState(false)
  const [form,setForm] = useState(blankForm)
  const loadSequence = useRef(0)
  const currentDay = today()
  const ready = data?.week===startDate
  const load = useCallback(async () => {
    const seq = ++loadSequence.current
    setLoadError(null)
    try {
      const [list,logs,rt] = await Promise.all([tasks.range(startDate,iso(addDays(start,6))),goals.logs(startDate,iso(addDays(start,6))),routines.list()])
      if(seq===loadSequence.current) setData({week:startDate,list,logs,rt})
    } catch(e) {
      if(seq===loadSequence.current) setLoadError({week:startDate,message:e.message})
    }
  },[startDate,start])
  useEffect(()=>{if(active)load();return()=>{++loadSequence.current}},[load,active])

  const chooseDay = date => {
    if(saving||!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||iso(dateObject(date))!==date||date===selected)return
    setSelected(date);setEditingTask(null);setShowForm(false);setMsg('');setErr('')
  }
  const goWeek = amount => chooseDay(shiftDate(selected,amount*7))
  const openNew = ()=>{setEditingTask(null);setForm(blankForm());setShowForm(true);setErr('')}
  const openEdit = t=>{setEditingTask(t);setForm({title:t.title,category:t.category,minutes:t.est_minutes,time:t.start_time?.slice(0,5)||'',description:cleanMission(t.description)});setShowForm(true);setErr('')}
  const closeForm = ()=>{setShowForm(false);setEditingTask(null)}
  const selectField = (k,v)=>setForm(p=>({...p,[k]:v}))
  async function add(e) {
    e.preventDefault();if(saving)return
    setSaving(true);setErr('');setMsg('')
    try {
      const row=taskFromPlan(form,selected)
      if(editingTask){
        const key=missionKey(editingTask.description)
        if(key)row.description=[row.description,missionMarker(key)].filter(Boolean).join('\n')
        await tasks.update(editingTask.id,row)
      }else await tasks.add(row)
      setForm(blankForm());closeForm()
      setMsg(editingTask?'Tarefa atualizada.':'Tarefa planejada para '+shortDate(dateObject(selected))+'.')
      await load()
    }catch(e){setErr(e.message)}finally{setSaving(false)}
  }
  async function removeTask(t){
    if(saving||!window.confirm('Excluir a tarefa planejada "'+t.title+'"?'))return
    setSaving(true);setErr('');setMsg('')
    try{await tasks.remove(t.id);if(editingTask?.id===t.id)closeForm();setMsg('Tarefa removida.');await load()}catch(e){setErr(e.message)}finally{setSaving(false)}
  }
  async function planRoutine(){
    if(saving)return
    setSaving(true);setErr('');setMsg('')
    try{await tasks.generateDays(weekStart(dateObject(selected)),iso,selected);await load();setMsg('Rotina deste dia aplicada. Tarefas existentes foram preservadas.')}
    catch(e){setErr(e.message)}finally{setSaving(false)}
  }
  async function delRt(r) {
    if(saving||!window.confirm(`Remover "${r.title}" da rotina? Tarefas já geradas continuam.`))return
    setSaving(true);setErr('');setMsg('')
    try{await routines.remove(r.id);await load();setMsg('Atividade removida da rotina padrão.')}catch(e){setErr(e.message)}finally{setSaving(false)}
  }

  const board=useMemo(()=>weekBoard(ready?data.list:[],ready?data.logs:[],start),[ready,data,start])
  const {days,totals,recordedDays}=board
  const day=days.find(d=>d.date===selected)
  const routine=ready?data.rt:[]
  const routineForDay=routine.filter(r=>r.weekday===dateObject(selected).getDay())
  const detailOf=t=>setView({kind:'Tarefa',date:prettyDate(t.task_date),title:t.note_title||t.title,sub:t.title+' · '+STATUS[t.status],body:t.note_body,meta:metaOf(t),addSource:t.note_title||t.note_body?{type:'task',id:t.id,date:t.task_date,title:t.note_title||t.title,body:t.note_body}:null})
  const detailOfLog=l=>setView({kind:'Realização',date:prettyDate(l.log_date),title:l.note_title||l.study_goals?.title||'Meta',sub:l.study_goals?.title,body:l.note_body,meta:fmtMin(l.actual_minutes||0)+' de prática',addSource:l.note_title||l.note_body?{type:'goal_log',id:l.id,date:l.log_date,title:l.note_title||l.study_goals?.title||'Meta',body:l.note_body}:null})
  const dayGroups=[['A fazer',day.open],['Concluídas',day.completed],['Adiadas',day.deferred]]
  const isCurrentWeek=iso(weekStart())===startDate
  const failure=loadError?.week===startDate?loadError.message:null
  const end=addDays(start,6)
  const dateRange=start.getFullYear()===end.getFullYear()?`${shortDate(start)} – ${shortDate(end)} · ${end.getFullYear()}`:`${shortDate(start)}/${start.getFullYear()} – ${shortDate(end)}/${end.getFullYear()}`
  if(!data&&!failure)return <PageSkeleton title="Mural da semana"/>
  return <div className="week-board">
    <header className="week-board-header">
      <div><h1>Mural da semana</h1><p className="muted">Selecione um dia para consultar ou planejar suas atividades.</p></div>
      <div className="week-header-actions"><button className="ghost" disabled={saving||selected===currentDay} onClick={()=>chooseDay(currentDay)}>Hoje</button><label className="week-date-control"><span className="sr-only">Ir para uma data</span><input type="date" aria-label="Dia do planejamento" disabled={saving} value={selected} onChange={e=>chooseDay(e.target.value)}/></label></div>
    </header>
    {failure&&<div className="week-board-feedback error" role="alert"><span>Não foi possível carregar a semana: {failure}</span><button className="ghost" onClick={load}>Tentar novamente</button></div>}
    <section className="week-calendar" aria-label="Calendário semanal">
      <div className="week-calendar-head"><div><h2>{isCurrentWeek?'Esta semana':'Semana selecionada'}</h2><span>{dateRange}</span></div><nav className="week-nav" aria-label="Trocar de semana"><button className="ghost week-icon-button" aria-label="Semana anterior" disabled={saving} onClick={()=>goWeek(-1)}><Icon name="left"/></button><button className="ghost week-icon-button" aria-label="Próxima semana" disabled={saving} onClick={()=>goWeek(1)}><Icon name="right"/></button></nav></div>
      <div className="week-days">
        {days.map(d=>{
          const future=d.date>currentDay, isToday=d.date===currentDay, chosen=d.date===selected
          const amount=future?d.remainingMinutes:d.recordedMinutes
          return <button key={d.date} className={`week-day${chosen?' selected':''}${isToday?' is-today':''}${future?' future':''}`} disabled={saving} onClick={()=>chooseDay(d.date)} aria-pressed={chosen} aria-current={isToday?'date':undefined} aria-label={`Selecionar ${fullDate(d.date)}${ready?`, ${d.completed.length} de ${d.tasks.length} tarefas concluídas, ${fmtMin(amount)} ${future?'em aberto':'registradas'}`:''}`}>
            <span className="week-day-top"><span>{d.name.slice(0,3)}</span>{isToday&&<i title="Hoje"/>}</span>
            <strong className="week-day-number">{d.date.slice(8)}</strong>
            <span className="week-day-hours">{ready&&amount?fmtMin(amount):'—'}<small>{ready&&amount?(future?' prev.':' real'):''}</small></span>
            <span className="week-day-count">{ready&&d.tasks.length?`${d.completed.length}/${d.tasks.length}`:'—'}<small>{ready&&d.tasks.length?' tarefas':''}</small></span>
            <span className="week-day-track"><i style={{width:`${ready?d.percent:0}%`}}/></span>
          </button>
        })}
      </div>
      <div className="week-calendar-foot"><span className="week-calendar-key"><i/> Hoje <span className="week-key-spacer"/> <i className="green"/> Concluídas</span><div className="week-shortcuts"><button aria-pressed={selected===shiftDate(currentDay,1)} disabled={saving} onClick={()=>chooseDay(shiftDate(currentDay,1))}>Amanhã</button><button aria-pressed={selected===shiftDate(currentDay,2)} disabled={saving} onClick={()=>chooseDay(shiftDate(currentDay,2))}>Depois de amanhã</button></div></div>
    </section>
    {!ready?<section className="week-loading" aria-busy={!failure}><p className="muted">{failure?'Selecione outra semana ou tente carregar novamente.':'Carregando atividades…'}</p></section>:<>
      <section className="week-stats" aria-label="Resumo semanal">
        <Stat icon="clock" tone="blue" label="Estudo registrado" value={fmtMin(totals.recordedMinutes)}><small>{recordedDays} {recordedDays===1?'dia registrado':'dias registrados'}</small><div className="week-split"><i style={{width:totals.recordedMinutes?`${totals.activityMinutes/totals.recordedMinutes*100}%`:'0%'}}/><i style={{width:totals.recordedMinutes?`${totals.practiceMinutes/totals.recordedMinutes*100}%`:'0%'}}/></div><div className="week-split-label"><span><i/>{fmtMin(totals.activityMinutes)} atividades</span><span><i/>{fmtMin(totals.practiceMinutes)} prática</span></div></Stat>
        <Stat icon="calendar" tone="violet" label="Planejamento em aberto" value={fmtMin(totals.remainingMinutes)}><small>{totals.open.length} {totals.open.length===1?'tarefa aberta':'tarefas abertas'} na semana</small></Stat>
        <Stat icon="check" tone="green" label="Tarefas concluídas" value={<>{totals.completed.length}<span> / {totals.tasks.length}</span></>}><Meter label="Progresso semanal" percent={totals.percent}/><small>{totals.tasks.length?`${totals.percent}% da agenda semanal`:'Sem tarefas planejadas'}</small></Stat>
      </section>
      {(err||msg)&&<div className={`week-board-feedback ${err?'error':'success'}`} role={err?'alert':'status'}>{err||msg}</div>}
      <div className="week-day-workspace" key={selected}>
        <section className="week-agenda" aria-label="Agenda do dia selecionado">
          <div className="week-agenda-head"><div><p className="week-section-label">{selected===currentDay?'Agenda de hoje':selected>currentDay?'Planejamento':'Histórico do dia'}</p><h2>{prettyDate(selected)}</h2></div><button className="primary week-add" disabled={saving||showForm} onClick={openNew}><Icon name="plus" size={16}/>Nova tarefa</button></div>
          {showForm&&<form className="prod-plan-form week-plan-form" onSubmit={add}>
            <h3>{editingTask?'Editar tarefa':'Nova tarefa'}</h3>
            <label className="prod-plan-wide">Título<input required autoFocus value={form.title} onChange={e=>selectField('title',e.target.value)} placeholder="Ex.: praticar SQL"/></label>
            <label>Matéria<select value={form.category} onChange={e=>selectField('category',e.target.value)}>{Object.entries(TASK_CATS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
            <label>Duração (min)<input required type="number" min="0" max="1440" value={form.minutes} onChange={e=>selectField('minutes',e.target.value)}/></label>
            <label>Horário (opcional)<input type="time" value={form.time} onChange={e=>selectField('time',e.target.value)}/></label>
            <label className="prod-plan-wide">Descrição (opcional)<textarea rows={2} value={form.description} onChange={e=>selectField('description',e.target.value)} placeholder="O que quero aprender ou entregar?"/></label>
            <div className="row prod-plan-wide"><button className="primary" disabled={saving}>{saving?'Salvando…':'Salvar tarefa'}</button><button type="button" className="ghost" disabled={saving} onClick={closeForm}>Cancelar</button></div>
          </form>}
          {!day.tasks.length&&!showForm&&<div className="week-empty"><span className="week-empty-icon"><Icon name="calendar" size={26}/></span><h3>Nenhuma tarefa neste dia</h3><p>{selected>=currentDay?'Planeje o que pretende estudar ou use sua rotina.':'Não há atividades registradas nesta data.'}</p><button className="ghost" disabled={saving} onClick={openNew}><Icon name="plus" size={16}/>Planejar atividade</button></div>}
          {dayGroups.filter(([,items])=>items.length>0).map(([label,items])=><div className="week-task-group" key={label}><h3>{label} <span>{items.length}</span></h3><ul>{items.map(t=><TaskRow key={t.id} task={t} saving={saving} onOpen={detailOf} onEdit={openEdit} onRemove={removeTask}/>)}</ul></div>)}
          {day.logs.length>0&&<div className="week-task-group week-practice-group"><h3>Prática registrada <span>{day.logs.length}</span></h3><ul>{day.logs.map(l=><li className="week-log-row" key={l.id}><span className="week-log-icon"><Icon name="check"/></span><button className="week-title-link" onClick={()=>detailOfLog(l)}>{l.note_title||l.study_goals?.title||'Meta'}</button><span>{fmtMin(l.actual_minutes||0)}</span><button className="ghost" onClick={()=>detailOfLog(l)}>Ver</button></li>)}</ul></div>}
        </section>
        <aside className="week-side">
          <section className="week-side-card" aria-label="Resumo do dia"><h3>Resumo do dia</h3><div className="week-daily-progress"><strong>{day.completed.length}<span> / {day.tasks.length}</span></strong><span>tarefas concluídas</span></div><Meter label="Progresso diário" percent={day.percent}/><dl className="week-daily-details"><div><dt><i className="blue"/>Atividades registradas</dt><dd>{fmtMin(day.activityMinutes)}</dd></div><div><dt><i className="green"/>Tempo de prática</dt><dd>{fmtMin(day.practiceMinutes)}</dd></div><div><dt><i className="violet"/>Tempo em aberto</dt><dd>{fmtMin(day.remainingMinutes)}</dd></div></dl></section>
          <section className="week-side-card week-routine"><div className="week-routine-title"><Icon name="repeat"/><h3>Rotina padrão</h3></div><p>{routineForDay.length? `${routineForDay.length} ${routineForDay.length===1?'atividade para':'atividades para'} ${day.name.toLowerCase()}.`:routine.length?'Nenhuma atividade da rotina neste dia.':'Gere as atividades da rotina para esta data.'}</p><button className="ghost" disabled={saving||(routine.length>0&&!routineForDay.length)} onClick={planRoutine}>Aplicar rotina</button><small>Tarefas existentes serão preservadas.</small></section>
        </aside>
      </div>
      <details className="week-manage"><summary><Icon name="repeat"/><span>Gerenciar rotina padrão</span><span className="week-manage-count">{routine.length} atividades</span></summary><div className="week-manage-body"><p className="muted small">Edite o modelo dos seus próximos dias e escolha se as tarefas pendentes já geradas também devem mudar.</p>{routine.length===0&&<p className="muted small">Nenhuma atividade na rotina.</p>}{DIAS.map((name,index)=>{
        const entries=routine.filter(r=>r.weekday===index)
        return entries.length>0&&<div key={name} className="week-task-group"><h3>{name}</h3><ul>{entries.map(r=><li className="week-routine-row" key={r.id}><div><strong>{r.title}</strong><p className="muted small">{r.start_time?`${r.start_time.slice(0,5)} · `:''}{TASK_CATS[r.category]||r.category} · {r.minutes} min</p>{r.description&&<p className="muted small">{r.description}</p>}</div><div className="week-task-actions"><button className="ghost" disabled={saving} onClick={()=>setEditing(r)}>Editar</button><button className="week-delete" disabled={saving} onClick={()=>delRt(r)}>Remover</button></div></li>)}</ul></div>
      })}</div></details>
    </>}
    {view&&<Viewer active={active} v={view} onClose={()=>setView(null)}/>}
    {editing&&<RoutineEdit r={editing} onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);load()}} onError={setErr}/>}
  </div>
}
