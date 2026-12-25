import test from 'node:test'
import assert from 'node:assert/strict'
import {removeNode,connect} from '../core/devices.js'
import {starter} from '../core/starter.js'

test('links are unique, undirected and require two real endpoints',()=>{
  const net=starter()
  for(const [a,b,kind] of [[1,1,'fiber'],[2,1,'fiber'],[1,4,'bad'],[1,999,'copper']])
    assert.throws(()=>connect(net,a,b,kind))
  connect(net,1,3,'fiber')
  assert.equal(net.links.length,7)
  removeNode(net,3)
  assert.equal(net.links.length,4)
  assert.ok(net.links.every(l=>l.a!==3 && l.b!==3))
})
