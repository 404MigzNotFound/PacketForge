import test from 'node:test'
import assert from 'node:assert/strict'
import {address,cidr} from '../core/ipv4.js'

test('IPv4 parser rejects malformed decimal octets',()=>{
  for(const ip of ['10.0.0','1.2.3.4.5','001.2.3.4','1.-1.255.0','0.0.0.256','1e2.1.1.1',null]) assert.equal(address(ip),null)
  assert.equal(address('255.255.255.255'),4294967295)
  assert.equal(address('0.0.0.0'),0)
})

test('CIDR prefix length must be an integer in range',()=>{
  for(const width of ['','33','-1','01','2.0','24/2']) assert.equal(cidr('192.0.2.0/'+width),null)
})
