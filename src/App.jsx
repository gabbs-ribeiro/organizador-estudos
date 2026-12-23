import { useCallback, useEffect, useState } from 'react'
import { supabase, configured } from './lib/supabase'
import { demoMode } from './lib/demo'
import Auth from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Week from './pages/Week'
import Notebook from './pages/Notebook'
import Revisao from './pages/Revisao'
import Missoes from './pages/Missoes'
const TABS = [['hoje','Hoje','layout',Dashboard],['semana','Semana','calendar',Week],['caderno','Caderno','book',Notebook],['revisao','Revisão','brain',Revisao],['missoes','Roadmap','route',Missoes]]
const paths={layout:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></>,book:<><path d="M12 5v16M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2z"/></>,brain:<><path d="M9 4a4 4 0 0 0-5 4 4 4 0 0 0 0 7 4 4 0 0 0 5 5l3-2 3 2a4 4 0 0 0 5-5 4 4 0 0 0 0-7 4 4 0 0 0-5-4l-3 2zM12 6v12M4 8l4 2m16-2-4 2M4 15l4-2m12 2-4-2"/></>,route:<><circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h9a4 4 0 0 1 0 8H8a3 3 0 0 0 0 6h9"/></>}
const Icon=({name})=><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
export default function App() {
  const [session,setSession]=useState(demoMode?{demo:true}:undefined)
  useEffect(()=>{if(demoMode||!configured)return;supabase.auth.getSession().then(({data})=>setSession(data.session));const {data}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>data.subscription.unsubscribe()},[])
  if(!demoMode&&!configured)return <main className="center"><div className="card"><h2>Configuração pendente</h2><p>Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.</p><a className="primary" href="?demo=1">Experimentar demonstração</a></div></main>
  if(session===undefined)return <main className="center"><p>Carregando…</p></main>
  if(!session)return <><Auth/><a className="demo-link" href="?demo=1">Explorar demonstração sem login</a></>
  return <Workspace key={session.user?.id||'demo'} userId={session.user?.id||'demo'}/>
}
function Workspace({userId}){
  const [tab,setTab]=useState('hoje')
  const [visited,setVisited]=useState(['hoje'])
  const [focus,setFocus]=useState(false)
  const goto=useCallback(key=>{
    setVisited(previous=>previous.includes(key)?previous:[...previous,key])
    setTab(key)
    if(key!=='hoje')setFocus(false)
    window.scrollTo({top:0,behavior:'instant'})
  },[])
  useEffect(()=>{
    if(!focus||tab!=='hoje')return
    const exit=e=>{if(e.key==='Escape'&&!document.querySelector('.page-panel:not([hidden]) [role="dialog"], .page-panel:not([hidden]) .screen, .page-panel:not([hidden]) .viewer'))setFocus(false)}
    window.addEventListener('keydown',exit)
    return()=>window.removeEventListener('keydown',exit)
  },[focus,tab])
  return <div className={'shell prod-shell'+(focus&&tab==='hoje'?' is-focus':'')}>
    <nav className="nav prod-nav" aria-label="Principal">
      <div className="prod-brand"><div className="prod-logo">G<span>.</span></div><div><strong>Estudos</strong><small>Workspace pessoal</small></div></div>
      {TABS.map(([k,l,icon])=><button key={k} className={tab===k?'on':''} aria-current={tab===k?'page':undefined} onClick={()=>goto(k)}><Icon name={icon}/><span>{l}</span></button>)}
      <div className="prod-nav-bottom">{demoMode?<a className="ghost" href={location.pathname}>Sair da demo</a>:<button className="out" onClick={()=>supabase.auth.signOut()}>Sair</button>}</div>
    </nav>
    <main className="page prod-page">{demoMode&&<div className="prod-demo">DEMONSTRAÇÃO <span>Dados fictícios · alterações apenas neste navegador</span></div>}{TABS.map(([key,label,_icon,Page])=>visited.includes(key)&&<section key={key} className="page-panel" aria-label={label} hidden={tab!==key}><Page userId={userId} goto={goto} active={tab===key} focus={focus&&tab===key} setFocus={setFocus}/></section>)}<div className="prod-mobile-exit">{demoMode?<a href={location.pathname}>Sair da demonstração</a>:<button className="ghost" onClick={()=>supabase.auth.signOut()}>Sair</button>}</div></main>
  </div>
}
