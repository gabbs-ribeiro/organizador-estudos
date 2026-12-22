import { useCallback, useEffect, useRef, useState } from 'react'
import { tasks, routines, goals } from '../services/api'
import PageSkeleton from '../components/PageSkeleton'
import Viewer from '../components/Viewer'
import RoutineEdit from '../components/RoutineEdit'
import { dateObject, shiftDate, planningWeekOffset, taskFromPlan } from '../lib/planning'
import { cleanMission, missionKey, missionMarker } from '../lib/quests'
import { iso, today, weekStart, addDays, DIAS, TASK_CATS, STATUS, fmtMin, fmtDur } from '../lib/util'

// Item compacto do dia: cor = matéria; preenchido = concluído, só contorno = ainda pendente.
function Item({ cls, title, meta, done, onOpen }) {
  return <li><button className={`wd-item ${cls}${done ? ' done' : ''}`} onClick={onOpen}><span className="wd-t">{title}</span><span className="wd-m">{meta}</span></button></li>
}
const weeksText = (off) => (off === 0 ? 'Esta semana' : off < 0 ? `${-off} ${off === -1 ? 'semana' : 'semanas'} atrás` : `Daqui a ${off} ${off === 1 ? 'semana' : 'semanas'}`)
const dm = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

const metaOf = (t) => [TASK_CATS[t.category] || t.category, `${fmtMin(t.est_minutes)} previstos`,
  t.actual_minutes != null ? `${fmtMin(t.actual_minutes)} reais` : t.work_seconds > 0 ? `Em atividade ${fmtDur(t.work_seconds)}` : null,
  t.paused_seconds > 0 ? `Pausado ${fmtDur(t.paused_seconds)}` : null].filter(Boolean).join(' · ')

export default function Week({active=true}) {
  const [loadedWeek,setLoadedWeek]=useState(null)
  const [selected,setSelected]=useState(today())
  const off=planningWeekOffset(selected)
  const [list, setList] = useState([]), [logs, setLogs] = useState([]), [rt, setRt] = useState([]), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [view, setView] = useState(null), [editing, setEditing] = useState(null)
  const start = addDays(weekStart(), off * 7)
  const [showForm,setShowForm]=useState(false),[editingTask,setEditingTask]=useState(null),[saving,setSaving]=useState(false)
  const [form,setForm]=useState({title:'',category:'logica',minutes:30,time:'',description:''})
  const gridRef = useRef(null), loadSequence=useRef(0)
  const chooseDay=date=>{if(saving||!date||!Number.isFinite(Date.parse(date)))return;setSelected(date);setEditingTask(null);setShowForm(false);setMsg('')}
  const goWeek=amount=>chooseDay(shiftDate(selected,amount*7))
  const blankForm=()=>({title:'',category:'logica',minutes:30,time:'',description:''})
  const openNew=()=>{setEditingTask(null);setForm(blankForm());setShowForm(true)}
  const openEdit=t=>{setEditingTask(t);setForm({title:t.title,category:t.category,minutes:t.est_minutes,time:t.start_time?.slice(0,5)||'',description:cleanMission(t.description)});setShowForm(true)}
  useEffect(() => { // no celular, abre já com o dia de hoje centralizado
    if(!active)return
    const g = gridRef.current, now = g?.querySelector('.wd.selected')
    if (g) g.scrollLeft = now ? Math.max(0, now.offsetLeft - (g.clientWidth - now.clientWidth) / 2) : 0
  }, [off,selected,active,loadedWeek])
  const load = useCallback(async () => {
    const seq=++loadSequence.current
    try {
      const a = iso(start), b = iso(addDays(start, 6))
      const [t, l, r] = await Promise.all([tasks.range(a, b), goals.logs(a, b), routines.list()])
      if(seq===loadSequence.current){setList(t); setLogs(l); setRt(r); setErr('');setLoadedWeek(off)}
    } catch (e) { if(seq===loadSequence.current){setErr(e.message);setLoadedWeek(off)} }
  }, [off]) // eslint-disable-line
  useEffect(() => { if(active)load() }, [load,active])
  async function add(e) {
    e.preventDefault();if(saving)return
    setSaving(true);setErr('');setMsg('')
    try{
      const row=taskFromPlan(form,selected)
      if(editingTask){
        const key=missionKey(editingTask.description)
        if(key)row.description=[row.description,missionMarker(key)].filter(Boolean).join('\n')
        await tasks.update(editingTask.id,row)
      }else await tasks.add(row)
      setForm(blankForm());setShowForm(false);setEditingTask(null);setMsg(editingTask?'Tarefa atualizada.':'Tarefa planejada para '+dateObject(selected).toLocaleDateString('pt-BR')+'.');await load()
    }catch(e){setErr(e.message)}finally{setSaving(false)}
  }
  async function removeTask(t){
    if(!window.confirm('Excluir a tarefa planejada "'+t.title+'"?'))return
    setSaving(true);try{await tasks.remove(t.id);setMsg('Tarefa removida.');await load()}catch(e){setErr(e.message)}finally{setSaving(false)}
  }
  async function planRoutine(){
    setSaving(true);setErr('')
    try{await tasks.generateDays(weekStart(dateObject(selected)),iso,selected);await load();setMsg('Rotina deste dia aplicada. Tarefas existentes foram preservadas.')}
    catch(e){setErr(e.message)}finally{setSaving(false)}
  }
  async function delRt(r) { if (window.confirm(`Remover "${r.title}" da rotina? Tarefas já geradas continuam.`)) try { await routines.remove(r.id); load() } catch (x) { setErr(x.message) } }
  const catOpts = Object.entries(TASK_CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)
  const minutesOfTasks = (items) => items.reduce((sum, task) => sum + (task.actual_minutes || 0), 0)
  const minutesOfLogs = (items) => items.reduce((sum, log) => sum + (log.actual_minutes || 0), 0)
  const weekTasks = (loadedWeek===off?list:[]).filter((task) => task.status !== 'nao_realizada' && task.category !== 'descanso')
  const theoryMinutes = minutesOfTasks(weekTasks)
  const practiceMinutes = minutesOfLogs(loadedWeek===off?logs:[])
  const totalMinutes = theoryMinutes + practiceMinutes
  const cats = [...new Set(weekTasks.map((t) => t.category))]
  const dayTasks=(loadedWeek===off?list:[]).filter(t=>t.task_date===selected&&t.status!=='nao_realizada')
  const planMinutes=dayTasks.filter(t=>!['concluida','adiada'].includes(t.status)&&t.category!=='descanso').reduce((a,t)=>a+(t.est_minutes||0),0)
  const dayLabel=dateObject(selected).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})
  const detailOf=t=>setView({kind:'Tarefa',date:dayLabel,title:t.note_title||t.title,sub:t.title+' · '+STATUS[t.status],body:t.note_body,meta:metaOf(t),addSource:t.note_title||t.note_body?{type:'task',id:t.id,date:t.task_date,title:t.note_title||t.title,body:t.note_body}:null})
  const selectField=(k,v)=>setForm(p=>({...p,[k]:v}))
  if(loadedWeek===null)return <PageSkeleton title="Mural da semana"/>
  return (
    <>
      <div className="wk">
        <header className="wk-head">
          <div><span className="wk-eyebrow">{weeksText(off)}</span><h1>Mural da semana</h1></div>
          <span className="wk-range">{dm(start)} – {dm(addDays(start, 6))}</span>
        </header>
        {err && <p role="alert" className="err">{err}</p>}{msg && <p role="status" className="ok">{msg}</p>}
        <div className="wk-top">
          <section className="study-summary" aria-label="Tempo de estudo da semana selecionada">
            <article className="study-stat study-total"><span className="muted small">Tempo de estudo</span><strong>{fmtMin(totalMinutes)}</strong><span className="muted small">Semana selecionada</span></article>
            <article className="study-stat"><span className="muted small">Atividades registradas</span><strong>{fmtMin(theoryMinutes)}</strong><span className="muted small">Tempo das tarefas</span></article>
            <article className="study-stat study-practice"><span className="muted small">Tempo de prática</span><strong>{fmtMin(practiceMinutes)}</strong><span className="muted small">Metas concluídas</span></article>
          </section>
          <nav className="wk-nav" aria-label="Trocar de semana">
            <button className="ghost" onClick={() => goWeek(-1)}>‹ Anterior</button><button className="ghost" onClick={()=>chooseDay(today())}>Atual</button>
            <button className="ghost" onClick={() => goWeek(1)}>Próxima ›</button>
          </nav>
        </div>
        <section className="card prod-day-picker" aria-label="Selecionar dia para planejar">
          <div className="row between wrap"><div><h2>Planeje seu dia</h2><p className="muted small">Selecione uma data ou toque em um dia do mural.</p></div><div className="row"><button className="ghost" aria-label="Dia anterior" onClick={()=>chooseDay(shiftDate(selected,-1))}>‹</button><input type="date" aria-label="Dia do planejamento" value={selected} onChange={e=>chooseDay(e.target.value)}/><button className="ghost" aria-label="Dia seguinte" onClick={()=>chooseDay(shiftDate(selected,1))}>›</button></div></div>
          <div className="row wrap prod-day-shortcuts">{[0,1,2].map((n)=><button key={n} className={selected===shiftDate(today(),n)?'primary':'ghost'} onClick={()=>chooseDay(shiftDate(today(),n))}>{['Hoje','Amanhã','Depois de amanhã'][n]}</button>)}</div>
          <div className="prod-day-summary"><div><strong>{dayLabel}</strong><p className="muted small">{dayTasks.length} tarefa(s) · {fmtMin(planMinutes)} previstas em aberto</p></div><div className="row wrap"><button className="ghost" disabled={saving} onClick={planRoutine}>Aplicar rotina</button><button className="primary" disabled={saving} onClick={openNew}>+ Nova tarefa</button></div></div>
          {showForm&&<form className="prod-plan-form" onSubmit={add}>
            <h3>{editingTask?'Editar tarefa':'Nova tarefa para '+dateObject(selected).toLocaleDateString('pt-BR')}</h3>
            <label className="prod-plan-wide">Título<input required autoFocus value={form.title} onChange={e=>selectField('title',e.target.value)} placeholder="Ex.: praticar SQL"/></label>
            <label>Matéria<select value={form.category} onChange={e=>selectField('category',e.target.value)}>{catOpts}</select></label>
            <label>Duração (min)<input required type="number" min="0" max="1440" value={form.minutes} onChange={e=>selectField('minutes',e.target.value)}/></label>
            <label>Horário (opcional)<input type="time" value={form.time} onChange={e=>selectField('time',e.target.value)}/></label>
            <label className="prod-plan-wide">Descrição (opcional)<textarea rows={2} value={form.description} onChange={e=>selectField('description',e.target.value)} placeholder="O que quero aprender ou entregar?"/></label>
            <div className="row prod-plan-wide"><button className="primary" disabled={saving}>{saving?'Salvando…':'Salvar tarefa'}</button><button type="button" className="ghost" onClick={()=>{setShowForm(false);setEditingTask(null)}}>Cancelar</button></div>
          </form>}
          {dayTasks.length===0?<p className="muted small prod-no-tasks">Nenhuma tarefa registrada neste dia.</p>:<div className="prod-day-list">{dayTasks.map(t=><article className="prod-day-task" key={t.id}><div><strong>{t.title}</strong><p className="small muted">{t.start_time?t.start_time.slice(0,5)+' · ':''}{TASK_CATS[t.category]||t.category} · {fmtMin(t.est_minutes)} · {STATUS[t.status]}</p>{cleanMission(t.description)&&<p className="small muted">{cleanMission(t.description)}</p>}</div><div className="row wrap"><button className="ghost" onClick={()=>detailOf(t)}>Ver</button>{t.status==='pendente'&&<><button className="ghost" disabled={saving} onClick={()=>openEdit(t)}>Editar</button><button className="ghost" disabled={saving} onClick={()=>removeTask(t)}>Excluir</button></>}</div></article>)}</div>}
        </section>
        {(cats.length > 0 || logs.length > 0) && <div className="wk-legend" aria-label="Legenda de cores">
          {cats.map((c) => <span key={c} className={`wk-chip c-${c}`}><i />{TASK_CATS[c] || c}</span>)}
          {logs.length > 0 && <span className="wk-chip c-pratica"><i />Prática</span>}
        </div>}
        <div className="wk-grid" ref={gridRef}>
          {DIAS.map((n, i) => {
            const day = addDays(start, i), date = iso(day), dt = list.filter((t) => t.task_date === date), dl = logs.filter((l) => l.log_date === date)
            const visibleTasks = dt.filter((t) => t.status !== 'nao_realizada')
            const nDone = visibleTasks.filter((t) => t.status === 'concluida').length, label = `${n}, ${date.split('-').reverse().join('/')}`
            const theory = minutesOfTasks(visibleTasks.filter(t=>t.category!=='descanso')), practice = minutesOfLogs(dl), total = theory + practice
            const mon = day.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
            return (
              <section key={i} className={`wd${date === today() ? ' now' : ''}${date===selected?' selected':''}`} aria-label={`${label}: ${fmtMin(total)} de estudo`}>
                <button className="prod-wd-select" aria-label={'Selecionar '+label} aria-pressed={date===selected} onClick={()=>chooseDay(date)}><span className="wd-head"><span className="wd-name">{n.slice(0, 3)}</span>{visibleTasks.length>0&&<span className="pill" title="Tarefas concluídas">{nDone}/{visibleTasks.length}</span>}</span><span className="wd-date">{date.slice(8)}<small>{mon}</small></span></button>
                <div className={`wd-hours${total === 0 ? ' zero' : ''}`}><strong>{fmtMin(date>today()?visibleTasks.filter(t=>!['concluida','adiada'].includes(t.status)&&t.category!=='descanso').reduce((a,t)=>a+(t.est_minutes||0),0):total)}</strong><span>{date>today()?'planejadas':'estudadas'}</span></div>{date===today()&&<p className="prod-planned-min small">{fmtMin(visibleTasks.filter(t=>!['concluida','adiada'].includes(t.status)&&t.category!=='descanso').reduce((a,t)=>a+(t.est_minutes||0),0))} previstas</p>}
                <div className="wd-split" role="img" aria-label={`Atividades ${fmtMin(theory)}, prática ${fmtMin(practice)}`}>
                  {total > 0 && <><i className="t" style={{ width: `${(theory / total) * 100}%` }} /><i className="p" style={{ width: `${(practice / total) * 100}%` }} /></>}
                </div>
                {total > 0 && <div className="wd-legend"><span><i className="t" />{fmtMin(theory)} atividades</span><span><i className="p" />{fmtMin(practice)} prática</span></div>}
                {visibleTasks.length + dl.length === 0 ? <p className="wd-empty">Sem registros</p> : <ul className="wd-list">
                  {visibleTasks.map((t) => <Item key={t.id} cls={`c-${t.category}`} done={t.status === 'concluida'} title={t.note_title || t.title}
                    meta={`${TASK_CATS[t.category] || t.category} · ${t.actual_minutes != null ? fmtMin(t.actual_minutes) : `${fmtMin(t.est_minutes)} prev.`}${t.status !== 'concluida' && t.status !== 'pendente' ? ` · ${STATUS[t.status]}` : ''}`}
                    onOpen={() => setView({ kind: 'Tarefa', date: label, title: t.note_title || t.title, sub: `${t.title} · ${STATUS[t.status]}`, body: t.note_body, meta: metaOf(t), addSource: t.note_title || t.note_body ? { type: 'task', id: t.id, date: t.task_date, title: t.note_title || t.title, body: t.note_body } : null })} />)}
                  {dl.map((l) => <Item key={l.id} cls="c-pratica" done title={l.note_title || l.study_goals?.title || 'Meta'} meta={`Prática · ${fmtMin(l.actual_minutes || 0)}`}
                    onOpen={() => setView({ kind: 'Realização', date: label, title: l.note_title || l.study_goals?.title || 'Meta', sub: l.study_goals?.title, body: l.note_body, addSource: l.note_title || l.note_body ? { type: 'goal_log', id: l.id, date: l.log_date, title: l.note_title || l.study_goals?.title || 'Meta', body: l.note_body } : null })} />)}
                </ul>}
              </section>)
          })}
        </div>
      </div>
      {view && <Viewer active={active} v={view} onClose={() => setView(null)} />}
      {editing && <RoutineEdit r={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} onError={setErr} />}
      <details className="manage"><summary>Gerenciar rotina padrão</summary>
        <h2>Rotina padrão</h2><p className="muted small">Modelo dos próximos dias. Ao editar, você escolhe se vale também para as tarefas pendentes já geradas.</p>
        <ul className="list">{rt.map((r) => <li key={r.id} className="task"><div><b>{DIAS[r.weekday]}: {r.title}</b><span className="muted">{r.start_time ? ` · ${r.start_time.slice(0, 5)}` : ''} · {r.minutes} min</span>{r.description && <p className="muted small">{r.description}</p>}</div>
          <div className="row"><button className="ghost" onClick={() => setEditing(r)}>Editar</button><button className="ghost" onClick={() => delRt(r)}>Remover</button></div></li>)}</ul>
      </details>
    </>
  )
}
