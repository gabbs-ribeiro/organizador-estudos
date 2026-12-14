// Plano de carreira em fases. Não troque os ids: eles são a chave do progresso salvo no banco.
export const XP_TASK = 10
export const XP_BOSS = 30

export const QUESTS = [
  { id: 'cs50', when: 'Dez/26 – Jan/27', title: 'CS50 na unha', hw: 'PC gamer + WSL2',
    boss: 'Projeto final do CS50, sem IA',
    tasks: [
      { id: 'semanas', t: 'Terminar as semanas restantes do CS50' },
      { id: 'wsl', t: 'Instalar WSL2 com Ubuntu' },
      { id: 'java', t: 'Revisar Java: POO, Collections, Streams' },
      { id: 'linkedin', t: 'Postar o projeto final no LinkedIn' },
    ] },
  { id: 'spring', when: 'Fev – Abr/27', title: 'Spring Boot de verdade', hw: 'PC gamer + Docker',
    boss: 'API completa no ar, na nuvem',
    tasks: [
      { id: 'testes', t: 'Testes com JUnit e Mockito' },
      { id: 'api', t: 'API REST com Spring Boot e PostgreSQL' },
      { id: 'compose', t: 'Docker Compose com app e banco' },
      { id: 'jwt', t: 'Login com JWT no Spring Security' },
      { id: 'student', t: 'Ativar o GitHub Student Pack e o Copilot' },
      { id: 'estagio', t: 'Enviar as primeiras candidaturas de estágio' },
    ] },
  { id: 'ia', when: 'Mai – Jul/27', title: 'IA aplicada e RAG', hw: 'PC gamer + Ollama',
    boss: 'Assistente RAG que responde com fontes',
    tasks: [
      { id: 'embeddings', t: 'Entender embeddings e pgvector' },
      { id: 'springai', t: 'Montar o pipeline com Spring AI' },
      { id: 'ollama', t: 'Rodar um modelo local no Ollama' },
      { id: 'avaliar', t: 'Medir se o RAG está alucinando' },
      { id: 'entrevistas', t: 'Treinar entrevistas técnicas' },
    ] },
  { id: 'mac', when: 'Ago – Dez/27', title: 'Mac e primeiro emprego', hw: 'MacBook Air M5',
    boss: 'Proposta assinada de estágio ou júnior',
    tasks: [
      { id: 'comprar', t: 'Comprar o MacBook Air M5' },
      { id: 'migrar', t: 'Migrar o ambiente: Homebrew, SDKMAN, Docker' },
      { id: 'finais', t: 'Passar nas entrevistas finais' },
    ] },
]

// [percentual mínimo, título, mensagem]
export const LEVELS = [
  [0, 'Recruta do terminal', 'Todo mundo começa no prompt. Marque a primeira missão.'],
  [15, 'Aprendiz de Java', 'Fundamentos firmes valem mais que qualquer atalho.'],
  [35, 'Construtor de APIs', 'Código seu, rodando no ar. Isso aparece no currículo.'],
  [55, 'Domador de IA', 'Você já sabe quando a IA acerta e quando alucina.'],
  [80, 'Quase dev júnior', 'Falta pouco. Agora é entrevista e proposta.'],
  [100, 'Dev contratado', 'Missão cumprida. Hora de planejar a próxima.'],
]

export const key = (q, id) => `${q.id}:${id}`
export const questMax = (q) => q.tasks.length * XP_TASK + XP_BOSS
export const questXp = (q, done) => q.tasks.filter((t) => done.has(key(q, t.id))).length * XP_TASK + (done.has(key(q, 'boss')) ? XP_BOSS : 0)
export const totalMax = QUESTS.reduce((a, q) => a + questMax(q), 0)
export const totalXp = (done) => QUESTS.reduce((a, q) => a + questXp(q, done), 0)
export const levelIndex = (pct) => LEVELS.reduce((idx, l, i) => (pct >= l[0] ? i : idx), 0)
// a fase seguinte libera quando a anterior chega a 50%
export const unlocked = (i, done) => i === 0 || questXp(QUESTS[i - 1], done) / questMax(QUESTS[i - 1]) >= 0.5
