# Organizador de Estudos (React + Vite + Supabase)

## Rodar localmente
1. `npm install`
2. No Supabase (supabase.com) crie um projeto. Em **SQL Editor**, cole e rode `supabase/schema.sql`.
3. Em **Project Settings > API** copie *Project URL* e a chave **anon public**.
4. `cp .env.example .env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (nunca use a chave service_role).
5. (Opcional, para testar rápido) Em **Authentication > Providers > Email**, desative "Confirm email".
6. `npm run dev` e abra o endereço exibido. Crie a conta, vá em **Semana** e clique em **Gerar semana pela rotina**.

A aba **Missões** guarda o progresso na tabela `quest_progress`. Para o editar o plano, mexa em `src/lib/quests.js` (não troque os ids das tarefas).

A aba **Revisão** guarda perguntas em `quiz_questions`. Para gerar perguntas com IA a partir do Caderno, configure na Vercel `GEMINI_API_KEY` (chave grátis do Google AI Studio) e, se quiser, `GEMINI_MODEL`; a função está em `api/gerar.js`. Sem a chave, dá para criar perguntas manualmente.

Para uma instalação existente, execute novamente `supabase/schema.sql` no SQL Editor do Supabase para adicionar o campo de tempo de prática às metas.

## Deploy na Vercel
1. Suba o projeto para o GitHub (`.env` já está no `.gitignore`).
2. Na Vercel: *Add New > Project*, importe o repositório (preset Vite).
3. Em *Environment Variables* adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. Deploy.
4. No Supabase, em **Authentication > URL Configuration**, coloque a URL da Vercel em *Site URL*.

## Segurança
RLS ligado em todas as tabelas: cada usuário só acessa linhas com `user_id = auth.uid()`.

## Prévia de produtividade
A branch `produtividade-2-0` mantém as tabelas existentes do Supabase, sem migração. 
Abra o endereço de preview com `?demo=1` para testar com dados fictícios locais, sem autenticação ou chamadas ao Supabase/Gemini. 
Para rodar localmente: `npm ci && npm run dev` e abra o endereço mostrado com `?demo=1`.
A geração de perguntas por IA continua disponível na sessão autenticada do deploy configurado.
As missões antigas mantêm suas chaves de progresso; conquistas externas ficam separadas da pontuação. Sessões criadas pelo roadmap incluem uma referência na descrição; concluir a sessão não valida automaticamente a habilidade.
A revisão respeita as datas previstas, com opção de completar a sessão com treino antecipado sem postergar questões acertadas.
Testes de lógica: `node --test tests/productivity.test.js`.

## Revisão automática e planejamento diário (2.1)
O mural permite escolher qualquer data, inclusive amanhã e depois de amanhã; crie, edite e exclua tarefas pendentes do dia escolhido, com prioridade ao planejamento explícito. O botão “Aplicar rotina” adiciona as atividades padrão daquela data sem duplicar os registros de rotina existentes. As tarefas ficam no mesmo banco e aparecem no painel Hoje quando a data chegar.

A revisão em segundo plano é opt-in por usuário. As anotações novas ou alteradas no corpo (ignorando whitespace) entram numa fila com debounce de 45s; títulos/estilos sem alteração do texto não geram outra chamada. Não há backfill automático de notas antigas. O worker gera de 0 a 8 perguntas de acordo com o conteúdo, recebe as questões existentes para evitar repetições, valida as alternativas, grava em uma transação e mantém o histórico. Ele processa uma nota por invocação, com até quatro tentativas, intervalos crescentes e lease de três minutos. Se a automação ainda não estiver configurada, a geração manual via Vercel permanece disponível.

### Configuração do Supabase (após avaliar a branch)
1. Aplique no SQL Editor **somente** `supabase/migrations/202612220001_review_generation.sql` no projeto já existente (não execute novamente o schema inicial). Essa migração é aditiva; as preferências começam desativadas por padrão.
2. Implante a Edge Function `process-review` e seu módulo em `supabase/functions/_shared/gemini.js` pelo Supabase CLI, a partir da raiz do repositório. Se necessário, inicialize/linke o projeto com a CLI antes. Exemplo: `supabase functions deploy process-review --project-ref SEU_PROJECT_REF --no-verify-jwt`. A função rejeita toda chamada sem seu segredo dedicado, inclusive endpoints públicos. Não substitua o segredo por chave anon.
3. Em Edge Functions → Secrets, configure **GEMINI_API_KEY** (a mesma chave que já utiliza na Vercel) e **REVIEW_WORKER_SECRET** (um segredo aleatório próprio com pelo menos 32 caracteres); **GEMINI_MODEL** é opcional. Não cole chaves em commits, chat ou SQL. O runtime já fornece SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.
4. Em Vault, crie `review_project_url` com a URL do projeto e `review_worker_secret` com o mesmo segredo do worker. Rode `supabase/ativar-revisao-cron.sql` uma vez após o deploy. O cron chama a Edge Function a cada minuto, inclusive quando o navegador estiver fechado. Confirme os erros/execuções no painel Cron/Edge Functions e verifique com uma anotação fictícia.
5. No aplicativo autenticado (branch preview), ative “Geração automática” na aba Revisão. Salve uma anotação de teste com mais de 40 caracteres. Ela deve aparecer na fila do Caderno e, normalmente após a próxima execução do cron e a chamada Gemini, as perguntas aparecerão na Revisão. O prazo real depende da fila e da disponibilidade do Gemini. A automação envia o texto da anotação ao Gemini; desligue a opção antes de salvar conteúdo que não queira enviar. A desativação evita novas entradas, mas não cancela trabalhos já enfileirados.

A configuração independe da proteção de preview da Vercel, pois o worker roda no Supabase. Em um banco compartilhado, ativar a preferência em preview também habilita o gatilho para as próximas anotações feitas pelo mesmo usuário na versão atual. Use somente com ciência disso; nenhuma migração ou segredo foi aplicado automaticamente a produção. A demo simula estados da fila, mas não faz chamadas à IA nem cria perguntas artificiais.

### Resiliência nas chamadas Gemini
A geração manual faz até três tentativas dentro de um orçamento de 45 segundos (sem contar autenticação e gravação), com espera exponencial e aleatória. Em falhas temporárias, usa o modelo alternativo `gemini-3.5-flash-lite`; configure `GEMINI_FALLBACK_MODEL` na Vercel e nos secrets do Supabase para escolher outro modelo disponível na conta. Erros de autenticação e requisições inválidas não são repetidos automaticamente. No HTTP 429, o cliente respeita um Retry-After curto quando informado; caso contrário, a geração manual pede que se aguarde e a fila reagenda conforme o intervalo de quota. Nenhuma questão é gravada antes de a resposta ser validada.
A atualização do worker depende de um novo deploy da Edge Function `process-review` (não é realizada pela Vercel). Se a migração e o Cron não estiverem configurados, o app ainda usa a geração manual.
