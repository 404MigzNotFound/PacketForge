import {connect,insertNode} from '../core/devices.js'
import {gestures} from '../engine/gestures.js'
import {distance} from '../engine/camera.js'
import {cableSettings} from './properties.js'
import {icon} from './icons.js'
import {$,panel,notify} from './modal.js'

export function installTools(app) {
  const {board,sim}=app
  const tools=['select','pan','cable']
  let mode='select',medium='copper'
  function tool(next,source=null) {
    mode=next
    board.selected=source
    board.hover=null
    board.canvas.style.cursor=mode==='cable'?'crosshair':mode==='pan'?'grab':''
    for(const t of tools) $(t).setAttribute('aria-pressed',String(mode===t))
    $('patch').hidden=mode!=='cable'
    if(mode==='cable') {
      $('patch').innerHTML='<select id="wire-type" aria-label="Cable type"><option value="copper">RJ45</option><option value="fiber">Fiber</option></select><span>'+(source?'Choose destination':'Choose first node')+'</span><button class="plain" id="cancel-patch" aria-label="Cancel wiring">'+icon('close',16)+'</button>'
      $('wire-type').value=medium
      $('wire-type').onchange=e=>medium=e.target.value
      $('cancel-patch').onclick=()=>tool('select')
    }
  }
  function addNode(type) {
    const {camera,w,h}=board
    let best={x:w/2,y:h/2},score=-Infinity
    for(let x=75;x<w-55;x+=28) for(let y=94;y<h-91;y+=28) {
      const point={x,y}
      const room=Math.min(165,...sim.net.nodes.map(n=>distance(board.screen(n),point)/camera.scale))
      const rating=room-.055*distance(point,{x:w/2,y:h/2})
      if(rating>score) {score=rating;best=point}
    }
    const p=camera.world(best)
    try {
      const node=insertNode(sim.net,type,Math.round(p.x),Math.round(p.y))
      panel.close();tool('select');app.changed()
      notify(node.name+' added. Drag to move or click to configure.')
    } catch(error) {notify(error.message)}
  }
  function click({node,link,packet}) {
    if(mode==='cable') {
      if(!node) return tool('cable')
      if(!board.selected) return tool('cable',node)
      if(board.selected===node) return tool('cable')
      try {
        connect(sim.net,board.selected.id,node.id,medium)
        app.sound.play('snap')
        app.changed();tool('select')
      } catch(error) {notify(error.message);tool('cable')}
      return
    }
    if(node) {
      board.fly(node)
      panel.dataset.focus='device'
    }
    if(packet) app.inspect(packet)
    else if(link) cableSettings(app,link)
    else if(node?.type==='firewall') app.firewall(node)
    else if(node) app.properties(node)
  }
  panel.addEventListener('close',()=>{
    if(!panel.open&&panel.dataset.focus) {
      delete panel.dataset.focus
      board.fly(null)
    }
  })
  Object.assign(app,{tool,addNode})
  gestures(board,{mode:()=>mode,click,moved:()=>app.save()})
  for(const t of tools) $(t).onclick=()=>tool(mode===t?'select':t)
  $('fit').onclick=()=>board.fit()
  $('zoom-value').onclick=()=>board.zoom(board.camera.base/board.camera.scale)
  $('plus').onclick=()=>board.zoom(1.2)
  $('minus').onclick=()=>board.zoom(1/1.2)
  window.addEventListener('keydown',e=>{
    if(panel.open || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input,textarea,select')) return
    const key=e.key.toLowerCase()
    const binding={v:'select',h:'pan',c:'cable',f:'fit',a:'add',p:'run','+':'plus','-':'minus'}
    if(key==='escape') tool('select')
    else if(Object.hasOwn(binding,key)) $(binding[key]).click()
  })
}
