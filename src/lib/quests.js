// IDs existentes são permanentes: o progresso fica em quest_progress.
export const XP_TASK = 10
export const XP_BOSS = 30
const item = (id, t, evidence, minutes = 30, category = 'logica') => ({ id, t, evidence, minutes, category })
export const QUESTS = [
  { id: 'cs50', when: 'Fundamentos · agora', title: 'Concluir CS50', description: 'Entender, implementar e explicar sem depender de código gerado.', boss: 'Projeto final do CS50, sem IA', bossEvidence: 'Aplicação funcional, vídeo, README e decisões que consigo defender. Seguir as regras do curso.', tasks: [
    item('python', 'Consolidar Python e o DNA', 'Explicar for por valor e por índice, dicionários, CSV e comparação de perfis. Recriar um exemplo pequeno fora do pset.'),
    item('sql', 'Week 7 · SQL', 'Concluir o problem set e explicar JOIN, agregações, índices e relacionamentos.', 90, 'sql'),
    item('web', 'Week 8 · HTML, CSS e JavaScript', 'Criar página acessível e interativa; entender DOM, eventos e HTTP.', 90),
    item('flask', 'Week 9 · Flask', 'Construir uma aplicação com rotas, formulários, sessões e banco.', 90),
    item('semanas', 'Concluir as semanas restantes do CS50', 'Conferir as atividades exigidas e o Gradebook.', 45),
    item('escopo', 'Planejar o projeto final', 'Definir problema, usuário, MVP, modelo de dados e critérios de pronto.', 45),
    item('final', 'Implementar e testar o projeto final', 'Escrever o código manualmente, testar fluxos e documentar limitações.', 90),
    item('linkedin', 'Publicar o projeto final', 'README com execução, screenshots, vídeo e relato das decisões.', 30, 'git'),
  ]},
  { id: 'java', when: 'Base backend', title: 'Java sólido', description: 'Voltar ao Java com a base de algoritmos e memória do CS50.', boss: 'Projeto Java independente com persistência', bossEvidence: 'Programa organizado em camadas, com CRUD, validações, SQL e testes.', tasks: [
    item('poo', 'POO, interfaces e composição', 'Modelar um domínio com encapsulamento e escolher composição ou herança com justificativa.', 45, 'java'),
    item('collections', 'Collections, generics e equals/hashCode', 'Escolher List, Set ou Map para um caso concreto e explicar a complexidade.', 45, 'java'),
    item('streams', 'Streams, lambdas e Optional', 'Transformar, filtrar e agrupar dados sem efeitos colaterais desnecessários.', 45, 'java'),
    item('exceptions', 'Exceções e datas', 'Tratar falhas previsíveis, usar LocalDate e testar casos extremos.', 30, 'java'),
    item('maven', 'Maven e Git', 'Criar projeto, gerenciar dependências e usar branches e commits claros.', 45, 'git'),
    item('sql', 'SQL relacional e JDBC', 'Modelar PK/FK, escrever JOINs, transações e consultas parametrizadas.', 60, 'sql'),
    item('solid', 'Separação de responsabilidades', 'Refatorar classes e escrever testes de regras de negócio.', 45, 'java'),
  ]},
  { id: 'spring', when: 'Portfólio backend', title: 'Spring Boot na prática', description: 'Uma API real, confiável e implantada, explicada do começo ao fim.', boss: 'API completa no ar, na nuvem', bossEvidence: 'Deploy, documentação OpenAPI, CI, testes e instruções de execução; sem segredos no Git.', tasks: [
    item('http', 'HTTP e REST', 'Explicar métodos, status, idempotência, recursos e JSON.', 45, 'spring'),
    item('ioc', 'Spring e injeção de dependências', 'Explicar controller, service, repository e ciclo de vida dos beans.', 60, 'spring'),
    item('api', 'API REST com Spring Boot e PostgreSQL', 'CRUD de um domínio real, DTOs, validação, tratamento de erros e paginação.', 90, 'spring'),
    item('jpa', 'JPA, Hibernate e migrations', 'Mapear relações; evitar N+1; versionar o schema com Flyway ou Liquibase.', 60, 'spring'),
    item('testes', 'Testes com JUnit e Mockito', 'Testar regras, endpoints e persistência; distinguir unitário de integração.', 60, 'spring'),
    item('jwt', 'Autenticação e autorização', 'Proteger rotas e senhas; testar acesso negado e evitar segredos no código.', 60, 'spring'),
    item('compose', 'Docker Compose com app e banco', 'Subir ambiente reproduzível, configurar variáveis e health checks.', 45, 'spring'),
    item('ci', 'CI, observabilidade e deploy', 'Pipeline de build/test, logs úteis, health checks e README.', 60, 'git'),
  ]},
  { id: 'ia', when: 'Depois dos fundamentos', title: 'IA aplicada e RAG', description: 'Usar IA para acelerar a engenharia, mantendo autonomia e responsabilidade.', boss: 'Assistente RAG que responde com fontes', bossEvidence: 'Repositório com arquitetura, avaliação, custo, limites, fontes e proteção de dados.', tasks: [
    item('assistida', 'Desenvolvimento assistido com IA', 'Planejar, revisar diffs, testar código gerado e explicar cada decisão.', 45),
    item('llm', 'LLMs, tokens e contexto', 'Comparar prompts, limites, custo, privacidade e respostas não confiáveis.', 45),
    item('embeddings', 'Embeddings e busca vetorial', 'Criar índice no pgvector; comparar busca semântica e lexical.', 60, 'sql'),
    item('springai', 'Pipeline RAG com Spring AI', 'Ingestão, chunking, retrieval, geração e referências às fontes.', 90, 'spring'),
    item('ollama', 'Modelo local com Ollama', 'Comparar execução local e API em qualidade, latência e recursos.', 45),
    item('avaliar', 'Avaliar respostas do RAG', 'Criar casos de teste, medir recuperação e respostas sem evidência.', 60),
  ]},
  { id: 'carreira', when: 'Em paralelo, desde já', title: 'Preparar a primeira vaga', description: 'Candidatar-se enquanto estuda; não esperar atingir 100% do roadmap.', boss: 'Portfólio pronto para apresentar', bossEvidence: 'Currículo revisado, dois projetos explicáveis e simulação de entrevista.', tasks: [
    item('cv','Currículo focado em backend','Destacar experiência de suporte, Engenharia de Software e projetos com resultados.', 30),
    item('github','Organizar GitHub e LinkedIn','Fixar projetos, READMEs, contatos e perfil claro.', 30, 'git'),
    item('vagas','Mapear vagas e candidatar-se','Registrar oportunidades compatíveis e adaptar currículo sem inflar conhecimentos.', 25),
    item('pitch','Praticar apresentação dos projetos','Explicar problema, arquitetura, trade-offs e um bug corrigido.', 30),
    item('tech','Simular entrevista técnica','Explicar estrutura de dados, SQL, Java e HTTP; resolver problema em voz alta.', 45),
  ]},
]
// Conquistas antigas continuam acessíveis, mas fatores externos não definem XP técnico.
export const EXTERNAL = [
  ['cs50:wsl','Instalar WSL2 com Ubuntu'], ['cs50:java','Revisar Java (marco original)'],
  ['spring:student','GitHub Student Pack e Copilot'], ['spring:estagio','Primeiras candidaturas'],
  ['ia:entrevistas','Treinar entrevistas técnicas'], ['mac:comprar','Comprar notebook'],
  ['mac:migrar','Migrar ambiente de desenvolvimento'], ['mac:finais','Entrevistas finais'], ['mac:boss','Receber proposta de emprego'],
]
export const LEVELS = [[0,'Em construção','Cada habilidade validada é uma conquista.'],[20,'Base em evolução','Transforme teoria em pequenos projetos.'],[45,'Construindo soluções','Continue demonstrando o que sabe.'],[70,'Portfólio em evolução','Explique decisões e teste suas hipóteses.'],[100,'Trilha concluída','Continue aprendendo no seu ritmo.']]
export const key = (q, id) => `${q.id}:${id}`
export const questMax = q => q.tasks.length * XP_TASK + XP_BOSS
export const questXp = (q, done) => q.tasks.filter(t => done.has(key(q,t.id))).length * XP_TASK + (done.has(key(q,'boss')) ? XP_BOSS : 0)
export const totalMax = QUESTS.reduce((a,q) => a+questMax(q),0)
export const totalXp = done => QUESTS.reduce((a,q) => a+questXp(q,done),0)
export const levelIndex = pct => LEVELS.reduce((i,l,j) => pct >= l[0] ? j : i,0)
export const milestones = QUESTS.flatMap(q => [...q.tasks, item('boss',q.boss,q.bossEvidence,90,q.id === 'spring' ? 'spring' : 'logica')].map(t => ({...t, key:key(q,t.id), phase:q.title, phaseId:q.id})))
export const nextMilestone = done => milestones.find(m => !done.has(m.key))
export const missionMarker = k => `[missao:${k}]`
export const missionKey = text => (text || '').match(/\[missao:([\w-]+:[\w-]+)\]/)?.[1]
export const cleanMission = text => (text || '').replace(/\s*\[missao:[\w-]+:[\w-]+\]/g,'').trim()
export const missionTask = (m, date) => ({ title:m.t, category:m.category, task_date:date, est_minutes:m.minutes, description:`${m.evidence}\n${missionMarker(m.key)}` })

// "Current" means the first unvalidated milestone in the established roadmap order,
// not an assumption that all earlier phases are the only ones the learner has touched.
export function roadmapPosition(done) {
  const next = nextMilestone(done)
  const phases = QUESTS.map((q,index)=>{
    const entries = milestones.filter(m=>m.phaseId===q.id)
    const validated = entries.filter(m=>done.has(m.key)).length
    return {id:q.id,title:q.title,index:index+1,entries,validated,total:entries.length,percent:Math.round(validated/entries.length*100)}
  })
  const phase = next ? phases.find(p=>p.id===next.phaseId) : null
  return {next,phase,phases,validated:phases.reduce((sum,p)=>sum+p.validated,0),total:milestones.length,
    nextIndex:phase?phase.entries.findIndex(m=>m.key===next.key)+1:null}
}
