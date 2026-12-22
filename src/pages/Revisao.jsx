import { useCallback, useEffect, useState } from 'react'
import { notebook, quiz, gerarPerguntas } from '../services/api'
import { dueSession, dailySession, reviewPatch } from '../lib/quiz'
import { today } from '../lib/util'

const dmy = (d) => (d ? d.split('-').reverse().join('/') : '')
const EMPTY = { note_id: '', question: '', options: ['', '', '', ''], correct: 0, explanation: '' }

export default function Revisao() {
  const [qs, setQs] = useState(null), [notes, setNotes] = useState([]), [subs, setSubs] = useState([]), [err, setErr] = useState('')
  const [limit, setLimit] = useState(5)
  const [extra,setExtra] = useState(false)
  const [mode, setMode] = useState('estudar'), [picked, setPicked] = useState(null)
  const [search, setSearch] = useState('')
  const [noteId, setNoteId] = useState(''), [busy, setBusy] = useState(false), [form, setForm] = useState(EMPTY)

  const load = useCallback(async () => {
    try { const [q, n, s] = await Promise.all([quiz.list(), notebook.notes(), notebook.subjects()]); setQs(q); setNotes(n); setSubs(s) }
    catch (e) { setErr(e.message); setQs((c) => c || []) }
  }, [])
  useEffect(() => { load() }, [load])
  if (!qs) return <p>Carregando…</p>

  const noteTitle = (id) => notes.find((n) => n.id === id)?.title
  // anotação sugerida para gerar: a última escrita ou editada
  const stamp = (n) => n.updated_at || n.created_at || ''
  const latest = notes.reduce((m, n) => (!m || stamp(n) > stamp(m) ? n : m), null)
  const chosen = noteId || latest?.id || ''
  const scheduled = dueSession(qs, today(), limit)
  const { session, answered, total } = extra ? dailySession(qs, notes, today(), limit) : scheduled
  const due = scheduled.due
  const current = picked ? picked.q : session[0]

  const answer = async (i) => {
    if (picked || busy || !session.length) return
    const q = session[0], ok = i === q.correct, patch = reviewPatch(q, ok)
    setBusy(true); setErr('')
    try { const saved = await quiz.update(q.id, patch); setQs((l) => l.map((x) => (x.id === q.id ? saved : x))); setPicked({ q, i, ok, days: patch.interval_days, early: q.next_review > today() && ok }) }
    catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const guard = async (fn) => { setErr(''); try { await fn(); await load() } catch (e) { setErr(e.message) } }
  const gerar = () => guard(async () => {
    const n = notes.find((x) => x.id === chosen); if (!n) throw new Error('Escolha uma anotação.')
    setBusy(true)
    try {
      const list = await gerarPerguntas(n.title, n.body || '')
      await quiz.add(list.map((q) => ({ note_id: n.id, question: q.question, options: q.options, correct: q.correct, explanation: q.explanation || null })))
    } finally { setBusy(false) }
  })
  const salvar = (e) => {
    e.preventDefault()
    const opts = form.options.map((o) => o.trim()), filled = opts.filter(Boolean)
    if (!form.question.trim() || filled.length < 2 || !opts[form.correct]) return setErr('Preencha a pergunta, ao menos 2 alternativas e marque a correta.')
    const options = filled, correct = filled.indexOf(opts[form.correct])
    guard(async () => { await quiz.add([{ note_id: form.note_id || null, question: form.question.trim(), options, correct, explanation: form.explanation.trim() || null }]); setForm({ ...EMPTY, note_id: form.note_id }) })
  }
  const setOpt = (i, v) => setForm((f) => ({ ...f, options: f.options.map((o, k) => (k === i ? v : o)) }))

  const noteSelect = (value, onChange, empty) => (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Anotação">
      <option value="">{empty}</option>
      {subs.map((s) => <optgroup key={s.id} label={s.name}>{notes.filter((n) => n.subject_id === s.id).map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}</optgroup>)}
    </select>)

  return (
    <>
      <div className="row between wrap"><h1>Revisão</h1>
        <div className="row"><button className={mode === 'estudar' ? 'primary' : 'ghost'} onClick={() => setMode('estudar')}>Estudar</button>
          <button className={mode === 'perguntas' ? 'primary' : 'ghost'} onClick={() => setMode('perguntas')}>Perguntas</button></div></div>
      {err && <p role="alert" className="err">{err}</p>}

      {mode === 'estudar' && <section className="card prod-review-overview"><div><span className="muted small">Respondidas hoje</span><strong>{answered}</strong></div><div><span className="muted small">Revisões previstas</span><strong>{due}</strong></div><div><label className="muted small" htmlFor="review-limit">Limite desta sessão</label><select id="review-limit" value={limit} onChange={e=>setLimit(+e.target.value)}><option value={5}>5 questões</option><option value={10}>10 questões</option><option value={20}>20 questões</option></select></div><label className="prod-check prod-review-extra"><input type="checkbox" checked={extra} onChange={e=>setExtra(e.target.checked)}/> Completar com treino extra se faltarem questões previstas</label></section>}
      {mode === 'estudar' && (current ? (
        <section className="card">
          <p className="muted small">{picked ? answered : answered + 1} de {total} hoje{noteTitle(current.note_id) ? ` · ${noteTitle(current.note_id)}` : ''}</p>
          {current.next_review > today() && <p className="small muted">Treino antecipado · não adia a revisão prevista</p>}<h2>{current.question}</h2>
          <div className="rv-opts">
            {current.options.map((o, i) => {
              const cls = picked ? (i === current.correct ? ' good' : i === picked.i ? ' bad' : '') : ''
              return <button key={i} className={`rv-opt${cls}`} disabled={!!picked || busy} onClick={() => answer(i)}>{o}</button>
            })}
          </div>
          {picked && <>
            <p className={picked.ok ? 'ok' : 'err'} role="status" style={{ marginTop: '.9rem' }}>{picked.ok ? (picked.early ? 'Acertou. A revisão prevista foi mantida.' : `Acertou. Volta em ${picked.days} dias.`) : 'Errou. Volta amanhã.'}</p>
            {current.explanation && <div className="rv-exp"><b>Explicação</b><p>{current.explanation}</p></div>}
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: '.8rem' }}><button className="primary" autoFocus onClick={() => setPicked(null)}>Próxima</button></div></>}
        </section>
      ) : (
        <section className="card">
          {qs.length === 0 ? <p className="empty">Você ainda não tem perguntas. Abra “Perguntas” para criar ou gerar com IA a partir do Caderno.</p>
            : answered > 0 ? <><h2>Sessão concluída</h2><p className="muted">{answered} {answered === 1 ? 'pergunta respondida' : 'perguntas respondidas'} hoje. {due > 0 ? 'Ainda há questões previstas; aumente o limite se quiser continuar.' : 'Você revisou tudo que estava previsto. As questões voltam na data certa.'}</p></>
            : <p className="empty">Nenhuma pergunta vence hoje. Volte amanhã.</p>}
        </section>))}

      {mode === 'perguntas' && <>
        <section className="card">
          <h2>Gerar com IA</h2>
          <div className="row wrap">{noteSelect(chosen, setNoteId, 'Escolha uma anotação do Caderno')}
            <button className="primary" disabled={busy || !chosen} onClick={gerar}>{busy ? 'Gerando…' : 'Gerar 5 perguntas'}</button></div>
          {chosen && chosen === latest?.id && <p className="muted small" style={{ marginTop: '.5rem' }}>Sugerida: a última anotação que você escreveu.</p>}
        </section>
        <form className="card" onSubmit={salvar} style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '.6rem' }}>
          <h2>Criar pergunta</h2>
          {noteSelect(form.note_id, (v) => setForm({ ...form, note_id: v }), 'Sem anotação')}
          <input value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} placeholder="Pergunta" aria-label="Pergunta" />
          {form.options.map((o, i) => (
            <div className="row" key={i}>
              <input type="radio" name="correta" checked={form.correct === i} onChange={() => setForm({ ...form, correct: i })} aria-label={`Alternativa ${i + 1} é a correta`} style={{ flex: 'none' }} />
              <input style={{ flex: 1 }} value={o} onChange={(e) => setOpt(i, e.target.value)} placeholder={`Alternativa ${i + 1}`} aria-label={`Alternativa ${i + 1}`} /></div>))}
          <p className="muted small">Marque o círculo da alternativa correta.</p>
          <textarea rows={2} value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} placeholder="Explicação (opcional): aparece depois de responder" aria-label="Explicação" />
          <button className="primary" style={{ alignSelf: 'flex-start' }}>Salvar pergunta</button>
        </form>
        <h2 style={{ marginTop: '1.4rem' }}>Suas perguntas ({qs.length})</h2><input type="search" aria-label="Buscar questões" placeholder="Buscar questão ou anotação" value={search} onChange={e=>setSearch(e.target.value)} />
        {qs.length === 0 ? <p className="empty">Nenhuma ainda.</p> : qs.filter(q=>[q.question,noteTitle(q.note_id)].join(" ").toLowerCase().includes(search.toLowerCase())).map((q) => (
          <div key={q.id} className="rv-q">
            <div><b>{q.question}</b>
              <p className="muted small">{noteTitle(q.note_id) || 'Sem anotação'} · próxima em {dmy(q.next_review)} · intervalo {q.interval_days} d · {q.hits} acertos, {q.misses} erros</p></div>
            <button className="x" aria-label="Excluir pergunta" onClick={() => window.confirm('Excluir esta pergunta?') && guard(() => quiz.remove(q.id))}>×</button>
          </div>))}
      </>}
    </>
  )
}
