import {policyHeader,bindPolicy} from './mission-controls.js'
import {allowAll,protocols,readRule} from '../core/acl.js'
import {limits} from '../core/devices.js'
import {icon} from './icons.js'
import {$,esc,show,notify,options} from './modal.js'

export function firewall(app,device,hint=false) {
  const walls=app.sim.net.nodes.filter(n=>n.type==='firewall')
  if (!walls.length) {
    show('Firewall','shield','<p>Add a firewall and connect it between the gateway and your servers.</p><footer><button class="primary" id="add-wall">Add firewall</button></footer>')
    $('add-wall').onclick=()=>app.addNode('firewall')
    return
  }
  const node=device||walls[0]
  const rules=node.rules
  const choices=walls.map(n=>'<option value="'+n.id+'" '+(n===node?'selected':'')+'>'+esc(n.name)+' · '+esc(n.address)+'</option>').join('')
  show('Firewall ACL','shield',`
    ${app.sim.puzzle?policyHeader(app.sim):''}
    <div class="toolbar"><select id="wall-id" aria-label="Firewall device">${choices}</select>
      <button id="edit-node" class="metal">${icon('edit',15)} Device</button></div>
    <p>Rules apply immediately from top to bottom. The first match wins. Unmatched packets are allowed.</p>
    <div class="acl-table"><table><thead><tr><th>#</th><th>Action</th><th>Protocol</th><th>Source CIDR</th><th>Dst port</th><th>Edit order</th></tr></thead><tbody id="rules"></tbody></table></div>
    <form id="rule-form">
      <h3 id="rule-title">Add rule</h3>
      <div class="fields">
        <label>Action<select name="action">${options(['DROP','ALLOW'])}</select></label>
        <label>Protocol<select name="protocol">${options(['ANY',...protocols])}</select></label>
        <label>Source CIDR<input name="source" value="0.0.0.0/0" maxlength="18" required></label>
        <label>Destination port<input name="port" value="*" maxlength="5" required></label>
      </div>
      <footer><small>* matches any port</small><button class="metal" type="button" id="cancel-edit" hidden>Cancel</button><button class="primary" id="submit-rule">Add rule</button></footer>
    </form>`,'wide')
  $('wall-id').onchange=e=>firewall(app,walls.find(n=>n.id===+e.target.value))
  if(app.sim.puzzle) {
    bindPolicy(app,hint)
    const boss=app.sim.mode.id==='breach'
    $('edit-node').textContent=boss?'Access switch':'Back to sandbox'
    $('edit-node').onclick=()=>boss?app.configure(node):app.leave()
  } else $('edit-node').onclick=()=>app.properties(node)
  const form=$('rule-form')
  let edit=-1
  function reset() {
    edit=-1
    delete form.dataset.edit
    delete form.dataset.touched
    form.reset()
    $('submit-rule').textContent=$('rule-title').textContent='Add rule'
    $('cancel-edit').hidden=true
  }
  function render() {
    const btn=(op,label,disabled=false)=>'<button class="plain" data-op="'+op+'" aria-label="'+label+'" title="'+label+'" '+(disabled?'disabled':'')+'>'+icon(op,15)+'</button>'
    $('rules').innerHTML=rules.map((r,i)=>`<tr data-index="${i}"><td>${i+1}</td><td class="${r.action}">${r.action}</td>
      <td>${r.protocol}</td><td>${r.source}</td><td>${r.port}</td><td>
      ${btn('up','Move up',i===0)}${btn('down','Move down',i===rules.length-1)}${btn('edit','Edit rule')}${btn('trash','Delete rule')}</td></tr>`).join('')||'<tr><td colspan="6">No rules · default allow</td></tr>'
  }
  $('rules').onclick=e=>{
    const button=e.target.closest('button')
    if(!button) return
    const i=+button.closest('tr').dataset.index
    const op=button.dataset.op
    if(op==='edit') {
      edit=i
      form.dataset.edit=String(i)
      for (const key of Object.keys(allowAll)) form.elements.namedItem(key).value=rules[i][key]
      $('rule-title').textContent='Edit rule '+(i+1)
      $('submit-rule').textContent='Save rule'
      $('cancel-edit').hidden=false
      form.elements.namedItem('action').focus()
      return
    }
    if(op==='trash') rules.splice(i,1)
    else {
      const j=i+(op==='up'?-1:1)
      if(!rules[j]) return
      ;[rules[i],rules[j]]=[rules[j],rules[i]]
    }
    app.save();reset();render()
  }
  form.elements.namedItem('protocol').onchange=e=>{
    if(['ICMP','ARP'].includes(e.target.value)) form.elements.namedItem('port').value='*'
  }
  form.onsubmit=e=>{
    e.preventDefault()
    try {
      const rule=readRule(Object.fromEntries(new FormData(form)))
      if(edit!==-1) rules[edit]=rule
      else {
        if(rules.length>=limits.rules) throw Error('A firewall supports up to 64 rules.')
        rules.push(rule)
      }
      app.save();reset();render()
      $('rules').lastElementChild.scrollIntoView({block:'nearest'})
    } catch(error) {notify(error.message)}
  }
  $('cancel-edit').onclick=reset
  render()
}
