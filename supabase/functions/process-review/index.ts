import { generateQuestions, GenerationError, retryDelaySeconds, DEFAULT_FALLBACK_MODEL } from '../_shared/gemini.js'

const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}})
const env=(key:string)=>Deno.env.get(key)||''
async function rpc(name:string,args:Record<string,unknown>={}){
  const key=env('SUPABASE_SERVICE_ROLE_KEY')
  if (!key || !env('SUPABASE_URL')) throw new Error('Configuração do banco ausente')
  const r=await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${name}`,{
    method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(12000)
  })
  if(!r.ok)throw new Error(`RPC ${name}: HTTP ${r.status}`)
  return r.json()
}
Deno.serve(async req=>{
  if(req.method!=='POST')return json({error:'Método não permitido'},405)
  const secret=env('REVIEW_WORKER_SECRET')
  if(!secret||req.headers.get('x-review-worker-secret')!==secret)return json({error:'Acesso negado'},401)
  // A missing Gemini key should not consume attempts on queued work.
  if(!env('GEMINI_API_KEY'))return json({error:'Configure GEMINI_API_KEY'},503)
  try{
    const job=await rpc('claim_review_job')
    if(!job)return json({processed:false})
    const identity={p_note:job.note_id,p_revision:job.revision,p_lease:job.lease_token}
    try{
      const questions=await generateQuestions({apiKey:env('GEMINI_API_KEY'),model:env('GEMINI_MODEL')||'gemini-flash-latest',fallbackModel:env('GEMINI_FALLBACK_MODEL')||DEFAULT_FALLBACK_MODEL,title:job.title,text:job.text,existing:job.existing})
      const committed=await rpc('finish_review_job',{...identity,p_questions:questions})
      return json({processed:committed})
    }catch(e){
      const known=e instanceof GenerationError
      const retry=known?e.retryable:true
      const status=known?e.status:null
      await rpc('fail_review_job',{...identity,p_error:known?e.message:'Falha no processamento. Tentaremos novamente.',p_retry:retry,p_delay:Math.max(retryDelaySeconds(job.attempts,status),Math.min(3600,Math.ceil((known?e.retryAfterMs??0:0)/1000)))})
      return json({processed:false,retry:retry&&job.attempts<4})
    }
  }catch(e){console.error('Falha no worker',e instanceof Error?e.message:'erro desconhecido');return json({error:'Falha no processamento da fila'},503)}
})
