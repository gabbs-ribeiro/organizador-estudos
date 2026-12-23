import { test } from 'node:test'
import assert from 'node:assert/strict'
import { weeklyMomentum, progressPercent, hourglassProgress } from '../src/lib/momentum.js'

test('compares only elapsed days of the current and previous week; ignores rest and invalid tasks',()=>{
  const start=new Date(2026,11,20,12)
  const tasks=[
    {task_date:'2026-12-20',actual_minutes:60,category:'java',status:'concluida'},
    {task_date:'2026-12-22',actual_minutes:45,category:'java',status:'concluida'},
    {task_date:'2026-12-21',actual_minutes:30,category:'descanso',status:'concluida'},
    {task_date:'2026-12-21',actual_minutes:40,category:'java',status:'adiada'},
    {task_date:'2026-12-13',actual_minutes:70,category:'java',status:'concluida'},
    {task_date:'2026-12-16',actual_minutes:80,category:'java',status:'concluida'},
    {task_date:'2026-12-23',actual_minutes:90,category:'java',status:'concluida'},
  ]
  const logs=[{log_date:'2026-12-21',actual_minutes:20},{log_date:'2026-12-22',actual_minutes:15},{log_date:'2026-12-15',actual_minutes:30}]
  const result=weeklyMomentum(tasks,logs,start,'2026-12-22',25)
  assert.equal(result.current,150)
  assert.equal(result.previous,100)
  assert.equal(result.difference,50)
  assert.equal(result.elapsedDays,3)
  assert.equal(result.daysActive,3)
  assert.equal(result.days[2].minutes,70)
})
test('uses the stored practice log if no current practice summary is loaded',()=>{
  const result=weeklyMomentum([],[{log_date:'2026-12-22',actual_minutes:30}],new Date(2026,11,20,12),'2026-12-22')
  assert.equal(result.current,30)
  assert.equal(result.daysActive,1)
})
test('progress is bounded and empty targets do not imply a completed goal',()=>{
  assert.equal(progressPercent(0,0),0)
  assert.equal(progressPercent(2,3),67)
  assert.equal(progressPercent(120,90),100)
  assert.equal(progressPercent(-1,5),0)
})

test('focus dial counts up against the estimate, caps visual progress and supports no estimate', async()=>{
  const {focusProgress}=await import('../src/lib/momentum.js')
  assert.deepEqual(focusProgress(30,1),{hasTarget:true,percent:50,remaining:30,reached:false})
  assert.deepEqual(focusProgress(100,1),{hasTarget:true,percent:100,remaining:0,reached:true})
  assert.deepEqual(focusProgress(30,0),{hasTarget:false,percent:0,remaining:0,reached:false})
})

test('hourglass represents recorded activity progress with complementary sand levels',()=>{
  const result=hourglassProgress(55,135)
  assert.equal(result.percent,41)
  assert.equal(result.remaining,80)
  assert.equal(result.reached,false)
  assert.equal(result.upper+result.lower,1)
  assert.ok(Math.abs((1-result.upper**2)-55/135)<1e-10)
})

test('hourglass has correct empty, completed, exceeded and unplanned states',()=>{
  assert.deepEqual(hourglassProgress(0,60),{hasTarget:true,ratio:0,percent:0,upper:1,lower:0,remaining:60,reached:false})
  assert.deepEqual(hourglassProgress(75,60),{hasTarget:true,ratio:1,percent:100,upper:0,lower:1,remaining:0,reached:true})
  assert.deepEqual(hourglassProgress(30,0),{hasTarget:false,ratio:0,percent:0,upper:0,lower:0,remaining:0,reached:false})
  assert.equal(hourglassProgress(-5,60).ratio,0)
})
