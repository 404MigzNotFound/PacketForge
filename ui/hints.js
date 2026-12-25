import {$,panel} from './modal.js'
import {icon} from './icons.js'
import {nextStep} from './hint-steps.js'

function draftValues() {
  const draft={}
  const device=$('mission-form')
  if(device) {
    const data=new FormData(device)
    const tags=data.getAll('tag').map(Number)
    draft.device={
      masks:data.getAll('mask'),gateways:data.getAll('gateway').map(s=>s.trim()),
      tags,vlan:tags[0],restrict:data.has('restrict'),
      forwards:Array.from(device.querySelectorAll('.port-row'),row=>({
        port:+row.querySelector('[name=port]').value,ip:row.querySelector('[name=ip]').value.trim(),
        target:+row.querySelector('[name=target]').value
      }))
    }
  }
  const form=$('rule-form')
  if(form) {
    draft.rule=Object.fromEntries(new FormData(form))
    draft.touched=!!form.dataset.touched
    draft.edit=Number(form.dataset.edit??-1)
    if($('limit')) draft.limit=$('limit').valueAsNumber
  }
  return draft
}

function titleFor(node,el) {
  const row=el.closest('tr')
  const label=el.closest('label')
  const name=row?'Rule '+(+row.dataset.index+1):label?label.firstChild.textContent.trim():el.textContent.trim()
  return node.name+(name?' · '+name:'')
}

const fit=(n,min,max)=>Math.max(min,Math.min(max,n))
export function createHints(app) {
  const {board,sim}=app
  const overlay=document.createElement('div')
  overlay.id='node-hint'
  overlay.hidden=true
  overlay.innerHTML='<div id="hint-ring"></div><div id="hint-card">'+
    '<button id="hint-open"></button><button id="hint-stop" aria-label="End guide">'+icon('close',16)+'</button></div>'
  board.root.append(overlay)
  const card=$('hint-card'),ring=$('hint-ring'),open=$('hint-open')
  let enabled=false,marked=null,level=0,current=null,task=null,node=null,lastPosition=''

  function clearMark() {
    if(!marked) return
    marked.classList.remove('hint-target')
    marked.removeAttribute('aria-describedby')
    if(marked.matches('tr')) marked.removeAttribute('tabindex')
    marked=null
  }
  function reset() {
    enabled=false
    app.lab.stop()
    overlay.hidden=true
    clearMark()
    node=task=current=null
    level=0
    lastPosition=''
    if($('mission-hint')) $('mission-hint').hidden=true
    if($('hint')) {
      $('hint').textContent='Hint'
      $('hint').setAttribute('aria-pressed','false')
    }
  }

  // Canvas coordinates are already in CSS pixels, independently of device DPR.
  // Reposition only on changes to the camera, layout or the device itself.
  function position() {
    if(!enabled||!sim.puzzle||sim.ended||panel.open) {
      if(!overlay.hidden) overlay.hidden=true
      return
    }
    if(overlay.hidden) overlay.hidden=false
    const {w,h,camera}=board
    const p=node?board.screen(node):{x:w/2,y:h/2}
    const x=Math.round(p.x),y=Math.round(p.y-(node?34*camera.scale:0))
    const radius=fit(Math.round(camera.scale*78),34,Math.floor(Math.min(w,h)*.33))
    const key=[x,y,radius,w,h].join('/')
    if(key===lastPosition) return
    lastPosition=key
    ring.style.width=ring.style.height=radius*2+'px'
    ring.style.transform='translate3d('+(x-radius)+'px,'+(y-radius)+'px,0)'
    const above=y-radius-60,below=y+radius+14
    const top=node?(above>=66?above:below<h-100?below:66):68
    card.style.transform='translate3d('+fit(x-108,8,w-224)+'px,'+fit(top,8,h-54)+'px,0)'
  }

  function onBoard() {
    clearMark()
    level=0
    current=null
    task=nextStep(sim.net)
    node=task?sim.puzzle.nodes.get(task.node):null
    ring.hidden=!node
    lastPosition=''
    open.textContent=node?'Open '+node.name+' ›':sim.running?'Checking traffic…':'Resume to verify ›'
    open.disabled=!node&&sim.running
    overlay.dataset.node=node?.id??''
    if(node) {
      const p=board.screen(node)
      if(p.x<25||p.x>board.w-25||p.y<55||p.y>board.h-30) board.fly(node)
    }
    position()
  }

  open.onclick=()=>{
    if(!node) {
      if(!sim.running) $('run').click()
      return
    }
    board.fly(node)
    panel.dataset.focus='device'
    if(node.type==='firewall') app.firewall(node)
    else app.properties(node)
  }
  $('hint-stop').onclick=reset

  function locate(focus) {
    if(!marked) return
    if(focus) marked.focus({preventScroll:true})
    const rect=marked.getBoundingClientRect()
    const top=$('mission-hint').getBoundingClientRect().bottom
    if(focus||rect.top<top+8||rect.bottom>panel.getBoundingClientRect().bottom-12||marked.closest('.acl-table')) {
      marked.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})
      const covered=$('mission-hint').getBoundingClientRect().bottom+10-marked.getBoundingClientRect().top
      if(covered>0) panel.scrollTop-=covered
    }
  }

  function drawHint(focus=false) {
    const box=$('mission-hint')
    if(!box||!panel.open) return
    const selector=level&&task?.action||task?.target
    const target=selector?panel.querySelector(selector):null
    const changed=target!==marked
    if(changed) clearMark()
    if(target) {
      marked=target
      marked.classList.add('hint-target')
      marked.setAttribute('aria-describedby','hint-text hint-why')
      if(marked.matches('tr')) marked.tabIndex=-1
    }
    box.hidden=false
    $('hint-title').textContent=target?titleFor(sim.puzzle.nodes.get(task.node),target):'Verification'
    $('hint-text').textContent=task?[task.clue,task.tip,task.answer][level]:
      sim.running?'Watch the objectives while live packets test your changes.':'Close this panel and resume to test your changes.'
    $('hint-more').hidden=!task
    $('hint-more').textContent=['More help','Reveal step','Back to clue'][level]
    $('hint-locate').hidden=!target
    if(changed||focus) locate(focus)
  }

  function update() {
    if(!enabled||!sim.puzzle||sim.ended) return
    if(!panel.open) return onBoard()
    overlay.hidden=true
    if(!$('mission-goals')?.dataset.live||!$('hint-more')) return
    const draft=draftValues()
    let next=nextStep(sim.net,draft)
    if(sim.mode.id==='breach'&&next) {
      if(next.node===4&&$('rule-form')) next={node:4,target:'#edit-node',
        clue:'Which device controls the compromised port?',tip:'Open the access switch before changing the perimeter.',
        answer:'Click Access switch.'}
      else if(next.node===3&&$('mission-form')) next={node:3,target:'#open-policy',
        clue:'Where do incoming threats cross the perimeter?',tip:'Inspect the ordered firewall rules.',answer:'Click Firewall ACL.'}
    }
    const key=JSON.stringify(next)
    if(key!==current) level=0
    task=next
    current=key
    app.lab.update(task,draft)
    drawHint()
  }

  function connect() {
    app.lab.start()
    const box=$('mission-hint')
    if(!$('step-lab')) box.insertAdjacentHTML('afterend','<section class="packet-lab" id="step-lab" aria-label="Packet comparison" hidden></section>')
    box.innerHTML='<div role="status" aria-live="polite"><div id="hint-title"></div><span id="hint-text"></span><div id="hint-why"></div></div>'+
      '<div class="hint-buttons"><button type="button" id="hint-locate">Locate</button>'+
      '<button type="button" id="hint-more"></button><button type="button" id="hint-compare">Packets ↓</button></div>'
    $('hint-more').onclick=()=>{level=(level+1)%3;drawHint()}
    $('hint-locate').onclick=()=>locate(true)
    $('hint-compare').onclick=()=>{
      const lab=$('step-lab')
      lab.scrollIntoView({block:'center',behavior:'instant'})
      const delta=box.getBoundingClientRect().bottom+8-lab.getBoundingClientRect().top
      if(delta>0) panel.scrollTop-=delta
    }
    $('hint').textContent='End guide'
    $('hint').setAttribute('aria-pressed','true')
    level=0
    current=null
    // Wait for the ACL editor to populate its rows.
    queueMicrotask(update)
  }
  function bind(start=false) {
    $('hint').onclick=()=>{
      if(enabled) reset()
      else {enabled=true;connect()}
    }
    if(start) enabled=true
    if(enabled) connect()
  }
  function start() {
    if(!sim.puzzle||sim.ended) return
    enabled=true
    app.lab.start()
    onBoard()
    board.root.scrollIntoView({block:'nearest'})
    open.focus({preventScroll:true})
  }
  panel.addEventListener('input',e=>{
    if(e.target.form?.id==='rule-form') e.target.form.dataset.touched='true'
  })
  for(const event of ['input','change','click','submit','close']) panel.addEventListener(event,()=>{
    if(enabled) queueMicrotask(update)
  })
  $('run').addEventListener('click',()=>{if(enabled&&!panel.open) queueMicrotask(update)})
  return {start,bind,reset,position,get active(){return enabled}}
}
