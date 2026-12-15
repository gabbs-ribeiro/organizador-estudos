// Função serverless da Vercel: pede 5 perguntas de múltipla escolha à IA (Gemini) com base numa anotação.
// Variáveis na Vercel: GEMINI_API_KEY (obrigatória) e GEMINI_MODEL (opcional).
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest'

const schema = {
  type: 'OBJECT',
  properties: { questions: { type: 'ARRAY', items: { type: 'OBJECT',
    properties: { question: { type: 'STRING' }, options: { type: 'ARRAY', items: { type: 'STRING' } }, correct: { type: 'INTEGER' }, explanation: { type: 'STRING' } },
    required: ['question', 'options', 'correct', 'explanation'] } } },
  required: ['questions'],
}

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

async function logged(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '')
  if (!token) return false
  const r = await fetch(`${process.env.VITE_SUPABASE_URL}/auth/v1/user`, { headers: { apikey: process.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } })
  return r.ok
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' })
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'GEMINI_API_KEY não configurada na Vercel.' })
  if (!(await logged(req))) return res.status(401).json({ error: 'Faça login novamente.' })
  const { title = '', text = '' } = req.body || {}
  const body = String(text).trim().slice(0, 8000)
  if (body.length < 40) return res.status(400).json({ error: 'A anotação está curta demais para gerar perguntas.' })

  const prompt = `Crie 5 perguntas de múltipla escolha, em português do Brasil, para eu revisar a anotação o conteudo estudado dentro da anotaçao abaixo.
Regras: use somente informações sobre o assunto da anotação; 4 alternativas por pergunta, só uma correta; alternativas erradas plausíveis; sem "todas as anteriores"; "correct" é o índice (0 a 3) da alternativa certa; "explanation" é uma explicação curta (1 a 2 frases) de por que a alternativa correta está certa.

Título: ${title}
Anotação:
${body}`
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.7 } }),
    })
    const j = await r.json()
    if (!r.ok) return res.status(502).json({ error: j.error?.message || 'A IA não respondeu.' })
    const raw = JSON.parse(j.candidates?.[0]?.content?.parts?.[0]?.text || '{}').questions || []
    const questions = raw
      .filter((q) => q.question && Array.isArray(q.options) && q.options.length >= 3 && Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length)
      .slice(0, 5)
      .map((q) => { const right = q.options[q.correct], options = shuffle(q.options.map(String)); return { question: String(q.question), options, correct: options.indexOf(String(right)), explanation: String(q.explanation || '').trim() } })
    if (!questions.length) return res.status(502).json({ error: 'A IA devolveu um formato inesperado. Tente de novo.' })
    return res.status(200).json({ questions })
  } catch (e) {
    return res.status(502).json({ error: 'Falha ao falar com a IA. Tente de novo.' })
  }
}
