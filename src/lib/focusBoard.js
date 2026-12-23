// Vector drafts are independent of task notes; each account/activity has its own local key.
export const BOARD_WIDTH=1000
export const BOARD_HEIGHT=620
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
      e.type==='text'&&pointValid(e.start)&&typeof e.text==='string'&&e.text.length<=64&&e.text.trim()
    )).slice(0,250)
    return {elements,notes:typeof raw.notes==='string'?raw.notes.slice(0,40000):''}
  }catch{return emptyBoard()}
}
export const point=(x,y)=>({x:Math.max(0,Math.min(BOARD_WIDTH,Math.round(x))),y:Math.max(0,Math.min(BOARD_HEIGHT,Math.round(y)))})
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function bounds(start,end){
  return {x:Math.min(start.x,end.x),y:Math.min(start.y,end.y),width:Math.abs(end.x-start.x),height:Math.abs(end.y-start.y)}
}
export const pathData=points=>points.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' ')
export function arrowHead(start,end){
  const angle=Math.atan2(end.y-start.y,end.x-start.x),len=Math.min(22,distance(start,end)/2)
  return [ {x:end.x-len*Math.cos(angle-Math.PI/6),y:end.y-len*Math.sin(angle-Math.PI/6)},end,{x:end.x-len*Math.cos(angle+Math.PI/6),y:end.y-len*Math.sin(angle+Math.PI/6)} ]
}
export function moveElement(e,dx,dy){
  const pts=e.type==='pen'?e.points:[e.start,...(e.end?[e.end]:[])]
  dx=Math.max(-Math.min(...pts.map(p=>p.x)),Math.min(BOARD_WIDTH-Math.max(...pts.map(p=>p.x)),dx))
  dy=Math.max(-Math.min(...pts.map(p=>p.y)),Math.min(BOARD_HEIGHT-Math.max(...pts.map(p=>p.y)),dy))
  const shift=p=>({x:p.x+dx,y:p.y+dy})
  if(e.type==='pen')return {...e,points:e.points.map(shift)}
  return {...e,start:shift(e.start),...(e.end?{end:shift(e.end)}:{})}
}
export const boardHasContent=b=>Boolean(b.notes.trim()||b.elements.length)
export const boardStudyText=b=>[b.notes.trim(),b.elements.filter(e=>e.type==='text').map(e=>e.text).join('\n')].filter(Boolean).join('\n\n')
export const isBoardImage=src=>typeof src==='string'&&src.length<=1500000&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(src)

// PNG snapshots intentionally contain only pixels, never user-controlled HTML or SVG.
export function renderBoardPng(elements,canvas=document.createElement('canvas')){
  canvas.width=BOARD_WIDTH;canvas.height=BOARD_HEIGHT
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Não foi possível exportar o quadro.')
  ctx.fillStyle='#101011';ctx.fillRect(0,0,BOARD_WIDTH,BOARD_HEIGHT)
  ctx.fillStyle='#303034'
  for(let x=12;x<BOARD_WIDTH;x+=24)for(let y=12;y<BOARD_HEIGHT;y+=24){ctx.beginPath();ctx.arc(x,y,.95,0,Math.PI*2);ctx.fill()}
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
    else if(e.type==='text'){ctx.font='24px system-ui, sans-serif';ctx.textBaseline='hanging';ctx.fillText(e.text,e.start.x,e.start.y)}
  }
  const png=canvas.toDataURL('image/png')
  if(!isBoardImage(png))throw Error('O desenho ficou grande demais para salvar. Simplifique o quadro e tente novamente.')
  return png
}
