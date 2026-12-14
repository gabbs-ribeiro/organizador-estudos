import { useEffect, useRef, useState } from 'react'
import { quests } from '../services/api'
import { QUESTS, LEVELS, XP_TASK, XP_BOSS, key, questMax, questXp, totalMax, totalXp, levelIndex, unlocked } from '../lib/quests'

const TICKS = LEVELS.slice(1, -1).map((l) => l[0])

function Item({ id, text, boss, checked, open, onToggle }) {
  return (
    <label className={`qx-item${boss ? ' qx-boss' : ''}`}>
      <input type="checkbox" checked={checked} disabled={!open} onChange={() => onToggle(id)} />
      <span>{boss ? `Chefão: ${text}` : text}{boss && <b className="qx-xp">+{XP_BOSS} XP</b>}</span>
    </label>
  )
}

export default function Missoes() {
  const [done, setDone] = useState(null), [err, setErr] = useState(''), [up, setUp] = useState('')
  const lastLevel = useRef(null)

  useEffect(() => {
    quests.list().then((rows) => setDone(new Set(rows.map((r) => r.task_key))))
      .catch((e) => { setErr(e.message); setDone(new Set()) })
  }, [])

  const xp = done ? totalXp(done) : 0
  const pct = Math.round((xp / totalMax) * 100)
  const lvl = levelIndex(pct)
  useEffect(() => {
    if (!done) return
    if (lastLevel.current !== null && lvl > lastLevel.current) {
      setUp(`Subiu de nível: ${LEVELS[lvl][1]}`)
      const t = setTimeout(() => setUp(''), 4000)
      lastLevel.current = lvl
      return () => clearTimeout(t)
    }
    lastLevel.current = lvl
  }, [lvl, done])

  if (!done) return <p>Carregando…</p>

  const toggle = async (k) => {
    const on = !done.has(k)
    const apply = (value) => setDone((prev) => { const n = new Set(prev); value ? n.add(k) : n.delete(k); return n })
    apply(on)
    try { await quests.set(k, on); setErr('') } catch (e) { apply(!on); setErr(e.message) }
  }

  return (
    <>
      <h1>Missões</h1>
      <p className="muted small">Seu plano até o primeiro emprego em dev.</p>
      {err && <p role="alert" className="err">{err}</p>}
      {up && <p role="status" className="qx-up">{up}</p>}
      <section className="qx-hud" aria-label="Seu nível">
        <span className="muted small">Seu nível</span>
        <div className="qx-lvl">{LEVELS[lvl][1]}</div>
        <div className="qx-bar" role="progressbar" aria-label="Progresso total" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <i className="qx-fill" style={{ width: `${pct}%` }} />
          {TICKS.map((p) => <i key={p} className="qx-tick" style={{ left: `${p}%` }} />)}
        </div>
        <div className="qx-meta"><span>{xp} de {totalMax} XP</span><span>{pct}%</span></div>
        <p className="muted small">{LEVELS[lvl][2]}</p>
      </section>
      <ol className="qx-path">
        {QUESTS.map((q, i) => {
          const open = unlocked(i, done), full = questXp(q, done) === questMax(q)
          return (
            <li key={q.id} className={`qx${full ? ' done' : ''}${open ? '' : ' lock'}`}>
              <div className="qx-dot" aria-hidden="true">{full ? '✓' : i + 1}</div>
              <div className="card">
                <p className="muted small">{q.when}</p>
                <h2>{q.title}</h2>
                <span className="pill">{q.hw}</span>
                {!open && <p className="muted small">Libera quando a fase anterior chegar a 50%.</p>}
                <div className="qx-list">
                  {q.tasks.map((t) => <Item key={t.id} id={key(q, t.id)} text={t.t} checked={done.has(key(q, t.id))} open={open} onToggle={toggle} />)}
                  <Item id={key(q, 'boss')} text={q.boss} boss checked={done.has(key(q, 'boss'))} open={open} onToggle={toggle} />
                </div>
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}
