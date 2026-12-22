import test from 'node:test'
import assert from 'node:assert/strict'
import { questionLimit, validateQuestions, generateQuestions, retryDelaySeconds, GenerationError } from '../supabase/functions/_shared/gemini.js'
import { shiftDate, planningWeekOffset, taskFromPlan } from '../src/lib/planning.js'
const sample={question:'Qual estrutura usa chaves?',options:['Map','List','Set','Queue'],correct:0,explanation:'Map usa chaves e valores.'}
test('question counts scale by content length',()=>{assert.equal(questionLimit('curta'),0);assert.equal(questionLimit('a'.repeat(100)),2);assert.equal(questionLimit('a'.repeat(1600)),6);assert.equal(questionLimit('a'.repeat(6000)),8)})
test('normalized duplicate filtering and shuffled index preserves the right answer',()=>{
 const result=validateQuestions([sample,{...sample,question:'QUAL ESTRUTURA USA CHAVES!'}],{random:()=>0})
 assert.equal(result.length,1);assert.equal(result[0].options[result[0].correct],'Map')
 assert.deepEqual(validateQuestions([sample],{existing:['Qual estrutura usa chaves?']}),[])
})
test('reject invalid choices and permit no new concepts',()=>{
 assert.throws(()=>validateQuestions([{...sample,options:['a','A','b','c']}]),GenerationError)
 assert.deepEqual(validateQuestions([]),[])
})
test('provider errors classified and retry intervals increase',async()=>{
 const base={apiKey:'test',title:'Map',text:'a'.repeat(100)}
 await assert.rejects(generateQuestions({...base,fetcher:async()=>({ok:false,status:503})}),e=>e.retryable&&e.status===503)
 await assert.rejects(generateQuestions({...base,fetcher:async()=>({ok:false,status:403})}),e=>!e.retryable&&e.status===403)
 assert.equal(retryDelaySeconds(1,429),300);assert.equal(retryDelaySeconds(2,429),600)
})
test('Gemini mock: valid, empty and existing questions',async()=>{
 const fetcher=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({questions:[sample]})}]}}]})})
 const out=await generateQuestions({apiKey:'test',title:'Map',text:'a'.repeat(100),fetcher})
 assert.equal(out.length,1);assert.equal(out[0].options[out[0].correct],'Map')
 const again=await generateQuestions({apiKey:'test',title:'Map',text:'a'.repeat(100),fetcher,existing:[sample.question]})
 assert.deepEqual(again,[])
})
test('planning crosses week/month/year boundaries and maps selected date',()=>{
 assert.equal(shiftDate('2026-12-31',1),'2027-01-01')
 assert.equal(planningWeekOffset('2027-01-03',new Date(2026,11,22,12)),2)
 assert.equal(planningWeekOffset('2026-12-27',new Date(2026,11,26,12)),1)
 assert.deepEqual(taskFromPlan({title:' SQL ',category:'sql',minutes:'45',time:'19:30',description:'JOIN'},'2026-12-23'),{title:'SQL',category:'sql',task_date:'2026-12-23',est_minutes:45,start_time:'19:30',description:'JOIN'})
 assert.throws(()=>taskFromPlan({title:'SQL',category:'sql',minutes:30},'2026-02-31'))
})

import { dueSession } from '../src/lib/quiz.js'
test('busy review queue reserves oldest overdue, new learning and difficult questions',()=>{
 const now='2026-12-22'
 const list=[
  {id:'oldest',next_review:'2026-12-18',hits:4,misses:0,interval_days:8},
  ...Array.from({length:8},(_,i)=>({id:'r'+i,next_review:'2026-12-19',hits:3,misses:0,interval_days:4})),
  {id:'new',next_review:now,hits:0,misses:0,interval_days:1},
  {id:'weak',next_review:now,hits:1,misses:3,interval_days:1},
  {id:'future',next_review:'2026-12-24',hits:0,misses:0,interval_days:1},
 ]
 const ids=dueSession(list,now,5).session.map(q=>q.id)
 assert.equal(ids[0],'oldest');assert.ok(ids.includes('new'));assert.ok(ids.includes('weak'));assert.ok(!ids.includes('future'));assert.equal(ids.length,5)
})
