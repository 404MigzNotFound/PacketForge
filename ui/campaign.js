import {catalog,scenarioTabs} from './missions.js'
import {scenarios} from '../scenarios/index.js'
import {read,record} from '../core/storage.js'
import {rank} from '../core/ranking.js'
import {icon} from './icons.js'
import {$,show,notify,panel,esc} from './modal.js'

const goal='Defend for 60 seconds. Block at least 80% of threats and deliver at least 80% of normal traffic with health remaining.'

export function campaign(app,cert=!!app.sim.puzzle) {
  if(cert) return catalog(app,()=>campaign(app,false))
  const records=read('records',{})
  show('Scenarios','target',`${scenarioTabs(false)}<p>${goal}</p><div id="missions">
    ${Object.entries(scenarios).map(([id,s])=>{
      const best=Number(records?.[id])
      const status=Number.isFinite(best)?'Best '+best+' · '+rank(best):s.level
      return '<button class="mission '+(app.sim.net.scenario===id?'current':'')+'" data-id="'+id+'">'+icon(s.icon,20)+'<span>'+s.name+'<small>'+s.description+'</small></span><em>'+esc(status)+'</em></button>'
    }).join('')}</div><p>Each run uses your current wiring and rules. Selecting a scenario restarts its clock.</p>`)
  $('cert-tab').onclick=()=>campaign(app,true)
  $('missions').onclick=e=>{
    const b=e.target.closest('button')
    if (!b) return
    if(app.sim.puzzle) app.leave()
    app.sim.net.scenario=b.dataset.id
    panel.close()
    app.restart()
    app.save()
    if(b.dataset.id!=='normal') {app.sound.play('alert');notify('Wave started. Open Firewall to adjust your rules.')}
  }
}
export function briefing(app) {
  show(app.sim.mode.name,'target',`<p>${goal}</p><h3>Defense tip</h3><p>${app.sim.mode.hint}</p><footer><button class="primary" id="policy">Firewall rules</button></footer>`)
  $('policy').onclick=()=>app.firewall()
}
export function finish(app,outcome) {
  const {sim}=app
  const saved=record(sim.net.scenario,outcome)
  app.sound.play('alert')
  show(outcome.passed?'Network defended':'Defense failed','trophy',`
    <h3>${sim.mode.name} · ${outcome.score} pts · Rank ${outcome.rank}</h3>
    <dl><dt>Health</dt><dd>${outcome.health} HP</dd>
    <dt>Threats blocked</dt><dd>${sim.prevented} / ${sim.attacks}</dd>
    <dt>Normal packets delivered</dt><dd>${sim.valid} / ${sim.offered}</dd></dl>
    <p>${saved?'Campaign result saved on this device.':outcome.passed?'Storage unavailable. This result could not be saved.':goal+' '+sim.mode.hint}</p>
    <footer><button class="metal" id="again">Retry</button><button class="primary" id="choose">Scenarios</button></footer>`)
  $('again').onclick=()=>{panel.close();app.restart()}
  $('choose').onclick=()=>campaign(app)
}
