import { useEffect, useState } from 'react'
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
  const [tab,setTab]=useState('hoje')
  useEffect(()=>{if(demoMode||!configured)return;supabase.auth.getSession().then(({data})=>setSession(data.session));const {data}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>data.subscription.unsubscribe()},[])
  if(!demoMode&&!configured)return <main className="center"><div className="card"><h2>Configuração pendente</h2><p>Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.</p><a className="primary" href="?demo=1">Experimentar demonstração</a></div></main>
  if(session===undefined)return <main className="center"><p>Carregando…</p></main>
  if(!session)return <><Auth/><a className="demo-link" href="?demo=1">Explorar demonstração sem login</a></>
  const Page=TABS.find(t=>t[0]===tab)[3]
  return <div className="shell prod-shell">
    <nav className="nav prod-nav" aria-label="Principal">
      <div className="prod-brand"><div className="prod-logo">G<span>.</span></div><div><strong>Estudos</strong><small>Meu espaço de evolução</small></div></div>
      {TABS.map(([k,l,icon])=><button key={k} className={tab===k?'on':''} aria-current={tab===k?'page':undefined} onClick={()=>setTab(k)}><Icon name={icon}/><span>{l}</span></button>)}
      <div className="prod-nav-bottom"><p className="small muted">Constância, não perfeição.</p>{demoMode?<a className="ghost" href={location.pathname}>Sair da demo</a>:<button className="out" onClick={()=>supabase.auth.signOut()}>Sair</button>}</div>
    </nav>
    <main className="page prod-page">{demoMode&&<div className="prod-demo">DEMONSTRAÇÃO <span>Dados fictícios · alterações apenas neste navegador</span></div>}<Page goto={setTab}/><div className="prod-mobile-exit">{demoMode?<a href={location.pathname}>Sair da demonstração</a>:<button className="ghost" onClick={()=>supabase.auth.signOut()}>Sair</button>}</div></main>
  </div>
}
