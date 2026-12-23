import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { notebook } from '../services/api'
import { plainToHtml } from '../lib/richtext'
import { BOARD_WIDTH, BOARD_HEIGHT, BOARD_COLORS, BOARD_TEXT_SIZE, BOARD_TEXT_LINE, BOARD_TEXT_FAMILY, BOARD_TEXT_LIMIT, boardHeight, layoutBoardText, editBoardText, boardKey, readBoard, point, distance, bounds, pathData, arrowHead, moveElement, boardHasContent, boardStudyText, renderBoardPng } from '../lib/focusBoard'
import CodingIcon from './CodingIcon'

const tools=[
  ['select','Selecionar / mover','V'],['pen','Caneta','P'],['rectangle','Caixa','R'],
  ['arrow','Seta','A'],['text','Inserir / editar texto','T'],['erase','Borracha','E']
]
const glyphs={
  select:<path d="m5 3 14 10-7 1-3 7z"/>,
  pen:<><path d="m5 15 11-11 4 4L9 19l-5 1zM14 6l4 4"/></>,
  rectangle:<rect x="4" y="5" width="16" height="14" rx="2"/>,
  arrow:<path d="M4 19 19 4m-9 0h9v9"/>,
  text:<path d="M4 5h16M12 5v14M8 19h8"/>,
  erase:<><path d="m5 12 8-8a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-7 7H9zM9 8l9 9M14 19h8"/></>,
  undo:<path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12"/>,
  redo:<path d="m15 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12"/>,
  download:<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>,
  trash:<path d="M4 6h16M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7"/>,
}
const Glyph=({name,size=18})=><svg width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">{glyphs[name]}</svg>
function Tool({name,label,shortcut,selected,disabled,onClick}) {
  return <button type="button" className={'fb-tool'+(selected?' selected':'')} title={label+(shortcut?' ('+shortcut+')':'')} aria-label={label} aria-pressed={selected===undefined?undefined:selected} disabled={disabled} onClick={onClick}><Glyph name={name}/></button>
}
const Element=memo(function Element({item,preview=false}){
  const stroke={stroke:item.color,strokeWidth:item.width,strokeLinecap:'round',strokeLinejoin:'round',fill:'none'}
  const hit={stroke:'transparent',strokeWidth:Math.max(item.width,20),fill:'none',pointerEvents:'stroke'}
  let content
  if(item.type==='pen'){
    const p=item.points
    content=p.length===1?<><circle cx={p[0].x} cy={p[0].y} r="12" fill="transparent"/><circle cx={p[0].x} cy={p[0].y} r={item.width/2} fill={item.color}/></>:<><path d={pathData(p)} {...hit}/><path d={pathData(p)} {...stroke}/></>
  }else if(item.type==='rectangle'){
    const r=bounds(item.start,item.end)
    content=<><rect {...r} fill="transparent" pointerEvents="all"/><rect {...r} {...stroke}/></>
  }else if(item.type==='arrow'){
    const p=[item.start,item.end]
    content=<><path d={pathData(p)} {...hit}/><path d={pathData(p)} {...stroke}/><path d={pathData(arrowHead(item.start,item.end))} {...stroke}/></>
  }else{
    const t=layoutBoardText(item)
    content=<><rect x={t.x-3} y={t.y-3} width={t.width+6} height={t.height+6} fill="transparent" pointerEvents="all"/>
      <text x={t.x} y={t.y} dominantBaseline="hanging" fontSize={BOARD_TEXT_SIZE} fontFamily={BOARD_TEXT_FAMILY} fill={item.color} xmlSpace="preserve" pointerEvents="none">{t.lines.map((line,i)=><tspan key={i} x={t.x} y={t.y+i*BOARD_TEXT_LINE}>{line}</tspan>)}</text></>
  }
  return <g data-board-id={preview?undefined:item.id} data-board-type={item.type} pointerEvents={preview?'none':'auto'} opacity={preview?0.8:1}>{content}</g>
})
const SAVE_TITLE='Salvar cópia no Caderno'
export default function FocusBoard({task,userId,activities,selection,onSelect}){
  const storageKey=boardKey(userId,task.id)
  const [board,setBoard]=useState(()=>{try{return readBoard(window.localStorage,storageKey)}catch{return {elements:[],notes:''}}})
  const current=useRef(board),gesture=useRef(null),svg=useRef(null),scrollArea=useRef(null)
  const [preview,setPreview]=useState(null),[tool,setTool]=useState('pen'),[color,setColor]=useState(BOARD_COLORS[0]),[width,setWidth]=useState(3)
  const [history,setHistory]=useState({past:[],future:[]}),[label,setLabel]=useState(null)
  const height=useMemo(()=>boardHeight(board.elements),[board.elements])
  const [labelError,setLabelError]=useState('')
  const [storageError,setStorageError]=useState(false),[notice,setNotice]=useState(''),[dialog,setDialog]=useState(false)
  const [folders,setFolders]=useState([]),[folder,setFolder]=useState(''),[title,setTitle]=useState('Rascunho · '+task.title)
  const [loadingFolders,setLoadingFolders]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState('')
  const savedSnapshot=useRef(null),saveLock=useRef(false),mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
  // Synchronous draft writes keep the latest committed stroke/text even if focus is exited immediately.
  function persist(next){
    current.current=next;setBoard(next)
    try{localStorage.setItem(storageKey,JSON.stringify(next));setStorageError(false)}catch{setStorageError(true)}
    setNotice('')
  }
  function commit(elements){
    const before=current.current.elements
    setHistory(h=>({past:[...h.past.slice(-39),before],future:[]}))
    persist({...current.current,elements})
  }
  function undo(){
    if(label||!history.past.length)return
    const elements=history.past.at(-1)
    const before=current.current.elements
    setHistory(h=>({past:h.past.slice(0,-1),future:[before,...h.future]}))
    persist({...current.current,elements})
  }
  function redo(){
    if(label||!history.future.length)return
    const elements=history.future[0]
    const before=current.current.elements
    setHistory(h=>({past:[...h.past,before],future:h.future.slice(1)}))
    persist({...current.current,elements})
  }
  function changeTool(next){if(label)return;setTool(next)}
  function editLabel(item){setLabelError('');setLabel({id:item.id,at:item.start,value:item.text});setPreview(null)}
  function cancelLabel(){setLabel(null);setLabelError('');svg.current?.focus({preventScroll:true})}
  function coordinate(e){const r=svg.current.getBoundingClientRect();return point((e.clientX-r.left)*BOARD_WIDTH/r.width,(e.clientY-r.top)*height/r.height,height)}
  function down(e){
    if(e.button!==0&&e.pointerType!=='touch'||gesture.current||label)return
    const at=coordinate(e),target=e.target.closest('[data-board-id]')?.getAttribute('data-board-id')
    const hitItem=current.current.elements.find(x=>x.id===target)
    if(tool==='erase'){if(target)commit(current.current.elements.filter(x=>x.id!==target));return}
    if(tool==='text'){
      if(hitItem?.type==='text'){editLabel(hitItem);return}
      if(current.current.elements.length>=250){setNotice('Limite de elementos atingido. Salve uma cópia e limpe o quadro.');return}
      setLabelError('');setLabel({at:{x:at.x,y:at.y},value:''});return
    }
    if(tool==='select'){
      const item=hitItem
      if(!item)return
      gesture.current={kind:'move',pointer:e.pointerId,start:at,original:item,item,clickedText:item.type==='text'?item:null,moved:false}
    }else{
      if(current.current.elements.length>=250){if(hitItem?.type==='text'){editLabel(hitItem);return}setNotice('Limite de elementos atingido. Salve uma cópia e limpe o quadro.');return}
      const item={id:crypto.randomUUID(),type:tool,color,width,...(tool==='pen'?{points:[at]}:{start:at,end:at})}
      gesture.current={kind:'draw',pointer:e.pointerId,start:at,item,clickedText:hitItem?.type==='text'?hitItem:null,moved:false}
    }
    e.preventDefault();svg.current.focus({preventScroll:true});svg.current.setPointerCapture(e.pointerId);setPreview(gesture.current.item)
  }
  function updateGesture(e){
    const g=gesture.current;if(!g||g.pointer!==e.pointerId)return
    const at=coordinate(e)
    if(distance(g.start,at)>5)g.moved=true
    if(g.kind==='move')g.item=moveElement(g.original,at.x-g.start.x,at.y-g.start.y,height)
    else if(g.item.type==='pen'){
      const pts=g.item.points
      if(pts.length<1600&&distance(pts.at(-1),at)>=2)g.item={...g.item,points:[...pts,at]}
    }else g.item={...g.item,end:at}
    setPreview(g.item)
  }
  function finish(e,cancel=false){
    const g=gesture.current;if(!g||g.pointer!==e.pointerId)return
    if(!cancel)updateGesture(e)
    gesture.current=null;setPreview(null)
    if(svg.current.hasPointerCapture(e.pointerId))svg.current.releasePointerCapture(e.pointerId)
    if(cancel)return
    if(g.clickedText&&!g.moved){editLabel(g.clickedText);return}
    const item=g.item
    if(g.kind==='move'){
      const start=g.original.type==='pen'?g.original.points[0]:g.original.start
      const end=item.type==='pen'?item.points[0]:item.start
      if(distance(start,end)>1)commit(current.current.elements.map(x=>x.id===item.id?item:x))
    }else if(item.type==='pen'||distance(item.start,item.end)>4)commit([...current.current.elements,item])
  }
  function addLabel(e){
    e.preventDefault()
    if(!label)return
    if(!label.value.trim()){setLabelError('Digite um texto ou cancele a edição.');return}
    if(label.value.length>BOARD_TEXT_LIMIT){setLabelError('O texto ultrapassa 40.000 caracteres. Divida-o em dois blocos; nada foi cortado.');return}
    if(label.id){
      const old=current.current.elements.find(x=>x.id===label.id)
      if(old?.text!==label.value)commit(editBoardText(current.current.elements,label.id,label.value))
    }else if(current.current.elements.length<250){
      commit([...current.current.elements,{id:crypto.randomUUID(),type:'text',start:label.at,text:label.value,color,width}])
    }
    cancelLabel()
  }
  function shortcuts(e){
    if(e.target.matches('input,textarea,select')||dialog||label)return
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();return}
    const entry=tools.find(x=>x[2]===e.key.toUpperCase());if(entry&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();changeTool(entry[0])}
  }
  async function openSave(){
    setError('');setDialog(true);setLoadingFolders(true)
    try{
      const [list,linked]=await Promise.all([notebook.subjects(),task.id.startsWith('day:')?Promise.resolve(null):notebook.bySource('task',task.id).catch(()=>null)])
      if(!mounted.current)return
      setFolders(list);setFolder(prev=>list.some(s=>s.id===prev)?prev:list.find(s=>s.id===linked?.subject_id)?.id||list.find(s=>s.name.toLowerCase()===task.title.toLowerCase())?.id||list[0]?.id||'')
    }catch(e){if(mounted.current)setError(e.message)}finally{if(mounted.current)setLoadingFolders(false)}
  }
  async function save(e){
    e.preventDefault();if(saveLock.current||!folder||!title.trim()||!boardHasContent(current.current))return
    saveLock.current=true;setSaving(true);setError('')
    const snapshot=current.current
    try{
      const body=boardStudyText(snapshot)
      const image=snapshot.elements.length?renderBoardPng(snapshot.elements):null
      await notebook.saveNote({subject_id:folder,title:title.trim(),source_type:'manual',body:body||null,body_html:(body?plainToHtml(body):'')+(image?'<img class="focus-board-image" src="'+image+'" alt="Quadro de raciocínio da atividade">':'')})
      if(mounted.current){savedSnapshot.current=snapshot;setDialog(false);setNotice('Cópia salva no Caderno. O rascunho continua aqui.')}
    }catch(e){if(mounted.current)setError(e.message)}finally{saveLock.current=false;if(mounted.current)setSaving(false)}
  }
  function download(){
    try{const a=document.createElement('a');a.href=renderBoardPng(current.current.elements);a.download='quadro-'+task.title.replace(/[^a-z0-9]+/gi,'-').slice(0,70)+'.png';a.click();setNotice('Quadro exportado em PNG.')}
    catch(e){setNotice(e.message)}
  }
  const unchanged=savedSnapshot.current===board
  return <section className="focus-board" aria-label="Quadro de raciocínio" onKeyDown={shortcuts}>
    <header className="fb-header"><div className="fb-heading"><span className="fb-symbol"><Glyph name="pen" size={19}/></span><div><h2>Quadro de raciocínio</h2><p>Esboços, fluxos e ideias rápidas</p></div></div><span className={'fb-status'+(storageError?' error':'')} title="Rascunho deste navegador, separado por atividade"><i/>{storageError?'Não salvo localmente':'Rascunho local'}</span></header>
    <div className="fb-context"><label htmlFor="fb-activity">Rascunho</label><select id="fb-activity" value={selection} onChange={e=>onSelect(e.target.value)}><option value="">Atividade em foco</option>{activities.map(t=><option key={t.id} value={t.id}>{t.title}{t.status==='concluida'?' · concluída':''}</option>)}</select></div>
    <div className="fb-toolbar" role="toolbar" aria-label="Ferramentas do quadro">
      <div className="fb-tool-group">{tools.map(([name,label,shortcut])=><Tool key={name} {...{name,label,shortcut}} selected={tool===name} onClick={()=>changeTool(name)}/>)}</div>
      <span className="fb-separator"/>
      <div className="fb-colors" aria-label="Cores do desenho">{BOARD_COLORS.map((c,i)=><button key={c} type="button" title={['Branco','Verde','Azul','Âmbar','Rosa'][i]} aria-label={'Cor '+['branca','verde','azul','âmbar','rosa'][i]} aria-pressed={color===c} className={color===c?'selected':''} style={{'--swatch':c}} onClick={()=>setColor(c)}/>)}</div>
      <select title="Espessura" aria-label="Espessura do traço" value={width} onChange={e=>setWidth(+e.target.value)}><option value={3}>Fino</option><option value={5}>Médio</option><option value={8}>Grosso</option></select>
      <span className="fb-separator"/>
      <div className="fb-tool-group fb-history"><Tool name="undo" label="Desfazer desenho" disabled={Boolean(label)||!history.past.length} onClick={undo}/><Tool name="redo" label="Refazer desenho" disabled={Boolean(label)||!history.future.length} onClick={redo}/><Tool name="trash" label="Limpar desenho (pode desfazer)" disabled={Boolean(label)||!board.elements.length} onClick={()=>commit([])}/></div>
    </div>
    <div className={'fb-canvas-wrap tool-'+tool}>
      <div className="fb-canvas-scroll" ref={scrollArea}><svg ref={svg} className="fb-canvas" style={{aspectRatio:BOARD_WIDTH+'/'+height}} viewBox={`0 0 ${BOARD_WIDTH} ${height}`} role="img" aria-label="Área de desenho; use as ferramentas para desenhar com mouse ou toque" tabIndex={0} onPointerDown={down} onPointerMove={updateGesture} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)}>
        <defs><pattern id="focus-board-grid" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1" fill="#353538"/></pattern></defs>
        <rect width={BOARD_WIDTH} height={height} fill="url(#focus-board-grid)"/>
        {board.elements.filter(e=>preview?.id!==e.id).map(item=><Element key={item.id} item={item}/>)}
        {preview&&<Element item={preview} preview/>}
      </svg></div>
      {!board.elements.length&&!preview&&!label&&<div className="fb-empty" aria-hidden="true"><Glyph name="pen" size={29}/><strong>Pense no quadro.</strong><span>Desenhe um fluxo, ligue ideias ou escreva um rascunho.</span></div>}
      {label&&<form className="fb-label-entry" onSubmit={addLabel} aria-label={label.id?'Editar texto':'Inserir texto'}>
        <label htmlFor="fb-label-text">{label.id?'Editar texto':'Texto no quadro'}</label>
        <textarea autoFocus id="fb-label-text" aria-label="Texto no quadro" placeholder="Digite ou cole seu texto, código ou anotações…" value={label.value} rows={6} spellCheck={false} onChange={e=>{setLabel({...label,value:e.target.value});setLabelError('')}} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancelLabel()}else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();addLabel(e)}}}/>
        {labelError&&<p className="err" role="alert">{labelError}</p>}
        <div className="fb-label-actions"><span>Enter: nova linha · Ctrl+Enter: salvar</span><button type="button" className="ghost" onClick={cancelLabel}>Cancelar</button><button type="submit" className="primary"><CodingIcon name="check" size={15}/> {label.id?'Salvar edição':'Inserir texto'}</button></div>
      </form>}
    </div>
    {height>BOARD_HEIGHT&&<div className="fb-scroll-controls"><span>Quadro ampliado · role para ver mais</span><button type="button" className="ghost" aria-label="Rolar quadro para cima" onClick={()=>scrollArea.current?.scrollBy({top:-scrollArea.current.clientHeight*.8,behavior:'smooth'})}>↑</button><button type="button" className="ghost" aria-label="Rolar quadro para baixo" onClick={()=>scrollArea.current?.scrollBy({top:scrollArea.current.clientHeight*.8,behavior:'smooth'})}>↓</button></div>}
    <div className="fb-quick"><label htmlFor="focus-quick-notes"><CodingIcon name="terminal" size={16}/> Anotações rápidas</label><textarea id="focus-quick-notes" value={board.notes} maxLength={40000} onChange={e=>persist({...current.current,notes:e.target.value})} placeholder={'// Hipóteses, passos do algoritmo, dúvidas…\n'} spellCheck={false}/></div>
    {storageError&&<p className="fb-message err" role="alert">O navegador não conseguiu gravar o rascunho. Salve uma cópia no Caderno antes de sair.</p>}
    {notice&&<p className="fb-message" role="status">{notice}</p>}
    <footer className="fb-footer"><span>Clique em um texto para editar. Rascunho local.</span><div><button className="fb-export" type="button" disabled={!board.elements.length} onClick={download} title="Exportar quadro como PNG" aria-label="Exportar quadro como PNG"><Glyph name="download"/></button><button className="primary" disabled={!boardHasContent(board)||unchanged} type="button" onClick={openSave}><CodingIcon name="file" size={16}/>{unchanged?'Cópia salva':SAVE_TITLE}</button></div></footer>
    {dialog&&<div className="overlay" onClick={()=>!saving&&setDialog(false)}><form className="dialog fb-save-dialog" role="dialog" aria-modal="true" aria-labelledby="fb-save-title" onClick={e=>e.stopPropagation()} onSubmit={save}><h3 id="fb-save-title">{SAVE_TITLE}</h3><p className="muted small">Cria uma anotação independente com o texto e a imagem do quadro, sem modificar a anotação da atividade.</p><label>Título<input value={title} onChange={e=>setTitle(e.target.value)} required autoFocus maxLength={160}/></label><label>Pasta<select aria-label="Pasta de destino" value={folder} onChange={e=>setFolder(e.target.value)} disabled={loadingFolders||saving} required><option value="">{loadingFolders?'Carregando…':'Selecione uma pasta'}</option>{folders.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>{!loadingFolders&&!folders.length&&!error&&<p className="small muted">Crie uma pasta na aba Caderno primeiro.</p>}{error&&<p className="err" role="alert">{error}</p>}<div className="row"><button type="submit" className="primary" disabled={!folder||!title.trim()||saving||loadingFolders}>{saving?'Salvando…':'Salvar cópia'}</button><button type="button" className="ghost" disabled={saving} onClick={()=>setDialog(false)}>Cancelar</button></div></form></div>}
  </section>
}
