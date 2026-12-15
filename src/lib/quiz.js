import { addDays, iso, today } from './util'

export const DAILY = 5       // perguntas por dia
export const MAX_INTERVAL = 180

const plus = (date, n) => iso(addDays(new Date(`${date}T12:00:00`), n))

// Repetição espaçada: errou volta para 1 dia; acertou dobra o intervalo (1, 2, 4, 8, 16...).
export function nextState(q, correct, now = today()) {
  const interval = correct ? Math.min(MAX_INTERVAL, Math.max(1, q.interval_days) * 2) : 1
  return {
    interval_days: interval,
    next_review: plus(now, interval),
    last_answered: now,
    hits: q.hits + (correct ? 1 : 0),
    misses: q.misses + (correct ? 0 : 1),
  }
}

// Perguntas de hoje: vencidas, as mais atrasadas primeiro, respeitando a meta diária.
export function dueToday(list, extra = 0, now = today()) {
  const answered = list.filter((q) => q.last_answered === now).length
  const budget = Math.max(0, DAILY + extra - answered)
  const due = list.filter((q) => q.next_review <= now && q.last_answered !== now)
  due.sort((a, b) => a.next_review.localeCompare(b.next_review))
  return { due: due.slice(0, budget), answered, waiting: due.length }
}
