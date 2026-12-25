import {planPorts,readVlans} from './ports.js'
import {records,restoreMission} from '../scenarios/missions.js'
import {devices,connect,limits} from './devices.js'
import {readRule} from './acl.js'
import {cidr} from './ipv4.js'
import {scenarios} from '../scenarios/index.js'

export function nodeName(name) {
  if (typeof name !== 'string' || !name.trim() || name.length>28 || /[\x00-\x1f<>]/.test(name)) throw Error('Choose a device name of 1–28 plain characters.')
  return name.trim()
}
export function position(v) {
  if (!Number.isFinite(v) || Math.abs(v)>10000) throw Error('Keep devices within the workspace.')
  return Math.round(v)
}
export function validate(data) {
  const fail = () => { throw Error('Invalid PacketForge topology. Check the devices, links and scenario.') }
  if (data?.version !== 1 || !Object.hasOwn(scenarios,data.scenario) || typeof data.scenario !== 'string'
    || !Array.isArray(data.nodes) || data.nodes.length > limits.nodes || !Array.isArray(data.links) || data.links.length > limits.links) fail()
  const ids = new Set(), ips = new Set()
  const net = {version:1, scenario:data.scenario, nodes:[],links:[]}
  for (const {id,type,x,y,name,address,rules=[],vlans} of data.nodes) {
    const info = cidr(address)
    if (!info || typeof type !== 'string' || !Object.hasOwn(devices,type) || !Number.isSafeInteger(id) || id<1
      || ids.has(id) || ips.has(info.ip) || !Array.isArray(rules) || rules.length>limits.rules || (type!=='firewall' && rules.length)) fail()
    ids.add(id)
    ips.add(info.ip)
    const node={id,type,x:position(x),y:position(y),name:nodeName(name),address,rules:rules.map(readRule)}
    if(vlans!==undefined) {
      if(data.mission!==undefined) fail()
      node.vlans=readVlans(node,vlans)
    }
    net.nodes.push(node)
  }
  for (const {a,b,kind,aPort,bPort} of data.links) connect(net,a,b,kind,aPort,bPort)
  if(data.mission!==undefined) restoreMission(net,data.mission)
  if(data.progress!==undefined) net.progress=records(data.progress)
  planPorts(net)
  return net
}

export function decode(text) {
  if (typeof text !== 'string' || text.length > 1500000) throw Error('Invalid or oversized topology.')
  let value = text.trim()
  if (!value.startsWith('{')) {
    const hash = value.indexOf('#')
    if (hash !== -1) value = value.slice(hash+1)
    value = decodeURIComponent(value.replace(/^topology=/,''))
  }
  return validate(JSON.parse(value))
}

export const encode = net => '#topology=' + encodeURIComponent(JSON.stringify(validate(net)))
