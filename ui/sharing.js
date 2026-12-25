import {shareResults} from './missions.js'
import {decode,encode} from '../core/topology.js'
import {icon} from './icons.js'
import {$,show,panel,ask,notify} from './modal.js'

export function sharing(app) {
  const net={...app.sim.net}
  if(net.mission) net.progress=shareResults(net)
  const url=location.href.split('#')[0]+encode(net)
  show('Share topology','share',`
    <p>${net.mission?'Share this mission, settings and best times as a practice link. Local medals stay separate.':'Share the layout, IP settings, cables, rules and selected scenario. Scores stay on this device.'}</p>
    <label>Share link<input id="url" readonly></label>
    <footer><button class="metal" id="export">${icon('download',16)} Export JSON</button><button id="copy" class="primary">${icon('copy',16)} Copy link</button></footer>
    <hr>
    <label>Import topology<textarea id="import" placeholder="Paste a PacketForge link or JSON"></textarea></label>
    <input hidden id="file" type="file" accept=".json,application/json">
    <footer><button id="browse" class="metal">Choose file</button><button class="primary" id="load">Import</button></footer>`)
  $('url').value=url
  $('url').onclick=e=>e.target.select()
  $('copy').onclick=async()=>{
    try {
      await navigator.clipboard.writeText(url)
      $('copy').textContent='Copied'
    } catch {
      $('url').select()
      notify('Link selected. Copy it with your keyboard.')
    }
  }
  $('export').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(net,null,2)],{type:'application/json'}))
    a.download='packetforge.json';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  $('browse').onclick=()=>$('file').click()
  $('file').onchange=async e=>{
    const file=e.target.files[0]
    if(!file) return
    if(file.size>1500000) return notify('File too large.')
    try { $('import').value=await file.text() }
    catch { notify('Could not read this file.') }
  }
  $('load').onclick=()=>{
    let parsed
    try { parsed=decode($('import').value) }
    catch { return notify('Invalid topology. Check the link, JSON and device settings.') }
    ask('Load topology',parsed.mission?'Open this mission for practice? Your sandbox and local medals will stay saved.':'Replace the current workspace with this topology? Your campaign records will stay saved.','Load topology',()=>{
      panel.close();app.replace(parsed)
    })
  }
}
