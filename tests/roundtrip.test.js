import test from 'node:test'
import assert from 'node:assert/strict'
import {decode,encode} from '../core/topology.js'
import {starter} from '../core/starter.js'

test('URL and JSON preserve UTF-8 labels, media, order and coordinates',()=>{
  const net=starter()
  net.scenario='flood'
  net.nodes[2].name='安全 #1 • 100% & DMZ'
  net.nodes[2].rules.reverse()
  net.nodes[0].x=-500
  assert.deepEqual(decode(encode(net)),net)
  assert.deepEqual(decode('https://example.org/packetforge/'+encode(net)),net)
  assert.deepEqual(decode(JSON.stringify(net)),net)
  const copy=decode(encode(net))
  copy.nodes[2].rules.pop()
  assert.equal(net.nodes[2].rules.length,3)
})
