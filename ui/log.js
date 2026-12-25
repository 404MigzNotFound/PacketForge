import {protocols} from '../core/acl.js'
import {icon} from './icons.js'
import {$,esc,options} from './modal.js'

export function packetLog(app) {
  const {sim}=app,body=$('packets'),scroller=body.closest('.rows')
  $('protocol-options').innerHTML=options(protocols)
  let frozen=null,last=null
  const rowCache=new WeakMap()
  const pad=x=>String(x).padStart(2,'0')
  function row(p) {
    if(rowCache.has(p)) return rowCache.get(p)
    const millis=Math.max(0,Math.floor((p.time+(sim.puzzle||sim.mode.duration?0:15))*1000))
    const time=Math.floor(millis/1000)
    const stamp=[Math.floor(time/3600),Math.floor(time/60)%60,time%60].map(pad).join(':')+'.'+String(millis%1000).padStart(3,'0')
    const el=document.createElement('tr')
    const blocked=p.action==='DROP'
    el.tabIndex=0
    el.className=p.malicious?'hostile':''
    el.innerHTML=`<td>${stamp}</td><td>${esc(p.srcIP)}</td><td>${esc(p.dstIP)}</td>
      <td><span class="badge ${p.protocol}">${p.protocol}</span></td><td>${p.port??'—'}</td>
      <td class="${p.action}">${icon(blocked?'ban':'check',14)} ${blocked?'Blocked':'Allowed'}</td><td>${icon('right',14)}</td>`
    el.onclick=()=>app.inspect(p)
    el.onkeydown=e=>{if(e.key==='Enter') el.click()}
    rowCache.set(p,el)
    return el
  }
  function refresh(force=false) {
    const source=frozen||sim.log
    if(!force && (last===source[0] || scroller.scrollTop>2 || body.contains(document.activeElement) && document.activeElement.matches(":focus-visible"))) return
    last=source[0]
    const f=$('filter').value
    const list=source.filter(p=>!f || p.action===f || p.protocol===f || f==='malicious' && p.malicious).slice(0,150)
    $('empty').hidden=!!list.length
    const keep=new Set(list.map(row))
    for(const old of [...body.rows]) if(!keep.has(old)) old.remove()
    let after=null
    for(let i=list.length-1;i>=0;i--) {
      const next=row(list[i])
      if(next.parentElement!==body || next.nextElementSibling!==after) body.insertBefore(next,after)
      after=next
    }
  }
  function reset() {
    frozen=null
    $('freeze').innerHTML=icon('pause',15)
    $('freeze').setAttribute('aria-label',$('freeze').title='Freeze log')
    $('freeze').setAttribute('aria-pressed','false')
    scroller.scrollTop=0
    refresh(true)
  }
  $('freeze').onclick=()=>{
    if(frozen) return reset()
    frozen=sim.log.slice()
    $('freeze').innerHTML=icon('play',15)
    $('freeze').setAttribute('aria-label',$('freeze').title='Resume log')
    $('freeze').setAttribute('aria-pressed','true')
  }
  $('clear').onclick=()=>{sim.log.length=0;reset()}
  $('filter').onchange=()=>{scroller.scrollTop=0;refresh(true)}
  $('expand').onclick=()=>{
    const large=$('log').classList.toggle('expanded')
    $('expand').innerHTML=icon(large?'collapse':'expand',16)
    $('expand').setAttribute('aria-label',$('expand').title=large?'Collapse log':'Expand log')
  }
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !$('panel').open && $('log').classList.contains('expanded')) $('expand').click()
  })
  return {refresh,reset}
}
