import { demoMode, demoGeneration } from '../lib/demo'
import { supabase } from '../lib/supabase'
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data }
export const tasks = {
  range: (a, b) => supabase.from('study_tasks').select('*').gte('task_date', a).lte('task_date', b).order('task_date').order('start_time', { nullsFirst: false }).order('created_at').then(ok),
  add: (t) => supabase.from('study_tasks').insert(t).then(ok),
  update: (id, p) => supabase.from('study_tasks').update(p).eq('id', id).then(ok),
  remove: (id) => supabase.from('study_tasks').delete().eq('id', id).then(ok),
  // gera tarefas a partir da rotina; o índice único (user, rotina, data) ignora o que já existe
  async generateDays(start, iso, onlyDate) {
    await supabase.rpc('seed_default_routine').then(ok)
    const rs = await supabase.from('study_routines').select('*').then(ok)
    const rows = rs.map((r) => ({ routine_id: r.id, task_date: iso(new Date(start.getTime() + r.weekday * 864e5)), title: r.title, category: r.category, est_minutes: r.minutes, start_time: r.start_time, description: r.description }))
      .filter((r) => !onlyDate || r.task_date === onlyDate)
    if (!rows.length) return []
    return supabase.from('study_tasks').upsert(rows, { onConflict: 'user_id,routine_id,task_date', ignoreDuplicates: true }).then(ok)
  },
  generateWeek(start, iso) { return this.generateDays(start, iso) },
}
export const routines = {
  list: () => supabase.from('study_routines').select('*').order('weekday').order('start_time', { nullsFirst: false }).then(ok),
  add: (r) => supabase.from('study_routines').insert(r).then(ok),
  update: (id, p) => supabase.from('study_routines').update(p).eq('id', id).then(ok),
  remove: (id) => supabase.from('study_routines').delete().eq('id', id).then(ok),
  // propaga a edição para tarefas já geradas que ainda estão pendentes (de hoje em diante)
  applyToTasks: (id, p, from) => supabase.from('study_tasks').update(p).eq('routine_id', id).eq('status', 'pendente').gte('task_date', from).then(ok),
}
export const goals = {
  async list() { await supabase.rpc('seed_default_goals').then(ok); return supabase.from('study_goals').select('*').eq('active', true).order('position').order('created_at').then(ok) },
  async add(title) {
    const last = await supabase.from('study_goals').select('position').eq('active', true).order('position', { ascending: false }).limit(1).maybeSingle().then(ok)
    return supabase.from('study_goals').insert({ title, position: (last?.position ?? -1) + 1 }).then(ok)
  },
  reorder: (ids) => Promise.all(ids.map((id, position) => supabase.from('study_goals').update({ position }).eq('id', id).then(ok))),
  remove: (id) => supabase.from('study_goals').update({ active: false }).eq('id', id).then(ok),
  logs: (a, b) => supabase.from('goal_logs').select('*, study_goals(title)').gte('log_date', a).lte('log_date', b).order('created_at').then(ok),
  done: (l) => supabase.from('goal_logs').insert(l).select().single().then(ok),
  undo: (id) => supabase.from('goal_logs').delete().eq('id', id).then(ok),
}
export const notebook = {
  subjects: () => supabase.from('subjects').select('*').order('name').then(ok),
  addSubject: (name) => supabase.from('subjects').insert({ name }).select().single().then(ok),
  removeSubject: (id) => supabase.from('subjects').delete().eq('id', id).then(ok),
  notes: () => supabase.from('notebook_notes').select('*').order('created_at', { ascending: false }).then(ok),
  saveNote: (n) => (n.id ? supabase.from('notebook_notes').update({ title: n.title, body: n.body, body_html: n.body_html }).eq('id', n.id).select().single() : supabase.from('notebook_notes').insert(n).select().single()).then(ok),
  moveNote: (id, subject_id) => supabase.from('notebook_notes').update({ subject_id }).eq('id', id).select().single().then(ok),
  removeNote: (id) => supabase.from('notebook_notes').delete().eq('id', id).then(ok),
  bySource: (type, id) => supabase.from('notebook_notes').select('*').eq('source_type', type).eq('source_id', id).maybeSingle().then(ok),
  linked: (n) => supabase.from('notebook_notes').upsert(n, { onConflict: 'user_id,source_type,source_id' }).then(ok),
  moveBySource: (type, id, subject_id) => supabase.from('notebook_notes').update({ subject_id }).eq('source_type', type).eq('source_id', id).then(ok),
  unlink: (type, id) => supabase.from('notebook_notes').delete().eq('source_type', type).eq('source_id', id).then(ok),
}
export const quests = {
  list: () => supabase.from('quest_progress').select('task_key').then(ok),
  set: (task_key, on) => (on
    ? supabase.from('quest_progress').upsert({ task_key }, { onConflict: 'user_id,task_key', ignoreDuplicates: true })
    : supabase.from('quest_progress').delete().eq('task_key', task_key)).then(ok),
}
export const quiz = {
  list: () => supabase.from('quiz_questions').select('*').order('created_at', { ascending: false }).then(ok),
  add: (rows) => supabase.from('quiz_questions').insert(rows).select().then(ok),
  update: (id, patch) => supabase.from('quiz_questions').update(patch).eq('id', id).select().single().then(ok),
  remove: (id) => supabase.from('quiz_questions').delete().eq('id', id).then(ok),
}
// Gera perguntas com IA pela função /api/gerar (a chave da IA fica só no servidor).
export async function gerarPerguntas(title, text, existing = []) {
  if (demoMode) throw new Error('A geração com IA está desativada na demonstração. Você pode criar perguntas manualmente.')
  const { data } = await supabase.auth.getSession()
  const r = await fetch('/api/gerar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify({ title, text, existing }),
  })
  if (r.status === 404) throw new Error('A geração por IA só funciona no site publicado (Vercel), com a chave configurada.')
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Não foi possível gerar as perguntas.')
  return j.questions
}


// Additive migration: if not installed, the manual generation path keeps working.
const schemaMissing = e => ['42P01','PGRST205','PGRST204','PGRST202'].includes(e?.code)
export const reviewGeneration = demoMode ? demoGeneration : {
  async state(){
    const [p,j] = await Promise.all([
      supabase.from('review_generation_preferences').select('enabled').maybeSingle(),
      supabase.from('review_generation_jobs').select('note_id,status,attempts,generated_count,error_message,next_attempt_at,updated_at').order('updated_at',{ascending:false})
    ])
    if(schemaMissing(p.error)||schemaMissing(j.error))return {available:false,enabled:false,jobs:[]}
    if(p.error)throw Error(p.error.message)
    if(j.error)throw Error(j.error.message)
    return {available:true,enabled:p.data?.enabled??false,jobs:j.data||[]}
  },
  async setEnabled(enabled){
    const {data,error}=await supabase.auth.getUser()
    if(error||!data.user)throw Error('Faça login novamente.')
    return supabase.from('review_generation_preferences').upsert({user_id:data.user.id,enabled},{onConflict:'user_id'}).then(ok)
  },
  enqueue:note_id=>supabase.rpc('enqueue_review_note',{p_note:note_id}).then(ok),
}
