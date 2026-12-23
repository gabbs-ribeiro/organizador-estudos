import { useEffect, useRef, useState } from 'react'
import { notebook } from '../services/api'
import { Highlighted } from './NoteArea'
import { sanitize, decorate, plainToHtml } from '../lib/richtext'
import { subjectColor } from '../lib/subjectColor'
import { folderParts } from '../lib/notebookTree'
import CodingIcon from './CodingIcon'

const SIZES = [['Pequeno', 14], ['Normal', 18], ['Grande', 26], ['Título', 36], ['Enorme', 48]]
const COLORS = ['#f3f3f3', '#6ea8ff', '#7ee0a3', '#ffd166', '#ff8a80', '#b8a8ff']
const SRC = { manual: 'Anotação', task: 'Tarefa', goal_log: 'Realização' }
const dmy = (d) => (d ? d.split('-').reverse().join('/') : '')
const Pencil = () => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" /></svg>

// Leitura e edição de anotações; a barra de ferramentas mantém a formatação salva.
export default function NoteScreen({ note: first, subject, subjects, startEditing, active=true, onClose, onChanged, onMove, onDelete, inline=false, onEditingChange, generationLabel }) {
  const [note, setNote] = useState(first), [editing, setEditing] = useState(Boolean(startEditing)), [title, setTitle] = useState(first.title)
  const [err, setErr] = useState(''), [hint, setHint] = useState(''), [saving, setSaving] = useState(false)
  const [destinationId, setDestinationId] = useState(''), [moving, setMoving] = useState(false), [showMoveDialog, setShowMoveDialog] = useState(false)
  const ed = useRef(null), timer = useRef(null)
  useEffect(() => setDestinationId(''), [subject.id])
  useEffect(() => { onEditingChange?.(editing); return () => clearTimeout(timer.current) }, [editing, onEditingChange])
  useEffect(() => {
    if (!editing || !ed.current) return
    ed.current.innerHTML = note.body_html ? sanitize(note.body_html) : plainToHtml(note.body)
    decorate(ed.current); ed.current.focus()
  }, [editing]) // eslint-disable-line
  useEffect(() => {
    if (editing || !active) return
    const k = (e) => {
      if (e.key !== 'Escape') return
      if (showMoveDialog && !moving) { setShowMoveDialog(false); setDestinationId(''); setErr('') }
      else if (!showMoveDialog) onClose()
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [editing, active, onClose, showMoveDialog, moving])

  const flash = (m) => { setHint(m); setTimeout(() => setHint(''), 2200) }
  const hasSelection = () => { const s = getSelection(); return s.rangeCount > 0 && !s.isCollapsed && ed.current.contains(s.anchorNode) }
  const run = (name, val, css) => { ed.current.focus(); document.execCommand('styleWithCSS', false, Boolean(css)); document.execCommand(name, false, val) }
  function size(px) {
    if (!hasSelection()) return flash('Selecione o texto para mudar o tamanho')
    run('fontSize', '7') // marca a seleção; depois troca pelo tamanho em px escolhido
    ed.current.querySelectorAll('font[size="7"]').forEach((f) => {
      const sp = document.createElement('span'); sp.style.fontSize = px + 'px'; sp.append(...f.childNodes)
      sp.querySelectorAll('[style]').forEach((x) => { x.style.fontSize = '' }); f.replaceWith(sp)
    })
  }
  const onInput = () => { // recolore os comentários "//" depois de uma pausa na digitação
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { if (ed.current) decorate(ed.current) }, 350)
  }
  async function save() {
    if (saving) return
    const t = title.trim(); if (!t) return setErr('Informe um título.')
    const html = sanitize(ed.current.innerHTML), plain = ed.current.innerText.replace(/\u200b/g, '').trim()
    setSaving(true)
    try {
      const saved = await notebook.saveNote({ ...(note.id ? { id: note.id } : { subject_id: note.subject_id, source_type: 'manual' }), title: t, body: plain || null, body_html: plain || html.includes('class="focus-board-image"') ? html : null })
      setNote(saved); setEditing(false); setErr(''); onChanged(saved)
    } catch (e) { setErr(e.message) } finally { setSaving(false) }
  }
  const del = () => window.confirm(`Excluir a anotação "${note.title}"?`) && onDelete(note.id)
  async function move() {
    if (!destinationId) return
    setMoving(true); setErr('')
    try {
      setNote(await onMove(note.id, destinationId))
      setDestinationId('')
      setShowMoveDialog(false)
    }
    catch (e) { setErr(e.message) }
    finally { setMoving(false) }
  }
  const closeMoveDialog = () => { if (!moving) { setShowMoveDialog(false); setDestinationId(''); setErr('') } }
  const date = dmy(note.source_date || (note.created_at || '').slice(0, 10))
  return (
    <div className={inline?"nb-inline-note":"screen"} style={{ '--c': subjectColor(subjects, subject.id) }}>
      <header className="sbar">
        <button className="ghost" disabled={saving} onClick={() => (editing && note.id ? (setTitle(note.title), setEditing(false), setErr('')) : onClose())}>{editing ? 'Cancelar' : '← Voltar'}</button>
        <div className="row">
          {editing ? <button className="primary" disabled={saving} onClick={save}>{saving?'Salvando…':'Salvar'}</button> : <>
            {note.id && <button className="ghost" onClick={del}>Excluir</button>}
            <button className="icon" aria-label="Editar" title="Editar" onClick={() => { setTitle(note.title); setEditing(true) }}><Pencil /></button></>}
        </div>
      </header>
      <div className="swrap">
        <header className="note-head">
          <div className="note-top">
            <span className="note-meta"><span className="nb-breadcrumb"><CodingIcon name="folder" size={15}/>{folderParts(subject.name).map((part,i)=><span key={i}>{i>0&&<CodingIcon name="chevron" size={12}/>} {part}</span>)}</span></span>
            {!editing && note.id && subjects.some((s) => s.id !== subject.id) && <button className="ghost" onClick={() => { setDestinationId(''); setErr(''); setShowMoveDialog(true) }}>Transferir</button>}
          </div>
          {!editing&&<p className="nb-note-meta">{SRC[note.source_type]||'Anotação'}{date&&` · ${date}`}{generationLabel&&` · ${generationLabel}`}</p>}
          {editing ? <input className="stitle" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título" aria-label="Título" /> : <h1 className="sh1">{note.title}</h1>}
        </header>
        {err && !showMoveDialog && <p role="alert" className="err">{err}</p>}
        <article className="note-body">
          {editing
            ? <div ref={ed} className="editor" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Texto da anotação" onInput={onInput}
                onPaste={(e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')) }} />
            : note.body_html ? <div className="rich" dangerouslySetInnerHTML={{ __html: sanitize(note.body_html) }} />
            : note.body ? <div className="plain"><Highlighted text={note.body} /></div> : <p className="muted">Sem descrição.</p>}
        </article>
      </div>
      {showMoveDialog && <div className="overlay" onClick={closeMoveDialog}>
        <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="move-note-title" onClick={(e) => e.stopPropagation()}>
          <h3 id="move-note-title">Transferir anotação</h3>
          <label>Pasta de destino
            <select autoFocus value={destinationId} onChange={(e) => setDestinationId(e.target.value)}>
              <option value="">Escolha uma pasta</option>
              {subjects.filter((s) => s.id !== subject.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          {err && <p role="alert" className="err">{err}</p>}
          <div className="row wrap">
            <button className="ghost" onClick={closeMoveDialog} disabled={moving}>Cancelar</button>
            <button className="primary" onClick={move} disabled={!destinationId || moving}>{moving ? 'Transferindo…' : 'Confirmar'}</button>
          </div>
        </div>
      </div>}
      {editing && <>
        {hint && <div className="hint" role="status">{hint}</div>}
        <div className="tools" aria-label="Ferramentas de texto" onMouseDown={(e) => e.preventDefault()}>
          <button onClick={() => run('bold')} aria-label="Negrito"><b>B</b></button>
          <button onClick={() => run('italic')} aria-label="Itálico"><i>I</i></button>
          <button onClick={() => run('underline')} aria-label="Sublinhado"><u>U</u></button>
          <span className="sep" />
          {SIZES.map(([l, px]) => <button key={px} onClick={() => size(px)}>{l}</button>)}
          <span className="sep" />
          {COLORS.map((c) => <button key={c} className="sw" style={{ background: c }} aria-label={`Cor ${c}`} onClick={() => run('foreColor', c, true)} />)}
          <span className="sep" />
          <button onClick={() => run('insertText', '// ')} aria-label="Inserir comentário //">//</button>
          <button onClick={() => run('removeFormat')}>Limpar</button>
        </div></>}
    </div>
  )
}
