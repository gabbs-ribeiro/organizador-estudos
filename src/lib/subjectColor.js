// Cor de cada matéria: pela ordem de criação (as 8 primeiras não se repetem e a cor não muda depois).
export const SUBJECT_COLORS = ['#ff9f5a', '#4fd1c5', '#f26d9b', '#b08cff', '#6ec1ff', '#7ee0a3', '#ffd166', '#ff8a80']
export function subjectColor(subjects, id) {
  const order = [...subjects].sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''))
  return SUBJECT_COLORS[Math.max(0, order.findIndex((s) => s.id === id)) % SUBJECT_COLORS.length]
}
