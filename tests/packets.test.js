import test from 'node:test'
import assert from 'node:assert/strict'
import {packet} from '../core/packets.js'
import {routes} from '../core/routes.js'
import {starter} from '../core/starter.js'
import {address,ipOf,includes} from '../core/ipv4.js'
import {protocols} from '../core/acl.js'

test('normal events expose valid inspectable samples for each endpoint',()=>{
  const seen=new Set()
  for(const path of routes(starter())) {
    for(let i=1;i<=40;i++) {
      const p=packet(path,i,null,()=>.1)
      seen.add(p.protocol)
      assert.equal(p.dstIP,ipOf(path.at(-1)))
      assert.notEqual(address(p.srcIP),null)
      assert.ok(protocols.includes(p.protocol))
      assert.equal(p.port===null,['ARP','ICMP'].includes(p.protocol))
      assert.ok(p.payload.length)
      assert.equal(p.malicious,false)
    }
  }
  assert.deepEqual(seen,new Set(['TCP','UDP','HTTP','ARP','ICMP']))
})

test('gateway prefix bounds the client pool, including /31 and /32',()=>{
  const net=starter()
  const path=routes(net)[0]
  for(const prefix of [0,16,24,26,30,31,32]) {
    path[0].address='192.0.2.129/'+prefix
    for (const u of [0,.2,.5,.99,.9999999]) {
      const {srcIP}=packet(path,1,null,()=>u)
      assert.ok(includes(path[0].address,srcIP))
      if(prefix===32) assert.equal(srcIP,ipOf(path[0]))
    }
  }
})
