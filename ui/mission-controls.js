import {settings} from '../scenarios/missions.js'
import {ipOf} from '../core/ipv4.js'
import {icon} from './icons.js'
import {$,esc,show,panel,options,notify} from './modal.js'
import {missionHeader,bindMission,finishMission} from './missions.js'

const vlans={1:'Default',10:'Staff',20:'Guest',30:'Servers',999:'Quarantine'}
function vlanSelect(label,value,ids) {
  return '<label>'+label+'<select name="tag">'+ids.map(id=>'<option value="'+id+'" '+(id===value?'selected':'')+
    '>VLAN '+id+' · '+vlans[id]+'</option>').join('')+'</select></label>'
}

function forward(row) {
  return '<div class="port-row">'+
    '<label>Public port<input name="port" required type="number" min="1" max="65535" value="'+row.port+'"></label>'+
    '<label>Private IP<input name="ip" required maxlength="15" value="'+esc(row.ip)+'"></label>'+
    '<label>To port<input name="target" required type="number" min="1" max="65535" value="'+row.target+'"></label>'+
    '<button class="plain" type="button" aria-label="Remove forwarding rule">'+icon('trash',16)+'</button></div>'
}

function fields(net) {
  const c=net.mission
  switch(c.id) {
    case 'subnet':
      return '<h3>Server LAN · Router 10.0.1.65/26</h3>'+net.nodes.slice(5).map((node,i)=>
        '<div class="server-row"><label>'+esc(node.name)+' · '+ipOf(node)+
        '<select name="mask">'+options(['/24','/26'],'/'+node.address.split('/')[1])+'</select></label>'+
        '<label>Default gateway<input name="gateway" value="'+esc(c.gateways[i])+'" required maxlength="15"></label></div>'
      ).join('')
    case 'vlan':
      return '<h3>Access switch · Port assignments</h3>'+
        c.tags.map((v,i)=>vlanSelect('Port '+(i+1)+' · '+net.nodes[i+4].name,v,[1,10,20,30])).join('')+
        '<label class="switch-option"><input type="checkbox" name="restrict" '+(c.restrict?'checked':'')+'>Inter-VLAN policy · Staff → Servers only</label>'
    case 'nat':
      return '<h3>Edge Router · Static TCP forwarding</h3><p class="path">203.0.113.1 · HTTPS 443<br>Web Server · 10.0.0.10 · HTTPS 8443</p>'+
        '<div id="forwards">'+c.forwards.map(forward).join('')+'</div>'+
        '<button class="metal" type="button" id="add-forward">'+icon('plus',14)+' Add mapping</button>'
    case 'breach':
      return '<h3>Access switch · Host 07</h3>'+vlanSelect('Port 3 · 10.0.0.77',c.vlan,[10,20,30,999])
  }
}

function apply(net,form) {
  const data=new FormData(form)
  const c={...net.mission}
  switch(c.id) {
    case 'subnet':
      c.gateways=data.getAll('gateway').map(v=>v.trim())
      break
    case 'vlan':
      c.tags=data.getAll('tag').map(Number)
      c.restrict=data.has('restrict')
      break
    case 'nat':
      c.forwards=[...form.querySelectorAll('.port-row')].map(row=>({
        port:+row.querySelector('[name=port]').value,
        ip:row.querySelector('[name=ip]').value.trim(),
        target:+row.querySelector('[name=target]').value
      }))
      break
    case 'breach':
      c.vlan=+data.get('tag')
      break
  }
  net.mission=settings(c)
  if(c.id==='subnet') data.getAll('mask').forEach((mask,i)=>{
    const node=net.nodes[i+5]
    node.address=ipOf(node)+mask
  })
}

export function configure(app,device,hint=false) {
  const {sim}=app,m=sim.mode
  if(sim.ended) return finishMission(app,sim.ended,true)
  if(m.id==='trust'||m.id==='flood'||(m.id==='breach'&&sim.puzzle.stage>0&&!device)) return app.firewall(null,hint)
  const boss=m.id==='breach'
  show(m.short,m.icon,missionHeader(m,sim.puzzle)+'<form id="mission-form">'+fields(sim.net)+
    '<footer class="cert-actions"><button class="metal" type="button" id="leave-mission">Back to sandbox</button>'+
    (boss||m.id==='vlan'?'<button class="metal" type="button" id="rack-ports">Live ports</button>':'')+
    (boss?'<button class="metal" type="button" id="open-policy">Firewall ACL</button>':'')+
    '<button class="primary" type="submit">Apply settings</button></footer></form>')
  bindMission(app,hint)
  $('leave-mission').onclick=()=>app.leave()
  if($('rack-ports')) $('rack-ports').onclick=()=>app.ports(sim.net.nodes[3],boss?3:1)
  if(boss) $('open-policy').onclick=()=>app.firewall()
  if(m.id==='nat') {
    const rows=$('forwards')
    $('add-forward').onclick=()=>{
      if(rows.children.length>=8) return notify('Up to eight mappings are available.')
      rows.insertAdjacentHTML('beforeend',forward({port:'',ip:'10.0.0.10',target:''}))
    }
    rows.onclick=e=>{if(e.target.closest('button')) e.target.closest('.port-row').remove()}
  }
  $('mission-form').onsubmit=e=>{
    e.preventDefault()
    try {
      apply(sim.net,e.currentTarget)
      app.save()
      app.board.dirty=true
      if(boss&&sim.net.mission.vlan===999&&!app.hints.active) return app.firewall()
      panel.close()
      notify(sim.running?'Settings applied. Checking live traffic.':'Resume to test your settings.')
    } catch(error) {notify(error.message)}
  }
}

export function policyHeader(sim) {
  const c=sim.net.mission
  let controls=''
  if(c.id==='flood') {
    controls='<p class="path">Clients 3/s · bursts 9/s · bots 198.51.100.0/24</p>'+
      '<div class="syn-controls"><label class="switch-option"><input id="cookies" type="checkbox" '+(c.cookies?'checked':'')+'>SYN cookies</label>'+
      '<label>Per source / s · 0 off<input id="limit" type="number" min="0" max="100" step="1" required value="'+c.limit+'"></label></div>'
  }
  if(c.id==='breach') controls='<p class="path">Scanner 192.0.2.86 · DNS UDP 53 · HTTPS TCP 443</p>'
  return missionHeader(sim.mode,sim.puzzle)+controls
}

export function bindPolicy(app,hint) {
  bindMission(app,hint)
  const c=app.sim.net.mission
  if(c.id==='flood') {
    $('cookies').onchange=e=>{c.cookies=e.target.checked;app.save()}
    $('limit').oninput=e=>{
      if(!e.target.validity.valid) return
      c.limit=e.target.valueAsNumber
      app.save()
    }
    $('limit').onchange=e=>{e.target.value=c.limit}
  }
}
