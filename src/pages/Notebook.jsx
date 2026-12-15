import { useCallback, useEffect, useState } from 'react'
import { notebook } from '../services/api'
import NoteScreen from '../components/NoteScreen'

const SRC = { manual: 'Anotação', task: 'Tarefa', goal_log: 'Realização' }
const dmy = (d) => (d ? d.split('-').reverse().join('/') : '')
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
// cada matéria ganha uma cor pela ordem de criação (as 8 primeiras não se repetem e a cor não muda depois)
const COLORS = ['#ff9f5a', '#4fd1c5', '#f26d9b', '#b08cff', '#6ec1ff', '#7ee0a3', '#ffd166', '#ff8a80']
const lastUpdate = (list) => list.reduce((m, n) => { const d = (n.updated_at || n.created_at || '').slice(0, 10); return d > m ? d : m }, '')

// Caderno: um card por matéria. Clicar no card abre as anotações; clicar na anotação abre a tela cheia.
export default function Notebook() {
  const [subs, setSubs] = useState([]), [notes, setNotes] = useState([]), [open, setOpen] = useState(null), [err, setErr] = useState('')
  const [loadingSubjects, setLoadingSubjects] = useState(true)
  const [name, setName] = useState(''), [adding, setAdding] = useState(false), [screen, setScreen] = useState(null)
  const load = useCallback(async () => {
    setErr(''); setLoadingSubjects(true)
    const subjectsLoad = notebook.subjects().then(setSubs).catch((e) => setErr(e.message)).finally(() => setLoadingSubjects(false))
    const notesLoad = notebook.notes().then(setNotes).catch((e) => setErr((current) => current || e.message))
    await Promise.all([subjectsLoad, notesLoad])
  }, [])
  useEffect(() => { load() }, [load])
  const rank = new Map([...subs].sort((x, y) => (x.created_at || '').localeCompare(y.created_at || '')).map((x, i) => [x.id, i]))
  const colorOf = (id) => COLORS[(rank.get(id) || 0) % COLORS.length]
  const guard = async (fn) => { try { await fn(); await load() } catch (e) { setErr(/duplicate/i.test(e.message) ? 'Já existe uma matéria com esse nome.' : e.message) } }
  const addSub = (e) => { e.preventDefault(); const n = name.trim(); if (!n) return; guard(async () => { const s = await notebook.addSubject(n); setOpen(s.id); setName(''); setAdding(false) }) }
  const delSub = (s, count) => window.confirm(`Excluir a matéria "${s.name}" e suas ${count} anotações? Isso não pode ser desfeito.`) && guard(() => notebook.removeSubject(s.id))
  const moveNote = async (id, subjectId) => {
    const moved = await notebook.moveNote(id, subjectId)
    const subject = subs.find((s) => s.id === subjectId)
    setScreen((current) => current?.note.id === id ? { ...current, note: moved, subject } : current)
    setOpen(subjectId)
    await load()
    return moved
  }
  return (
    <>
      <header className="pg-head">
        <div><span className="wk-eyebrow">{loadingSubjects ? 'Suas matérias' : `${plural(subs.length, 'matéria', 'matérias')} · ${plural(notes.length, 'anotação', 'anotações')}`}</span><h1>Caderno</h1></div>
      </header>
      {err && <p role="alert" className="err">{err}</p>}
      {loadingSubjects ? <p className="empty">Carregando matérias…</p> : subs.length === 0 ? <p className="empty">Nenhuma matéria ainda. Use o + abaixo para criar a primeira (ex.: Java, Algoritmos, Banco de dados).</p> :
        <div className="sj-grid">
          {subs.map((s) => {
            const list = notes.filter((n) => n.subject_id === s.id), isOpen = open === s.id, upd = lastUpdate(list)
            return (
              <section key={s.id} className={`sj${isOpen ? ' open' : ''}`} style={{ '--c': colorOf(s.id) }}>
                <button className="sj-top" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.id)}>
                  <span className="sj-row"><span className="sj-badge" aria-hidden="true">{s.name.trim().charAt(0).toUpperCase()}</span><span className="sj-count">{plural(list.length, 'anotação', 'anotações')}</span></span>
                  <span className="sj-name">{s.name}</span>
                  {!isOpen && <>
                    <span className="sj-prev">{list.length === 0 ? <span className="none">Nenhuma anotação ainda</span> : list.slice(0, 3).map((n) => <span key={n.id}>{n.title}</span>)}</span>
                    {upd && <span className="sj-foot">Atualizado em {dmy(upd).slice(0, 5)}</span>}
                  </>}
                </button>
                {isOpen && <div className="sj-body">
                  {list.length === 0 ? <p className="empty">Nenhuma anotação nesta matéria.</p> : <div className="sj-notes">{list.map((n) =>
                    <button key={n.id} className="entry" onClick={() => setScreen({ note: n, subject: s })}><span className="et">{n.title}</span><span className="muted small">{SRC[n.source_type]} · {dmy(n.source_date || n.created_at.slice(0, 10))}</span></button>)}</div>}
                  <div className="sj-actions">
                    <button className="primary" onClick={() => setScreen({ note: { subject_id: s.id, title: '', body: null, body_html: null, source_type: 'manual' }, subject: s, editing: true })}>Nova anotação</button>
                    <button className="ghost" onClick={() => delSub(s, list.length)}>Excluir matéria</button></div>
                </div>}
              </section>)
          })}
        </div>}
      <div className="nb-add">
        {adding && <form onSubmit={addSub}><input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da matéria (ex.: Java)" aria-label="Nome da matéria" /><button className="primary">Criar</button></form>}
        <button className={`nb-plus${adding ? ' on' : ''}`} onClick={() => setAdding(!adding)} aria-label="Nova matéria" aria-expanded={adding} title="Nova matéria">+</button>
      </div>
      {screen && <NoteScreen key={screen.note.id || 'nova'} note={screen.note} subject={screen.subject} subjects={subs} startEditing={screen.editing}
        onClose={() => setScreen(null)} onChanged={load} onMove={moveNote} onDelete={(id) => { setScreen(null); guard(() => notebook.removeNote(id)) }} />}
    </>
  )
}
