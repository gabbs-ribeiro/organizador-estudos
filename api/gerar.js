import { generateQuestions, GenerationError, questionLimit } from '../supabase/functions/_shared/gemini.js'
const MODEL=process.env.GEMINI_MODEL||'gemini-flash-latest'
export default async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'Método não permitido.'})
  if(!process.env.GEMINI_API_KEY)return res.status(500).json({error:'GEMINI_API_KEY não configurada na Vercel.'})
  try{
    const token=(req.headers.authorization||'').replace(/^Bearer /,'')
    if(!token)return res.status(401).json({error:'Faça login novamente.'})
    const auth=await fetch(`${process.env.VITE_SUPABASE_URL}/auth/v1/user`,{headers:{apikey:process.env.VITE_SUPABASE_ANON_KEY,Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(8000)})
    if(!auth.ok)return res.status(401).json({error:'Faça login novamente.'})
    const {title='',text='',existing=[]}=req.body||{}
    if(!questionLimit(text))return res.status(400).json({error:'Anotação curta demais para gerar perguntas.'})
    const questions=await generateQuestions({apiKey:process.env.GEMINI_API_KEY,model:MODEL,title,text,existing:Array.isArray(existing)?existing:[],timeoutMs:45000})
    return res.status(200).json({questions})
  }catch(e){
    if(e instanceof GenerationError)return res.status(e.status===429?429:502).json({error:e.message})
    return res.status(502).json({error:'Falha temporária ao gerar perguntas. Tente novamente.'})
  }
}
