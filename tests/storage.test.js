import test from 'node:test'
import assert from 'node:assert/strict'
import {workspace,record,read,save} from '../core/storage.js'
import {starter} from '../core/starter.js'

function storage(t,impl) {
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{value:impl,configurable:true})
  t.after(()=>{
    if(original) Object.defineProperty(globalThis,'localStorage',original)
    else delete globalThis.localStorage
  })
}

test('only the best completed campaign result is kept per scenario',t=>{
  const data=new Map()
  storage(t,{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)})
  for(const score of [300,600,500]) record('scan',{passed:true,score})
  record('flood',{passed:false,score:900})
  record('spoof',{passed:true,score:450})
  assert.deepEqual(read('records',{}),{scan:600,spoof:450})
  const net=starter()
  net.nodes[0].x=150
  assert.ok(save('workspace',net))
  assert.deepEqual(workspace(),net)
  data.set('packetforge.workspace','broken')
  assert.deepEqual(workspace(),starter())
})

test('blocked or full local storage leaves a usable sandbox',t=>{
  const unavailable=()=>{throw Error('storage not available')}
  storage(t,{getItem:unavailable,setItem:unavailable})
  assert.equal(save('workspace',starter()),false)
  assert.deepEqual(workspace(),starter())
  assert.equal(record('scan',{passed:true,score:900}),false)
})
