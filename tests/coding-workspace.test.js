import test from 'node:test'
import assert from 'node:assert/strict'
import { buildNotebookTree, childFolderName, folderHasChildren } from '../src/lib/notebookTree.js'
import { reviewRun } from '../src/lib/quiz.js'
const folders=[{id:'a',name:'CS50'},{id:'b',name:'CS50 / Python'},{id:'c',name:'CS50 / Python / PSET 6'},{id:'d',name:'Java'}]
const notes=[{id:'n1',subject_id:'c',title:'DNA',body:'range e índices'},{id:'n2',subject_id:'d',title:'List',body:'collections'}]
test('nested subject records form a folder tree without changing note IDs or relationships',()=>{
  const tree=buildNotebookTree(folders,notes)
  assert.equal(tree[0].name,'CS50')
  const leaf=tree[0].children[0].children[0]
  assert.equal(leaf.path,'CS50 / Python / PSET 6')
  assert.equal(leaf.notes[0].id,'n1')
  assert.equal(leaf.subject.id,'c')
  assert.equal(tree[1].notes[0].id,'n2')
  assert.equal(folderHasChildren(folders,'CS50'),true)
  assert.equal(folderHasChildren(folders,'Java'),false)
  assert.equal(childFolderName('CS50 / Python',' listas '),'CS50 / Python / listas')
  for(const invalid of ['','   ','../outra','..','a/b'])assert.throws(()=>childFolderName('CS50',invalid))
})
test('content search keeps ancestors of matching notes; unrelated folders disappear',()=>{
  const [cs50,...others]=buildNotebookTree(folders,notes,'ÍNDICES')
  assert.equal(others.length,0)
  assert.equal(cs50.children[0].children[0].notes[0].id,'n1')
  assert.equal(buildNotebookTree(folders,notes,'não encontrado').length,0)
})
test('virtual ancestors restore paths and do not hide notes when a parent subject is absent',()=>{
  const [root]=buildNotebookTree([folders[2]],notes)
  assert.equal(root.subject,null)
  assert.equal(root.children[0].children[0].notes[0].id,'n1')
})
const date='2026-12-22'
test('review runner shows current, queued, exact feedback, and unknown historical outcome without duplicates',()=>{
  const q1={id:'1',last_answered:date},q2={id:'2',last_answered:date},q3={id:'3'},q4={id:'4'}
  const questions=[q1,q2,q3,q4]
  const results={'1':{date,ok:true},'3':{date:'2026-12-21',ok:false}}
  const before=reviewRun(questions,[q3,q4],null,results,date)
  assert.deepEqual(before.rows.map(r=>r.status),['passed','answered','running','pending'])
  assert.equal(before.passed,1);assert.equal(before.answered,1);assert.equal(before.pending,2)
  const saved={...q3,last_answered:date}
  const after=reviewRun([q1,q2,saved,q4],[q4],{q:q3,ok:false},{...results,'3':{date,ok:false}},date)
  assert.deepEqual(after.rows.map(r=>r.status),['passed','answered','failed','pending'])
  assert.equal(after.failed,1);assert.equal(after.pending,1)
  assert.equal(after.rows.filter(r=>r.q.id==='3').length,1)
  const next=reviewRun([q1,q2,saved,q4],[q4],null,{...results,'3':{date,ok:false}},date)
  assert.equal(next.rows[2].status,'failed')
  assert.equal(next.rows[3].status,'running')
})
