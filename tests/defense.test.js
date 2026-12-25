import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation} from '../core/simulation.js'
import {starter} from '../core/starter.js'

const policies={
  flood:['TCP','198.51.100.0/24','443'],
  scan:['TCP','192.0.2.86/32','*'],
  injection:['SQLi','0.0.0.0/0','*'],
  spoof:['ARP','10.0.0.250/32','*']
}
for (const [scenario,[protocol,source,port]] of Object.entries(policies)) {
  test(scenario+' can be defended while keeping services open',()=>{
    const net=starter()
    net.scenario=scenario
    net.nodes[2].rules.push({action:'DROP',protocol,source,port})
    let endCount=0
    const sim=new Simulation(net,{end:()=>endCount++},()=>.42)
    for(let i=0;i<160;i++) sim.tick(.5)
    assert.equal(sim.prevented,sim.attacks)
    assert.equal(sim.valid,sim.offered)
    assert.equal(sim.hp,100)
    assert.ok(sim.ended.passed)
    assert.equal(endCount,1)
    assert.equal(sim.active.length,0)
  })
}
