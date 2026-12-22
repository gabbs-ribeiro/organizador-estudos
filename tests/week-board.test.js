import test from 'node:test'
import assert from 'node:assert/strict'
import {daySummary,weekBoard} from '../src/lib/weekBoard.js'
const task = (status, est_minutes=30, actual_minutes=null, category='logica', task_date='2026-12-22') => ({status,est_minutes,actual_minutes,category,task_date})

test('week board separates completed, open, postponed, excluded and rest',()=>{
  const summary=daySummary([task('concluida',60,55),task('pendente',45),task('pausada',30),task('adiada',90),task('nao_realizada',30,10),task('pendente',60,null,'descanso')],[{actual_minutes:15}])
  assert.equal(summary.tasks.length,5)
  assert.equal(summary.completed.length,1)
  assert.equal(summary.open.length,3)
  assert.equal(summary.deferred.length,1)
  assert.equal(summary.remainingMinutes,75)
  assert.equal(summary.recordedMinutes,70)
  assert.equal(summary.percent,20)
})
test('calendar aggregates only the seven visible dates including practice',()=>{
  const result=weekBoard([task('concluida',60,25),task('pendente',45,null,'sql','2026-12-23'),task('concluida',60,60,'logica','2026-12-27')],[{log_date:'2026-12-22',actual_minutes:20}],new Date(2026,11,20,12))
  assert.equal(result.days.length,7)
  assert.equal(result.days[2].recordedMinutes,45)
  assert.equal(result.days[3].remainingMinutes,45)
  assert.equal(result.totals.recordedMinutes,45)
  assert.equal(result.totals.remainingMinutes,45)
  assert.equal(result.totals.percent,50)
  assert.equal(result.recordedDays,1)
})
test('empty weeks are valid and never divide by zero',()=>{
  const result=weekBoard([],[],new Date(2026,11,27,12))
  assert.equal(result.days[6].date,'2027-01-02')
  assert.equal(result.totals.percent,0)
  assert.equal(result.totals.recordedMinutes,0)
})
