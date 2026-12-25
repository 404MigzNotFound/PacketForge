import test from 'node:test'
import assert from 'node:assert/strict'
import {validate,decode} from '../core/topology.js'
import {starter} from '../core/starter.js'

test('reject malformed imports before replacing the workspace',()=>{
  for (const mutate of [
    n=>n.version=0,n=>n.scenario='constructor',n=>n.nodes[0].name='<input>',
    n=>n.nodes[0].id=2,n=>n.nodes[0].type='__proto__',n=>n.nodes[0].address='10.0.0.1/32',
    n=>n.nodes[1].x=Infinity,n=>n.nodes[1].y=20000,n=>n.links[0].a=42,
    n=>n.links[0].kind='wifi',n=>n.nodes[2].rules[1].source='192.0.2.0/33',
    n=>n.nodes[0].rules=n.nodes[2].rules,n=>n.links.push(n.links[0])
  ]) {
    const net=starter()
    mutate(net)
    assert.throws(()=>validate(net))
  }
  for(const data of ['#topology=%%%','x'.repeat(1500001),'{}','null']) assert.throws(()=>decode(data))
})
