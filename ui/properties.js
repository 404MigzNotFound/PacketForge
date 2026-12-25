import {accepts,portName,repatch} from '../core/ports.js'
import {devices,ports,removeNode} from '../core/devices.js'
import {cidr,ipOf} from '../core/ipv4.js'
import {nodeName} from '../core/topology.js'
import {icon} from './icons.js'
import {$,esc,show,notify,ask,panel} from './modal.js'

export function properties(app,node) {
  const net=app.sim.net
  const links=net.links.filter(l=>l.a===node.id||l.b===node.id)
  const other=l=>net.nodes.find(n=>n.id===(l.a===node.id?l.b:l.a))
  show('Device settings','box',`
    <div class="device-head"><img src="./assets/${node.type}.svg?bench=1" alt="">${devices[node.type].name}</div>
    <form id="device-form">
      <label>Device name<input name="name" maxlength="28" value="${esc(node.name)}" required></label>
      <label>IPv4 address / CIDR<input name="address" maxlength="18" value="${esc(node.address)}" required></label>
      <div class="port-link-heading"><h3>Links · ${links.length}</h3><button id="device-ports" class="metal" type="button">${node.type==='switch'?'Ports & VLANs':'Ports & traffic'}</button></div>
      <div id="links">${links.map((l,i)=>'<button type="button" data-id="'+i+'">'+icon('cable',15)+esc(other(l).name)+'<small>'+portName(node,l.a===node.id?l.aPort:l.bPort)+' · '+ports[l.kind]+'</small>'+icon('right',14)+'</button>').join('')}</div>
      <button class="metal" id="wire" type="button">${icon('plus',15)} Connect cable</button>
      <footer><button type="button" class="danger" id="delete">Remove</button>${node.type==='firewall'?'<button type="button" class="metal" id="acl">ACL rules</button>':''}<button class="primary">Save</button></footer>
    </form>`)
  $('device-ports').onclick=()=>app.ports(node)
  $('links').onclick=e=>{
    const button=e.target.closest('button')
    if(button) cableSettings(app,links[button.dataset.id])
  }
  $('wire').onclick=()=>{panel.close();app.tool('cable',node)}
  if(node.type==='firewall') $('acl').onclick=()=>app.firewall(node)
  $('delete').onclick=()=>ask('Remove device','Remove '+node.name+' and all of its cables?','Remove',()=>{
    removeNode(net,node.id)
    app.changed()
  })
  $('device-form').onsubmit=e=>{
    e.preventDefault()
    const data=new FormData(e.target)
    try {
      const name=nodeName(data.get('name')),address=data.get('address').trim()
      if(!cidr(address)) throw Error('Enter an IPv4 address with a prefix, e.g. 10.0.0.1/24.')
      if(net.nodes.some(n=>n!==node && ipOf(n)===cidr(address).ip)) throw Error('That IP is already assigned.')
      Object.assign(node,{name,address})
      panel.close();app.changed()
    } catch(error) {notify(error.message)}
  }
}

export function cableSettings(app,link) {
  if(app.sim.puzzle) return notify('Mission cables are fixed. Select a device to configure it.')
  const net=app.sim.net
  const label=id=>esc(net.nodes.find(n=>n.id===id).name)
  show('Cable settings','cable',`<h3>${label(link.a)} ↔ ${label(link.b)}</h3>
    <label>Medium<select id="medium"><option value="copper">RJ45</option><option value="fiber">Fiber</option></select></label>
    <div class="cable-ends"><label>${label(link.a)}<select id="port-a"></select></label><label>${label(link.b)}<select id="port-b"></select></label></div>
    <footer><button class="danger" id="unplug">Disconnect</button><button id="save-link" class="primary">Save</button></footer>`)
  function ends() {
    for(const side of ['a','b']) {
      const el=$('port-'+side)
      const current=Number(el.value)||link[side+'Port']
      const available=app.sim.io.nodes.get(link[side]).filter(s=>
        (!s.link||s.link===link)&&accepts(s.node,s.n,$('medium').value))
      el.innerHTML=available.map(s=>'<option value="'+s.n+'" '+(s.n===current?'selected':'')+'>'+portName(s.node,s.n)+'</option>').join('')||
        '<option value="">No free ports</option>'
    }
    $('save-link').disabled=!$('port-a').value||!$('port-b').value
  }
  $('medium').value=link.kind
  $('medium').onchange=ends
  ends()
  $('unplug').onclick=()=>{
    net.links.splice(net.links.indexOf(link),1)
    panel.close();app.changed();app.sound.play('snap')
  }
  $('save-link').onclick=()=>{
    try {repatch(net,link,$('medium').value,+$('port-a').value,+$('port-b').value)}
    catch(error) {return notify(error.message)}
    panel.close();app.changed();app.sound.play('snap')
  }
}
