import {buildMission} from '../scenarios/missions.js'
import {tracePackets} from '../core/packet-replay.js'
import {read,save} from '../core/storage.js'
import {lane} from './packet-lab.js'
import {$,show,panel} from './modal.js'
import {icon} from './icons.js'

// This exercise uses a disposable copy, even if the workspace is empty.
export function createTutorial(app,missions) {
  const invite=document.createElement('div')
  invite.id='tutorial-invite'
  invite.innerHTML='<button id="tour-start">'+icon('help',16)+' New here? Try the tutorial</button>'+
    '<button class="plain" id="tour-dismiss" aria-label="Turn off tutorial">'+icon('close',16)+'</button>'
  app.board.root.append(invite)
  let enabled=read('tutorial',true)!==false
  let offered=!read('tutorialCompleted',false)&&(read('tutorial',null)===true||!read('workspace',null))
  let page=0,example=null
  function sync() {
    invite.hidden=!offered||!enabled||!!app.sim.puzzle||!!location.hash||app.sim.net.scenario!=='normal'
  }
  function toggle(value) {
    enabled=value
    offered=value
    save('tutorial',value)
    if(value) save('tutorialCompleted',false)
    sync()
    if($('tutorial-switch')) {
      $('tutorial-switch').setAttribute('aria-checked',String(value))
      $('tutorial-switch').textContent=value?'Tutorial on':'Tutorial off'
      $('tour-replay').hidden=!value
    }
  }
  function finish(openMissions=false) {
    offered=false
    save('tutorialCompleted',true)
    sync()
    if(openMissions) missions()
    else panel.close()
  }
  function display(body,action,callback) {
    show('First network lesson','topology',
      '<div class="tour-header"><span class="cert-tag">Practice · '+(page+1)+' / 3</span>'+
      '<button id="tour-off" type="button">Turn off tutorial</button></div>'+
      '<div class="tour-content">'+body+'</div>'+
      '<footer class="cert-actions">'+(page?'<button id="tour-back" class="metal">Back</button>':'')+
      '<button id="tour-skip" class="metal">'+(page===2?'Finish':'Skip')+'</button>'+
      '<button id="tour-next" class="primary">'+action+'</button></footer>')
    $('tour-off').onclick=()=>{toggle(false);panel.close()}
    $('tour-skip').onclick=()=>finish()
    if(page) $('tour-back').onclick=()=>{page--;render()}
    $('tour-next').onclick=callback
    panel.scrollTop=0
  }
  function render() {
    if(page===0) {
      const sample=example.telnet
      display('<h3>Follow a packet</h3><p>A packet carries data from one device to another. The moving dot shows its route. This practice network leaves your sandbox untouched.</p>'+
        '<div class="packet-lab">'+lane('Telnet',sample)+'</div>'+
        '<p>In the simulator, tap a moving packet or a row in Packet log to inspect it.</p>'+
        '<button class="metal" id="tour-inspect">Inspect this packet</button>'+
        '<div id="tour-details" hidden><p>'+sample.src+' → '+sample.dst+' · '+sample.protocol+' / '+sample.port+'</p>'+
        '<p>This request reached the web server. The destination port identifies the service it requested. Here, Telnet is unwanted.</p></div>',
        'Try a rule',()=>{page++;render()})
      $('tour-inspect').onclick=()=>{
        $('tour-details').hidden=false
        $('tour-inspect').hidden=true
      }
    } else if(page===1) {
      display('<h3>Stop Telnet, keep HTTPS</h3><p>The first matching firewall rule wins. Try a rule above the broad allow and watch both requests.</p>'+
        '<label>Practice rule<select id="tour-policy"><option value="allow">Allow everything</option>'+
        '<option value="deny">Drop everything</option><option value="telnet">Drop TCP to port 23</option></select></label>'+
        '<div class="packet-lab" id="tour-traces"></div><p id="tour-feedback" role="status"></p>',
        'Next',()=>{page++;render()})
      const test=()=>{
        const mode=$('tour-policy').value,net=buildMission('trust')
        if(mode!=='allow') net.nodes[2].rules.unshift({action:'DROP',source:'0.0.0.0/0',
          protocol:mode==='deny'?'ANY':'TCP',port:mode==='deny'?'*':'23'})
        const packets=tracePackets(net)
        $('tour-traces').innerHTML=lane('Telnet',packets.telnet)+lane('HTTPS',packets.https)
        $('tour-feedback').textContent=packets.https.dropped?
          'Both stop at the firewall. A blanket deny also blocks legitimate web clients.':
          packets.telnet.dropped?'Telnet stops at the firewall. HTTPS uses a different port, so it continues to the web server.':
          'Both get through. The first rule lets the unwanted Telnet request reach the server.'
      }
      $('tour-policy').onchange=test
      test()
    } else {
      display('<h3>Ready for a mission?</h3><p>Open Scenarios → Certification missions. Choose a puzzle and turn on Guide me to highlight the next device.</p>'+
        '<div class="packet-lab">'+lane('Before',example.telnet)+lane('After',protectedSample())+'</div>'+
        '<p>Compare the two routes after each change. Preview shows unsaved edits. Apply the fix and check the live objectives.</p>'+
        '<p>Use the question mark for mission hints or to reopen the tutorial in sandbox mode.</p>',
        'Missions',()=>finish(true))
    }
  }
  function protectedSample() {
    const net=buildMission('trust')
    net.nodes[2].rules.unshift({action:'DROP',protocol:'TCP',source:'0.0.0.0/0',port:'23'})
    return tracePackets(net).telnet
  }
  function start() {
    example=tracePackets(buildMission('trust'))
    page=0
    render()
  }
  function preferences() {
    const box=$('tutorial-preferences')
    box.innerHTML='<button class="metal" id="tutorial-switch" role="switch" aria-label="First-time tutorial" aria-checked="'+enabled+
      '">Tutorial '+(enabled?'on':'off')+'</button><button class="primary" id="tour-replay" '+(enabled?'':'hidden')+'>Start tutorial</button>'
    $('tutorial-switch').onclick=()=>toggle(!enabled)
    $('tour-replay').onclick=start
  }
  $('tour-start').onclick=start
  $('tour-dismiss').onclick=()=>toggle(false)
  sync()
  return {preferences,sync}
}
