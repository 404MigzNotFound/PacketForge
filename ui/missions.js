import {missions,records} from '../scenarios/missions.js'
import {read,save} from '../core/storage.js'
import {$,show,panel,notify} from './modal.js'
import {icon} from './icons.js'

const pad=n=>String(n).padStart(2,'0')
const tag=m=>'<span class="cert-tag">'+m.cert+'</span>'
const seconds=ms=>(ms/1000).toFixed(2)+'s'
const medal=r=>'<span class="medal '+r.medal+'">'+icon('trophy',14)+r.medal+' · '+seconds(r.ms)+'</span>'

export function localResults() {
  try {return records(read('certifications',{}))} catch {return {}}
}

export function shareResults(net) {
  const combined={...net.progress}
  for(const [id,r] of Object.entries(localResults())) {
    if(!combined[id]||r.ms<combined[id].ms) combined[id]=r
  }
  return combined
}

export function scenarioTabs(cert) {
  return '<div class="cert-tabs"><button id="waves-tab" aria-pressed="'+!cert+'">Defense scenarios</button>'+
    '<button id="cert-tab" aria-pressed="'+cert+'">Certification missions · 6</button></div>'
}

export function catalog(app,waves) {
  const {sim}=app,local=localResults()
  const entries=missions.map(m=>{
    const r=local[m.id],shared=sim.net.progress?.[m.id]
    return '<button class="mission cert-entry '+(sim.mode===m?'current':'')+'" data-mission="'+m.id+'">'+
      '<span class="mission-number">'+pad(m.number)+'</span><span>'+m.name+
      '<span class="cert-meta">'+tag(m)+(r?medal(r):'')+(shared&&shared.ms!==r?.ms?'<small>Shared</small>'+medal(shared):'')+
      '</span></span>'+icon('right',16)+'</button>'
  }).join('')
  show('Scenarios','target',scenarioTabs(true)+'<div id="cert-list">'+entries+'</div>'+
    '<footer><small>'+Object.keys(local).length+' / 6 earned here</small>'+
    (sim.puzzle?'<button class="metal" id="leave-mission">Back to sandbox</button>':'')+'</footer>')
  $('waves-tab').onclick=waves
  $('cert-list').onclick=e=>{
    const entry=e.target.closest('[data-mission]')
    if(entry) preview(app,missions.find(m=>m.id===entry.dataset.mission),()=>catalog(app,waves))
  }
  if(sim.puzzle) $('leave-mission').onclick=()=>app.leave()
}

function objectives(m,puzzle) {
  return m.labels.map((label,i)=>{
    const check=puzzle?.goals[i]
    return '<span class="objective '+(check?.pass?'met':'')+'"><span aria-hidden="true">'+(check?.pass?'✓':'○')+
      '</span>'+label+'<span>'+(check?.value||'')+'</span></span>'
  }).join('')
}

export function missionHeader(m,puzzle) {
  return '<div class="mission-head">'+tag(m)+'<span id="mission-time"></span>'+
    '<button type="button" class="metal" id="hint">'+icon('help',15)+' Hint</button></div>'+
    '<p>'+m.brief+'</p><div id="mission-hint" hidden></div>'+
    '<div class="mission-checks" id="mission-goals">'+objectives(m,puzzle)+'</div>'
}

function preview(app,m,back) {
  show(pad(m.number)+' · '+m.name,m.icon,missionHeader(m)+
    '<div class="cert-meta"><span class="medal Gold">Gold ≤'+m.gold+'s</span><span class="medal Silver">Silver ≤'+m.silver+'s</span>'+
    '<span class="medal Bronze">Bronze · finish</span></div>'+
    '<footer><button class="metal" id="back-list">Missions</button><button class="primary" id="start-mission">Start mission</button></footer>')
  const box=$('mission-hint'),button=$('hint'),start=$('start-mission')
  button.setAttribute('aria-pressed','false')
  button.textContent='Guide me'
  button.onclick=()=>{
    box.hidden=!box.hidden
    box.textContent=m.hints[0]
    button.setAttribute('aria-pressed',String(!box.hidden))
    button.textContent=box.hidden?'Guide me':'Guide on ✓'
    start.textContent=box.hidden?'Start mission':'Start guided'
  }
  $('back-list').onclick=back
  start.onclick=()=>{
    const guided=!box.hidden
    app.start(m.id)
    if(guided) app.hints.start()
  }
}

function refresh(id,html) {
  const el=$(id)
  if(el&&el.dataset.value!==html) {
    el.innerHTML=html
    el.dataset.value=html
  }
}

export function missionHUD(sim) {
  const {puzzle,mode:m}=sim
  const clock=m.duration?Math.max(0,Math.ceil(m.duration-sim.time))+'s left':Math.floor(sim.time)+'s'
  const prefix=m.duration?'Stage '+(puzzle.stage+1)+'/3 · ':''
  const checks=objectives(m,puzzle)
  const action=sim.ended?'Results':sim.running?'Configure':'Paused'
  refresh('briefing','<span class="mission-title">'+prefix+clock+'<span>'+action+' ›</span></span>'+checks)
  if(panel.open&&$('mission-goals')?.dataset.live) {
    refresh('mission-goals',checks)
    refresh('mission-time',prefix+clock+' · '+Math.ceil(sim.hp)+' HP')
  }
}

export function bindMission(app,hint=false) {
  $('mission-goals').dataset.live='true'
  app.hints.bind(hint)
  missionHUD(app.sim)
}

export function finishMission(app,outcome,replay=false) {
  const {sim}=app,m=sim.mode
  const local=localResults()
  let saved=true
  if(!replay) {
    app.sound.play('alert')
    if(outcome.passed&&!app.practice&&(!local[m.id]||local[m.id].ms>outcome.ms)) {
      local[m.id]={completed:true,ms:outcome.ms,medal:outcome.medal}
      saved=save('certifications',local)
    }
  }
  const best=local[m.id]
  show(outcome.passed?'Mission complete':outcome.health?'Time expired':'Server offline','trophy',
    '<div class="cert-meta">'+tag(m)+(outcome.passed?medal(outcome):'')+'</div>'+
    '<h3>'+m.name+'</h3><div class="mission-checks">'+objectives(m,sim.puzzle)+'</div>'+
    '<section class="packet-lab" id="result-lab" aria-label="Review your changes" hidden></section>'+
    '<div class="mission-summary">'+seconds(outcome.ms)+' · '+outcome.health+' HP'+(best?' · Best '+seconds(best.ms):'')+'</div>'+
    (app.practice?'<p>Shared practice · retry from the original fault to earn a local medal.</p>':'')+
    '<footer class="cert-actions"><button class="metal" id="leave-mission">Back to sandbox</button>'+
    '<button class="metal" id="retry-mission">Retry</button>'+
    (outcome.passed?'<button class="metal" id="share-mission">Share</button>':'')+
    '<button class="primary" id="more-missions">'+(outcome.passed&&missions[m.number]?'Next mission':'Missions')+'</button></footer>')
  app.lab.review($('result-lab'))
  $('retry-mission').onclick=()=>app.start(m.id)
  $('leave-mission').onclick=()=>app.leave()
  if(outcome.passed) $('share-mission').onclick=()=>app.share()
  $('more-missions').onclick=()=>outcome.passed&&missions[m.number]?preview(app,missions[m.number],app.catalog):app.catalog()
  if(!saved) notify('Local storage unavailable. This time could not be saved.')
}
