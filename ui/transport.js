import {missionHUD} from './missions.js'
import {$} from './modal.js'
import {icon} from './icons.js'
import {briefing,campaign} from './campaign.js'

export function transport(app) {
  const {sim,sound}=app
  const theme=$('night'),addButton=$('add').innerHTML
  function lighting(active) {
    document.documentElement.dataset.theme=active?'night':'day'
    document.querySelector('[name=theme-color]').content=active?'#302e2a':'#cbe3dc'
    theme.setAttribute('aria-pressed',String(active))
    theme.title=active?'Switch to day mode':'Switch to night mode'
    theme.innerHTML=icon(active?'sun':'moon',20)
  }
  let dark=false
  try { dark=localStorage.getItem('packetforge.theme')==='night' } catch {}
  lighting(dark)
  theme.onclick=()=>{
    dark=!dark
    lighting(dark)
    try {localStorage.setItem('packetforge.theme',dark?'night':'day')} catch {}
  }
  function audio() {
    $('sound').innerHTML=icon(sound.muted?'mute':'speaker',20)
    $('sound').setAttribute('aria-label',$('sound').title=sound.muted?'Enable sound':'Mute sound')
  }
  function update() {
    const running=sim.running
    $('run').innerHTML=icon(sim.ended?'restart':running?'pause':'play',16)+(sim.ended?'Retry':running?'Pause':'Resume')
    $('status').className=running?'live':''
    $('status').textContent=sim.ended?'Finished':running?'Running':'Paused'
    const active=!!sim.puzzle
    $('scenario').innerHTML=icon(sim.mode.icon,18)+(active?sim.mode.short:sim.mode.name)+icon('down',15)
    $('briefing').hidden=!active&&!sim.mode.duration
    $('briefing').classList.toggle('puzzle-hud',active)
    $('speed').disabled=active
    $('speed').value=app.speed===.5?'.5':String(app.speed)
    $('cable').disabled=active
    $('add').innerHTML=active?icon('sliders',16)+'Configure':addButton
    $('help').setAttribute('aria-label',$('help').title=active?'Mission hint':'Simulator guide')
    $('run').disabled=active&&sim.running&&!!sim.mode.duration
    if(active) missionHUD(sim)
    else countdown()
  }
  function countdown() {
    if (sim.puzzle) return missionHUD(sim)
    if (!sim.mode.duration) return
    const time=Math.max(0,Math.ceil(sim.mode.duration-sim.time))
    $('briefing').textContent=(time?time+'s left':'Resolving')+' · Defense tip'
  }
  $('sound').onclick=()=>{sound.toggle();audio()}
  document.addEventListener('pointerdown',()=>sound.unlock(),{capture:true})
  document.addEventListener('keydown',()=>sound.unlock(),{capture:true})
  document.addEventListener('click',e=>{
    if(e.target.closest('button') && !e.target.closest('#sound')) sound.play()
  },true)
  $('scenario').onclick=$('campaign').onclick=$('rank').onclick=()=>campaign(app)
  $('briefing').onclick=()=>sim.puzzle?app.configure():briefing(app)
  $('run').onclick=()=>{
    if(sim.ended) return app.restart()
    sim.running=!sim.running;update()
  }
  $('restart').onclick=()=>app.restart()
  $('speed').onchange=e=>app.speed=+e.target.value
  audio();update()
  return {update,countdown}
}
