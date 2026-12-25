import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Simulation} from '../core/simulation.js'
import {buildMission,missions,recordFor,settings} from '../scenarios/missions.js'
import {encode,decode} from '../core/topology.js'
import {starter} from '../core/starter.js'
import {any} from '../core/acl.js'

const run=(sim,seconds=10)=>{
  for(let i=0;i<seconds*2&&sim.running;i++) sim.tick(.5)
}
const start=id=>new Simulation(buildMission(id))
const deny={action:'DROP',source:any,protocol:'ANY',port:'*'}
const bots={...deny,source:'198.51.100.0/24'}
function edit(sim,fn) {
  fn(sim.net.mission,sim.net.nodes[2].rules,sim.net.nodes)
  sim.puzzle.changed()
}
const solutions={
  subnet(c,r,n) {
    c.gateways=['10.0.1.65','10.0.1.65']
    for(const node of n.slice(5)) node.address=node.address.replace('/24','/26')
  },
  vlan(c) {c.tags=[10,20,30];c.restrict=true},
  nat(c) {c.forwards=[{port:443,ip:'10.0.0.10',target:8443}]},
  trust(c,r) {r.shift();r.unshift(...r.splice(2,1))},
  flood(c,r) {c.cookies=true;c.limit=5;r.push(bots)},
  breach(c,r) {c.vlan=999;r.shift();r[3].port='443'}
}
for(const m of missions) {
  test(m.id+' starts broken, verifies fresh traffic and round trips the working configuration',()=>{
    const sim=start(m.id)
    assert.deepEqual(decode(encode(sim.net)),sim.net)
    assert.equal(sim.log.length,0)
    run(sim,8)
    assert.ok(sim.metrics.allowed+sim.metrics.blocked>0)
    assert.equal(sim.ended,null)
    edit(sim,solutions[m.id])
    assert.equal(sim.puzzle.goals.every(g=>g.pass),false)
    run(sim,15)
    assert.equal(sim.ended.passed,true)
    assert.equal(sim.ended.medal,'Gold')
    assert.equal(sim.puzzle.goals.length,m.labels.length)
    const net=sim.net
    net.progress={[m.id]:recordFor(m.id,sim.ended.ms)}
    assert.deepEqual(decode(encode(net)),net)
    assert.deepEqual(decode(JSON.stringify(net)),net)
    sim.reset(buildMission(m.id))
    assert.equal(sim.hp,100)
    assert.equal(sim.time,0)
    assert.equal(sim.ended,null)
    assert.equal(sim.puzzle.stage,0)
  })
}
test('a fixed prefix still needs the correct return gateway on each server',()=>{
  const sim=start('subnet')
  edit(sim,(c,r,n)=>{solutions.subnet(c,r,n);c.gateways[1]='10.0.1.1'})
  run(sim)
  assert.equal(sim.ended,null)
  assert.ok(sim.log.some(p=>p.action==='DROP'&&p.reason.includes('gateway')))
  assert.deepEqual(sim.puzzle.goals.map(g=>g.pass),[true,false])
})
test('port labels alone cannot stop Guest traffic',()=>{
  const sim=start('vlan')
  edit(sim,c=>{c.tags=[10,20,30]})
  run(sim)
  assert.equal(sim.ended,null)
  assert.ok(sim.log.some(p=>p.key==='lateral'&&p.action==='ALLOW'))
})
test('static PAT retains the original endpoint and rejects private SSH aliases',()=>{
  const sim=start('nat')
  edit(sim,c=>{solutions.nat(c);c.forwards.push({ip:'10.0.0.10',port:2022,target:22})})
  run(sim)
  assert.equal(sim.ended,null)
  const p=sim.log.find(p=>p.key==='https')
  assert.equal(p.original,'203.0.113.1:443')
  assert.equal(p.port,8443)
  assert.equal(p.dstIP,'10.0.0.10')
  assert.throws(()=>settings({id:'nat',forwards:[...sim.net.mission.forwards,sim.net.mission.forwards[0]]}))
})
test('a shadowed spoof deny and a blanket deny both fail zero trust',()=>{
  const sim=start('trust')
  edit(sim,(c,r)=>r.shift())
  run(sim)
  assert.equal(sim.ended,null)
  assert.ok(sim.log.some(p=>p.key==='spoof'&&p.action==='ALLOW'))
  edit(sim,(c,r)=>r.splice(0,r.length,deny))
  run(sim)
  assert.equal(sim.ended,null)
  assert.equal(sim.puzzle.goals[0].pass,false)
})
test('SYN controls enforce real per-source arrival rates and exact bot block scope',()=>{
  for(const limit of [0,2,3,8,9]) {
    const sim=start('flood')
    edit(sim,(c,r)=>{solutions.flood(c,r);c.limit=limit})
    run(sim)
    assert.equal(!!sim.ended?.passed,limit===3||limit===8,'threshold '+limit)
  }
  const sim=start('flood')
  edit(sim,(c,r)=>{solutions.flood(c,r);r[0]={...bots,source:'198.51.0.0/16'}})
  run(sim)
  assert.equal(sim.ended,null)
  const failed=start('flood')
  run(failed,100)
  assert.equal(failed.hp,0)
  assert.equal(failed.ended.passed,false)
})
test('breach requires quarantine, a complete scan cycle and fresh goodput after repairs',()=>{
  const sim=start('breach')
  edit(sim,c=>{c.vlan=999})
  run(sim,6)
  assert.equal(sim.puzzle.stage,1)
  edit(sim,(c,r)=>r.shift())
  run(sim,10)
  assert.equal(sim.puzzle.stage,2)
  assert.equal(sim.ended,null)
  assert.equal(sim.puzzle.goals[2].pass,false)
  edit(sim,c=>{c.vlan=10})
  run(sim,5)
  assert.equal(sim.puzzle.stage,0)
  const late=start('breach')
  run(late,85)
  edit(late,solutions.breach)
  run(late,6)
  assert.equal(late.ended.passed,false)
  assert.ok(late.time>=90&&late.time<90.02)
})
test('import validates records, wiring, fixture identities and mission-specific controls',()=>{
  assert.deepEqual(decode(encode(starter())),starter())
  for(const change of [
    n=>n.links.pop(),n=>n.nodes[5].address='10.0.1.14/24',
    n=>n.nodes[2].rules.push(deny),n=>n.scenario='injection',
    n=>n.progress={breach:{ms:91000}},n=>n.mission.gateways[0]='invalid',
    n=>n.mission.id='__proto__'
  ]) {
    const net=buildMission('subnet')
    change(net)
    assert.throws(()=>decode(JSON.stringify(net)))
  }
  assert.equal(recordFor('subnet',25000).medal,'Gold')
  assert.equal(recordFor('subnet',26000).medal,'Silver')
  assert.equal(recordFor('subnet',60000).medal,'Bronze')
  const net=buildMission('vlan')
  net.progress={subnet:{ms:61000,medal:'Gold'}}
  assert.equal(decode(encode(net)).progress.subnet.medal,'Bronze')
})
