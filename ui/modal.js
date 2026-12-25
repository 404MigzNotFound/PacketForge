import {icon} from './icons.js'
export const $=id=>document.getElementById(id)
export const panel=$('panel')
const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}
export const esc=text=>String(text).replace(/[&<>"']/g,m=>entities[m])
export const options=(values,current)=>values.map(v=>'<option '+(v===current?'selected':'')+'>'+esc(v)+'</option>').join('')
let timer
export function notify(text) {
  clearTimeout(timer)
  const toast=$('toast')
  toast.textContent=text
  if (panel.open) panel.append(toast)
  else document.body.append(toast)
  toast.hidden=false
  timer=setTimeout(()=>toast.hidden=true,2800)
}
export function show(title,symbol,body,kind='') {
  document.body.append($('toast'))
  $('toast').hidden=true
  panel.className=kind
  panel.innerHTML='<div class="dialog-heading"><h2 id="title">'+icon(symbol,20)+esc(title)+'</h2><button id="close" class="plain" aria-label="Close">'+icon('close',22)+'</button></div><div class="body">'+body+'</div>'
  $('close').onclick=()=>panel.close()
  if (!panel.open) panel.showModal()
}
panel.addEventListener('close',()=>{document.body.append($('toast'));$('toast').hidden=true})
panel.addEventListener('click',e=>{
  const r=panel.getBoundingClientRect()
  if(e.target===panel && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) panel.close()
})

export function ask(title,description,action,callback) {
  show(title,'info','<p>'+esc(description)+'</p><footer><button class="metal" id="cancel">Cancel</button><button class="danger" id="confirm">'+esc(action)+'</button></footer>')
  $('cancel').onclick=()=>panel.close()
  $('confirm').onclick=()=>{panel.close();callback()}
}
