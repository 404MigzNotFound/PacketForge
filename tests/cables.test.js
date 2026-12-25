import test from 'node:test'
import assert from 'node:assert/strict'
import {cable} from '../engine/cables.js'
import {distance} from '../engine/camera.js'

test('pixel hit tests follow the same path as packet interpolation',()=>{
  for(const vertical of [false,true]) for(const [x,y] of [[0,0],[50,40],[0,240],[240,0],[-300,300],[190,-320]]) {
    const wire=cable({x:0,y:0},{x,y},vertical)
    assert.ok(wire.points.length>=2)
    assert.ok(wire.length>0)
    assert.equal(wire.hit({x:8000,y:1000},8),false)
    let last=wire.at(0)
    for(let step=1;step<=100;step++) {
      const p=wire.at(step/100)
      assert.ok(wire.hit(p,.00001))
      assert.ok(distance(p,last)<=wire.length/100+1e-6)
      assert.ok(Number.isFinite(p.angle))
      last=p
    }
    assert.deepEqual(wire.at(-1),wire.at(0))
    assert.deepEqual(wire.at(2),wire.at(1))
  }
})
