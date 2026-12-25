import {accepts,medium,portName,vlanAt,readVlans} from '../core/ports.js'
import {icon} from './icons.js'
import {$,esc,show,notify,panel} from './modal.js'
import {cableSettings} from './properties.js'

const pad=n=>String(n).padStart(2,'0')
const typeLabel=(node,n)=>({copper:'RJ45',fiber:'SFP',combo:'Combo'})[medium(node,n)]
const label=slot=>portName(slot.node,slot.n)
const peer=slot=>slot.link?slot.peer.name+' · '+portName(slot.peer,slot.peerPort):'Unpatched'
const write=(id,value)=>{
  const el=$(id)
  if(el.textContent!==String(value)) el.textContent=value
}

function showVlans(net,slots) {
  if(slots[0].node.type!=='switch') return
  const grid=$('port-grid')
  const ids=slots.map(s=>vlanAt(net,s.node,s.n))
  grid.classList.toggle('has-tags',ids.some(v=>v!==1))
  grid.querySelectorAll('[data-jack]').forEach((button,i)=>{
    const v=ids[i],s=slots[i]
    button.querySelector('small').textContent=v?'V'+v:'Trunk'
    const title=label(s)+' · '+typeLabel(s.node,s.n)+' · '+peer(s)+(v?' · VLAN '+v:' · Trunk')
    button.title=title
    button.setAttribute('aria-label',title)
  })
}

function jackButton(slot,selected) {
  const {node,n}=slot
  const title=label(slot)+' · '+typeLabel(node,n)+' · '+peer(slot)
  const fiber=medium(node,n)==='fiber'
  return '<button type="button" class="jack'+(slot.link?' linked':'')+(fiber?' optical':'')+
    '" data-jack="'+n+'" aria-pressed="'+(n===selected)+'" aria-label="'+esc(title)+'" title="'+esc(title)+'">'+
    '<i aria-hidden="true"></i><span>'+(fiber?'S'+(n-24):pad(n))+'</span><small></small></button>'
}

function faceplate(slots,n) {
  const bank=(items,kind)=>'<div class="port-bank '+kind+'">'+items.map(s=>jackButton(s,n)).join('')+'</div>'
  const body=slots.length===26?bank(slots.slice(0,12),'access-bank')+bank(slots.slice(12,24),'access-bank')+
    bank(slots.slice(24),'fiber-bank'):bank(slots,'combo-bank')
  return '<div id="port-grid" role="group" aria-label="Hardware ports">'+body+'</div>'
}

const roles={1:'Default',10:'Staff',20:'Guest',30:'Servers',999:'Quarantine'}
function vlanControls(net,slot) {
  const {node,n}=slot
  if(node.type!=='switch') return ''
  const m=net.mission,v=vlanAt(net,node,n)
  if(m) {
    const guest=m.id==='vlan'&&n<=3,host=m.id==='breach'&&n===3
    if(!guest&&!host) return ''
    return '<form id="port-vlan-form"><label>Access VLAN<select id="port-vlan">'+
      (guest?[1,10,20,30]:[10,20,30,999]).map(k=>'<option value="'+k+'" '+(v===k?'selected':'')+'>VLAN '+k+' · '+roles[k]+'</option>').join('')+
      '</select></label><button class="primary">Apply</button>'+
      (guest?'<label class="switch-option"><input id="port-restrict" type="checkbox" '+(m.restrict?'checked':'')+'>Inter-VLAN policy · Staff → Servers only</label>':'')+'</form>'
  }
  return '<form id="port-vlan-form"><label>Mode<select id="port-mode"><option value="access">Access</option>'+
    '<option value="trunk" '+(!v?'selected':'')+'>Trunk</option></select></label>'+
    '<label id="vlan-number">VLAN ID<input type="number" inputmode="numeric" min="1" max="4094" step="1" required id="port-vlan" value="'+(v||1)+'"></label>'+
    '<button class="primary">Apply</button><small id="vlan-note"></small></form>'
}

function bindVlan(app,slot) {
  const form=$('port-vlan-form')
  if(!form) return
  const {net}=app.sim,{node,n}=slot
  const mode=$('port-mode')
  function updateMode() {
    const trunk=mode.value==='trunk'
    $('port-vlan').disabled=trunk
    $('vlan-number').hidden=trunk
    $('vlan-note').textContent=trunk?'Carries tagged VLANs between switches. Untagged frames enter VLAN 1.':
      'Access ports forward untagged traffic within the same VLAN.'
  }
  if(mode) {mode.onchange=updateMode;updateMode()}
  form.onsubmit=e=>{
    e.preventDefault()
    const value=mode?.value==='trunk'?0:Number($('port-vlan').value)
    try {
      if(net.mission?.id==='vlan') {
        net.mission.tags[n-1]=value
        net.mission.restrict=$('port-restrict').checked
      } else if(net.mission?.id==='breach') net.mission.vlan=value
      else node.vlans=readVlans(node,{...node.vlans,[n]:value})
      app.save()
      showVlans(net,app.sim.io.nodes.get(node.id))
      app.updatePorts()
      notify(label(slot)+' · '+(value?'VLAN '+value:'Trunk')+' applied')
    } catch(error) {notify(error.message)}
  }
}

function monitor(app,slots,slot) {
  const buttons=Array.from($('port-grid').querySelectorAll('[data-jack]'))
  const recent=$('port-recent')
  let last,reading=false
  // Keep the packet under a mouse, touch or keyboard focus stable until selected.
  recent.onpointerenter=()=>{reading=true}
  recent.onpointerleave=recent.onpointercancel=()=>{reading=false}
  showVlans(app.sim.net,slots)
  app.updatePorts=()=>{
    if(!panel.open||!recent.isConnected) {app.updatePorts=null;return}
    const {time,net}=app.sim
    for(let i=0;i<slots.length;i++) {
      const s=slots[i]
      const pulse=time-s.lastDrop<.32?'drop':time-s.last<.32?s.direction:''
      if(buttons[i].dataset.pulse!==pulse) buttons[i].dataset.pulse=pulse
    }
    write('port-rx',slot.rx)
    write('port-tx',slot.tx)
    write('port-drops',slot.drops)
    write('port-rate',slot.recent.reduce((v,r)=>time-r.time<=1?v+r.packet.mbits:v,0).toFixed(1))
    const vlan=vlanAt(net,slot.node,slot.n)
    write('port-state',(slot.link?'Up':'Free')+(vlan===null?'':vlan?' · VLAN '+vlan:' · Trunk'))
    if(recent.childElementCount&&(reading||recent.contains(document.activeElement))) return
    const events=slot.recent.slice(0,4)
    const stamp=events.map(r=>r.packet.id+r.packet.action+r.dir).join('-')
    if(stamp===last) return
    last=stamp
    recent.replaceChildren()
    if(!events.length) {
      recent.textContent=slot.link?'Waiting for traffic on this port.':'Choose a connected jack to watch live traffic.'
      return
    }
    for(const event of events) {
      const {packet:p,dir,src,dst,port}=event
      const b=document.createElement('button')
      b.type='button'
      b.innerHTML='<span class="'+(dir==='rx'?'ALLOW':'tx')+'">'+dir.toUpperCase()+'</span><span>'+esc(src)+' → '+esc(dst)+
        '</span><span>'+esc(p.protocol)+(port==null?'':' / '+port)+'</span><span class="'+p.action+'">'+p.action+'</span>'
      b.onclick=()=>app.inspect(p,()=>portPanel(app,slot.node,slot.n))
      recent.append(b)
    }
  }
  app.updatePorts()
}

export function portPanel(app,node,n,pick=false) {
  const {sim,board}=app,slots=sim.io.nodes.get(node.id)
  const free=s=>!s.link&&accepts(node,s.n,board.patchKind)
  const slot=(n&&sim.io.get(node.id,n))||(pick?slots.find(free):slots.find(s=>s.link))||slots[0]
  const source=board.selected
  const choosing=pick&&source&&node!==source
  const editable=!sim.puzzle&&!pick
  const canPatch=pick?free(slot):!slot.link
  const title=pick?(choosing?'Choose destination port':'Choose source port'):node.type==='switch'?'Switch ports & VLANs':'Hardware ports'
  const kind=slot.link?.kind==='fiber'?'Fiber':slot.link?'RJ45':typeLabel(node,slot.n)
  show(title,'cable','<div class="port-head"><img src="./assets/'+node.type+'.svg?bench=1" alt=""><div>'+esc(node.name)+
    '<small>'+esc(node.address)+' · '+slots.filter(s=>s.link).length+' / '+slots.length+' linked</small></div>'+
    '<span id="port-state"></span></div>'+faceplate(slots,slot.n)+
    '<div class="port-summary"><span>'+label(slot)+' · '+kind+'</span><span>'+esc(peer(slot))+'</span></div>'+
    (pick?'<p>'+(canPatch?'The selected jack is available.':slot.link?'This jack is occupied. Choose a free one.':'This jack needs a different cable medium.')+'</p>':
      sim.ended&&sim.puzzle?'':vlanControls(sim.net,slot))+
    '<div class="port-counters">'+[['rx','RX packets'],['tx','TX packets'],['drops','Drops here'],['rate','Mbps']].map(([id,text])=>
      '<div><small>'+text+'</small><span id="port-'+id+'">0</span></div>').join('')+'</div>'+
    '<div id="port-recent" aria-label="Recent traffic"></div>'+
    '<footer class="port-actions">'+
    (!pick?'<button class="metal" id="port-device">'+(sim.puzzle?'Mission settings':'Device settings')+'</button>':'')+
    (editable&&slot.link?'<button class="metal" id="port-cable">Cable settings</button>':'')+
    (editable&&!slot.link&&medium(node,slot.n)==='combo'?'<select id="port-medium" aria-label="Cable medium"><option value="copper">RJ45</option><option value="fiber">Fiber</option></select>':'')+
    (!sim.puzzle&&(!slot.link||pick)?'<button id="port-connect" class="primary" '+(!canPatch?'disabled':'')+'>'+icon('cable',15)+
      (choosing?'Connect here':'Patch from here')+'</button>':'')+'</footer>','wide ports-dialog')
  $('port-grid').onclick=e=>{
    const b=e.target.closest('[data-jack]')
    if(!b||Number(b.dataset.jack)===slot.n) return
    portPanel(app,node,Number(b.dataset.jack),pick)
    $('port-grid').querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
  if($('port-device')) $('port-device').onclick=()=>app.properties(node)
  if($('port-cable')) $('port-cable').onclick=()=>cableSettings(app,slot.link)
  if($('port-connect')) $('port-connect').onclick=()=>{
    if(choosing) return app.patchTo(node,slot.n)
    const kind=pick?board.patchKind:$('port-medium')?.value||medium(node,slot.n)
    panel.close()
    app.tool('cable',node,slot.n,kind)
  }
  bindVlan(app,slot)
  monitor(app,slots,slot)
}
