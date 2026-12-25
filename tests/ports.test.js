import test from 'node:test'
import assert from 'node:assert/strict'
import {starter} from '../core/starter.js'
import {connect,insertNode} from '../core/devices.js'
import {decode,encode} from '../core/topology.js'
import {planPorts,repatch,portCount,vlanAt} from '../core/ports.js'
import {Simulation} from '../core/simulation.js'
import {packet} from '../core/packets.js'
import {buildMission} from '../scenarios/missions.js'
import {jack,pickPort,cable,allocatePorts} from '../engine/cables.js'

const empty=()=>new Simulation({...starter(),scenario:'injection'})
function deliver(sim,port=443) {
  const path=sim.paths.find(path=>path.at(-1).type==='web')
  const p=packet(path,++sim.serial,null,()=>.5)
  Object.assign(p,{port,protocol:'TCP'})
  for(let i=0;i<path.length*50;i++) if(!sim.move(p,1/60)) return p
  assert.fail('packet failed to reach a verdict')
}

test('physical sockets have unique hit targets on every model at all zoom levels',()=>{
  const net=starter()
  for(const node of net.nodes) for(let n=1;n<=portCount(node);n++) {
    const {x,y}=jack(node,n)
    for(const scale of [.22,.5,1,2,3]) assert.equal(pickPort(node,x,y,scale),n)
  }
  for(const vertical of [false,true]) {
    const poses=new Map(net.nodes.map(n=>[n.id,vertical?{x:n.y,y:n.x}:n]))
    const ports=allocatePorts(net,poses)
    for(const [link,ends] of ports) {
      const start=poses.get(link.a),end=poses.get(link.b)
      const wire=cable(start,end,vertical,ends)
      for(const [i,base] of [start,end].entries()) {
        const p=wire.at(i)
        assert.ok(Math.hypot(p.x-base.x-ends[i].x,p.y-base.y-ends[i].y)<1e-6)
      }
    }
  }
})

test('unassigned v1 links adopt stable jacks and a repatch persists across moves, saves and shares',()=>{
  const sim=empty(),net=sim.net
  const web=net.links.find(l=>l.b===6)
  assert.equal(web.aPort,23)
  repatch(net,web,'fiber',26,2)
  net.nodes[3].vlans={26:0,12:4094}
  net.nodes[5].x=-990
  net.links.reverse()
  sim.rewire()
  const copy=decode(encode(net))
  assert.deepEqual(copy,net)
  assert.deepEqual(planPorts(copy).get(copy.links.find(l=>l.b===6)),[26,2])
  assert.equal(sim.io.get(4,23).link,undefined)
  assert.equal(sim.io.get(6,2).peerPort,26)
  assert.equal(sim.io.get(4,26).peerId,6)
  assert.equal(sim.io.get(4,26).kind,'fiber')
})

test('incompatible media, occupied sockets, invalid VLANs and overcapacity cannot change wiring',()=>{
  const {net}=empty()
  const before=structuredClone(net)
  const web=net.links.find(l=>l.b===6)
  for(const args of [['fiber',6,1],['copper',25,1],['copper',1,2],['copper',2,1],['fiber',26,7],['copper',3],['fiber']]) {
    assert.throws(()=>repatch(net,web,...args))
  }
  for(const args of [['fiber',25,1],['copper',23,2],['copper',6,0],['fiber',27,2],['fiber',25]]) {
    assert.throws(()=>connect(net,4,2,...args))
  }
  assert.deepEqual(net,before)
  for(const vlans of [{0:10},{1:-1},{3:4095},{27:30},{5:1.5},{'01':5},{2:'20'},[],null]) {
    const bad=structuredClone(net)
    bad.nodes[3].vlans=vlans
    assert.throws(()=>decode(JSON.stringify(bad)))
  }
  const bad=structuredClone(net)
  bad.links[4].aPort=1
  assert.throws(()=>decode(JSON.stringify(bad)))
  connect(net,4,2,'fiber',25,2)
  assert.throws(()=>connect(net,2,7,'copper'),/No free/)
})

test('port counters follow the packet through each hop and stop at an ACL drop',()=>{
  const sim=empty()
  const p=deliver(sim,23)
  assert.equal(p.action,'DROP')
  assert.deepEqual(p.ports,[{from:3,to:1},{from:3,to:1}])
  assert.equal(sim.io.get(1,3).tx,1)
  assert.equal(sim.io.get(2,1).rx,1)
  assert.equal(sim.io.get(2,3).tx,1)
  assert.equal(sim.io.get(3,1).rx,1)
  assert.equal(sim.io.get(3,1).drops,1)
  assert.equal(sim.io.get(3,3).tx,0)
  assert.equal(sim.io.get(4,2).rx,0)
  assert.equal(sim.io.get(6,1).rx,0)
  assert.equal(sim.io.get(2,3).recent[0].packet,p)
  assert.equal(sim.io.get(2,3).recent[0].port,23)
  assert.equal(deliver(sim).action,'ALLOW')
  assert.equal(sim.io.get(4,2).rx,1)
  assert.equal(sim.io.get(4,23).tx,1)
  assert.equal(sim.io.get(6,1).rx,1)
  sim.rewire()
  assert.equal(sim.io.get(6,1).rx,1)
  repatch(sim.net,sim.net.links.find(l=>l.b===6),'copper',10,1)
  sim.rewire()
  assert.equal(sim.io.get(6,1).rx,0)
  assert.equal(sim.io.get(4,23).tx,0)
  assert.equal(sim.io.get(3,1).rx,2)
})

test('live access VLAN edits filter the next arrival without restarting the simulation',()=>{
  const sim=empty()
  sim.net.nodes[3].vlans={2:10,23:20}
  const p=deliver(sim)
  assert.equal(p.action,'DROP')
  assert.match(p.reason,/VLAN mismatch/)
  assert.equal(sim.io.get(4,2).drops,1)
  assert.equal(sim.io.get(4,23).tx,0)
  sim.net.nodes[3].vlans[23]=10
  assert.equal(deliver(sim).action,'ALLOW')
  assert.equal(sim.io.get(4,2).rx,2)
  assert.equal(sim.io.get(4,23).tx,1)
  assert.equal(sim.io.get(6,1).rx,1)
})

test('a tagged fiber trunk preserves the access VLAN across switches',()=>{
  const sim=empty(),net=sim.net
  net.links=net.links.filter(l=>l.b!==6)
  const next=insertNode(net,'switch',200,130)
  connect(net,4,next.id,'fiber',25,26)
  connect(net,next.id,6,'copper',8,1)
  net.nodes[3].vlans={2:30,25:0}
  next.vlans={26:0,8:20}
  sim.rewire()
  assert.equal(deliver(sim).action,'DROP')
  assert.equal(sim.io.get(next.id,26).drops,1)
  next.vlans[8]=30
  const p=deliver(sim)
  assert.equal(p.action,'ALLOW')
  assert.equal(p.vlan,30)
  assert.equal(p.tag,undefined)
  assert.equal(sim.io.get(4,25).tx,2)
  assert.equal(sim.io.get(next.id,8).tx,1)
})

test('mission ports follow the actual Staff, Guest, Servers and quarantine links in both directions',()=>{
  for(const id of ['vlan','breach']) {
    const net=buildMission(id)
    if(id==='vlan') Object.assign(net.mission,{tags:[10,20,30],restrict:true})
    else net.mission.vlan=999
    const before=structuredClone(net)
    const sim=new Simulation(net)
    for(const n of [1,2,3]) assert.equal(sim.io.get(4,n).peerId,n+4)
    assert.equal(vlanAt(net,net.nodes[3],3),id==='vlan'?30:999)
    for(let i=0;i<7;i++) sim.tick(.5)
    const input=sim.io.get(4,id==='vlan'?2:3)
    assert.ok(input.rx>0)
    assert.equal(input.drops,input.rx)
    if(id==='vlan') assert.ok(sim.io.get(4,3).tx>0)
    assert.throws(()=>repatch(net,net.links[0],'fiber',1,2))
    assert.deepEqual(decode(encode(net)),before)
  }
})
