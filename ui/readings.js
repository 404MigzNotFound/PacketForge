import {drawTrace} from '../engine/instruments.js'
import {rank} from '../core/ranking.js'
import {$} from './modal.js'

const number=new Intl.NumberFormat('en-US')
const bar=document.querySelector('.meter')
function write(id,text) {
  const el=$(id)
  if(el.textContent!==String(text)) el.textContent=text
}
export function readings(sim) {
  const hp=Math.ceil(sim.hp),m=sim.metrics
  write('hp',hp)
  bar.setAttribute('aria-valuenow',hp)
  bar.firstElementChild.style.width=hp+'%'
  document.querySelector('.monitor').style.setProperty('--health',hp>60?'#21d29b':hp>30?'#f59e0b':'#ef4444')
  write('throughput',(m.throughput.at(-1)||0).toFixed(1))
  write('latency',Math.round(m.latency.at(-1)||0))
  drawTrace($('rate'),m.throughput,'#24d8aa')
  drawTrace($('delay'),m.latency,'#59acff')
  write('allowed',number.format(m.allowed))
  write('blocked',number.format(m.blocked))
  write('score',number.format(sim.score))
  write('rank','Rank '+rank(sim.score))
  $('no-route').hidden=!!sim.paths.length
}
