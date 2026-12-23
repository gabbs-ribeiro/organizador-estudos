import test from 'node:test'
import assert from 'node:assert/strict'
import { BOARD_WIDTH, BOARD_HEIGHT, BOARD_COLORS, BOARD_TEXT_LINE, boardHeight, layoutBoardText, wrapBoardText, editBoardText, boardKey, readBoard, point, distance, bounds, pathData, arrowHead, moveElement, boardHasContent, boardStudyText, isBoardImage, renderBoardPng } from '../src/lib/focusBoard.js'

const color=BOARD_COLORS[0]
const pen={id:'1',type:'pen',color,width:3,points:[{x:10,y:20},{x:55,y:60}]}
const text={id:'2',type:'text',color,width:3,start:{x:100,y:90},text:'Validar entrada'}
const rect={id:'3',type:'rectangle',color,width:5,start:{x:20,y:40},end:{x:100,y:120}}
const arrow={id:'4',type:'arrow',color,width:3,start:{x:40,y:40},end:{x:120,y:40}}
const sample={elements:[pen,text,rect,arrow],notes:'1. Ler CSV\n2. Comparar STRs'}
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP+0AAAAASUVORK5CYII='

test('drafts survive reload and are isolated by account and activity',()=>{
  const a=boardKey('user-a','task-1'),b=boardKey('user-a','task-2'),c=boardKey('user-b','task-1')
  const storage=new Map([[a,JSON.stringify(sample)]])
  const local={getItem:k=>storage.get(k)}
  assert.deepEqual(readBoard(local,a),sample)
  assert.deepEqual(readBoard(local,b),{elements:[],notes:''})
  assert.deepEqual(readBoard(local,c),{elements:[],notes:''})
  storage.set(a,'broken JSON');assert.deepEqual(readBoard(local,a),{elements:[],notes:''})
  storage.set(a,JSON.stringify({elements:[pen,{...pen,color:'red'},null,{...text,text:''}],notes:'ok'}))
  assert.deepEqual(readBoard(local,a),{elements:[pen],notes:'ok'})
  assert.deepEqual(readBoard({getItem(){throw Error('blocked')}},a),{elements:[],notes:''})
})

test('board geometry supports reversed rectangles and bounded dragging',()=>{
  assert.deepEqual(bounds(rect.end,rect.start),{x:20,y:40,width:80,height:80})
  assert.deepEqual(point(-40,900),{x:0,y:BOARD_HEIGHT})
  assert.equal(pathData(pen.points),'M10 20 L55 60')
  assert.equal(distance({x:0,y:0},{x:3,y:4}),5)
  assert.deepEqual(arrowHead(arrow.start,arrow.end)[1],arrow.end)
  assert.deepEqual(moveElement(pen,20,10).points,[{x:30,y:30},{x:75,y:70}])
  assert.deepEqual(moveElement(rect,-100,900).end,{x:80,y:BOARD_HEIGHT})
  const moved=layoutBoardText(moveElement(text,900,0))
  assert.ok(moved.x+moved.width<=BOARD_WIDTH)
  assert.deepEqual(pen.points,[{x:10,y:20},{x:55,y:60}])
})

test('study text includes actual text labels and PNG sanitization rejects other formats',()=>{
  assert.equal(boardStudyText(sample),'1. Ler CSV\n2. Comparar STRs\n\nValidar entrada')
  assert.equal(boardHasContent({elements:[pen],notes:''}),true)
  assert.equal(boardHasContent({elements:[],notes:'  '}),false)
  assert.equal(isBoardImage(png),true)
  for(const bad of ['https://tracking.example/img.png','data:image/svg+xml;base64,iVBORw0KGgo','data:image/png;base64,INVALID',png+'" onerror="alert(1)',png+'A'.repeat(1500000),null])assert.equal(isBoardImage(bad),false)
})

test('PNG export draws each supported element and starts with the base canvas height',()=>{
  const calls=[]
  const canvas={getContext:()=>new Proxy({},{get:(_,prop)=>(...args)=>calls.push([prop,...args]),set:()=>true}),toDataURL:type=>{assert.equal(type,'image/png');return png}}
  assert.equal(renderBoardPng(sample.elements,canvas),png)
  assert.equal(canvas.width,BOARD_WIDTH);assert.equal(canvas.height,BOARD_HEIGHT)
  assert.ok(calls.some(c=>c[0]==='strokeRect'));assert.ok(calls.some(c=>c[0]==='fillText'&&c[1]===text.text))
  assert.ok(calls.some(c=>c[0]==='lineTo'))
})

test('long pasted text survives reload, with tabs, blank lines and source code intact',()=>{
  const source='def main():\n\tfor item in values:\n\t\tprint(item)\n\n'+('uma anotação extensa com palavras e acentos. '.repeat(100))
  const next={...text,text:source}
  const local={getItem:()=>JSON.stringify({elements:[next],notes:''})}
  assert.deepEqual(readBoard(local,'draft').elements,[next])
  assert.equal(boardStudyText({elements:[next],notes:''}),source)
  const {lines,x,width,y,height}=layoutBoardText(next)
  assert.ok(lines.length>20)
  assert.equal(lines[0],'def main():')
  assert.equal(lines[1],'    for item in values:')
  assert.equal(lines[2],'        print(item)')
  assert.equal(lines[3],'')
  assert.equal(lines.slice(4).join(''),source.split('\n').at(-1))
  assert.ok(x+width<=BOARD_WIDTH)
  assert.equal(height,lines.length*BOARD_TEXT_LINE)
  assert.ok(boardHeight([next])>=y+height)
  assert.ok(boardHeight([next])>BOARD_HEIGHT)
})

test('long unbroken identifiers wrap at the right edge without removing characters',()=>{
  const raw='abcdefghij'.repeat(70)+'🚀'
  const lines=wrapBoardText(raw,100,s=>Array.from(s).length*10)
  assert.equal(lines.join(''),raw)
  assert.ok(lines.every(l=>Array.from(l).length<=10))
  const nearEdge={...text,start:{x:999,y:610},text:raw}
  const layout=layoutBoardText(nearEdge)
  assert.ok(layout.x+layout.width<=BOARD_WIDTH)
  assert.ok(boardHeight([nearEdge])>=layout.y+layout.height)
  const moved=moveElement(nearEdge,-200,100,boardHeight([nearEdge]))
  assert.ok(layoutBoardText(moved).x+layoutBoardText(moved).width<=BOARD_WIDTH)
})

test('editing replaces only the target text and keeps the original element and history intact',()=>{
  const revised='  nova hipótese\n'+('novo conteúdo '.repeat(100))
  const elements=editBoardText(sample.elements,text.id,revised)
  assert.equal(elements.length,sample.elements.length)
  assert.deepEqual(elements[1],{...text,text:revised})
  assert.equal(elements[0],pen)
  assert.equal(elements[2],rect)
  assert.equal(sample.elements[1].text,'Validar entrada')
  assert.deepEqual(editBoardText(elements,pen.id,'not a text'),elements)
  assert.deepEqual(readBoard({getItem:()=>JSON.stringify({elements,notes:sample.notes})},'draft').elements,elements)
})

test('expanded PNG export includes every line at the same position as the board',()=>{
  const expanded={...text,text:('linha extensa e código\n'.repeat(45))+'última linha',start:{x:100,y:571}}
  const layout=layoutBoardText(expanded)
  const calls=[]
  const canvas={getContext:()=>new Proxy({},{get:(_,prop)=>(...args)=>calls.push([prop,...args]),set:()=>true}),toDataURL:()=>png}
  assert.equal(renderBoardPng([expanded],canvas),png)
  assert.equal(canvas.height,boardHeight([expanded]))
  const drawn=calls.filter(c=>c[0]==='fillText')
  assert.deepEqual(drawn.map(c=>c[1]),layout.lines)
  assert.deepEqual(drawn.at(-1),['fillText','última linha',layout.x,layout.y+(layout.lines.length-1)*BOARD_TEXT_LINE])
  assert.ok(drawn.at(-1)[3]<canvas.height)
})
