import {starter} from '../core/starter.js'
import {allowAll,any} from '../core/acl.js'
import {address,ipOf} from '../core/ipv4.js'

const ccna='Cisco CCNA',security='CompTIA Security+'
export const missions=[
  {
    id:'subnet',name:'Subnet & CIDR gateway fix',short:'Subnet & CIDR',cert:ccna,icon:'topology',
    brief:'Repair both server return paths to clients on 10.0.1.0/26.',
    labels:['Web delivery ≥95%','DB delivery ≥95%'],
    hints:[
      'Inspect a dropped reply. A server uses ARP for a client it believes is on its own subnet.',
      'The server LAN spans 10.0.1.64–127. Both servers need the router interface inside that LAN.',
      'Set both masks to /26 and both default gateways to 10.0.1.65, then apply.'
    ],gold:25,silver:55
  },{
    id:'vlan',name:'VLAN segmentation',short:'VLAN segmentation',cert:ccna,icon:'cable',
    brief:'Separate Staff, Guest and Servers while preserving Staff access to the application.',
    labels:['Port tags · 3 required','Staff delivery ≥95%','Lateral blocked 100%'],
    hints:[
      'Inspect the switch ports. Hosts on the same VLAN bypass the inter-VLAN policy.',
      'Give each role its assigned access VLAN, then restrict routed traffic to the approved direction.',
      'Set ports 1, 2 and 3 to VLAN 10, 20 and 30 respectively and enable Staff → Servers only.'
    ],gold:25,silver:55
  },{
    id:'nat',name:'NAT & port forwarding',short:'NAT & forwarding',cert:ccna,icon:'topology',
    brief:'Publish HTTPS on the edge router and keep SSH private.',
    labels:['HTTPS delivery ≥95%','SSH blocked 100%'],
    hints:[
      'Compare the original and translated destinations in the packet inspector.',
      'The external and internal HTTPS ports differ. An unused public service needs no forwarding entry.',
      'Remove the SSH row and keep only TCP 203.0.113.1:443 → 10.0.0.10:8443.'
    ],gold:25,silver:55
  },{
    id:'trust',name:'Zero-trust firewall hardening',short:'Zero trust',cert:security,icon:'shield',
    brief:'Admit public DNS and HTTPS only, rejecting Telnet, SMB and spoofed internal sources.',
    labels:['DNS + HTTPS ≥95%','Threats blocked 100%','Default deny'],
    hints:[
      'Inspect an allowed Telnet packet. The first matching ACL entry decides the result.',
      'Drop spoofed 10.0.0.0/8 sources before either service exception and end with a catch-all deny.',
      'Delete the first ALLOW ANY. Move DROP 10.0.0.0/8 above ALLOW TCP 443 and ALLOW UDP 53. Keep DROP ANY last.'
    ],gold:35,silver:65
  },{
    id:'flood',name:'DDoS & SYN flood mitigation',short:'SYN flood',cert:security,icon:'shield',
    brief:'Protect the server from connection floods and rotating bots before health reaches zero.',
    labels:['Clients delivered ≥95%','Flood blocked 100%','Bot /24 blocked 100%'],
    hints:[
      'Inspect the packet labels to distinguish incomplete handshakes, fast bursts and rotating bots.',
      'Use cookies for half-open connections and a per-client limit between the regular and burst rates. Block the entire bot network.',
      'Enable SYN cookies, set the limit to 5/s and add DROP ANY from 198.51.100.0/24 with port *.'
    ],damage:.11,gold:32,silver:55
  },{
    id:'breach',name:'Full enterprise breach triage',short:'Breach triage',cert:'CCNA + Security+',icon:'trophy',
    brief:'Quarantine Host 07, stop SQLi and port scans, then restore service within 90 seconds.',
    labels:['1 · Isolate Host 07','2 · Block threats 100%','3 · Goodput ≥99%'],
    hints:[
      'Start at the switch. Isolate the compromised port, then follow the firewall decisions in the log.',
      'Remove the broad exception ahead of the SQLi and scanner blocks. Compare the HTTPS allow port with the client destination.',
      'Put Host 07 in VLAN 999, delete the first ALLOW ANY, then edit ALLOW TCP 8443 to 443. Keep DNS and the final deny.'
    ],damage:.14,duration:90,gold:45,silver:70
  }
].map((m,i)=>({duration:0,damage:0,number:i+1,...m}))

export function mission(id) {
  const spec=missions.find(m=>m.id===id)
  if(!spec) throw Error('Unknown certification mission.')
  return spec
}

export function recordFor(id,ms) {
  const {gold,silver,duration}=mission(id)
  if(!Number.isSafeInteger(ms)||ms<1||(duration&&ms>duration*1000)) throw Error('Invalid mission time.')
  return {completed:true,ms,medal:ms<=gold*1000?'Gold':ms<=silver*1000?'Silver':'Bronze'}
}

export function records(data={}) {
  if(!data || typeof data!=='object'||Array.isArray(data)) throw Error('Invalid mission records.')
  return Object.fromEntries(Object.entries(data).map(([id,r])=>[id,recordFor(id,r?.ms)]))
}

const rule=(action,protocol='ANY',port='*',source=any)=>({action,protocol,source,port:String(port)})
export function buildMission(id) {
  mission(id)
  const net=starter()
  const [wan,edge,wall,hub,dns,web,db]=net.nodes
  const config=net.mission={id}
  wall.rules=[]
  if(id==='subnet') {
    wan.address='10.0.1.1/26'
    wan.name='Client LAN'
    edge.address='10.0.1.65/26'
    web.address='10.0.1.74/24'
    db.address='10.0.1.84/24'
    config.gateways=['10.0.1.1','10.0.1.126']
  } else if(id==='vlan') {
    hub.name='Access switch'
    dns.name='Staff'
    web.name='Guest'
    db.name='Servers'
    config.tags=[1,1,1]
    config.restrict=false
  } else if(id==='nat') {
    wan.address='192.0.2.1/24'
    edge.address='203.0.113.1/24'
    edge.name='Edge Router'
    config.forwards=[443,22].map(port=>({port,ip:ipOf(web),target:port}))
  } else if(id==='trust') {
    wall.rules=[{...allowAll},rule('ALLOW','TCP',443),rule('ALLOW','UDP',53),
      rule('DROP','ANY','*','10.0.0.0/8'),rule('DROP')]
  } else if(id==='flood') {
    config.cookies=false
    config.limit=0
  } else if(id==='breach') {
    db.name='Host 07'
    db.address='10.0.0.77/24'
    hub.name='Access switch'
    config.vlan=10
    wall.rules=[{...allowAll},rule('DROP','SQLi'),rule('DROP','TCP','*','192.0.2.86/32'),
      rule('ALLOW','UDP',53),rule('ALLOW','TCP',8443),rule('DROP')]
  }
  return net
}

function check(ok) {
  if(!ok) throw Error('Check the mission device settings.')
}
const port=n=>Number.isInteger(n)&&n>0&&n<=65535

export function settings(value) {
  const {id}=mission(value?.id)
  switch(id) {
    case 'subnet':
      check(Array.isArray(value.gateways)&&value.gateways.length===2&&value.gateways.every(g=>address(g)!==null))
      return {id,gateways:[...value.gateways]}
    case 'vlan':
      check(Array.isArray(value.tags)&&value.tags.length===3&&value.tags.every(n=>[1,10,20,30].includes(n))&&typeof value.restrict==='boolean')
      return {id,tags:[...value.tags],restrict:value.restrict}
    case 'nat': {
      const rows=value.forwards
      check(Array.isArray(rows)&&rows.length<=8)
      const seen=new Set()
      return {id,forwards:rows.map(r=>{
        check(port(r?.port)&&port(r.target)&&address(r.ip)!==null)
        if(seen.has(r.port)) throw Error('Each public TCP port can be forwarded only once.')
        seen.add(r.port)
        return {port:r.port,ip:r.ip,target:r.target}
      })}
    }
    case 'flood':
      check(typeof value.cookies==='boolean'&&Number.isInteger(value.limit)&&value.limit>=0&&value.limit<=100)
      return {id,cookies:value.cookies,limit:value.limit}
    case 'breach':
      check([10,20,30,999].includes(value.vlan))
      return {id,vlan:value.vlan}
    default:return {id}
  }
}

// Only the controls exposed by the puzzle and the diagram positions are portable.
export function restoreMission(net,value) {
  const config=settings(value)
  const base=buildMission(config.id)
  check(net.scenario==='normal'&&net.nodes.length===base.nodes.length&&JSON.stringify(net.links)===JSON.stringify(base.links))
  for(const [i,node] of net.nodes.entries()) {
    const original=base.nodes[i]
    check(node.id===original.id&&node.type===original.type&&node.name===original.name)
    if(config.id==='subnet'&&i>=5) check([original.address,ipOf(original)+'/26'].includes(node.address))
    else check(node.address===original.address)
    if(mission(config.id).number<=3) check(!node.rules.length)
  }
  net.mission=config
}
