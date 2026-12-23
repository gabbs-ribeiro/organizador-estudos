import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { notebook } from '../services/api'
import PageSkeleton from '../components/PageSkeleton'
import NoteScreen from '../components/NoteScreen'
import CodingIcon from '../components/CodingIcon'
import { useReviewGeneration, jobLabel, jobActive } from '../lib/reviewGeneration'
import { buildNotebookTree, childFolderName, folderHasChildren, folderParts, FOLDER_SEPARATOR } from '../lib/notebookTree'
import './coding-workspace.css'

function FolderTree({nodes, depth=0, expanded, search, selected, selectedNote, onFolder, onNote, jobs}) {
  return <ul className="nb-tree-list">{nodes.map(node => {
    const open = !!search.trim() || expanded.has(node.path)
    return <li key={node.path}>
      <button className={'nb-tree-row nb-folder-row'+(selected===node.path?' selected':'')} style={{'--depth':depth}} title={node.path} aria-expanded={open} onClick={()=>onFolder(node)}>
        <span className={'nb-chevron'+(open?' open':'')}><CodingIcon name="chevron" size={13}/></span>
        <CodingIcon name={open?'folder-open':'folder'}/><span className="nb-tree-text">{node.name}</span><small>{node.notes.length || ''}</small>
      </button>
      {open&&<><FolderTree nodes={node.children} depth={depth+1} {...{expanded,search,selected,selectedNote,onFolder,onNote,jobs}}/>
        {node.notes.map(note=><button key={note.id} className={'nb-tree-row nb-file-row'+(selectedNote===note.id?' selected':'')} style={{'--depth':depth+1}} onClick={()=>onNote(note,node.subject)} title={note.title} aria-current={selectedNote===note.id?'true':undefined}>
          <span className="nb-file-indent"/><CodingIcon name="file"/><span className="nb-tree-text">{note.title}</span>{jobActive(jobs.get(note.id))&&<span className="nb-file-pending" title="Perguntas aguardando geração"/>}
        </button>)}
        {!node.children.length&&!node.notes.length&&<div className="nb-tree-empty" style={{'--depth':depth+1}}>Pasta vazia</div>}</>}
    </li>
  })}</ul>
}

export default function Notebook({active=true}) {
  const {state:generation,refresh:refreshGeneration}=useReviewGeneration(active)
  const [subs,setSubs]=useState([]),[notes,setNotes]=useState([]),[err,setErr]=useState('')
  const [loading,setLoading]=useState(true),[search,setSearch]=useState('')
  const [selected,setSelected]=useState(null),[expanded,setExpanded]=useState(new Set()),[screen,setScreen]=useState(null)
  const [editing,setEditing]=useState(false),[adding,setAdding]=useState(null),[name,setName]=useState(''),[savingFolder,setSavingFolder]=useState(false)
  const initialized=useRef(false)
  const selectPath=useCallback(path=>{
    setSelected(path)
    const parts=folderParts(path)
    setExpanded(prev=>new Set([...prev,...parts.map((_,i)=>parts.slice(0,i+1).join(FOLDER_SEPARATOR))]))
  },[])
  const load=useCallback(async (refresh=true)=>{
    if(refresh)refreshGeneration()
    try{
      const [subjects,list]=await Promise.all([notebook.subjects(),notebook.notes()])
      setSubs(subjects);setNotes(list);setErr('')
      if(!initialized.current){
        initialized.current=true
        const latest=[...list].sort((a,b)=>(b.updated_at||b.created_at||'').localeCompare(a.updated_at||a.created_at||''))[0]
        const subject=subjects.find(s=>s.id===latest?.subject_id)||subjects[0]
        if(subject){selectPath(subject.name);if(!window.matchMedia('(max-width: 700px)').matches&&latest&&latest.subject_id===subject.id)setScreen({note:latest,subject})}
      }
    }catch(e){setErr(e.message)}finally{setLoading(false)}
  },[refreshGeneration,selectPath])
  useEffect(()=>{if(active)load(false)},[load,active])
  const tree=useMemo(()=>buildNotebookTree(subs,notes,search),[subs,notes,search])
  const jobs=useMemo(()=>new Map((generation?.jobs||[]).map(j=>[j.note_id,j])),[generation])
  const subject=subs.find(s=>s.name===selected)
  const leaveEditor=()=>!editing||window.confirm('Descartar as alterações não salvas desta anotação?')
  function openFolder(node){
    if(screen&&selected!==node.path&&!leaveEditor())return
    if(selected!==node.path){setScreen(null);setEditing(false)}
    setSelected(node.path)
    setExpanded(prev=>{const next=new Set(prev);next.has(node.path)?next.delete(node.path):next.add(node.path);return next})
  }
  function openNote(note,folder){
    if(screen?.note.id===note.id)return
    if(!leaveEditor())return
    selectPath(folder.name);setScreen({note,subject:folder});setEditing(false)
  }
  function newNote(folder=subject){
    if(!folder||!leaveEditor())return
    selectPath(folder.name);setScreen({note:{subject_id:folder.id,title:'',body:null,body_html:null,source_type:'manual'},subject:folder,editing:true});setEditing(true)
  }
  function closeNote(){setScreen(null);setEditing(false)}
  async function addFolder(e){
    e.preventDefault();if(savingFolder||!leaveEditor())return
    setSavingFolder(true);setErr('')
    try{
      const path=childFolderName(adding?.parent,name)
      if(subs.some(s=>s.name===path))throw Error('Já existe uma pasta com esse nome.')
      const s=await notebook.addSubject(path)
      selectPath(s.name);closeNote();setAdding(null);setName('');setSearch('');await load()
    }catch(e){setErr(/duplicate/i.test(e.message)?'Já existe uma pasta com esse nome.':e.message)}finally{setSavingFolder(false)}
  }
  async function removeFolder(){
    if(!subject||folderHasChildren(subs,subject.name))return
    const count=notes.filter(n=>n.subject_id===subject.id).length
    if(!window.confirm(`Excluir a pasta "${subject.name}" e suas ${count} anotações? As perguntas vinculadas também serão excluídas.`))return
    if(!leaveEditor())return
    try{await notebook.removeSubject(subject.id);closeNote();setSelected(null);await load()}catch(e){setErr(e.message)}
  }
  async function moveNote(id,subjectId){
    const moved=await notebook.moveNote(id,subjectId),folder=subs.find(s=>s.id===subjectId)
    if(folder){setScreen(current=>current?.note.id===id?{...current,note:moved,subject:folder}:current);selectPath(folder.name)}
    await load();return moved
  }
  async function deleteNote(id){
    try{await notebook.removeNote(id);closeNote();await load()}catch(e){setErr(e.message)}
  }
  function noteChanged(saved){
    setScreen(current=>current&&current.note.id===screen?.note.id&&current.subject.id===screen?.subject.id?{...current,note:saved,editing:false}:current)
    load()
  }
  const folderCreation=(parent=null)=>{setAdding({parent});setName('');setErr('')}
  const queued=(generation?.jobs||[]).filter(jobActive).length
  return <div className="coding-notebook">
    <header className="pg-head"><div><span className="wk-eyebrow">{loading?'Suas anotações':`${subs.length} pastas · ${notes.length} anotações`}</span><h1>Caderno</h1></div></header>
    {err&&<p role="alert" className="err">{err}</p>}
    {loading?<PageSkeleton variant="cards"/>:<section className={'nb-workspace'+(screen?' nb-note-open':'')}>
      <aside className="nb-explorer" aria-label="Explorador de anotações">
        <div className="nb-explorer-head"><span>EXPLORADOR</span><button className="coding-icon-button" title="Nova pasta" aria-label="Nova pasta" onClick={()=>folderCreation()}><CodingIcon name="plus"/></button></div>
        <div className="nb-search"><CodingIcon name="search"/><input type="search" aria-label="Buscar no caderno" placeholder="Buscar no caderno…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <div className="nb-root"><CodingIcon name="folder-open" size={15}/> estudos <small>{subs.length}</small></div>
        <nav className="nb-tree" aria-label="Pastas e anotações">
          {tree.length?<FolderTree nodes={tree} {...{expanded,search,selected,selectedNote:screen?.note.id,onFolder:openFolder,onNote:openNote,jobs}}/>:<p className="nb-empty-tree">{search?'Nenhum resultado.':'Crie sua primeira pasta.'}</p>}
        </nav>
        <div className="nb-explorer-actions">
          {selected&&<button className="ghost" onClick={()=>folderCreation(selected)}><CodingIcon name="folder" size={16}/> Nova subpasta</button>}
          {subject&&<button className="ghost" onClick={()=>newNote()}><CodingIcon name="file" size={16}/> Nova anotação</button>}
          {subject&&!folderHasChildren(subs,selected)&&<button className="ghost nb-remove-folder" onClick={removeFolder}><CodingIcon name="trash" size={15}/> Excluir pasta</button>}
        </div>
        {adding&&<form className="nb-create-folder" onSubmit={addFolder}>
          <label>{adding.parent?'Subpasta em '+adding.parent:'Nova pasta'}<input autoFocus placeholder="Nome da pasta" value={name} onChange={e=>setName(e.target.value)} required/></label>
          <div className="row"><button type="button" className="ghost" onClick={()=>setAdding(null)} disabled={savingFolder}>Cancelar</button><button className="primary" disabled={savingFolder}>{savingFolder?'Criando…':'Criar'}</button></div>
        </form>}
        <footer className="nb-explorer-footer"><span className={'nb-status-dot'+(generation?.enabled?' enabled':'')}/>{generation?.available?(generation.enabled?'Revisão automática ativa':'Revisão automática desativada'):'Revisão manual'}{queued>0&&<small>{queued} na fila</small>}</footer>
      </aside>
      <div className="nb-editor-pane">
        {screen?<><div className="nb-editor-tabbar"><button className="coding-icon-button nb-back-mobile" onClick={()=>leaveEditor()&&closeNote()} aria-label="Voltar às pastas"><CodingIcon name="arrow"/></button><span className="nb-editor-tab"><CodingIcon name="file"/><span>{screen.note.title||'Nova anotação'}</span>{editing&&<i className="nb-dirty-dot" title="Em edição"/>}<button className="coding-icon-button" onClick={()=>leaveEditor()&&closeNote()} aria-label="Fechar anotação"><CodingIcon name="x" size={14}/></button></span></div>
          <NoteScreen inline active={active} key={screen.note.id||'new-'+screen.subject.id} note={screen.note} subject={screen.subject} subjects={subs} startEditing={screen.editing} onEditingChange={setEditing}
            onClose={closeNote} onChanged={noteChanged} onMove={moveNote} onDelete={deleteNote} generationLabel={jobs.has(screen.note.id)?jobLabel(jobs.get(screen.note.id),generation?.demo):''}/></>
          :<div className="nb-editor-empty"><CodingIcon name={selected?'folder-open':'terminal'} size={42}/><h2>{selected?folderParts(selected).at(-1):'Seu caderno de estudos'}</h2><p>{selected?'Selecione uma anotação no explorador ou crie uma nova.':'Organize seus estudos em pastas e abra suas anotações.'}</p>{subject&&<button className="primary" onClick={()=>newNote()}>Nova anotação</button>}{!selected&&<button className="ghost" onClick={()=>folderCreation()}>Nova pasta</button>}</div>}
      </div>
    </section>}
  </div>
}
