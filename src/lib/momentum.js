import { addDays, iso, DIAS } from './util.js'

export const progressPercent = (value, target) => target > 0 ? Math.min(100, Math.max(0, Math.round(value / target * 100))) : 0

// The two sand levels complement one another. A triangular chamber needs a
// non-linear height to make the amount of sand (rather than its height) meaningful.
export function hourglassProgress(value, target) {
  const actual = Math.max(0, Number(value) || 0)
  const planned = Math.max(0, Number(target) || 0)
  const hasTarget = planned > 0
  const ratio = hasTarget ? Math.min(1, actual / planned) : 0
  const upper = hasTarget ? Math.sqrt(1 - ratio) : 0
  return {
    hasTarget, ratio, percent: Math.round(ratio * 100),
    upper, lower: hasTarget ? 1 - upper : 0,
    remaining: Math.max(0, planned - actual),
    reached: hasTarget && actual >= planned,
  }
}

// Compare the same elapsed portion of both weeks, not a partial week to a full one.
export function weeklyMomentum(tasks, logs, start, today, todayPractice = null) {
  const recorded = new Map()
  const add = (date, amount) => recorded.set(date, (recorded.get(date) || 0) + (amount || 0))
  for (const task of tasks) {
    if (task.category !== 'descanso' && !['adiada', 'nao_realizada'].includes(task.status)) add(task.task_date, task.actual_minutes)
  }
  for (const log of logs) {
    if (todayPractice === null || log.log_date !== today) add(log.log_date, log.actual_minutes)
  }
  if (todayPractice !== null) add(today, todayPractice)
  const days = DIAS.map((label, index) => {
    const date = iso(addDays(start, index))
    return { label, date, minutes: recorded.get(date) || 0 }
  })
  const elapsed = days.filter(day => day.date <= today)
  const current = elapsed.reduce((sum, day) => sum + day.minutes, 0)
  const previous = elapsed.reduce((sum, _, index) => sum + (recorded.get(iso(addDays(start, index - 7))) || 0), 0)
  return { days, current, previous, difference: current - previous, daysActive: elapsed.filter(day => day.minutes > 0).length, elapsedDays: elapsed.length }
}

// Display the existing count-up timer against the task's estimate; never stop it at 100%.
export function focusProgress(elapsedSeconds, plannedMinutes) {
  const elapsed = Math.max(0, Number(elapsedSeconds) || 0)
  const target = Math.max(0, Number(plannedMinutes) || 0) * 60
  const hasTarget = target > 0
  return { hasTarget, percent: hasTarget ? Math.min(100, elapsed / target * 100) : 0, remaining: Math.max(0, target - elapsed), reached: hasTarget && elapsed >= target }
}
