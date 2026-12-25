import {Simulation} from './simulation.js'
import {settings} from '../scenarios/missions.js'
import {readRule} from './acl.js'
import {ipOf} from './ipv4.js'

// Run the same deterministic mission traffic through each configuration. This
// simulator has no event handlers and never touches the live session or clock.
export function tracePackets(net) {
  const copy=new Simulation(structuredClone(net))
  for(let i=0;i<11&&copy.running;i++) copy.tick(.5)
  const results={},counts={}
  // A later drop can finish before an earlier delivery. Pair by send order.
  for(const p of copy.log.sort((a,b)=>a.id-b.id)) {
    const key=p.key==='scan'&&p.port===443?'scan443':p.key
    counts[key]=(counts[key]||0)+1
    // Compare the same connection within each one-second burst.
    if(counts[key]!==({burst:9,client:3}[key]||1)) continue
    const dropped=p.action==='DROP'
    const match=p.matches.at(-1)
    const rule=match?.rule?'Rule '+match.rule+' · '+match.action:'Default allow'
    const end=p.path[p.hop]
    let detail=p.reason||rule
    if(net.mission.id==='subnet'&&p.reason?.startsWith('ARP')) detail='ARP timeout · local lookup'
    if(net.mission.id==='breach'&&key==='host'&&!dropped) detail='VLAN '+net.mission.vlan+' · connected'
    if(net.mission.id==='flood'&&!dropped) detail=key==='burst'?'9th request accepted':key==='client'?'3rd request accepted':key==='syn'?'Half-open state allocated':rule
    if(!dropped&&key==='ssh') detail='Forwarded to port '+p.port
    if(dropped&&match?.action==='DROP') detail=rule
    // Subnet checks model the server’s return decision. Show that leg
    // starting at the server, where a failed lookup strands the reply.
    const reply=net.mission.id==='subnet'
    const route=p.path.map(n=>({type:n.type,name:n.name}))
    if(reply) route.reverse()
    results[key]={
      key,src:p.srcIP,dst:p.dstIP,port:p.port,protocol:p.protocol,original:p.original,
      route,hop:reply&&dropped?0:p.hop,stop:reply&&!dropped?route.at(-1).name:end.name,
      dropped,threat:p.malicious,detail,
      outcome:p.malicious?(dropped?'Blocked':'Leaked'):(dropped?'Lost':'Delivered')
    }
  }
  return results
}

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const signature=net=>JSON.stringify([net.mission,net.nodes[2].rules,net.nodes.slice(5).map(n=>n.address)])

// A form can apply several fixes at once. Replay the intermediate settings in
// device order so changing a mask and changing a gateway remain separate.
function changes(before,after) {
  const current=structuredClone(before)
  const c=current.mission,d=after.mission,items=[]
  function add(title,keys) {
    items.push({title,keys,net:structuredClone(current)})
  }
  if(c.id==='subnet') {
    for(const [i,n] of current.nodes.slice(5).entries()) {
      const key=i?'db':'web'
      const addr=after.nodes[i+5].address
      if(n.address!==addr) {
        n.address=addr
        add(n.name+' mask',[key])
      }
      if(c.gateways[i]!==d.gateways[i]) {
        c.gateways[i]=d.gateways[i]
        add(n.name+' gateway',[key])
      }
    }
  }
  if(c.id==='vlan') {
    d.tags.forEach((v,i)=>{
      if(c.tags[i]===v) return
      c.tags[i]=v
      add('Port '+(i+1)+' · '+after.nodes[i+4].name,[i===0?'staff':'guest'])
    })
    if(c.restrict!==d.restrict) {
      c.restrict=d.restrict
      add('Inter-VLAN policy',['guest','lateral','staff'])
    }
  }
  if(c.id==='nat'&&!same(c.forwards,d.forwards)) {
    const select=(rows,web)=>rows.filter(r=>(r.port===443)===web)
    for(const web of [true,false]) {
      const rows=select(d.forwards,web)
      if(same(select(c.forwards,web),rows)) continue
      c.forwards=[...select(c.forwards,!web),...rows]
      add(web?'HTTPS forwarding':'Public exposure',[web?'https':'ssh'])
    }
  }
  if(c.id==='flood') {
    if(c.cookies!==d.cookies) {
      c.cookies=d.cookies
      add('SYN cookies',['syn'])
    }
    if(c.limit!==d.limit) {
      c.limit=d.limit
      add('Per-source limit',['burst','client'])
    }
  }
  if(c.id==='breach'&&c.vlan!==d.vlan) {
    c.vlan=d.vlan
    add('Host 07 port',['host'])
  }
  if(!same(current.nodes[2].rules,after.nodes[2].rules)) {
    current.nodes[2].rules=after.nodes[2].rules
    add('Firewall ACL',null)
  }
  return items
}

function compare(start,oldTraces,end) {
  const entries=[]
  let from=oldTraces
  for(const change of changes(start,end)) {
    const to=tracePackets(change.net)
    let keys=change.keys
    if(!keys) {
      keys=Object.keys(to).filter(k=>to[k].dropped!==from[k].dropped)
      if(!keys.length) keys=Object.keys(to).filter(k=>to[k].detail!==from[k].detail)
      if(!keys.length) keys=[{trust:'spoof',breach:'scan',flood:'bot'}[end.mission.id]]
    }
    for(const key of keys) entries.push({title:change.title,lead:key===keys[0],before:from[key],after:to[key]})
    from=to
  }
  return {entries,traces:from}
}

export function previewNetwork(net,draft) {
  const out=structuredClone(net)
  const d=draft.device,c=out.mission
  if(d) {
    if(c.id==='subnet') {
      c.gateways=d.gateways
      out.nodes.slice(5).forEach((n,i)=>n.address=ipOf(n)+d.masks[i])
    }
    if(c.id==='vlan') Object.assign(c,{tags:d.tags,restrict:d.restrict})
    if(c.id==='nat') c.forwards=d.forwards
    if(c.id==='breach') c.vlan=d.vlan
    out.mission=settings(c)
  } else if(draft.rule) {
    const r=readRule(draft.rule)
    const rules=out.nodes[2].rules
    if(draft.edit>=0) rules[draft.edit]=r
    else if(draft.touched) rules.push(r)
  }
  return out
}

export class PacketHistory {
  constructor(puzzle) {
    this.puzzle=puzzle
    this.net=structuredClone(puzzle.net)
    this.traces=tracePackets(this.net)
    this.entries=[]
    this.preview=[]
    this.revision=0
  }
  record() {
    const live=this.puzzle.net
    if(signature(live)===signature(this.net)) return
    const {entries,traces}=compare(this.net,this.traces,live)
    this.entries=[...this.entries,...entries].slice(-48)
    this.traces=traces
    this.net=structuredClone(live)
    this.preview=[]
    this.draftKey=null
    this.revision++
  }
  project(draft) {
    let proposed
    try { proposed=previewNetwork(this.net,draft) }
    catch { proposed=this.net } // Incomplete text while typing is not a setting.
    const key=signature(proposed)
    if(key===this.draftKey) return
    this.draftKey=key
    this.preview=key===signature(this.net)?[]:compare(this.net,this.traces,proposed).entries
    this.revision++
  }
}
