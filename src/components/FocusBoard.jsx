import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { notebook } from '../services/api'
import { plainToHtml } from '../lib/richtext'
import { BOARD_WIDTH, BOARD_HEIGHT, BOARD_COLORS, BOARD_TEXT_FAMILY, BOARD_TEXT_LIMIT, MIN_FONT_SIZE, MAX_FONT_SIZE, boardHeight, layoutBoardText, editBoardText, boardKey, readBoardBook, emptyBook, goToPage, addBoardPage, updateBoardPage, point, distance, bounds, pathData, arrowHead, moveElement, elementBounds, resizeElement, scaleText, boardHasContent, boardStudyText, bookHasContent, bookStudyText, renderBoardPng } from '../lib/focusBoard'
import CodingIcon from './CodingIcon'

const tools=[
  ['select','Selecionar / mover / redimensionar','V'],['pen','Caneta','P'],['rectangle','Caixa','R'],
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
      <text x={t.x} y={t.y} dominantBaseline="hanging" fontSize={t.size} fontFamily={BOARD_TEXT_FAMILY} fill={item.color} xmlSpace="preserve" pointerEvents="none">{t.lines.map((line,i)=><tspan key={i} x={t.x} y={t.y+i*t.lineHeight}>{line}</tspan>)}</text></>
  }
  return <g data-board-id={preview?undefined:item.id} data-board-type={item.type} pointerEvents={preview?'none':'auto'} opacity={preview?0.8:1}>{content}</g>
})
function Selection({item,height}){
  const b=elementBounds(item)
  const padX=Math.max(0,(48-b.width)/2),padY=Math.max(0,(48-b.height)/2)
  const handles=item.type==='arrow'?[['start',item.start.x,item.start.y],['end',item.end.x,item.end.y]]:[
    ['nw',b.x-padX,b.y-padY],['ne',b.x+b.width+padX,b.y-padY],['sw',b.x-padX,b.y+b.height+padY],['se',b.x+b.width+padX,b.y+b.height+padY]
  ]
  return <g className="fb-selection" pointerEvents="none" aria-hidden="true">
    {item.type!=='arrow'&&<rect x={b.x-padX-3} y={b.y-padY-3} width={b.width+padX*2+6} height={b.height+padY*2+6} className="fb-selection-outline" vectorEffect="non-scaling-stroke"/>}
    {handles.map(([name,xx,yy])=>{
      const x=Math.max(13,Math.min(BOARD_WIDTH-13,xx)),y=Math.max(13,Math.min(height-13,yy))
      return <g key={name} data-resize-handle={name} data-board-id={item.id} className={'fb-resize-handle handle-'+name} pointerEvents="all">
        <circle cx={x} cy={y} r="14" fill="transparent"/>
        <rect x={x-7} y={y-7} width="14" height="14" rx="3" className="fb-handle-square" vectorEffect="non-scaling-stroke"/>
      </g>
    })}
  </g>
}
const SAVE_TITLE='Salvar cópia no Caderno'
export default function FocusBoard({task,userId,activities,selection,onSelect}){
  const storageKey=boardKey(userId,task.id)
  const [book,setBook]=useState(()=>{try{return readBoardBook(window.localStorage,storageKey)}catch{return emptyBook()}})
  const board=book.pages[book.activePage]
  const bookRef=useRef(book),current=useRef(board),gesture=useRef(null),svg=useRef(null),scrollArea=useRef(null)
  const [selectedId,setSelectedId]=useState(null)
  const [preview,setPreview]=useState(null),[tool,setTool]=useState('pen'),[color,setColor]=useState(BOARD_COLORS[0]),[width,setWidth]=useState(3)
  const [histories,setHistories]=useState({}),[label,setLabel]=useState(null)
  const history=histories[book.activePage]||{past:[],future:[]}
  function setHistory(update){
    const page=bookRef.current.activePage
    setHistories(h=>({...h,[page]:update(h[page]||{past:[],future:[]})}))
  }
  const height=useMemo(()=>boardHeight(board.elements),[board.elements])
  const [labelError,setLabelError]=useState('')
  const [storageError,setStorageError]=useState(false),[notice,setNotice]=useState(''),[dialog,setDialog]=useState(false)
  const [folders,setFolders]=useState([]),[folder,setFolder]=useState(''),[title,setTitle]=useState('Rascunho · '+task.title)
  const [loadingFolders,setLoadingFolders]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState('')
  const savedSnapshot=useRef(null),saveLock=useRef(false),mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
  // Synchronous writes preserve every page, including when focus is exited immediately.
  function persistBook(next){
    bookRef.current=next;current.current=next.pages[next.activePage];setBook(next)
    try{localStorage.setItem(storageKey,JSON.stringify(next));setStorageError(false)}catch{setStorageError(true)}
    setNotice('')
  }
  function persist(next){persistBook(updateBoardPage(bookRef.current,next))}
  function changePage(index,create=false){
    if(label||gesture.current||dialog)return
    const before=bookRef.current,next=create?addBoardPage(before):goToPage(before,index)
    if(next===before)return
    setSelectedId(null);setPreview(null);setLabelError('')
    persistBook(next)
    if(scrollArea.current)scrollArea.current.scrollTop=0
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
  function changeTool(next){if(label)return;setTool(next);if(next!=='select')setSelectedId(null)}
  function editLabel(item){
    setSelectedId(item.id);setTool('select');setLabelError('');setLabel({id:item.id,at:item.start,value:item.text});setPreview(null)
  }
  function cancelLabel(){setLabel(null);setLabelError('');svg.current?.focus({preventScroll:true})}
  function coordinate(e){const r=svg.current.getBoundingClientRect();return point((e.clientX-r.left)*BOARD_WIDTH/r.width,(e.clientY-r.top)*height/r.height,height)}
  function down(e){
    if(e.button!==0&&e.pointerType!=='touch'||gesture.current||label)return
    const at=coordinate(e),target=e.target.closest('[data-board-id]')?.getAttribute('data-board-id')
    const handle=e.target.closest('[data-resize-handle]')?.getAttribute('data-resize-handle')
    const hitItem=current.current.elements.find(x=>x.id===target)
    if(tool==='erase'){if(target)commit(current.current.elements.filter(x=>x.id!==target));setSelectedId(null);return}
    if(tool==='text'){
      if(hitItem?.type==='text'){editLabel(hitItem);return}
      if(current.current.elements.length>=250){setNotice('Limite de elementos desta página atingido. Crie uma nova página.');return}
      setSelectedId(null);setLabelError('');setLabel({at:{x:at.x,y:at.y},value:''});return
    }
    if(tool==='select'){
      if(!hitItem){setSelectedId(null);return}
      const wasSelected=selectedId===hitItem.id
      setSelectedId(hitItem.id)
      gesture.current={kind:handle?'resize':'move',handle,pointer:e.pointerId,start:at,original:hitItem,item:hitItem,hitItem,wasSelected,moved:false}
    }else{
      if(current.current.elements.length>=250){
        if(hitItem){setSelectedId(hitItem.id);setTool('select');return}
        setNotice('Limite de elementos desta página atingido. Crie uma nova página.');return
      }
      const item={id:crypto.randomUUID(),type:tool,color,width,...(tool==='pen'?{points:[at]}:{start:at,end:at})}
      gesture.current={kind:'draw',pointer:e.pointerId,start:at,item,hitItem,moved:false}
    }
    e.preventDefault();svg.current.focus({preventScroll:true});svg.current.setPointerCapture(e.pointerId);setPreview(gesture.current.item)
  }
  function updateGesture(e){
    const g=gesture.current;if(!g||g.pointer!==e.pointerId)return
    const at=coordinate(e)
    if(distance(g.start,at)>5)g.moved=true
    if(g.kind==='move')g.item=moveElement(g.original,at.x-g.start.x,at.y-g.start.y,height)
    else if(g.kind==='resize')g.item=resizeElement(g.original,g.handle,at.x-g.start.x,at.y-g.start.y,height)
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
    if(!g.moved&&g.hitItem&&g.kind!=='resize'){
      if(g.kind==='move'&&g.wasSelected&&g.hitItem.type==='text')editLabel(g.hitItem)
      else{setTool('select');setSelectedId(g.hitItem.id)}
      return
    }
    const item=g.item
    if(g.kind==='move'||g.kind==='resize'){
      if(g.moved&&JSON.stringify(g.original)!==JSON.stringify(item))commit(current.current.elements.map(x=>x.id===item.id?item:x))
    }else if(item.type==='pen'||distance(item.start,item.end)>4)commit([...current.current.elements,item])
  }
  function adjustFont(item,ratio){
    if(label||gesture.current)return
    const next=scaleText(item,ratio)
    if(next!==item)commit(current.current.elements.map(x=>x.id===item.id?next:x))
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
      const id=crypto.randomUUID()
      commit([...current.current.elements,{id,type:'text',start:label.at,text:label.value,color,width}])
      setSelectedId(id);setTool('select')
    }
    cancelLabel()
  }
  function shortcuts(e){
    if(e.target.matches('input,textarea,select')||dialog||label)return
    if(e.key==='Escape'&&selectedId){e.preventDefault();e.stopPropagation();setSelectedId(null);return}
    if(e.key==='Enter'&&selectedId){const item=current.current.elements.find(x=>x.id===selectedId);if(item?.type==='text'){e.preventDefault();editLabel(item);return}}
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
    e.preventDefault();if(saveLock.current||!folder||!title.trim()||!bookHasContent(bookRef.current))return
    saveLock.current=true;setSaving(true);setError('')
    const snapshot=bookRef.current
    try{
      const body=bookStudyText(snapshot)
      const html=snapshot.pages.map((page,i)=>{
        if(!boardHasContent(page))return ''
        const text=boardStudyText(page),image=page.elements.length?renderBoardPng(page.elements):null
        return (snapshot.pages.length>1?'<div><strong>Página '+(i+1)+'</strong></div>':'')+(text?plainToHtml(text):'')+(image?'<img class="focus-board-image" src="'+image+'" alt="Quadro de raciocínio da atividade">':'')
      }).join('')
      await notebook.saveNote({subject_id:folder,title:title.trim(),source_type:'manual',body:body||null,body_html:html})
      if(mounted.current){savedSnapshot.current=snapshot.pages;setDialog(false);setNotice('Todas as páginas com conteúdo foram salvas no Caderno. O rascunho continua aqui.')}
    }catch(e){if(mounted.current)setError(e.message)}finally{saveLock.current=false;if(mounted.current)setSaving(false)}
  }
  function download(){
    try{const a=document.createElement('a');a.href=renderBoardPng(current.current.elements);a.download='quadro-'+task.title.replace(/[^a-z0-9]+/gi,'-').slice(0,70)+'-pagina-'+(bookRef.current.activePage+1)+'.png';a.click();setNotice('Página exportada em PNG.')}
    catch(e){setNotice(e.message)}
  }
  const unchanged=savedSnapshot.current===book.pages
  const selectedItem=tool==='select'?board.elements.find(e=>e.id===selectedId):null
  const selectedPreview=selectedItem&&(preview?.id===selectedItem.id?preview:selectedItem)
  const selectedText=selectedItem?.type==='text'?layoutBoardText(selectedItem):null
  const pageDisabled=Boolean(label)||dialog
  return <section className="focus-board" aria-label="Quadro de raciocínio" onKeyDown={shortcuts}>
    <header className="fb-header"><div className="fb-heading"><span className="fb-symbol"><Glyph name="pen" size={19}/></span><div><h2>Quadro de raciocínio</h2><p>Esboços, fluxos e ideias rápidas</p></div></div><span className={'fb-status'+(storageError?' error':'')} title="Rascunho deste navegador, separado por atividade"><i/>{storageError?'Não salvo localmente':'Rascunho local'}</span></header>
    <div className="fb-context"><label htmlFor="fb-activity">Rascunho</label><select id="fb-activity" disabled={Boolean(label)} value={selection} onChange={e=>onSelect(e.target.value)}><option value="">Atividade em foco</option>{activities.map(t=><option key={t.id} value={t.id}>{t.title}{t.status==='concluida'?' · concluída':''}</option>)}</select></div>
    <nav className="fb-pages" aria-label="Páginas do quadro">
      <button type="button" className="fb-page-arrow" title="Página anterior" aria-label="Página anterior" disabled={pageDisabled||book.activePage===0} onClick={()=>changePage(book.activePage-1)}>‹</button>
      <select aria-label="Página do quadro" value={book.activePage} disabled={pageDisabled} onChange={e=>changePage(+e.target.value)}>{book.pages.map((page,i)=><option key={i} value={i}>Página {i+1} de {book.pages.length}{boardHasContent(page)?'':' · vazia'}</option>)}</select>
      <button type="button" className="fb-page-arrow" title="Próxima página" aria-label="Próxima página" disabled={pageDisabled||book.activePage===book.pages.length-1} onClick={()=>changePage(book.activePage+1)}>›</button>
      <button type="button" className="fb-new-page" disabled={pageDisabled} onClick={()=>changePage(0,true)}><span aria-hidden="true">+</span> Nova página</button>
    </nav>
    <div className="fb-toolbar" role="toolbar" aria-label="Ferramentas do quadro">
      <div className="fb-tool-group">{tools.map(([name,label,shortcut])=><Tool key={name} {...{name,label,shortcut}} selected={tool===name} onClick={()=>changeTool(name)}/>)}</div>
      <span className="fb-separator"/>
      <div className="fb-colors" aria-label="Cores do desenho">{BOARD_COLORS.map((c,i)=><button key={c} type="button" title={['Branco','Verde','Azul','Âmbar','Rosa'][i]} aria-label={'Cor '+['branca','verde','azul','âmbar','rosa'][i]} aria-pressed={color===c} className={color===c?'selected':''} style={{'--swatch':c}} onClick={()=>setColor(c)}/>)}</div>
      <select title="Espessura" aria-label="Espessura do traço" value={width} onChange={e=>setWidth(+e.target.value)}><option value={3}>Fino</option><option value={5}>Médio</option><option value={8}>Grosso</option></select>
      <span className="fb-separator"/>
      <div className="fb-tool-group fb-history"><Tool name="undo" label="Desfazer desenho" disabled={Boolean(label)||!history.past.length} onClick={undo}/><Tool name="redo" label="Refazer desenho" disabled={Boolean(label)||!history.future.length} onClick={redo}/><Tool name="trash" label="Limpar desenhos desta página (pode desfazer)" disabled={Boolean(label)||!board.elements.length} onClick={()=>commit([])}/></div>
    </div>
    <div className={'fb-canvas-wrap tool-'+tool}>
      <div className="fb-canvas-scroll" ref={scrollArea}><svg ref={svg} className="fb-canvas" style={{aspectRatio:BOARD_WIDTH+'/'+height}} viewBox={`0 0 ${BOARD_WIDTH} ${height}`} role="img" aria-label="Área de desenho; clique para selecionar, arraste para mover ou redimensionar, clique novamente em texto para editar" tabIndex={0} onPointerDown={down} onPointerMove={updateGesture} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)}>
        <defs><pattern id="focus-board-grid" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1" fill="#353538"/></pattern></defs>
        <rect width={BOARD_WIDTH} height={height} fill="url(#focus-board-grid)"/>
        {board.elements.filter(e=>preview?.id!==e.id).map(item=><Element key={item.id} item={item}/>)}
        {preview&&<Element item={preview} preview/>}
        {selectedPreview&&!label&&<Selection item={selectedPreview} height={height}/>}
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
    {selectedItem&&!label&&<div className="fb-selection-tools">
      <span>Arraste as alças para redimensionar</span>
      {selectedText&&<><button type="button" className="ghost" aria-label="Diminuir fonte" disabled={selectedText.size<=MIN_FONT_SIZE} onClick={()=>adjustFont(selectedItem,.85)}>A−</button><span className="fb-font-size">{selectedText.size}px</span><button type="button" className="ghost" aria-label="Aumentar fonte" disabled={selectedText.size>=MAX_FONT_SIZE} onClick={()=>adjustFont(selectedItem,1.18)}>A+</button><button type="button" className="ghost" onClick={()=>editLabel(selectedItem)}>Editar texto</button></>}
    </div>}
    <div className="fb-quick"><label htmlFor="focus-quick-notes"><CodingIcon name="terminal" size={16}/> Anotações rápidas</label><textarea id="focus-quick-notes" value={board.notes} maxLength={40000} onChange={e=>persist({...current.current,notes:e.target.value})} placeholder={'// Hipóteses, passos do algoritmo, dúvidas…\n'} spellCheck={false}/></div>
    {storageError&&<p className="fb-message err" role="alert">O navegador não conseguiu gravar o rascunho. Salve uma cópia no Caderno antes de sair.</p>}
    {notice&&<p className="fb-message" role="status">{notice}</p>}
    <footer className="fb-footer"><span>Clique para selecionar · duplo clique para editar texto.</span><div><button className="fb-export" type="button" disabled={Boolean(label)||!board.elements.length} onClick={download} title="Exportar página atual como PNG" aria-label="Exportar página atual como PNG"><Glyph name="download"/></button><button className="primary" disabled={Boolean(label)||!bookHasContent(book)||unchanged} type="button" onClick={openSave}><CodingIcon name="file" size={16}/>{unchanged?'Cópia salva':SAVE_TITLE}</button></div></footer>
    {dialog&&<div className="overlay" onClick={()=>!saving&&setDialog(false)}><form className="dialog fb-save-dialog" role="dialog" aria-modal="true" aria-labelledby="fb-save-title" onClick={e=>e.stopPropagation()} onSubmit={save}><h3 id="fb-save-title">{SAVE_TITLE}</h3><p className="muted small">Cria uma anotação independente com o texto e as imagens de todas as páginas com conteúdo, sem modificar a anotação da atividade.</p><label>Título<input value={title} onChange={e=>setTitle(e.target.value)} required autoFocus maxLength={160}/></label><label>Pasta<select aria-label="Pasta de destino" value={folder} onChange={e=>setFolder(e.target.value)} disabled={loadingFolders||saving} required><option value="">{loadingFolders?'Carregando…':'Selecione uma pasta'}</option>{folders.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>{!loadingFolders&&!folders.length&&!error&&<p className="small muted">Crie uma pasta na aba Caderno primeiro.</p>}{error&&<p className="err" role="alert">{error}</p>}<div className="row"><button type="submit" className="primary" disabled={!folder||!title.trim()||saving||loadingFolders}>{saving?'Salvando…':'Salvar cópia'}</button><button type="button" className="ghost" disabled={saving} onClick={()=>setDialog(false)}>Cancelar</button></div></form></div>}
  </section>
}
