import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation} from '../core/simulation.js'
import {starter} from '../core/starter.js'
import {allowAll} from '../core/acl.js'

test('in-flight packets are evaluated when they reach the firewall',()=>{
  const net=starter()
  net.scenario='injection'
  const sim=new Simulation(net,{},()=>.2)
  sim.tick(.3)
  const first=sim.active[0]
  assert.equal(first.matches.length,0)
  net.nodes[2].rules.unshift({...allowAll,action:'DROP'})
  sim.tick(.5);sim.tick(.5)
  assert.equal(first.action,'DROP')
  assert.equal(first.matches[0].rule,1)
  assert.equal(first.hop,2)
  net.nodes[2].rules.shift()
  for(let i=0;i<8;i++) sim.tick(.5)
  assert.ok(sim.metrics.allowed>0)
  assert.equal(first.action,'DROP')
})
