import { addDays, DIAS, iso } from './util.js'

const sum = (items, key) => items.reduce((total, item) => total + Math.max(0, Number(item[key]) || 0), 0)

export function daySummary(tasks, logs) {
  const visible = tasks.filter(task => task.status !== 'nao_realizada')
  const completed = visible.filter(task => task.status === 'concluida')
  const deferred = visible.filter(task => task.status === 'adiada')
  const open = visible.filter(task => !['concluida', 'adiada'].includes(task.status))
  const study = visible.filter(task => task.category !== 'descanso')
  const activityMinutes = sum(study, 'actual_minutes')
  const practiceMinutes = sum(logs, 'actual_minutes')
  return {
    tasks: visible, logs, completed, deferred, open,
    activityMinutes, practiceMinutes, recordedMinutes: activityMinutes + practiceMinutes,
    remainingMinutes: sum(open.filter(task => task.category !== 'descanso'), 'est_minutes'),
    percent: visible.length ? Math.round(completed.length / visible.length * 100) : 0,
  }
}

export function weekBoard(tasks, logs, start) {
  const days = DIAS.map((name, index) => {
    const date = iso(addDays(start, index))
    return { name, date, ...daySummary(tasks.filter(task => task.task_date === date), logs.filter(log => log.log_date === date)) }
  })
  const totals = daySummary(days.flatMap(day => day.tasks), days.flatMap(day => day.logs))
  return { days, totals, recordedDays: days.filter(day => day.recordedMinutes > 0).length }
}
