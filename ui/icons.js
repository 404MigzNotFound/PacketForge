const paths={
  moon:'M20.8 14.2A9.1 9.1 0 0 1 9.8 3.1 9.2 9.2 0 1 0 20.8 14.2ZM17 3v5m-2.5-2.5h5',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  topology:'M9 3h6v5H9z M3 16h6v5H3z M15 16h6v5h-6z M12 8v4m-6 4v-4h12v4',
  shield:'M12 2 3.5 5v6c0 5.3 3.5 8.8 8.5 11 5-2.2 8.5-5.7 8.5-11V5Z M8 12l2.5 2.5 5.5-6',
  target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m-1 4h-3V4',
  speaker:'M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9.2 9a2.9 2.9 0 1 1 4.4 2.5Q12 12.4 12 14m0 3h.01',
  share:'M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8.5 10.5l7-4m-7 7 7 4',
  cursor:'M4 3 20 12 13 13.5 10 21Z',
  hand:'M7 12V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8q0 7-7 7-4 0-6-4l-3-6q0-3 2-2l2 2',
  cable:'M3 3h5v5H3z M16 16h5v5h-5z M8 5.5h8q5 0 5 3.25T16 12H8q-5 0-5 3.25t5 3.25h8',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',fit:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5 M8 9h8v6H8z',
  down:'M6 9l6 6 6-6',up:'M6 15l6-6 6 6',right:'M9 6l6 6-6 6',close:'M6 6l12 12M6 18 18 6',
  terminal:'M4 5l7 7-7 7m9 0h7',
  filter:'M3 5h18l-7 8v6l-4 2v-8Z',trash:'M4 6h16m-11 0V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  expand:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  collapse:'M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5',
  sliders:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9 M6 4h4v4H6zM14 10h4v4h-4zM8 16h4v4H8z',
  activity:'M2 12h5l3-9 4 18 3-9h5',pause:'M8 6v12M16 6v12',play:'M7 4v16l12-8Z',
  restart:'M3 4v6h6M3.5 10a9 9 0 1 1 .5 6',
  heart:'M12 21 4 13C-2 6 6 0 12 6c6-6 14 0 8 7Z M4 12h5l2-3 2 6 2-3h5',
  bolt:'M14 2 4 14h7l-1 8 10-13h-7z',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
  trophy:'M6.5 3h11v6c0 5-3 7-5.5 7s-5.5-2-5.5-7ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 4v5m-5 0h10',
  check:'m5 12 4 4L19 6',ban:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M6 6l12 12',
  copy:'M9 9h12v12H9ZM15 5V3H3v12h2',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  edit:'M4 16v4h4L21 7l-4-4ZM14 6l4 4',
  waves:'M2 7q3-3 6 0t6 0 7 0M2 12q3-3 6 0t6 0 7 0M2 17q3-3 6 0t6 0 7 0',
  scan:'M3 9V4h5m13 5V4h-5M3 15v5h5m13-5v5h-5M2 12h20',
  database:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
  layers:'M12 2 2 7l10 5 10-5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  box:'M3 7 12 2l9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10h.01'
}

export function icon(name,size=18) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(['play','cursor'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(name==='pause'?4:1.8)+'"><path d="'+paths[name]+'"/></svg>'
}
export function decorate(root=document) {
  for(const el of root.querySelectorAll('[data-icon]')) el.innerHTML=icon(el.dataset.icon,el.dataset.size||18)
}
