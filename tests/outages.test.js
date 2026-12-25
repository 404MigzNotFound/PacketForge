import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation} from '../core/simulation.js'
import {starter} from '../core/starter.js'
import {allowAll} from '../core/acl.js'
import {removeNode} from '../core/devices.js'

test('unprotected servers take damage in every wave',()=>{
  for(const scenario of ['flood','scan','injection','spoof']) {
    const net=starter()
    net.scenario=scenario
    const sim=new Simulation(net)
    for(let i=0;i<160;i++) sim.tick(.5)
    assert.equal(sim.hp,0)
    assert.equal(sim.ended.passed,false)
  }
})

test('dropping everything or disconnecting cannot win a wave',()=>{
  for(const offline of [true,false]) {
    const net=starter()
    net.scenario='scan'
    if (offline) removeNode(net,4)
    else net.nodes[2].rules.unshift({...allowAll,action:'DROP'})
    const sim=new Simulation(net)
    for(let i=0;i<160;i++) sim.tick(.5)
    assert.equal(sim.valid,0)
    assert.equal(sim.ended.passed,false)
  }
})
