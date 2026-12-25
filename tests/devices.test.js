import test from 'node:test'
import assert from 'node:assert/strict'
import {insertNode,removeNode,limits,devices} from '../core/devices.js'
import {ipOf} from '../core/ipv4.js'

test('device IDs and IPs remain unique after replacement',()=>{
  const net={nodes:[],links:[]}
  for (const type in devices) insertNode(net,type,1,1)
  removeNode(net,3)
  while(net.nodes.length<limits.nodes) insertNode(net,'router',1,1)
  assert.equal(new Set(net.nodes.map(n=>n.id)).size,limits.nodes)
  assert.equal(new Set(net.nodes.map(ipOf)).size,limits.nodes)
  assert.throws(()=>insertNode(net,'switch',0,0))
})
