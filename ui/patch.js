import {accepts,portName,planPorts} from '../core/ports.js'
import {connect,insertNode} from '../core/devices.js'
import {gestures} from '../engine/gestures.js'
import {distance} from '../engine/camera.js'
import {cableSettings} from './properties.js'
import {icon} from './icons.js'
import {$,panel,notify} from './modal.js'

export function installTools(app) {
  const {board,sim}=app
  const tools=['select','pan','cable']
  let mode='select',medium='copper',precise=false
  function tool(next,source=null,number=null,kind=medium) {
    if(next==='cable'&&sim.puzzle) return
    if(next!=='cable') precise=false
    if(number) precise=true
    medium=kind
    board.selectedPort=number
    board.patchKind=next==='cable'?medium:null
    mode=next
    board.selected=source
    board.hover=null
    board.canvas.style.cursor=mode==='cable'?'crosshair':mode==='pan'?'grab':''
    for(const t of tools) $(t).setAttribute('aria-pressed',String(mode===t))
    $('patch').hidden=mode!=='cable'
    if(mode==='cable') {
      const name=number?portName(source,number)+' → ':''
      $('patch').innerHTML='<select id="wire-type" aria-label="Cable type"><option value="copper">RJ45</option><option value="fiber">Fiber</option></select><button id="manual-port" aria-pressed="'+precise+'" title="Pick specific ports">Ports</button><span>'+name+(source?'Destination':'First node')+'</span><button class="plain" id="cancel-patch" aria-label="Cancel wiring">'+icon('close',16)+'</button>'
      $('wire-type').value=medium
      $('wire-type').onchange=e=>{
        if(number&&!accepts(source,number,e.target.value)) {
          e.target.value=medium
          return notify('Choose a source port compatible with that medium.')
        }
        medium=board.patchKind=e.target.value
      }
      $('manual-port').onclick=()=>{
        if(source) return app.ports(source,number,true)
        precise=!precise
        $('manual-port').setAttribute('aria-pressed',String(precise))
      }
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
  function patchTo(node,number) {
    const source=board.selected
    if(!source||sim.puzzle) return
    if(source===node) return notify('Choose a different device.')
    try {
      const pending={a:source.id,b:node.id,kind:medium}
      const auto=planPorts({...sim.net,links:[...sim.net.links,pending]}).get(pending)
      connect(sim.net,source.id,node.id,medium,board.selectedPort||auto[0],number||auto[1])
      panel.close()
      app.sound.play('snap')
      app.changed();tool('select')
    } catch(error) {notify(error.message)}
  }
  function beginCable({node,port}) {
    // Keep the exact socket under the original pointer, including on touch.
    if(!port&&node===board.selected) port=board.selectedPort
    if(!port&&precise) return false
    if(port&&(sim.io.get(node.id,port).link||!accepts(node,port,medium))) return false
    tool('cable',node,port)
    return true
  }
  function click({node,link,packet,port}) {
    if(mode==='cable') {
      if(!node) return tool('cable')
      if(port) {
        const slot=sim.io.get(node.id,port)
        if(slot.link||!accepts(node,port,medium)) return app.ports(node,port,true)
      }
      if(precise&&!port) return app.ports(node,undefined,true)
      if(!board.selected||board.selected===node) return tool('cable',node,port)
      return patchTo(node,port)
    }
    if(node) {
      board.fly(node)
      panel.dataset.focus='device'
    }
    if(port) app.ports(node,port)
    else if(packet) app.inspect(packet)
    else if(link) cableSettings(app,link)
    else if(node?.type==='firewall') app.firewall(node)
    else if(node?.type==='switch'&&!sim.puzzle) app.ports(node)
    else if(node) app.properties(node)
  }
  panel.addEventListener('close',()=>{
    if(!panel.open&&panel.dataset.focus) {
      delete panel.dataset.focus
      board.fly(null)
    }
  })
  Object.assign(app,{tool,addNode,patchTo})
  gestures(board,{mode:()=>mode,click,beginCable,moved:()=>app.save()})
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
