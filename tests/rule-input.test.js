import test from 'node:test'
import assert from 'node:assert/strict'
import {allowAll,readRule} from '../core/acl.js'

test('invalid ACL edits cannot change policy',()=>{
  for(const change of [{port:[80]},{port:'0'},{port:'-2'},{port:'65536'},{source:'10.0.0.0/34'},{action:'ACCEPT'},{protocol:'FTP'},{protocol:'ARP',port:'80'}])
    assert.throws(()=>readRule({...allowAll,...change}))
  assert.equal(readRule({...allowAll,port:65535}).port,'65535')
  assert.deepEqual(readRule({...allowAll,extra:'ignored'}),allowAll)
})
