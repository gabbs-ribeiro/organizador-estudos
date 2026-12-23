// Demo opt-in; never connects to Supabase. Data is isolated in this browser.
import { today, addDays, iso, weekStart } from './util.js'
export const demoMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1'
const STORAGE = 'estudos-productivity-demo-v1'
const date = (offset=0)=>iso(addDays(new Date(),offset))
const stamp = ()=>new Date().toISOString()
const id = ()=>crypto.randomUUID()
function defaults(table,row) {
  const base={id:id(),created_at:stamp(),updated_at:stamp()}
  const extras={study_tasks:{status:'pendente',work_seconds:0,paused_seconds:0,actual_minutes:null},study_goals:{active:true,position:0},notebook_notes:{source_type:'manual'},quiz_questions:{interval_days:1,next_review:today(),hits:0,misses:0},quest_progress:{done_at:stamp()}}
  return {...base,...extras[table],...row}
}
function seed() {
  const subjects=[{id:'python',name:'Python'},{id:'alg',name:'Algoritmos'},{id:'java',name:'Java'}].map(r=>defaults('subjects',r))
  const notes=[
    {id:'n1',subject_id:'python',title:'Listas, for e range',body:'for x in lista percorre os valores. for i in range(len(lista)) percorre índices. enumerate retorna índice e valor. Dicionários associam chaves a valores.'},
    {id:'n2',subject_id:'alg',title:'Hash tables e colisões',body:'Uma função hash escolhe o bucket. Colisões podem ser tratadas com encadeamento. Busca média O(1), pior caso O(n).'},
    {id:'n3',subject_id:'java',title:'Collections e equals',body:'List mantém sequência; Set evita duplicados; Map associa chaves a valores. equals e hashCode devem ser consistentes.'}
  ].map(r=>defaults('notebook_notes',r))
  const questions=[
    ['n1','O que i representa em for i in range(len(lista))?',['Um índice inteiro','A lista inteira','Um valor da lista','Uma chave aleatória'],0,'range(len(lista)) produz os índices de 0 até len(lista) - 1.'],
    ['n1','Qual a diferença entre iterar por valor e por índice?',['O índice é o elemento','Não há diferença','O valor é o elemento; o índice indica a posição','range retorna uma lista de strings'],2,'O índice permite acessar várias listas alinhadas; a iteração direta entrega o elemento.'],
    ['n2','Por que podem existir colisões em uma hash table?',['Uma função hash pode mapear chaves diferentes ao mesmo bucket','A função sempre retorna números únicos','O array não tem tamanho','Todos os elementos são iguais'],0,'O número de buckets é finito; chaves diferentes podem ter o mesmo índice.'],
    ['n3','Qual coleção associa uma chave a um valor?',['List','Set','Queue','Map'],3,'Map permite buscar valores pelas chaves.'],
    ['n1','Qual função fornece índice e valor juntos?',['len','enumerate','range','zip'],1,'enumerate produz pares (índice, valor).'],
    ['n3','Qual deve ser a relação entre equals e hashCode?',['Objetos iguais devem ter o mesmo hashCode','hashCode nunca colide','equals não importa','Todo objeto tem hashCode diferente'],0,'Objetos iguais precisam ter hashCode igual, embora o inverso não seja obrigatório.']
  ].map(([note_id,question,options,correct,explanation],i)=>defaults('quiz_questions',{note_id,question,options,correct,explanation,next_review:date(i===5?3:0),misses:i===0?1:0}))
  const d=today(), day=new Date().getDay()
  const routines=[{id:'r1',weekday:day,title:'Faculdade',category:'faculdade',minutes:60,start_time:'18:30',description:'Atividades da graduação.'},{id:'r2',weekday:day,title:'Estudo principal',category:'logica',minutes:90,start_time:'19:30',description:'CS50 · consolidar os fundamentos.'}].map(r=>defaults('study_routines',r))
  const tasks=[
    {title:'Faculdade',routine_id:'r1',task_date:d,category:'faculdade',est_minutes:60,actual_minutes:55,status:'concluida',start_time:'18:30',description:'Atividades da graduação.'},
    {title:'CS50 · revisão de Python',routine_id:'r2',task_date:d,category:'logica',est_minutes:45,start_time:'19:30',description:'Entender o fluxo do DNA e praticar índices e valores.'},
    {title:'Praticar lógica e estruturas',task_date:d,category:'algoritmos',est_minutes:30,description:'Resolver um exercício pequeno e explicar a solução.'},
    ...[0,1,2,3,4,5,6].filter(i=>iso(addDays(weekStart(),i))<d).map((i)=>({title:'Sessão de estudo',task_date:iso(addDays(weekStart(),i)),category:'logica',est_minutes:120,actual_minutes:[45,100,75,120,90,110,60][i],status:'concluida'}))
  ].map(r=>defaults('study_tasks',r))
  return {study_routines:routines,study_tasks:tasks,study_goals:[defaults('study_goals',{id:'g1',title:'Praticar um problema',position:0}),defaults('study_goals',{id:'g2',title:'Revisar minhas anotações',position:1})],goal_logs:[],subjects,notebook_notes:notes,quiz_questions:questions,quest_progress:[]}
}
let state
function db(){if(!state){try{state=JSON.parse(localStorage.getItem(STORAGE))||seed()}catch{state=seed()}}return state}
function persist(){localStorage.setItem(STORAGE,JSON.stringify(db()))}
class Query {
  constructor(table){this.table=table;this.filters=[];this.orders=[];this.op='select';this.selected=false;this.n=Infinity}
  select(fields='*'){this.fields=fields;this.selected=true;return this}
  eq(key,val){this.filters.push(r=>r[key]===val);return this}
  gte(key,val){this.filters.push(r=>r[key]>=val);return this}
  lte(key,val){this.filters.push(r=>r[key]<=val);return this}
  order(key,opts={}){this.orders.push([key,opts]);return this}
  limit(n){this.n=n;return this}
  single(){this.one=true;return this}
  maybeSingle(){this.one=true;return this}
  insert(rows){this.op='insert';this.rows=Array.isArray(rows)?rows:[rows];return this}
  update(p){this.op='update';this.patch=p;return this}
  delete(){this.op='delete';return this}
  upsert(rows,opts={}){this.op='upsert';this.rows=Array.isArray(rows)?rows:[rows];this.opts=opts;return this}
  then(resolve,reject){return Promise.resolve().then(()=>this.execute()).then(resolve,reject)}
  execute(){
    const data=db();const table=data[this.table];if(!table)throw Error('Tabela de demonstração não implementada.')
    const matches=r=>this.filters.every(f=>f(r));let result
    const oldBodies=this.table==='notebook_notes'?new Map(table.map(n=>[n.id,contentKey(n.body)])):null
    if(this.op==='insert'||this.op==='upsert'){
      result=this.rows.map(r=>{
        const keys=(this.opts?.onConflict||'').split(',').filter(k=>k!=='user_id'&&k)
        const old=this.op==='upsert'&&keys.length?table.find(x=>keys.every(k=>r[k]!=null&&x[k]===r[k])):null
        if(old){if(!this.opts.ignoreDuplicates)Object.assign(old,r,{updated_at:stamp()});return old}
        const row=defaults(this.table,r);table.push(row);return row
      })
    }else if(this.op==='update'){result=table.filter(matches);result.forEach(r=>Object.assign(r,this.patch,{updated_at:stamp()}))}
    else if(this.op==='delete'){
      result=table.filter(matches);data[this.table]=table.filter(r=>!matches(r))
      const ids=new Set(result.map(r=>r.id))
      if(this.table==='subjects'){const noteIds=new Set(data.notebook_notes.filter(n=>ids.has(n.subject_id)).map(n=>n.id));data.notebook_notes=data.notebook_notes.filter(n=>!ids.has(n.subject_id));data.quiz_questions=data.quiz_questions.filter(q=>!noteIds.has(q.note_id))}
      if(this.table==='notebook_notes')data.quiz_questions=data.quiz_questions.filter(q=>!ids.has(q.note_id))
      if(this.table==='study_routines')data.study_tasks.forEach(t=>{if(ids.has(t.routine_id))t.routine_id=null})
    }else{
      result=table.filter(matches)
      result.sort((a,b)=>{for(const [k,o] of this.orders){const av=a[k],bv=b[k];if(av===bv)continue;if(av==null)return o.nullsFirst?-1:1;if(bv==null)return o.nullsFirst?1:-1;return (av>bv?1:-1)*(o.ascending===false?-1:1)}return 0})
      result=result.slice(0,this.n)
      if(this.table==='goal_logs')result=result.map(l=>({...l,study_goals:{title:data.study_goals.find(g=>g.id===l.goal_id)?.title}}))
    }
    if(this.op!=='select'){
      if(oldBodies&&this.op!=='delete'&&(data.review_generation_enabled??true)){
        for(const note of result)if(!oldBodies.has(note.id)||oldBodies.get(note.id)!==contentKey(note.body))demoEnqueue(note)
      }
      persist()
    }
    return {data:structuredClone(this.one?(result[0]||null):result),error:null}
  }
}
export const demoClient={from:table=>new Query(table),rpc:()=>Promise.resolve({data:null,error:null})}

// Queue demonstration: simulated processing only, no Gemini calls and no fake educational questions.
const contentKey = txt => String(txt||'').trim().replace(/\s+/g,' ')
function demoEnqueue(note, force=false){
  const data=db();data.review_generation_jobs??=[]
  const current=data.review_generation_jobs.find(j=>j.note_id===note.id), key=contentKey(note.body)
  if(current&&current.content_hash===key&&!(force&&['failed','skipped'].includes(current.status)))return current
  const row={note_id:note.id,content_hash:key,status:key.length<40?'skipped':'pending',attempts:0,generated_count:0,updated_at:stamp(),queued_at:Date.now()}
  if(current)Object.assign(current,row);else data.review_generation_jobs.push(row)
  persist();return current||row
}
function demoQueueState(){
  const data=db();data.review_generation_jobs??=[];data.review_generation_enabled??=true
  data.review_generation_jobs=data.review_generation_jobs.filter(j=>data.notebook_notes.some(n=>n.id===j.note_id))
  for(const j of data.review_generation_jobs){
    if(j.status==='pending'&&Date.now()-j.queued_at>2500){j.status='processing';j.updated_at=stamp()}
    if(j.status==='processing'&&Date.now()-j.queued_at>6000){j.status='completed';j.updated_at=stamp()}
  }
  persist()
  return {available:true,enabled:data.review_generation_enabled,jobs:structuredClone(data.review_generation_jobs),demo:true}
}
export const demoGeneration={
  state:async()=>demoQueueState(),
  setEnabled:async enabled=>{db().review_generation_enabled=enabled;persist()},
  enqueue:async id=>{const note=db().notebook_notes.find(n=>n.id===id);if(!note)throw Error('Anotação não encontrada.');return demoEnqueue(note,true)}
}
