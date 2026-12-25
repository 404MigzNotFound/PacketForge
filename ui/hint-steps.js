import {any,verdict} from '../core/acl.js'
import {includes,cidr,ipOf} from '../core/ipv4.js'

// Describe only the first unfinished task. Draft values come from the open
// editor. Nothing here writes settings or determines whether a mission passed.
const step=(node,target,clue,tip,answer,action)=>({node,target,clue,tip,answer,action})
const apply=node=>step(node,'#mission-form [type=submit]',
  'Ready to test this change?', 'The values are still in the editor.', 'Click Apply settings to send live traffic through the new configuration.')

function subnet(net,draft) {
  const router=ipOf(net.nodes[1])
  for(const [i,n] of net.nodes.slice(5).entries()) {
    const mask='/'+cidr(n.address).width
    const gateway=net.mission.gateways[i]
    const row='.server-row:nth-of-type('+(i+1)+') '
    if((draft?.masks[i]??mask)!=='/26') return step(n.id,row+'[name=mask]',
      'Does '+n.name+' think remote clients live on its own LAN?',
      'Compare the server prefix with the router interface above it. The clients are on a different subnet.',
      'Choose /26 for '+n.name+'.')
    if((draft?.gateways[i]??gateway)!==router) return step(n.id,row+'[name=gateway]',
      'Which neighbor should receive replies for another subnet?',
      'Find the router address on the server LAN. Enter just the host address.',
      'Set the default gateway on '+n.name+' to '+router+'.')
    if(mask!=='/26'||gateway!==router) return apply(n.id)
  }
  return null
}

function vlans(c,draft) {
  const values=draft||c
  for(const [i,role] of ['Staff','Guest','Servers'].entries()) {
    const tag=(i+1)*10
    if(values.tags[i]!==tag) return step(4,'#mission-form > label:nth-of-type('+(i+1)+') select',
      'Which network belongs to the device on port '+(i+1)+'?',
      'Match the port’s role to its VLAN label. A shared default VLAN bypasses isolation.',
      'Assign port '+(i+1)+' to VLAN '+tag+' · '+role+'.')
  }
  if(!values.restrict) return step(4,'[name=restrict]',
    'Can a Guest still cross into Staff or Servers?',
    'Tags separate the broadcast domains. The routed traffic policy controls who can cross.',
    'Enable the Staff → Servers only inter-VLAN policy.')
  return !c.restrict||c.tags.some((v,i)=>v!==values.tags[i])?apply(4):null
}

function forwarding(c,draft) {
  const rows=draft?.forwards||c.forwards
  const field=i=>'.port-row:nth-child('+(i+1)+') '
  const remove=i=>step(2,field(i)+'button',
    'Which mapping leaves an unnecessary public entrance?',
    'Check both ends of the mapping. An alternate external port can still lead to SSH.',
    'Remove the extra mapping using its trash button.')
  let i=rows.findIndex(r=>r.port===443)
  if(i<0) {
    i=rows.findIndex(r=>r.port!==22)
    if(i<0) return step(2,'#add-forward','Where could the missing public service be mapped?',
      'Use the router’s static forwarding table.', 'Click Add mapping.')
    return step(2,field(i)+'[name=port]','Which port do external clients actually dial?',
      'Use the public listener shown next to the edge address.', 'Enter 443 as the public TCP port.')
  }
  if(rows[i].ip!=='10.0.0.10') return step(2,field(i)+'[name=ip]',
    'Where should the router send this connection?', 'Find the private address of the Web Server.',
    'Enter 10.0.0.10 in Private IP.')
  if(rows[i].target!==8443) return step(2,field(i)+'[name=target]',
    'Is the internal service listening on the same port as the public gateway?',
    'Compare the HTTPS listener labels above the mapping. Keep the public side intact.',
    'Set To port to 8443.')
  const extra=rows.findIndex((r,k)=>k!==i&&(r.port===22||r.target===22||!r.port||!r.target||
    !cidr(r.ip+'/32')||rows.some((v,j)=>j!==k&&v.port===r.port)))
  if(extra!==-1) return remove(extra)
  return draft&&JSON.stringify(rows)!==JSON.stringify(c.forwards)?apply(2):null
}

const wall=(...args)=>step(3,...args)
function operation(index,op,clue,tip,answer) {
  const row='#rules tr[data-index="'+index+'"]'
  return wall(row,clue,tip,answer,row+' [data-op='+op+']')
}

function ruleEditor(draft,desired,reason,index=-1) {
  if(index>=0&&draft?.edit!==index) return operation(index,'edit',reason,
    'Compare this entry with the service details above the table.',
    'Click the pencil on rule '+(index+1)+'.')
  if(draft?.edit>=0&&draft.edit!==index) return wall('#cancel-edit',
    'Is this the entry you meant to change?', 'Keep unrelated entries intact.',
    'Cancel this edit to return to the missing rule.')
  const labels={action:'action',protocol:'protocol',source:'source CIDR',port:'destination port'}
  for(const key of Object.keys(labels)) {
    if((draft?.rule?.[key]??(index<0?defaults[key]:null))===desired[key]) continue
    const tips={
      action:'Decide whether this traffic should be admitted or stopped.',
      protocol:'Match the protocol in the packet log. A network-wide block can cover every protocol.',
      source:desired.source===any?'This service needs to cover all client addresses.':'Use the whole source range shown in the incident details, including its prefix.',
      port:desired.port==='*'?'This rule must cover every destination port.':'Compare the service with the legitimate client’s destination port.'
    }
    return wall('#rule-form [name='+key+']',reason,tips[key],
      'Set '+labels[key]+' to '+desired[key]+'.')
  }
  return wall('#submit-rule','How will this rule take effect?',
    'The ACL changes only after the rule is committed.',index<0?'Click Add rule.':'Click Save rule.')
}
const defaults={action:'DROP',source:any,protocol:'ANY',port:'*'}
const isAny=r=>r.protocol==='ANY'&&r.port==='*'&&r.source===any
const removeRule=(i,reason)=>operation(i,'trash',reason,
  'The first match wins. Which rule makes the more specific entries below it ineffective?',
  'Remove rule '+(i+1)+' using its trash button.')
const promote=(i,reason)=>operation(i,'up',reason,
  'A more specific exception must be evaluated before the conflicting entry.',
  'Move rule '+(i+1)+' up one position, then check the new order.')

function services(rules,draft,boss) {
  for(const [name,protocol,port,srcIP] of [['HTTPS','TCP','443','203.0.113.45'],['DNS','UDP','53','203.0.113.18']]) {
    const decision=verdict(rules,{srcIP,protocol,port})
    if(decision.action==='ALLOW'&&decision.rule) continue
    const reason='Why is a legitimate '+name+' client missing its service?'
    const match=rules.findIndex(r=>r.action==='ALLOW'&&r.protocol===protocol&&r.port===port&&includes(r.source,srcIP))
    if(match>=0) return promote(match,reason)
    const wrong=rules.findIndex(r=>r.action==='ALLOW'&&r.protocol===protocol&&r.port!==port)
    if(!decision.rule&&boss&&wrong<0) continue
    return ruleEditor(draft,{...defaults,action:'ALLOW',protocol,port},reason,wrong)
  }
}

function policy(rules,draft,boss) {
  const wide=rules.findIndex(r=>r.action==='ALLOW'&&isAny(r))
  if(wide>=0) return removeRule(wide,'Which permission could hide every protection below it?')
  if(!boss) {
    const spoof=rules.findIndex(r=>r.action==='DROP'&&r.source==='10.0.0.0/8'&&r.protocol==='ANY'&&r.port==='*')
    const leaked=[['TCP',443,'10.45.0.5'],['UDP',53,'10.0.0.19']].some(([protocol,port,srcIP])=>
      verdict(rules,{protocol,port,srcIP}).action==='ALLOW')
    if(leaked&&spoof>0) return promote(spoof,'Why can an outside sender impersonate an internal address?')
    if(leaked&&spoof<0) return ruleEditor(draft,{...defaults,source:'10.0.0.0/8'},
      'What should happen to private 10.x addresses arriving from outside?')
  } else {
    for(const [srcIP,protocol,ports,desired,label] of [
      ['192.0.2.50','SQLi',[80],{...defaults,protocol:'SQLi'},'SQLi'],
      ['192.0.2.86','TCP',[22,3389,443,445],{...defaults,protocol:'TCP',source:'192.0.2.86/32'},'scanner']
    ]) {
      const leak=ports.find(port=>verdict(rules,{srcIP,protocol,port}).action==='ALLOW')
      if(leak!==undefined) {
        const why='Which exception lets the '+label+' traffic through?'
        const stop=rules.findIndex(r=>r.action==='DROP'&&r.protocol===protocol&&r.source===desired.source&&r.port==='*')
        if(stop>0) return promote(stop,why)
        return ruleEditor(draft,desired,why)
      }
    }
  }
  const needed=services(rules,draft,boss)
  if(needed) return needed
  if(!boss) {
    const excess=rules.findIndex(r=>r.action==='ALLOW'&&!(r.protocol==='UDP'&&r.port==='53'||r.protocol==='TCP'&&r.port==='443'))
    if(excess>=0) return removeRule(excess,'Does this permission serve either approved service?')
    const end=rules.findIndex(r=>isAny(r)&&r.action==='DROP')
    if(end<0) return ruleEditor(draft,defaults,'Where do packets go if no exception matches?')
    if(!isAny(rules.at(-1))) return operation(end,'down','Is this catch-all in the right place?',
      'Check whether later rules can ever be evaluated.', 'Move the catch-all deny down one row.')
  }
  return null
}

function flood(c,rules,draft) {
  if(!c.cookies) return wall('#cookies','Which control checks that a sender can finish a handshake?',
    'Look for the option that challenges half-open connections.', 'Enable SYN cookies.')
  const limit=draft?.limit??c.limit
  if(!Number.isInteger(limit)||limit<3||limit>=9) return wall('#limit',
    'What request rate lets ordinary clients through while catching bursts?',
    'Include the normal rate, but stay below the burst rate. Zero disables the limit.',
    'Try 5 per second. Any whole number from 3 to 8 works.')
  const good=verdict(rules,{protocol:'TCP',port:443,srcIP:'203.0.113.45'})
  if(good.action==='DROP') return removeRule(good.rule-1,'Is this rule blocking real clients as well as bots?')
  const bot=verdict(rules,{protocol:'TCP',port:443,srcIP:'198.51.100.1'})
  if(bot.rule&&bot.action==='DROP'&&cidr(rules[bot.rule-1].source).width===24) return null
  const exact=rules.findIndex(r=>r.action==='DROP'&&r.source==='198.51.100.0/24'&&
    ['ANY','TCP'].includes(r.protocol)&&['*','443'].includes(r.port))
  if(exact>0) return promote(exact,'Which rule wins for the rotating bots?')
  return ruleEditor(draft,{...defaults,source:'198.51.100.0/24'},
    'What do the rotating bot addresses have in common?',bot.rule-1)
}

export function nextStep(net,draft={}) {
  const c=net.mission,rules=net.nodes[2].rules
  switch(c.id) {
    case 'subnet':return subnet(net,draft.device)
    case 'vlan':return vlans(c,draft.device)
    case 'nat':return forwarding(c,draft.device)
    case 'trust':return policy(rules,draft,false)
    case 'flood':return flood(c,rules,draft)
    case 'breach':
      if((draft.device?.vlan??c.vlan)!==999) return step(4,'[name=tag]',
        'Where can you contain Host 07 before it reaches another device?',
        'Look for a VLAN that has no path back to production.', 'Assign Host 07 to VLAN 999 · Quarantine.')
      if(c.vlan!==999) return apply(4)
      return policy(rules,draft,true)
  }
}
