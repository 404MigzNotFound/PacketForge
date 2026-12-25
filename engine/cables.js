import {distance,clamp} from './camera.js'

// Follow the two ground-plane axes. Both packet sampling and hit testing use
// this same rounded polyline in projected island coordinates.
export function cable(start,end,vertical=false) {
  const dx=end.x-start.x,dy=end.y-start.y
  const len=Math.hypot(dx,dy)
  const trim=Math.min(len*.28,vertical?46:55)
  const axis=dy>=0?1:-1
  const slope=vertical ? .58 : .5
  let corner
  if(Math.abs(dx)<Math.abs(dy)/slope*.55) {
    const bend=Math.min(96,Math.abs(dy)*.42)
    corner={x:(start.x+end.x)/2-bend,y:(start.y+end.y)/2}
  } else {
    const t=clamp(.5+Math.abs(dy)/(2*Math.abs(dx||1)*slope),.5,1)
    corner={x:start.x+dx*t,y:start.y+Math.abs(dx)*t*slope*axis}
    if(Math.abs(Math.abs(dy)-Math.abs(dx)*slope)<Math.max(14,Math.abs(dx)*.24)) {
      corner={x:start.x+dx/2,y:start.y+dy/2}
    }
  }
  const toward=(a,b,amount)=>{
    const k=amount/(distance(a,b)||1)
    return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k}
  }
  const offset=(p,q)=>toward(p,q,Math.min(trim,distance(p,q)*.67))
  const a=offset(start,corner),b=offset(end,corner)
  const radius=Math.min(17,distance(a,corner)*.6,distance(corner,b)*.6)
  const p=toward(corner,a,radius),q=toward(corner,b,radius)
  const points=[]
  function push(x,y) {
    const last=points.at(-1)
    const d=last?last.d+Math.hypot(last.x-x,last.y-y):0
    if(!last || d>last.d+.00001) points.push({x,y,d})
  }
  push(a.x,a.y)
  for(let i=0;i<=8;i++) {
    const t=i/8,u=1-t
    push(p.x*u*u+2*corner.x*u*t+q.x*t*t,p.y*u*u+2*corner.y*u*t+q.y*t*t)
  }
  push(b.x,b.y)
  if(points.length<2) push(a.x+1,a.y)
  const length=points.at(-1).d
  function at(fraction) {
    const d=clamp(fraction,0,1)*length
    for(let i=1;i<points.length;i++) {
      const v=points[i-1],w=points[i]
      if(w.d<d) continue
      const t=(d-v.d)/(w.d-v.d)
      return {x:v.x+(w.x-v.x)*t,y:v.y+(w.y-v.y)*t,angle:Math.atan2(w.y-v.y,w.x-v.x)}
    }
  }
  function hit(p,margin) {
    for(let i=1;i<points.length;i++) {
      const v=points[i-1],w=points[i],x=w.x-v.x,y=w.y-v.y
      const t=clamp(((p.x-v.x)*x+(p.y-v.y)*y)/(x*x+y*y),0,1)
      if(distance(p,{x:v.x+t*x,y:v.y+t*y})<margin) return true
    }
    return false
  }
  return {points,at,hit,length}
}
