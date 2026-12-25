import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation} from '../core/simulation.js'
import {PacketHistory,tracePackets} from '../core/packet-replay.js'
import {buildMission,missions} from '../scenarios/missions.js'

const history=id=>new PacketHistory(new Simulation(buildMission(id)).puzzle)
test('replays never consume live packets, HP, progress or time',()=>{
  for(const {id} of missions) {
    const sim=new Simulation(buildMission(id))
    sim.tick(.4)
    const before=JSON.stringify(sim)
    const journal=new PacketHistory(sim.puzzle)
    assert.deepEqual(journal.traces,tracePackets(sim.net))
    assert.equal(JSON.stringify(sim),before)
    assert.ok(Object.keys(journal.traces).length>=2)
  }
})

test('server mask changes the failure mode before the return gateway fixes delivery',()=>{
  const h=history('subnet')
  const device={masks:['/26','/24'],gateways:['10.0.1.65','10.0.1.126']}
  h.project({device})
  assert.equal(h.entries.length,0)
  assert.equal(h.preview.length,2)
  const [mask,gw]=h.preview
  assert.match(mask.before.detail,/ARP/)
  assert.match(mask.after.detail,/Unreachable/)
  assert.equal(mask.after.hop,0)
  assert.equal(gw.before.outcome,'Lost')
  assert.equal(gw.after.outcome,'Delivered')
  assert.equal(gw.after.route[0].type,'web')
  assert.equal(gw.after.route[gw.after.hop].type,'gateway')
  assert.equal(h.puzzle.net.nodes[5].address,'10.0.1.74/24')
  h.puzzle.net.nodes[5].address='10.0.1.74/26'
  h.puzzle.config.gateways[0]='10.0.1.65'
  h.record()
  assert.deepEqual(h.entries,[mask,gw])
  h.record()
  assert.equal(h.entries.length,2)
  h.project({device:{...device,gateways:['10.0.1.','10.0.1.126']}})
  assert.equal(h.preview.length,0)
})

test('switch permissions and port tags make distinct packet decisions',()=>{
  const h=history('vlan')
  Object.assign(h.puzzle.config,{tags:[10,20,30],restrict:true})
  h.record()
  assert.equal(h.entries.length,6)
  const guest=h.entries.find(item=>item.title==='Inter-VLAN policy'&&item.after.key==='guest')
  assert.equal(guest.before.outcome,'Leaked')
  assert.equal(guest.after.outcome,'Blocked')
  assert.equal(guest.after.hop,1)
  assert.equal(h.traces.staff.outcome,'Delivered')
})

test('NAT replays the same public request and independently shows the SSH mapping removal',()=>{
  const h=history('nat')
  h.puzzle.config.forwards=[{port:443,ip:'10.0.0.10',target:8443}]
  h.record()
  const [web,ssh]=h.entries
  assert.equal(web.before.original,web.after.original)
  assert.equal(web.before.stop,'Edge Router')
  assert.equal(web.after.port,8443)
  assert.equal(web.after.outcome,'Delivered')
  assert.equal(ssh.after.outcome,'Blocked')
})

test('ACL changes follow the actual first matching rule, including collateral loss',()=>{
  const h=history('trust'),rules=h.puzzle.rules
  rules.shift()
  h.record()
  assert.equal(h.traces.telnet.outcome,'Blocked')
  assert.equal(h.traces.spoof.outcome,'Leaked')
  rules.unshift(...rules.splice(2,1))
  h.record()
  assert.equal(h.traces.spoof.outcome,'Blocked')
  assert.match(h.traces.spoof.detail,/Rule 1/)
  assert.equal(h.traces.https.outcome,'Delivered')
  rules.unshift(rules.pop())
  h.record()
  assert.equal(h.traces.https.outcome,'Lost')
})

test('SYN and bot replays distinguish a strict cap from a working one',()=>{
  const h=history('flood')
  h.puzzle.config.cookies=true
  h.puzzle.config.limit=2
  h.record()
  assert.match(h.traces.syn.detail,/SYN cookie/)
  assert.equal(h.traces.client.outcome,'Lost')
  h.puzzle.config.limit=5
  h.record()
  assert.equal(h.traces.client.outcome,'Delivered')
  assert.equal(h.traces.burst.outcome,'Blocked')
  const rule={action:'DROP',protocol:'ANY',source:'198.51.100.0/24',port:'*'}
  h.project({rule,edit:-1,touched:true})
  assert.equal(h.preview[0].after.outcome,'Blocked')
  assert.equal(h.traces.bot.outcome,'Leaked')
  assert.equal(h.puzzle.rules.length,0)
})

test('breach review retains containment, threat filtering and service restoration',()=>{
  const h=history('breach')
  h.puzzle.config.vlan=999
  h.record()
  assert.equal(h.traces.host.outcome,'Blocked')
  h.puzzle.rules.shift()
  h.record()
  assert.equal(h.traces.scan443.outcome,'Blocked')
  assert.equal(h.traces.injection.outcome,'Blocked')
  assert.equal(h.traces.https.outcome,'Lost')
  h.puzzle.rules[3].port='443'
  h.record()
  assert.equal(h.traces.https.outcome,'Delivered')
  assert.equal(h.entries.at(-1).before.outcome,'Lost')
  assert.equal(h.entries[0].after.key,'host')
})
