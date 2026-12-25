import test from 'node:test'
import assert from 'node:assert/strict'
import {includes,cidr} from '../core/ipv4.js'

test('non-aligned addresses map to the containing network',()=>{
  const range='198.51.100.131/26'
  assert.equal(cidr(range).end, cidr('198.51.100.191/32').network)
  for(const i of [128,129,131,191]) assert.ok(includes(range,'198.51.100.'+i))
  for(const i of [0,127,192,255]) assert.ok(!includes(range,'198.51.100.'+i))
})

test('all prefix widths include their source without signed bit overflow',()=>{
  for(let width=0;width<=32;width++) {
    const range='222.1.0.9/'+width, {network,end}=cidr(range)
    assert.equal(end-network+1,2**(32-width))
    assert.ok(includes(range,'222.1.0.9'))
  }
  assert.ok(!includes('222.1.0.9/32','222.1.0.8'))
  assert.ok(includes('0.0.0.0/0','255.255.255.255'))
})
