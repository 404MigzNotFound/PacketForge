import {starter} from './core/starter.js'
import {workspace,save} from './core/storage.js'
import {decode} from './core/topology.js'
import {Simulation} from './core/simulation.js'
import {Sound} from './engine/sound.js'
import {Board} from './engine/board.js'
import {decorate} from './ui/icons.js'
import {$,panel,notify} from './ui/modal.js'
import {installTools} from './ui/patch.js'
import {properties} from './ui/properties.js'
import {firewall} from './ui/firewall.js'
import {sharing} from './ui/sharing.js'
import {directory,library} from './ui/library.js'
import {finish} from './ui/campaign.js'
import {inspect} from './ui/inspector.js'
import {readings} from './ui/readings.js'
import {packetLog} from './ui/log.js'
import {guide} from './ui/guide.js'
import {transport} from './ui/transport.js'

decorate()
const sound=new Sound()
let shared=false
function initial() {
  if(location.hash) {
    try {
      const net=decode(location.hash)
      shared=true
      return net
    } catch { notify('Invalid topology link. Opening your local workspace.') }
  }
  return workspace() || starter()
}
const sim=new Simulation(initial(),{
  drop:()=>sound.play('drop'),
  alert:()=>sound.play('alert'),
  end:outcome=>{controls.update();finish(app,outcome)}
})
const board=new Board($('board'),sim)
const app={
  sim,board,sound,speed:1,
  save() {
    if(shared) return
    if(!save('workspace',sim.net)) notify('Local storage unavailable. Export your work before leaving.')
  },
  changed() {
    board.dirty=true
    board.hover=board.selected=null
    sim.rewire()
    app.save()
  },
  restart() {
    sim.reset(sim.net)
    log.reset();controls.update()
    board.dirty=true
    board.selected=null
    app.tool('select')
    readings(sim)
  },
  replace(net) {
    shared=false
    if(location.hash) history.replaceState(null,'',location.pathname+location.search)
    sim.net=net
    app.restart();board.fit();app.save()
  },
  firewall:node=>firewall(app,node),
  inspect:p=>inspect(app,p),
  properties:n=>properties(app,n)
}
const log=packetLog(app)
const controls=transport(app)
installTools(app)
$('topology').onclick=()=>directory(app)
$('add').onclick=()=>library(app)
$('help').onclick=guide
$('firewall').onclick=()=>app.firewall()
$('share').onclick=()=>sharing(app)
window.addEventListener('hashchange',()=>{
  try {
    const net=location.hash?decode(location.hash):workspace()
    shared=!!location.hash
    panel.close();sim.net=net;app.restart();board.fit()
    if(shared) notify('Shared topology opened. Export changes to keep a copy.')
  } catch {notify('Invalid topology link.')}
})
if(shared) notify('Shared topology opened. Export changes to keep a copy.')

let previous=performance.now(),sampled=-Infinity
document.addEventListener('visibilitychange',()=>{previous=performance.now()})
function frame(now) {
  sim.tick(Math.max(0,now-previous)*app.speed/1000)
  previous=now
  board.draw()
  if(now-sampled>=120) {
    readings(sim);controls.countdown();log.refresh()
    sampled=now
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
