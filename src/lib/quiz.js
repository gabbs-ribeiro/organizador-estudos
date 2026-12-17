import { addDays, iso, today } from './util'

export const DAILY = 5       // perguntas por dia, sempre
export const MAX_INTERVAL = 180

const plus = (date, n) => iso(addDays(new Date(`${date}T12:00:00`), n))
const stamp = (x) => x?.updated_at || x?.created_at || ''

// Repetição espaçada: errou volta para 1 dia (amanhã); acertou dobra o intervalo (1, 2, 4, 8, 16...).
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

// As 5 perguntas do dia:
//  1) as previstas para hoje pelo calendário (erradas voltam no dia previsto; perguntas novas entram na 1ª vez),
//     as mais atrasadas primeiro e, em empate, as que você já errou;
//  2) se faltar para fechar 5, completa com uma pergunta de cada matéria, da matéria mais recente para trás
//     (dando mais voltas se ainda faltar).
// O que já foi respondido hoje conta na meta e não volta. Não existe "mais": são 5 por dia.
export function dailySession(list, notes, now = today()) {
  const answered = list.filter((q) => q.last_answered === now).length
  const need = Math.max(0, DAILY - answered)
  const pool = list.filter((q) => q.last_answered !== now)
  const scheduled = pool.filter((q) => q.next_review <= now)
    .sort((a, b) => a.next_review.localeCompare(b.next_review) || b.misses - a.misses || stamp(b).localeCompare(stamp(a)))
  const session = scheduled.slice(0, need)

  if (session.length < need) {
    const noteOf = new Map(notes.map((n) => [n.id, n]))
    const subjOf = (q) => noteOf.get(q.note_id)?.subject_id ?? null
    const groups = new Map()                       // matéria -> perguntas (da anotação mais recente para trás)
    const recency = new Map()                      // matéria -> data da anotação mais recente
    for (const n of notes) recency.set(n.subject_id, stamp(n) > (recency.get(n.subject_id) || '') ? stamp(n) : recency.get(n.subject_id) || stamp(n))
    const rest = pool.filter((q) => q.next_review > now)
    rest.sort((a, b) => stamp(noteOf.get(b.note_id)).localeCompare(stamp(noteOf.get(a.note_id))) || stamp(b).localeCompare(stamp(a)))
    for (const q of rest) { const k = subjOf(q); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q) }
    const order = [...groups.keys()].sort((a, b) => (a === null) - (b === null) || (recency.get(b) || '').localeCompare(recency.get(a) || ''))
    for (let round = 0; session.length < need; round++) {
      let took = false
      for (const k of order) {
        const q = groups.get(k)[round]
        if (q && session.length < need) { session.push(q); took = true }
      }
      if (!took) break
    }
  }
  return { session, answered, total: answered + session.length }
}
