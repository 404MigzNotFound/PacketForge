import {validate} from './topology.js'
import {starter} from './starter.js'

export const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem('packetforge.'+key)) ?? fallback }
  catch { return fallback }
}

export function save(key,value) {
  try {
    localStorage.setItem('packetforge.'+key,JSON.stringify(value))
    return true
  } catch { return false }
}

export function workspace() {
  try { return validate(read('workspace', null)) }
  catch { return starter() }
}

export function record(id,outcome) {
  const records=read('records',{})
  if (!outcome.passed) return false
  const previous=Number(records?.[id]) || 0
  const best=Math.max(previous, outcome.score)
  return save('records',{...records,[id]:best})
}
