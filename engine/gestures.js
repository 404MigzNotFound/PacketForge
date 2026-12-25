import {clamp,distance} from './camera.js'

export function gestures(board,actions) {
  const {canvas,camera}=board
  const points=new Map()
  let drag=null,pinch=null,space=false
  function local(e) {
    const rect=canvas.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  const geometry=()=>{
    const [a,b]=points.values()
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(2,distance(a,b))}
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    board.zoom(Math.exp(-e.deltaY*(e.deltaMode?.045:.0017)),local(e))
  },{passive:false})
  canvas.addEventListener('pointerdown',e=>{
    if(e.button>1) return
    board.flight=null
    const p=local(e)
    canvas.setPointerCapture(e.pointerId)
    points.set(e.pointerId,p)
    if(points.size>1) {
      if(drag?.moving && drag.node) actions.moved()
      board.setDrag(null)
      drag=null;pinch=geometry()
      return
    }
    const mode=space || e.button===1 ? 'pan' : actions.mode()
    const hit=mode==='pan' ? {} : board.hit(p,mode==='cable')
    const start=hit.node&&board.location(hit.node)
    drag={...hit,id:e.pointerId,p,mode,x:camera.x,y:camera.y,origin:camera.world(p),nx:start?.x,ny:start?.y}
    if(mode==='pan' || !Object.keys(hit).length) canvas.style.cursor='grabbing'
  })
  canvas.addEventListener('pointermove',e=>{
    const p=local(e)
    board.pointer=p
    if (points.has(e.pointerId)) points.set(e.pointerId,p)
    if (points.size>1) {
      const now=geometry()
      camera.x+=now.x-pinch.x;camera.y+=now.y-pinch.y
      board.zoom(now.span/pinch.span,now);pinch=now
      return
    }
    if (!drag) {
      const mode=actions.mode()
      board.hover=mode==='pan'?null:board.hit(p,mode==='cable')
      canvas.style.cursor=mode==='pan'||space?'grab':mode==='cable'?'crosshair':Object.keys(board.hover).length?'pointer':'default'
      return
    }
    if(drag.id!==e.pointerId || (!drag.moving && distance(drag.p,p)<4)) return
    if(!drag.moving&&drag.node&&drag.mode==='cable') {
      drag.blocked=!actions.beginCable(drag)
    }
    drag.moving=true
    if(drag.node && drag.mode==='select') {
      const q=camera.world(p)
      drag.node.x=clamp(Math.round(drag.nx+q.x-drag.origin.x),-10000,10000)
      drag.node.y=clamp(Math.round(drag.ny+q.y-drag.origin.y),-10000,10000)
      board.setDrag(drag.node)
    } else if(drag.node && drag.mode==='cable') {
      if(!drag.blocked) board.hover=board.hit(p,true)
    } else {
      camera.x=drag.x+p.x-drag.p.x
      camera.y=drag.y+p.y-drag.p.y
    }
  })
  function release(e) {
    points.delete(e.pointerId)
    if(!drag || drag.id!==e.pointerId) return
    const d=drag
    drag=null
    board.hover=null
    board.setDrag(null)
    canvas.style.cursor=''
    if (d.moving && d.node && d.mode==='select') actions.moved()
    else if(e.type==='pointerup' && d.mode!=='pan') {
      if(!d.moving) actions.click(d)
      else if(d.mode==='cable' && d.node) actions.click(d.blocked?d:board.hit(local(e),true))
    }
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,release)
  canvas.addEventListener('pointerleave',()=>{board.hover=null;board.pointer=null})
  window.addEventListener('keydown',e=>{
    if (e.code==='Space' && e.target===document.body) {space=true;e.preventDefault()}
  })
  window.addEventListener('keyup',e=>{if(e.code==='Space') space=false})
  window.addEventListener('blur',()=>{space=false;points.clear();drag=null;board.setDrag(null)})
}
