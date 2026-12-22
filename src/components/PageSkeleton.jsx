export default function PageSkeleton({title,variant='rows'}){
  return <div className="page-skeleton" role="status" aria-label="Carregando conteúdo" aria-busy="true">
    {title&&<h1>{title}</h1>}
    <div className={'skeleton-grid '+variant} aria-hidden="true">{Array.from({length:variant==='dashboard'?4:3},(_,i)=><div key={i} className="skeleton-card"><i/><i/><i/></div>)}</div>
    {variant==='dashboard'&&<div className="skeleton-card skeleton-wide" aria-hidden="true"><i/><i/><i/></div>}
  </div>
}
