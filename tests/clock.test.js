import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation} from '../core/simulation.js'
import {starter} from '../core/starter.js'

test('pausing freezes physics, scores and telemetry',()=>{
  const sim=new Simulation(starter())
  const before=JSON.stringify(sim)
  sim.running=false
  for(let i=0;i<100;i++) sim.tick(.25)
  sim.running=true
  assert.equal(JSON.stringify(sim),before)
  sim.tick(.5)
  assert.ok(sim.time>0)
})

test('long runs keep packet and chart history bounded',()=>{
  const sim=new Simulation(starter(),{},()=>.1)
  for(let i=0;i<400;i++) sim.tick(.5)
  assert.equal(sim.log.length,350)
  assert.equal(sim.metrics.throughput.length,72)
  assert.ok(sim.active.length<32)
  sim.reset({...starter(),scenario:'scan'})
  assert.equal(sim.log.length,0)
  assert.equal(sim.score,0)
  assert.equal(sim.time,0)
})
