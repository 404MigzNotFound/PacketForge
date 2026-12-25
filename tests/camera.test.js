import test from 'node:test'
import assert from 'node:assert/strict'
import {Camera,distance} from '../engine/camera.js'
import {starter} from '../core/starter.js'

const views=[[302,465],[373,498],[768,540],[1052,474],[1554,555]]
for (const [width,height] of views) {
  test('fit and zoom preserve node coordinates at '+width+'×'+height,()=>{
    const camera=new Camera(), {nodes}=starter()
    camera.fit(nodes,width,height)
    assert.equal(camera.vertical,width<680)
    for(const node of nodes) {
      const p=camera.screen(node)
      assert.ok(p.x>35 && p.x<width-35 && p.y>35 && p.y<height-35)
      assert.ok(distance(camera.world(p),node)<1e-8)
    }
    const anchor={x:width*.32,y:height*.81}
    const origin=camera.world(anchor)
    for (const factor of [1.3,.2,1,100,.001]) {
      camera.zoom(factor,anchor)
      assert.ok(distance(camera.world(anchor),origin)<1e-8)
    }
  })
}
