const paths = {
  folder: <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z"/>,
  'folder-open': <><path d="M3 19V7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2"/><path d="m3 19 4-9h15l-4 9z"/></>,
  file: <><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
  chevron: <path d="m9 6 6 6-6 6"/>,
  check: <path d="m5 12 4 4L19 6"/>,
  x: <path d="m6 6 12 12M18 6 6 18"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  play: <path d="m8 5 12 7-12 7z"/>,
  terminal: <><path d="m4 6 6 6-6 6m9 0h7"/></>,
  trash: <><path d="M5 7h14M10 4h4m3 3-1 14H8L7 7m3 4v6m4-6v6"/></>,
  arrow: <path d="m12 6-6 6 6 6m-6-6h14"/>,
}
export default function CodingIcon({name, size=17}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
