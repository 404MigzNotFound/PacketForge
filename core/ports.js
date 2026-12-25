// Stable, one-based socket numbers. A combo jack accepts either transceiver.
const counts={gateway:4,router:3,firewall:4,switch:26,dns:3,web:3,db:3}
export const portCount=node=>counts[node.type]
export const portName=(node,n)=>node.type==='switch'?(n>24?'SFP '+(n-24):'Gi'+n):'Port '+n
export function medium(node,n) {
  if(node.type==='switch') return n>24?'fiber':'copper'
  return 'combo'
}
export function accepts(node,n,kind) {
  return (kind==='copper'||kind==='fiber')&&Number.isInteger(n)&&n>=1&&n<=portCount(node)&&
    (medium(node,n)==='combo'||medium(node,n)===kind)
}

export function readVlans(node,value) {
  if(node.type!=='switch'||!value||typeof value!=='object'||Array.isArray(value)) throw Error('Invalid VLAN table.')
  const table={}
  for(const [key,v] of Object.entries(value)) {
    if(!/^[1-9]\d?$/.test(key)||+key>portCount(node)||!Number.isInteger(v)||v<0||v>4094)
      throw Error('Choose an access VLAN from 1 to 4094 or use a trunk.')
    table[key]=v
  }
  return table
}

export function vlanAt(net,node,n) {
  if(node.type!=='switch') return null
  const m=net.mission
  if(m?.id==='vlan'&&n<=3) return m.tags[n-1]
  if(m?.id==='breach'&&n===3) return m.vlan
  return node.vlans?.[n]??1
}

function preferred(node,peer,mission) {
  if(node.type==='switch') {
    const drill=mission==='vlan'||mission==='breach'
    return ({dns:1,web:drill?2:23,db:drill?3:24,firewall:drill?4:2})[peer.type]
  }
  if(node.type==='gateway'||(node.type==='router'&&peer.type!=='gateway')||
     (node.type==='firewall'&&peer.type==='switch')) return 3
  return 1
}

// Reserve explicit assignments before fitting legacy links. The camera and
// connection order can never steal a port selected by the player.
export function planPorts(net) {
  const byId=new Map(net.nodes.map(n=>[n.id,n]))
  const taken=new Map(net.nodes.map(n=>[n.id,new Set()]))
  const plan=new Map()
  for(const link of net.links) {
    const {a,b,aPort,bPort,kind}=link
    if((aPort===undefined)!==(bPort===undefined)) throw Error('Choose both cable ends.')
    const pair=[aPort,bPort]
    plan.set(link,pair)
    if(aPort===undefined) continue
    for(const [id,n] of [[a,aPort],[b,bPort]]) {
      const node=byId.get(id)
      if(!node||!accepts(node,n,kind)) throw Error('That port cannot accept this cable.')
      if(taken.get(id).has(n)) throw Error(portName(node,n)+' is already in use.')
      taken.get(id).add(n)
    }
  }
  for(const [link,pair] of plan) {
    if(pair[0]!==undefined) continue
    for(const i of [0,1]) {
      const id=i?link.b:link.a,node=byId.get(id),peer=byId.get(i?link.a:link.b)
      const free=n=>accepts(node,n,link.kind)&&!taken.get(id).has(n)
      let n=preferred(node,peer,net.mission?.id)
      if(!free(n)) {
        n=1
        while(n<=portCount(node)&&!free(n)) n++
      }
      if(!free(n)) throw Error('No free '+(link.kind==='fiber'?'fiber':'RJ45')+' ports on '+node.name+'.')
      taken.get(id).add(n)
      pair[i]=n
    }
  }
  return plan
}

export function repatch(net,link,kind,aPort,bPort) {
  if(net.mission||!Number.isInteger(aPort)||!Number.isInteger(bPort)||!net.links.includes(link)||!['copper','fiber'].includes(kind)) throw Error('Cannot change this cable.')
  const proposed={...link,kind,aPort,bPort}
  planPorts({...net,links:net.links.map(l=>l===link?proposed:l)})
  Object.assign(link,proposed)
}

export class PortTraffic {
  constructor(net,previous) {
    this.nodes=new Map()
    this.paths=new Map()
    this.connected=[]
    for(const node of net.nodes) {
      const list=Array.from({length:portCount(node)},(_,i)=>({
        node,n:i+1,rx:0,tx:0,drops:0,last:-Infinity,lastDrop:-Infinity,recent:[]
      }))
      this.nodes.set(node.id,list)
    }
    this.plan=planPorts(net)
    for(const [link,[a,b]] of this.plan) {
      if(!net.mission) Object.assign(link,{aPort:a,bPort:b})
      const first=this.get(link.a,a),second=this.get(link.b,b)
      for(const [port,peer] of [[first,second],[second,first]]) {
        const old=previous?.get(port.node.id,port.n)
        if(old?.node===port.node&&old.link===link&&old.peerId===peer.node.id&&old.peerPort===peer.n&&old.kind===link.kind)
          Object.assign(port,old)
        Object.assign(port,{link,kind:link.kind,peerId:peer.node.id,peerPort:peer.n,peer:peer.node})
        this.connected.push(port)
        this.paths.set(port.node.id+'-'+peer.node.id,{from:port,to:peer})
      }
    }
  }
  get(id,n) {return this.nodes.get(id)?.[n-1]}
  record(port,p,dir,time) {
    port[dir]++
    port.last=time
    port.direction=dir
    port.recent.unshift({dir,time,src:p.srcIP,dst:p.dstIP,port:p.port,packet:p})
    if(port.recent.length>64) port.recent.pop()
  }
  send(path,p,time) {
    if(!path) return
    this.record(path.from,p,'tx',time)
    ;(p.ports??=[]).push({from:path.from.n,to:path.to.n})
  }
  receive(path,p,time,mission) {
    if(!path) return
    const port=path.to
    this.record(port,p,'rx',time)
    if(!mission&&port.node.type==='switch'&&p.action!=='DROP') {
      const next=p.path[p.hop+1]
      const out=next&&this.paths.get(port.node.id+'-'+next.id)?.from
      if(out) {
        // Access links carry untagged frames. A trunk carries the selected
        // VLAN between switches, using VLAN 1 for an untagged arrival.
        const input=port.node.vlans?.[port.n]??1
        const output=port.node.vlans?.[out.n]??1
        const vlan=input||(p.tag??1)
        p.vlan=vlan
        if((input&&p.tag!==undefined&&p.tag!==input)||(output&&output!==vlan)) {
          p.action='DROP'
          p.reason='VLAN mismatch · '+portName(port.node,port.n)+' ('+(p.tag??vlan)+') → '+portName(port.node,out.n)+' ('+(output||'trunk')+')'
        }
        p.tag=output?undefined:vlan
      }
    } else if(port.node.type!=='switch') p.tag=undefined
    if(p.action==='DROP') {port.drops++;port.lastDrop=time}
  }
}
