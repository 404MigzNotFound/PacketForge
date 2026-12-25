import test from 'node:test'
import assert from 'node:assert/strict'
import {Telemetry} from '../core/telemetry.js'

test('blocked traffic never counts as delivery bandwidth',()=>{
  const m=new Telemetry()
  const p={action:'ALLOW',mbits:3,delay:10}
  m.record(p,0);m.record({...p,delay:20},.3);m.record({...p,action:'DROP'},.4)
  m.sample(.5)
  assert.deepEqual([m.allowed,m.blocked,m.throughput.at(-1),m.latency.at(-1)],[2,1,6,15])
  m.sample(1.1)
  assert.equal(m.throughput.at(-1),3)
  for(let t=2;t<500;t++) m.sample(t)
  assert.equal(m.throughput.length,72)
  assert.equal(m.latency.length,72)
  assert.equal(m.latency.at(-1),0)
  assert.equal(m.window.length,0)
})
