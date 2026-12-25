import {planPorts} from './ports.js'
import {ipOf} from './ipv4.js'

export const devices = {
  gateway: {name:'Internet Gateway', ip:'203.0.113.1/24'},
  router: {name:'Router', ip:'10.0.0.1/24'},
  firewall: {name:'Firewall', ip:'10.0.0.2/24'},
  switch: {name:'L2 Switch', ip:'10.0.0.3/24'},
  dns: {name:'DNS Server', ip:'10.0.0.53/24', endpoint:true},
  web: {name:'Web Server', ip:'10.0.0.10/24', endpoint:true},
  db: {name:'Database', ip:'10.0.0.20/24', endpoint:true}
}
export const ports = {copper:'RJ45', fiber:'Fiber'}
export const limits = {nodes:42, links:100, rules:64}

export function insertNode(net,type,x,y) {
  const {nodes} = net
  if (nodes.length >= limits.nodes) throw Error('The topology supports up to 42 devices.')
  const def = devices[type]
  const used = new Set(nodes.map(ipOf))
  let address = def.ip, host = 30, id = 1
  while (used.has(address.split('/')[0])) address = '10.0.0.' + host++ + '/24'
  while (nodes.some(n => n.id === id)) id++
  const index = nodes.filter(n => n.type === type).length
  const name = def.name + (index ? ' ' + (index+1) : '')
  const node = {id,type,x,y,name,address,rules:[]}
  nodes.push(node)
  return node
}

export function removeNode(net,id) {
  net.links = net.links.filter(l => l.a !== id && l.b !== id)
  net.nodes = net.nodes.filter(n => n.id !== id)
}

export function connect(net,a,b,kind,aPort,bPort) {
  if (a === b) throw Error('Choose a different device.')
  if (![a,b].every(id => net.nodes.some(n => n.id === id)) || typeof kind !== 'string' || !Object.hasOwn(ports, kind)) throw Error('Invalid cable endpoint or type.')
  if (net.links.length >= limits.links) throw Error('The topology supports up to 100 cables.')
  if (net.links.some(l => l.a === a && l.b === b || l.a === b && l.b === a)) throw Error('These devices are already connected.')
  const link={a,b,kind}
  if(aPort!==undefined||bPort!==undefined) Object.assign(link,{aPort,bPort})
  planPorts({...net,links:[...net.links,link]})
  net.links.push(link)
  return link
}
