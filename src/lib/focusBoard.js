// Vector drafts are independent of task notes; each account/activity has its own local key.
export const BOARD_WIDTH=1000
export const BOARD_HEIGHT=620
export const BOARD_TEXT_SIZE=24
export const BOARD_TEXT_FAMILY='ui-monospace, SFMono-Regular, Consolas, monospace'
export const BOARD_TEXT_LINE=34
export const BOARD_TEXT_LIMIT=40000
const TEXT_MARGIN=18
const TEXT_MAX_WIDTH=720
const TEXT_MIN_WIDTH=180
const TEXT_FONT=BOARD_TEXT_SIZE+'px '+BOARD_TEXT_FAMILY
export const BOARD_COLORS=['#e8e8e5','#81cba8','#9ab7d3','#d1ad78','#dd9292']
export const BOARD_TOOLS=['select','pen','rectangle','arrow','text','erase']
export const emptyBoard=()=>({elements:[],notes:''})
export const boardKey=(userId,taskId)=>'estudos-focus-v1:'+encodeURIComponent(userId)+':'+encodeURIComponent(taskId)
const finite=n=>typeof n==='number'&&Number.isFinite(n)
const pointValid=p=>p&&finite(p.x)&&finite(p.y)
export function readBoard(storage,key){
  try{
    const raw=JSON.parse(storage.getItem(key)||'null')
    if(!raw||!Array.isArray(raw.elements))return emptyBoard()
    const elements=raw.elements.filter(e=>e&&typeof e.id==='string'&&BOARD_COLORS.includes(e.color)&&[3,5,8].includes(e.width)&&(
      e.type==='pen'&&Array.isArray(e.points)&&e.points.length>0&&e.points.length<=1600&&e.points.every(pointValid)||
      ['rectangle','arrow'].includes(e.type)&&pointValid(e.start)&&pointValid(e.end)||
      e.type==='text'&&pointValid(e.start)&&typeof e.text==='string'&&e.text.trim()
    )).slice(0,250)
    return {elements,notes:typeof raw.notes==='string'?raw.notes.slice(0,40000):''}
  }catch{return emptyBoard()}
}
export const point=(x,y,height=BOARD_HEIGHT)=>({x:Math.max(0,Math.min(BOARD_WIDTH,Math.round(x))),y:Math.max(0,Math.min(height,Math.round(y)))})
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function bounds(start,end){
  return {x:Math.min(start.x,end.x),y:Math.min(start.y,end.y),width:Math.abs(end.x-start.x),height:Math.abs(end.y-start.y)}
}
export const pathData=points=>points.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' ')
export function arrowHead(start,end){
  const angle=Math.atan2(end.y-start.y,end.x-start.x),len=Math.min(22,distance(start,end)/2)
  return [ {x:end.x-len*Math.cos(angle-Math.PI/6),y:end.y-len*Math.sin(angle-Math.PI/6)},end,{x:end.x-len*Math.cos(angle+Math.PI/6),y:end.y-len*Math.sin(angle+Math.PI/6)} ]
}
// Text is measured with the same font used by the SVG and exported canvas.
let metrics
function measureText(text){
  if(!metrics&&typeof document!=='undefined'){
    metrics=document.createElement('canvas').getContext('2d')
    if(metrics)metrics.font=TEXT_FONT
  }
  return metrics?metrics.measureText(text).width:Array.from(text).reduce((w,c)=>w+(c.codePointAt(0)>0x2FFF?24:14.5),0)
}
export function wrapBoardText(text,maxWidth,measure=measureText){
  const lines=[]
  // Keep explicit newlines/blank lines; tabs expand visually but the stored text is untouched.
  for(const paragraph of text.replace(/\r\n?/g,'\n').replace(/\t/g,'    ').split('\n')){
    let line=''
    for(const token of paragraph.match(/[^\S\n]+|\S+/gu)||[]){
      if(measure(line+token)<=maxWidth){line+=token;continue}
      if(line){lines.push(line);line=''}
      if(measure(token)<=maxWidth){line=token;continue}
      // Unbroken identifiers, URLs, or long code tokens also wrap instead of clipping.
      for(const char of token){
        if(line&&measure(line+char)>maxWidth){lines.push(line);line=''}
        line+=char
      }
    }
    lines.push(line)
  }
  return lines
}
const textLayouts=new WeakMap()
export function layoutBoardText(item){
  const cached=textLayouts.get(item)
  if(cached)return cached
  const x=Math.max(0,Math.min(BOARD_WIDTH-TEXT_MIN_WIDTH-TEXT_MARGIN,item.start.x))
  const y=Math.max(0,item.start.y)
  const maxWidth=Math.min(TEXT_MAX_WIDTH,BOARD_WIDTH-x-TEXT_MARGIN)
  const lines=wrapBoardText(item.text,maxWidth)
  const width=lines.reduce((w,line)=>Math.max(w,measureText(line)),BOARD_TEXT_SIZE)
  const layout={x,y,lines,width,height:lines.length*BOARD_TEXT_LINE}
  textLayouts.set(item,layout)
  return layout
}
export function boardHeight(elements){
  let height=BOARD_HEIGHT
  for(const e of elements){
    let bottom
    if(e.type==='text'){const t=layoutBoardText(e);bottom=t.y+t.height+TEXT_MARGIN}
    else if(e.type==='pen')bottom=Math.max(...e.points.map(p=>p.y))
    else bottom=Math.max(e.start.y,e.end.y)
    height=Math.max(height,Math.ceil(bottom/24)*24)
  }
  return height
}
export function moveElement(e,dx,dy,height=BOARD_HEIGHT){
  if(e.type==='text'){
    const t=layoutBoardText(e)
    const x=Math.max(0,Math.min(BOARD_WIDTH-TEXT_MARGIN-Math.max(t.width,TEXT_MIN_WIDTH),t.x+dx))
    const y=Math.max(0,Math.min(Math.max(0,height-t.height-TEXT_MARGIN),t.y+dy))
    return {...e,start:{x,y}}
  }
  const pts=e.type==='pen'?e.points:[e.start,...(e.end?[e.end]:[])]
  dx=Math.max(-Math.min(...pts.map(p=>p.x)),Math.min(BOARD_WIDTH-Math.max(...pts.map(p=>p.x)),dx))
  dy=Math.max(-Math.min(...pts.map(p=>p.y)),Math.min(height-Math.max(...pts.map(p=>p.y)),dy))
  const shift=p=>({x:p.x+dx,y:p.y+dy})
  if(e.type==='pen')return {...e,points:e.points.map(shift)}
  return {...e,start:shift(e.start),...(e.end?{end:shift(e.end)}:{})}
}
export function editBoardText(elements,id,text){
  return elements.map(e=>e.id===id&&e.type==='text'?{...e,text}:e)
}
export const boardHasContent=b=>Boolean(b.notes.trim()||b.elements.length)
export const boardStudyText=b=>[b.notes.trim(),b.elements.filter(e=>e.type==='text').map(e=>e.text).join('\n')].filter(Boolean).join('\n\n')
export const isBoardImage=src=>typeof src==='string'&&src.length<=1500000&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(src)

// PNG snapshots intentionally contain only pixels, never user-controlled HTML or SVG.
export function renderBoardPng(elements,canvas=document.createElement('canvas')){
  const height=boardHeight(elements)
  if(height>32000)throw Error('Quadro muito alto para uma imagem única. O texto completo continua no rascunho.')
  canvas.width=BOARD_WIDTH;canvas.height=height
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Não foi possível exportar o quadro.')
  ctx.fillStyle='#101011';ctx.fillRect(0,0,BOARD_WIDTH,height)
  ctx.fillStyle='#303034'
  for(let x=12;x<BOARD_WIDTH;x+=24)for(let y=12;y<height;y+=24){ctx.beginPath();ctx.arc(x,y,.95,0,Math.PI*2);ctx.fill()}
  ctx.lineCap='round';ctx.lineJoin='round'
  const trace=pts=>{ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(const p of pts.slice(1))ctx.lineTo(p.x,p.y);ctx.stroke()}
  for(const e of elements){
    ctx.strokeStyle=ctx.fillStyle=e.color;ctx.lineWidth=e.width
    if(e.type==='pen'){
      if(e.points.length===1){ctx.beginPath();ctx.arc(e.points[0].x,e.points[0].y,e.width/2,0,Math.PI*2);ctx.fill()}
      else trace(e.points)
    }else if(e.type==='rectangle'){
      const r=bounds(e.start,e.end);ctx.strokeRect(r.x,r.y,r.width,r.height)
    }else if(e.type==='arrow'){trace([e.start,e.end]);trace(arrowHead(e.start,e.end))}
    else if(e.type==='text'){
      const t=layoutBoardText(e)
      ctx.font=TEXT_FONT;ctx.textBaseline='hanging'
      t.lines.forEach((line,i)=>ctx.fillText(line,t.x,t.y+i*BOARD_TEXT_LINE))
    }
  }
  const png=canvas.toDataURL('image/png')
  if(!isBoardImage(png))throw Error('O desenho ficou grande demais para salvar. Simplifique o quadro e tente novamente.')
  return png
}
