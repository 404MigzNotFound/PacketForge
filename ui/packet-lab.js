import {$,esc,show} from './modal.js'
import {PacketHistory} from '../core/packet-replay.js'

const names={
  web:'Web reply',db:'Database reply',staff:'Staff → Servers',guest:'Guest → Servers',lateral:'Guest → Staff',
  https:'HTTPS',ssh:'Public SSH',dns:'DNS',telnet:'Telnet',smb:'SMB',other:'Unapproved service',
  spoof:'Spoofed HTTPS',forged:'Spoofed DNS',syn:'Half-open SYN',burst:'Burst · request 9',client:'Client · request 3',
  bot:'Rotating bot',host:'Host 07',scan:'Scanner',scan443:'Scanner on HTTPS',injection:'SQL injection'
}

// Teaching text follows the current fault. Exact fixes remain behind Reveal step.
export function lesson(net,task,draft={}) {
  const c=net.mission,t=task?.target||''
  if(!task) return ['','The checks need fresh packets. Traffic already in flight can still reflect the old settings.']
  if(t.includes('type=submit')) return ['','These are draft settings. Apply them to change the live network and start a fresh check.']
  if(c.id==='subnet') {
    const key=task.node===6?'web':'db'
    return [key,t.includes('mask')?
      'The wide mask makes remote clients look local. The server asks for their hardware address on its own LAN, where nobody can reply.':
      'The client is outside this subnet. The reply needs a reachable router on the server LAN. A client address or an unused host cannot forward it.']
  }
  if(c.id==='vlan') {
    if(t.includes('restrict')) return ['guest','Tags split local traffic into groups. Without a routing policy, Guest packets can still cross between those groups.']
    const port=Number(t.match(/of-type\((\d)/)?.[1])||1
    return [port===1?'staff':'guest',[
      'The access port assigns the sender’s identity. A Staff device on a shared VLAN misses the Staff exception once filtering starts.',
      'A guest on the same VLAN as a protected device can reach it locally, bypassing the policy between VLANs.',
      'The destination VLAN identifies the server group. A mislabeled server can lose Staff access or share a network with Guest devices.'
    ][port-1]]
  }
  if(c.id==='nat') {
    if(t.endsWith('button')) return ['ssh','A forwarding entry opens a path from the internet to a private service. SSH can still be exposed through a different public port.']
    if(t.includes('[name=ip]')) return ['https','The router rewrites the destination address. Even a correct port fails when the packet goes to a different machine.']
    return ['https',t.includes('[name=target]')?
      'The public port attracts the client. The private port must reach the actual HTTPS listener or the server cannot accept the connection.':
      'The router looks up the incoming public port first. Without a matching entry the packet stops at the edge.']
  }
  if(c.id==='breach'&&task.node===4) return ['host','Host 07 can reach DNS through the switch without crossing the perimeter firewall. Its local port is where containment has to start.']
  if(c.id==='flood') {
    if(t==='#cookies') return ['syn','Incomplete handshakes occupy connection slots. A cookie lets the server wait for proof the client can reply before reserving state.']
    if(t==='#limit') {
      const limit=draft.limit??c.limit
      if(limit>0&&limit<3) return ['client','This ceiling stops a normal client’s third request. A limit should absorb typical demand and reject only excess bursts.']
      return ['burst',limit?'The burst fits under this ceiling, so even its last request passes.':'With no per-source ceiling, one fast sender can consume the capacity other clients need.']
    }
    if(task.clue.includes('real clients')) return ['client','The source range catches a real client. A deny that is too broad cuts off legitimate traffic too.']
    return ['bot','These bots rotate addresses and stay below the individual rate limit. Their source network is the common feature.']
  }
  const r=net.nodes[2].rules[Number(t.match(/data-index="(\d+)"/)?.[1])]
  const why=task.clue
  if(why.includes('HTTPS')||why.includes('DNS')) {
    const dns=why.includes('DNS')
    return [dns?'dns':'https',dns?'DNS requests need a matching UDP exception before the deny. A TCP exception cannot match this datagram.':
      'The HTTPS request needs an earlier matching TCP exception. A rule for another port lets it fall through to the deny.']
  }
  if(c.id==='breach') {
    if(why.includes('scanner')) return ['scan443','The scanner also uses a public service port. A service exception above its source block lets it through.']
    return ['injection','A broad allow can accept a malicious request before the firewall examines the SQLi rule. Only the first match counts.']
  }
  if(why.includes('impersonate')||why.includes('private')) {
    const index=net.nodes[2].rules.indexOf(r)
    const ahead=net.nodes[2].rules.slice(0,index<0?undefined:index)
    const dns=ahead.some(a=>a.action==='ALLOW'&&a.protocol==='UDP')
    return [dns?'forged':'spoof','A valid service port does not prove a sender is trusted. A service allow above the source check accepts forged internal addresses.']
  }
  if(why.includes('catch-all')||why.includes('no exception')) return ['other','This firewall allows unmatched packets. A final deny closes unused services, but placing it earlier can hide valid exceptions.']
  return ['telnet','The firewall stops on the first match. An unrestricted allow admits Telnet and SMB before later protections can run.']
}

function effect(before,after) {
  const k=after.key
  if(after.threat&&!after.dropped) {
    if(k==='guest'||k==='lateral') return 'Guest traffic still reaches its destination. Check both port membership and routing policy.'
    if(k==='burst') return 'The ninth request still fits under the ceiling.'
    return 'This sample still gets through. Check which control sees it first.'
  }
  if(!after.threat&&after.dropped) {
    if(after.detail.startsWith('Unreachable')) return 'The reply now needs a router, but this gateway still cannot forward it.'
    if(after.detail.startsWith('ARP')) return 'The local lookup still times out before the gateway is used.'
    if(k==='client') return 'The cap also cuts off a normal client. This is a false positive.'
    if(k==='https'&&after.original) return 'The translation still misses the private HTTPS listener.'
    return 'This legitimate request still stops at '+after.stop+'. Check the matching rule.'
  }
  if(!before||before.outcome===after.outcome) return after.threat?
    'The threat stays blocked. The decision above shows which control stopped it.':
    'This legitimate flow still works. A change can protect other routes without disrupting this one.'
  return ({
    web:'The server sends its reply to the router, which can reach the remote client.',
    db:'The database now returns its response through the router.',
    host:'The switch contains the compromised host before it can reach DNS.',
    staff:'The Staff exception now reaches the server group.',
    guest:'The switch stops Guest traffic before it reaches the servers.',
    lateral:'The Guest port no longer has a path to Staff.',
    ssh:'Without a public SSH mapping the router stops this request at the edge.',
    syn:'The cookie challenge prevents an incomplete handshake from taking a connection slot.',
    burst:'The extra request is rejected after the sender reaches its limit.',
    bot:'The source rule stops this bot. The live objective checks the entire network range.',
    spoof:'The source check runs before the HTTPS exception.',
    forged:'The source check runs before the DNS exception.',
    https:after.original?'The router translates the public address and port to the private listener.':'The HTTPS service exception now matches before the deny.',
    dns:'The UDP service exception now delivers the DNS request.'
  })[k]||('The firewall now stops '+names[k]+' traffic before it reaches the server.')
}

export function lane(label,p) {
  const good=p.threat===p.dropped
  const path=p.route.slice(0,p.hop+1).map(n=>n.name).join(' → ')
  const icons=p.route.map((n,i)=>'<img class="'+(i>p.hop?'missed':i===p.hop?'endpoint':'')+
    '" alt="" title="'+esc(n.name)+'" src="./assets/'+n.type+'.svg?studio=3">').join('')
  return '<div class="packet-lane '+(p.dropped?'stopped':'passed')+(good?' correct':' incorrect')+'" data-flow="'+p.key+'">'+
    '<span class="lane-label">'+label+'</span><span class="packet-path" role="img" aria-label="'+esc(path+' · '+p.outcome)+
    '" style="--reach:'+(100*p.hop/(p.route.length-1))+'%"><span class="track"><i></i></span>'+icons+'</span>'+
    '<span class="packet-verdict">'+(p.dropped?'× ':'→ ')+p.outcome+'</span>'+
    '<span class="packet-detail">'+esc(p.detail)+'</span></div>'
}

function render(parent,entries,index,go) {
  const item=entries[index]
  const packet=item.after||item.before
  const change=item.before&&item.after
  parent.innerHTML='<div class="lab-heading"><span>'+esc(item.title)+' · '+esc(names[packet.key])+'</span>'+
    '<button type="button" class="replay-motion" aria-label="Replay packets">↻ Replay</button></div>'+
    (item.before?lane(change?'Before':'Now',item.before):'')+
    (item.after?lane(item.preview?'Preview':'After',item.after):'')+
    (change?'<div class="lab-summary">'+esc(effect(item.before,item.after))+'</div>':'')+
    (entries.length>1?'<div class="lab-pages"><button type="button" aria-label="Previous packet comparison">‹ Prev</button>'+
      '<span>'+(index+1)+' / '+entries.length+'</span><button type="button" aria-label="Next packet comparison">Next ›</button></div>':'')
  parent.querySelector('.replay-motion').onclick=()=>render(parent,entries,index,go)
  const arrows=parent.querySelectorAll('.lab-pages button')
  arrows.forEach((b,i)=>b.onclick=()=>go((index+(i?1:-1)+entries.length)%entries.length))
}

function viewer(parent,entries,index) {
  if(!entries.length) {parent.hidden=true;return}
  parent.hidden=false
  const go=i=>render(parent,entries,i,go)
  go(index)
}

export function packetLab(app) {
  const {sim}=app
  const dock=document.createElement('button')
  dock.type='button'
  dock.className='metal'
  dock.id='review-packets'
  dock.hidden=true
  $('briefing').after(dock)
  let history=null,active=false
  function review(container) {
    if(history?.puzzle!==sim.puzzle||!history.entries.length) return
    viewer(container,history.entries,history.entries.findLastIndex(item=>item.lead))
  }
  dock.onclick=()=>{
    show('Packet replay','activity','<section class="packet-lab" id="lab-review"></section>')
    review($('lab-review'))
  }
  function start() {
    if(history?.puzzle!==sim.puzzle) history=new PacketHistory(sim.puzzle)
    active=true
    record()
  }
  function record() {
    if(!active||history?.puzzle!==sim.puzzle) return
    history.record()
    dock.hidden=!history.entries.length
    dock.textContent='Compare packets · '+history.entries.length
  }
  function stop() {
    active=false
    dock.hidden=true
    if($('step-lab')) $('step-lab').hidden=true
  }
  function update(task,draft) {
    const el=$('step-lab')
    if(!active||!el) return
    history.project(draft)
    const [key,why]=lesson(sim.net,task,draft)
    $('hint-why').textContent=why
    const stamp=history.revision+'-'+key
    if(!el.hidden&&el.dataset.stamp===stamp) return
    el.dataset.stamp=stamp
    const list=history.entries.concat(history.preview.map(item=>({...item,preview:true})))
    const sample=history.traces[key]
    if(!list.length&&sample) list.push({title:'Current path',before:sample})
    const index=Math.max(0,list.findLastIndex(item=>item.lead))
    viewer(el,list,index)
    $('hint-compare').hidden=el.hidden
  }
  return {start,stop,update,record,review}
}
