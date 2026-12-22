import test from 'node:test'
import assert from 'node:assert/strict'
import { roadmapPosition, milestones, QUESTS } from '../src/lib/quests.js'

test('a new roadmap begins with the first skill in the first phase',()=>{
  const p=roadmapPosition(new Set())
  assert.equal(p.phase.id,QUESTS[0].id)
  assert.equal(p.phase.index,1)
  assert.equal(p.next.key,milestones[0].key)
  assert.equal(p.nextIndex,1)
  assert.equal(p.validated,0)
  assert.equal(p.total,milestones.length)
})
test('phase and next milestone reflect actual validation, including out-of-order progress',()=>{
  const first=milestones.filter(m=>m.phaseId===QUESTS[0].id)
  const second=milestones.filter(m=>m.phaseId===QUESTS[1].id)
  const done=new Set([...first.map(m=>m.key),second[1].key,'mac:comprar'])
  const p=roadmapPosition(done)
  assert.equal(p.phase.id,QUESTS[1].id)
  assert.equal(p.nextIndex,1)
  assert.equal(p.phase.validated,1)
  assert.equal(p.phases[0].percent,100)
  assert.equal(p.validated,first.length+1)
})
test('completed roadmap has no invented next skill',()=>{
  const p=roadmapPosition(new Set(milestones.map(m=>m.key)))
  assert.equal(p.next,undefined)
  assert.equal(p.phase,null)
  assert.equal(p.nextIndex,null)
  assert.equal(p.validated,p.total)
  assert.ok(p.phases.every(phase=>phase.percent===100))
})
