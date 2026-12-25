import test from 'node:test'
import assert from 'node:assert/strict'
import {routes} from '../core/routes.js'
import {starter} from '../core/starter.js'
import {connect,removeNode} from '../core/devices.js'

test('the starter serves three endpoints through the firewall',()=>{
  const net=starter()
  assert.deepEqual(routes(net).map(p=>p.map(n=>n.id)),[5,6,7].map(id=>[1,2,3,4,id]))
  connect(net,4,1,'copper')
  assert.deepEqual(routes(net).map(p=>p.length),[3,3,3])
})

test('endpoints cannot relay even in a cycle',()=>{
  const net=starter()
  removeNode(net,4)
  connect(net,3,5,'fiber')
  connect(net,5,6,'copper')
  connect(net,6,7,'copper')
  connect(net,7,5,'fiber')
  assert.deepEqual(routes(net).map(p=>p.at(-1).id),[5])
})
