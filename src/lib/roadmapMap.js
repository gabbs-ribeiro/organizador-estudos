// A visual arrangement only. Connections do NOT enforce prerequisites or change XP.
export const SKILL_ROW_HEIGHT = 124
export const SKILL_NODE_OFFSET = 25

export function skillTreeLayout(entries, columns = 2) {
  if (!entries.length) return { rows: [], nodes: [], edges: [], height: 0 }
  const boss = entries.find(m => m.id === 'boss')
  const regular = entries.filter(m => m.id !== 'boss')
  const groups = []
  if (regular.length) groups.push([regular[0]])
  const middle = regular.slice(1), capacity = Math.max(2, Math.min(4, columns))
  const rowCount = Math.ceil(middle.length / capacity)
  let cursor = 0
  // Distribute evenly to avoid an isolated node when desktop has room.
  for (let row = 0; row < rowCount; row++) {
    const size = Math.ceil((middle.length - cursor) / (rowCount - row))
    groups.push(middle.slice(cursor, cursor + size))
    cursor += size
  }
  if (boss) groups.push([boss])

  const rows = groups.map((group, row) => group.map((mission, column) => ({
    mission,
    row,
    columns: group.length,
    x: (column + .5) * 100 / group.length,
    y: row * SKILL_ROW_HEIGHT + SKILL_NODE_OFFSET
  })))
  const edges = []
  rows.slice(1).forEach((to, i) => {
    const from = rows[i]
    // Connect to nearest nodes in the adjacent row. Each node has a path
    // to its neighbours, even when row sizes differ.
    const link = (a,b) => {
      if (!edges.some(e => e.from === a && e.to === b)) edges.push({ from:a,to:b })
    }
    const nearest = (node, list) => list.reduce((best,n) => Math.abs(n.x-node.x)<Math.abs(best.x-node.x)?n:best,list[0])
    from.forEach(a=>link(a,nearest(a,to)))
    to.forEach(b=>link(nearest(b,from),b))
  })
  return { rows, nodes: rows.flat(), edges, height: groups.length * SKILL_ROW_HEIGHT + 8 }
}

export function phaseSkillSelection(phases, phaseId, skillKey, done, next) {
  const phase = phases.find(p => p.id === phaseId) || phases.find(p => p.id === next?.phaseId) || phases.at(-1) || null
  const skill = phase?.entries.find(m => m.key === skillKey) ||
    phase?.entries.find(m => !done.has(m.key)) || phase?.entries.at(-1) || null
  return { phase, skill }
}

// Main technical route with the career branch explicitly parallel.
export const campaignPoints = [
  { id: 'cs50', x: 10, y: 66, label: 'CS50' },
  { id: 'java', x: 30, y: 121, label: 'Java' },
  { id: 'spring', x: 50, y: 66, label: 'Spring Boot' },
  { id: 'ia', x: 70, y: 121, label: 'IA & RAG' },
  { id: 'carreira', x: 90, y: 66, label: 'Carreira', parallel: true },
]
