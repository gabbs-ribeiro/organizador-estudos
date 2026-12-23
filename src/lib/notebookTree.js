// Folder paths reuse the existing per-user subject records. Notes keep their
// existing subject_id (and all review links); no schema migration is required.
export const FOLDER_SEPARATOR = ' / '
export const folderParts = name => String(name || '').split(FOLDER_SEPARATOR)
export function childFolderName(parent, leaf) {
  const name = String(leaf || '').trim()
  if (!name || name.includes('/') || name === '.' || name === '..') {
    throw new Error('Informe um nome de pasta sem barras.')
  }
  return parent ? parent + FOLDER_SEPARATOR + name : name
}

export function buildNotebookTree(subjects, notes, search = '') {
  const query = search.trim().toLocaleLowerCase()
  const root = { children: new Map() }
  const bySubject = new Map()
  for (const note of notes) {
    if (!bySubject.has(note.subject_id)) bySubject.set(note.subject_id, [])
    bySubject.get(note.subject_id).push(note)
  }
  for (const subject of subjects) {
    const all = bySubject.get(subject.id) || []
    const matches = all.filter(note => [subject.name, note.title, note.body].join(' ').toLocaleLowerCase().includes(query))
    if (query && !subject.name.toLocaleLowerCase().includes(query) && !matches.length) continue
    let parent = root
    const parts = folderParts(subject.name)
    parts.forEach((name, i) => {
      const path = parts.slice(0, i + 1).join(FOLDER_SEPARATOR)
      if (!parent.children.has(name)) parent.children.set(name, { name, path, subject: null, notes: [], children: new Map() })
      parent = parent.children.get(name)
    })
    parent.subject = subject
    parent.notes = matches
  }
  const flatten = node => [...node.children.values()].sort((a,b) => a.name.localeCompare(b.name, 'pt-BR')).map(n => ({ ...n, children: flatten(n) }))
  return flatten(root)
}

export function folderHasChildren(subjects, path) {
  return subjects.some(s => s.name.startsWith(path + FOLDER_SEPARATOR))
}
