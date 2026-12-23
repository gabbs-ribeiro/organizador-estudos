import test from 'node:test'
import assert from 'node:assert/strict'
import { BOARD_WIDTH, BOARD_HEIGHT, BOARD_COLORS, boardKey, readBoard, point, distance, bounds, pathData, arrowHead, moveElement, boardHasContent, boardStudyText, isBoardImage, renderBoardPng } from '../src/lib/focusBoard.js'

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
  assert.equal(moveElement(text,900,0).start.x,BOARD_WIDTH)
  assert.deepEqual(pen.points,[{x:10,y:20},{x:55,y:60}])
})

test('study text includes actual text labels and PNG sanitization rejects other formats',()=>{
  assert.equal(boardStudyText(sample),'1. Ler CSV\n2. Comparar STRs\n\nValidar entrada')
  assert.equal(boardHasContent({elements:[pen],notes:''}),true)
  assert.equal(boardHasContent({elements:[],notes:'  '}),false)
  assert.equal(isBoardImage(png),true)
  for(const bad of ['https://tracking.example/img.png','data:image/svg+xml;base64,iVBORw0KGgo','data:image/png;base64,INVALID',png+'" onerror="alert(1)',png+'A'.repeat(1500000),null])assert.equal(isBoardImage(bad),false)
})

test('PNG export draws each supported element and uses a fixed pixel canvas',()=>{
  const calls=[]
  const canvas={getContext:()=>new Proxy({},{get:(_,prop)=>(...args)=>calls.push([prop,...args]),set:()=>true}),toDataURL:type=>{assert.equal(type,'image/png');return png}}
  assert.equal(renderBoardPng(sample.elements,canvas),png)
  assert.equal(canvas.width,BOARD_WIDTH);assert.equal(canvas.height,BOARD_HEIGHT)
  assert.ok(calls.some(c=>c[0]==='strokeRect'));assert.ok(calls.some(c=>c[0]==='fillText'&&c[1]===text.text))
  assert.ok(calls.some(c=>c[0]==='lineTo'))
})
