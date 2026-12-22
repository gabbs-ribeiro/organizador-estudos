import { useCallback, useEffect, useRef, useState } from 'react'
import { tasks, routines, goals } from '../services/api'
import Viewer from '../components/Viewer'
import RoutineEdit from '../components/RoutineEdit'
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

export default function Week() {
  const [off, setOff] = useState(0), [list, setList] = useState([]), [logs, setLogs] = useState([]), [rt, setRt] = useState([]), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [view, setView] = useState(null), [editing, setEditing] = useState(null)
  const start = addDays(weekStart(), off * 7)
  const gridRef = useRef(null)
  useEffect(() => { // no celular, abre já com o dia de hoje centralizado
    const g = gridRef.current, now = g?.querySelector('.wd.now')
    if (g) g.scrollLeft = now ? Math.max(0, now.offsetLeft - (g.clientWidth - now.clientWidth) / 2) : 0
  }, [off])
  const load = useCallback(async () => {
    try {
      const a = iso(start), b = iso(addDays(start, 6))
      const [t, l, r] = await Promise.all([tasks.range(a, b), goals.logs(a, b), routines.list()])
      setList(t); setLogs(l); setRt(r); setErr('')
    } catch (e) { setErr(e.message) }
  }, [off]) // eslint-disable-line
  useEffect(() => { load() }, [load])
  async function add(e) {
    e.preventDefault(); const f = new FormData(e.target)
    if (!f.get('title').trim()) return setErr('Informe um título.')
    try { await tasks.add({ title: f.get('title').trim(), task_date: f.get('date'), category: f.get('category'), est_minutes: +f.get('min') || 0, description: f.get('desc') || null }); e.target.reset(); setMsg('Tarefa adicionada.'); load() } catch (x) { setErr(x.message) }
  }
  async function delRt(r) { if (window.confirm(`Remover "${r.title}" da rotina? Tarefas já geradas continuam.`)) try { await routines.remove(r.id); load() } catch (x) { setErr(x.message) } }
  const catOpts = Object.entries(TASK_CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)
  const minutesOfTasks = (items) => items.reduce((sum, task) => sum + (task.actual_minutes || 0), 0)
  const minutesOfLogs = (items) => items.reduce((sum, log) => sum + (log.actual_minutes || 0), 0)
  const weekTasks = list.filter((task) => task.status !== 'nao_realizada' && task.category !== 'descanso')
  const theoryMinutes = minutesOfTasks(weekTasks)
  const practiceMinutes = minutesOfLogs(logs)
  const totalMinutes = theoryMinutes + practiceMinutes
  const cats = [...new Set(weekTasks.map((t) => t.category))]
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
            <button className="ghost" onClick={() => setOff(off - 1)}>‹ Anterior</button>
            <button className="ghost" onClick={() => setOff(off + 1)}>Próxima ›</button>
          </nav>
        </div>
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
              <section key={i} className={`wd${date === today() ? ' now' : ''}`} aria-label={`${label}: ${fmtMin(total)} de estudo`}>
                <div className="wd-head"><span className="wd-name">{n.slice(0, 3)}</span>{visibleTasks.length > 0 && <span className="pill" title="Tarefas concluídas">{nDone}/{visibleTasks.length}</span>}</div>
                <div className="wd-date">{date.slice(8)}<small>{mon}</small></div>
                <div className={`wd-hours${total === 0 ? ' zero' : ''}`}><strong>{fmtMin(total)}</strong><span>estudadas</span></div>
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
      {view && <Viewer v={view} onClose={() => setView(null)} />}
      {editing && <RoutineEdit r={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} onError={setErr} />}
      <details className="manage"><summary>Gerenciar tarefas e rotina padrão</summary>
        <h2>Nova tarefa</h2>
        <form className="form" onSubmit={add}><input name="title" placeholder="Título" required /><input name="date" type="date" defaultValue={iso(start)} required />
          <select name="category">{catOpts}</select><input name="min" type="number" min="0" placeholder="Minutos" defaultValue="30" /><input name="desc" placeholder="Descrição (opcional)" /><button className="primary">Adicionar tarefa</button></form>
        <h2>Rotina padrão</h2><p className="muted small">Modelo dos próximos dias. Ao editar, você escolhe se vale também para as tarefas pendentes já geradas.</p>
        <ul className="list">{rt.map((r) => <li key={r.id} className="task"><div><b>{DIAS[r.weekday]}: {r.title}</b><span className="muted">{r.start_time ? ` · ${r.start_time.slice(0, 5)}` : ''} · {r.minutes} min</span>{r.description && <p className="muted small">{r.description}</p>}</div>
          <div className="row"><button className="ghost" onClick={() => setEditing(r)}>Editar</button><button className="ghost" onClick={() => delRt(r)}>Remover</button></div></li>)}</ul>
      </details>
    </>
  )
}
