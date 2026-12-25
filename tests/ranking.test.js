import test from 'node:test'
import assert from 'node:assert/strict'
import {rank,award,result} from '../core/ranking.js'

test('ranks and points distinguish misses from false positives',()=>{
  assert.deepEqual([0,299,300,899,900,1799,1800,2999,3000].map(rank),['D','D','C','C','B','B','A','A','S'])
  assert.equal(award({action:'DROP',malicious:false}),-20)
  assert.equal(award({action:'DROP',malicious:true}),15)
  assert.equal(award({action:'ALLOW',malicious:false}),6)
  assert.equal(award({action:'ALLOW',malicious:true}),-25)
})

test('both defense thresholds and health are required',()=>{
  const baseline={hp:10,attacks:10,prevented:8,offered:100,valid:80,score:350}
  assert.ok(result(baseline).passed)
  for(const change of [{hp:0},{valid:79},{prevented:7},{attacks:0}]) assert.equal(result({...baseline,...change}).passed,false)
})
