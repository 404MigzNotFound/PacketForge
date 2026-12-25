import test from 'node:test'
import assert from 'node:assert/strict'
import {verdict,allowAll} from '../core/acl.js'

const request={protocol:'TCP',srcIP:'10.1.2.3',port:443}
const deny={action:'DROP',protocol:'TCP',source:'10.1.0.0/16',port:'443'}

test('ordering takes precedence over specificity',()=>{
  assert.deepEqual(verdict([allowAll,deny],request),{action:'ALLOW',rule:1})
  assert.deepEqual(verdict([deny,allowAll],request),{action:'DROP',rule:1})
  assert.deepEqual(verdict([],request),{action:'ALLOW',rule:0})
})

test('all non-wildcard predicates must match',()=>{
  for(const change of [{port:80},{protocol:'HTTP'},{srcIP:'10.11.1.1'}])
    assert.equal(verdict([deny],{...request,...change}).action,'ALLOW')
  const echo={...request,protocol:'ICMP',port:null}
  assert.equal(verdict([{...deny,protocol:'ANY',port:'*'}],echo).action,'DROP')
})
