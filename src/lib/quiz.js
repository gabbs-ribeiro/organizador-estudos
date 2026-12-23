import { addDays, iso, today } from './util.js'

export const DAILY = 5       // limite padrão; questões futuras são opcionais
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
// O que já foi respondido hoje conta na meta e não volta.
export function dailySession(list, notes, now = today(), limit = DAILY) {
  const answered = list.filter((q) => q.last_answered === now).length
  const need = Math.max(0, limit - answered)
  const pool = list.filter((q) => q.last_answered !== now)
  const session = dueSession(list,now,limit).session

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

// As questões futuras ficam fora da fila principal. A meta padrão é um limite, não uma dívida.
export function dueSession(list, now = today(), limit = DAILY) {
  const answered = list.filter(q => q.last_answered === now).length
  const due = list.filter(q => q.last_answered !== now && q.next_review <= now)
    .sort((a,b) => a.next_review.localeCompare(b.next_review) || b.misses-a.misses || stamp(b).localeCompare(stamp(a)))
  const need=Math.max(0,limit-answered)
  if(!need||due.length<=need||limit<3)return {session:due.slice(0,need),answered,total:answered+Math.min(need,due.length),due:due.length}
  const doneToday=list.filter(q=>q.last_answered===now)
  const newQ=q=>(q.hits||0)+(q.misses||0)===0
  const weak=q=>q.misses>0&&(q.interval_days===1||q.misses>(q.hits||0))
  const session=[], used=new Set()
  const push=q=>{if(q&&session.length<need&&!used.has(q)){session.push(q);used.add(q)}}
  const take=pred=>due.find(q=>!used.has(q)&&pred(q))
  // Reserve the oldest due item first; give recent learning a place without starving overdue questions.
  push(due[0])
  const newAlready=doneToday.some(q=>(q.hits||0)+(q.misses||0)===1)||session.some(newQ)
  if(!newAlready)push(take(newQ))
  const weakGoal=Math.max(1,Math.floor(limit*.4))
  const weakBefore=doneToday.filter(q=>q.misses>0).length
  while(session.length<need&&weakBefore+session.filter(weak).length<weakGoal){const q=take(weak);if(!q)break;push(q)}
  for(const q of due)push(q)
  return { session, answered, total: answered+session.length, due:due.length }
}

// Treino antecipado pode registrar o acerto sem adiar a revisão que já estava agendada.
export function reviewPatch(q, correct, now = today()) {
  const patch = nextState(q, correct, now)
  if (correct && q.next_review > now) {
    patch.interval_days = q.interval_days
    patch.next_review = q.next_review
  }
  return patch
}

// The runner can only label a daily answer as passed/failed when that result
// was recorded in this view. Historical rows have no last-correct field.
export function reviewRun(list, session, picked, results, now = today()) {
  const current = picked?.q || session[0]
  const resultOf = q => results[q.id]?.date === now ? results[q.id].ok : undefined
  const done = list.filter(q => q.last_answered === now && q.id !== current?.id)
  const rows = done.map(q => ({ q, status: resultOf(q) === true ? 'passed' : resultOf(q) === false ? 'failed' : 'answered' }))
  if (current) rows.push({ q: current, status: picked ? (picked.ok ? 'passed' : 'failed') : 'running', current: true })
  for (const q of session) if (q.id !== current?.id && !done.some(d=>d.id===q.id)) rows.push({ q, status:'pending' })
  const passed = rows.filter(r=>r.status==='passed').length
  const failed = rows.filter(r=>r.status==='failed').length
  return { rows, passed, failed, answered: rows.filter(r=>r.status==='answered').length, pending: rows.filter(r=>r.status==='pending'||r.status==='running').length }
}
