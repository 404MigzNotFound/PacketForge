import {portPanel} from './ui/ports.js'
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
import {campaign,finish} from './ui/campaign.js'
import {inspect} from './ui/inspector.js'
import {readings} from './ui/readings.js'
import {packetLog} from './ui/log.js'
import {guide} from './ui/guide.js'
import {createTutorial} from './ui/tutorial.js'
import {packetLab} from './ui/packet-lab.js'
import {transport} from './ui/transport.js'
import {buildMission} from './scenarios/missions.js'
import {finishMission,missionHUD} from './ui/missions.js'
import {createHints} from './ui/hints.js'
import {configure} from './ui/mission-controls.js'

decorate()
const sound=new Sound()
let shared=false,sandbox=null,hash='',linked=null
if(location.hash) {
  try {
    linked=decode(location.hash)
    shared=!linked.mission
    if(shared) hash=location.hash
  } catch { notify('Invalid topology link. Opening your local workspace.') }
}
const sim=new Simulation(shared?linked:workspace()||starter(),{
  drop:()=>sound.play('drop'),
  alert:()=>sound.play('alert'),
  end:outcome=>{
    controls.update()
    if(sim.puzzle) {app.hints.reset();finishMission(app,outcome)}
    else finish(app,outcome)
  }
})
const board=new Board($('board'),sim)
let previous=performance.now(),sampled=-Infinity
function addressBar(value) {
  hash=value
  if(location.hash!==hash) history.replaceState(null,'',location.pathname+location.search+hash)
}
function refresh(fit=false) {
  app.hints.reset()
  app.tutorial.sync()
  previous=performance.now()
  log.reset()
  controls.update()
  board.dirty=true
  app.tool('select')
  if(fit) board.fit()
  readings(sim)
}

const app={
  sim,board,sound,speed:1,practice:false,
  save() {
    if(sim.puzzle) {
      sim.puzzle.changed()
      app.lab.record()
      missionHUD(sim)
      return
    }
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
    if(sim.puzzle) return app.start(sim.mode.id)
    sim.reset(sim.net)
    refresh()
  },
  start(id) {
    const net=buildMission(id)
    if(sim.net.progress) net.progress=sim.net.progress
    app.enter(net,false)
  },
  enter(net,practice,link='') {
    panel.close()
    // Keep the same Simulation instance for the canvas and transport, but
    // retain the entire paused workspace, including packets already in flight.
    if(!sandbox) sandbox={state:{...sim},shared,hash,speed:app.speed}
    app.practice=practice
    app.speed=1
    addressBar(link)
    sim.reset(net)
    sim.running=!practice
    refresh(true)
    notify(practice?'Shared practice · resume to test or restart to earn medals.':'Select Configure or a device to begin. Use ? for a hint.')
  },
  leave() {
    if(!sandbox) return
    panel.close()
    Object.assign(sim,sandbox.state)
    shared=sandbox.shared
    app.speed=sandbox.speed
    app.practice=false
    addressBar(sandbox.hash)
    sandbox=null
    refresh(true)
  },
  replace(net,link='') {
    if(net.mission) return app.enter(net,true,link)
    if(sandbox) app.speed=sandbox.speed
    sandbox=null
    app.practice=false
    shared=!!link
    addressBar(link)
    sim.reset(net)
    refresh(true)
    if(!shared) app.save()
  },
  firewall(node,hint=false) {
    if(sim.puzzle&&(sim.mode.number<4||sim.ended)) return configure(app,node,hint)
    firewall(app,node,hint)
  },
  catalog:()=>campaign(app),
  configure:(node,hint)=>configure(app,node,hint),
  share:()=>sharing(app),
  ports:(n,port,pick)=>portPanel(app,n,port,pick),
  inspect:(p,back)=>inspect(app,p,back),
  properties:n=>sim.puzzle?configure(app,n):properties(app,n)
}
const log=packetLog(app)
const controls=transport(app)
installTools(app)
app.lab=packetLab(app)
app.tutorial=createTutorial(app,()=>campaign(app,true))
app.hints=createHints(app)
$('topology').onclick=()=>sim.puzzle?configure(app):directory(app)
$('add').onclick=()=>sim.puzzle?configure(app):library(app)
$('help').onclick=()=>sim.puzzle&&!sim.ended?app.hints.start():guide(app)
$('firewall').onclick=()=>app.firewall()
$('share').onclick=app.share
window.addEventListener('hashchange',()=>{
  try {
    const net=location.hash?decode(location.hash):workspace()
    panel.close()
    app.replace(net,location.hash)
    if(!sim.puzzle&&shared) notify('Shared topology opened. Export changes to keep a copy.')
  } catch {notify('Invalid topology link.')}
})
if(linked?.mission) app.enter(linked,true,location.hash)
else if(shared) notify('Shared topology opened. Export changes to keep a copy.')

document.addEventListener('visibilitychange',()=>{if(!sim.puzzle) previous=performance.now()})
function frame(now) {
  const elapsed=Math.max(0,now-previous)*app.speed/1000
  previous=now
  // The ranked clock includes time spent away from a running mission.
  if(sim.puzzle&&sim.running&&elapsed>.5) sim.time+=elapsed-.5
  sim.tick(elapsed)
  board.draw()
  if(app.hints.active) app.hints.position()
  if(now-sampled>=120) {
    readings(sim);controls.countdown();log.refresh();app.updatePorts?.()
    sampled=now
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
