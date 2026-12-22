import test from 'node:test'
import assert from 'node:assert/strict'
import { dueSession, nextState } from '../src/lib/quiz.js'
import { milestones, EXTERNAL, totalXp, missionTask, missionKey, cleanMission, nextMilestone } from '../src/lib/quests.js'
const now='2026-12-22'
test('due sessions prioritize due and overdue, and do not pull future questions',()=>{
 const list=[{id:1,next_review:'2026-12-23',misses:0},{id:2,next_review:now,misses:0},{id:3,next_review:'2026-12-20',misses:1},{id:4,next_review:now,last_answered:now,misses:0}]
 const r=dueSession(list,now,5);assert.deepEqual(r.session.map(q=>q.id),[3,2]);assert.equal(r.answered,1);assert.equal(r.due,2)
 assert.equal(dueSession(list,now,1).session.length,0)
})
test('spaced repetition: correct doubles interval and wrong comes tomorrow',()=>{
 const q={interval_days:4,hits:2,misses:1};assert.equal(nextState(q,true,now).next_review,'2026-12-30');assert.equal(nextState(q,false,now).next_review,'2026-12-23')
})
test('roadmap keys unique, external outcomes not scored, scheduling is traceable',()=>{
 const keys=milestones.map(m=>m.key);assert.equal(keys.length,new Set(keys).size)
 assert.equal(totalXp(new Set(EXTERNAL.map(x=>x[0]))),0)
 const next=nextMilestone(new Set());const task=missionTask(next,now);assert.equal(missionKey(task.description),next.key);assert.equal(cleanMission(task.description),next.evidence)
 assert.equal(nextMilestone(new Set([next.key])).key,milestones[1].key)
})
import { reviewPatch } from '../src/lib/quiz.js'
test('early practice correct answer keeps the actual review date',()=>{
 const q={next_review:'2026-12-29',interval_days:8,hits:3,misses:0}
 assert.equal(reviewPatch(q,true,now).next_review,q.next_review)
 assert.equal(reviewPatch(q,false,now).next_review,'2026-12-23')
})
