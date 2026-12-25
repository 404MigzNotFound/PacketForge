import {distance,clamp} from './camera.js'

// Round orthogonal bends once, then use the same arc-length samples for
// hit-testing, cable strokes and the animated packet positions.
export function cable(start,end,vertical=false) {
  const swap=({x,y})=>vertical?{x:y,y:x}:{x,y}
  const a=swap(start),b=swap(end)
  const dx=Math.sign(b.x-a.x)||1,dy=Math.sign(b.y-a.y)||1
  const horizontal=Math.abs(a.x-b.x)>126
  let corners
  if (horizontal) {
    const mid=(a.x+b.x)/2
    corners=[{x:a.x+dx*48,y:a.y},{x:mid,y:a.y},{x:mid,y:b.y},{x:b.x-dx*48,y:b.y}]
  } else {
    const mid=(a.y+b.y)/2
    const offset=vertical?48:44
    corners=[{x:a.x,y:a.y+dy*offset},{x:a.x,y:mid},{x:b.x,y:mid},{x:b.x,y:b.y-dy*offset}]
  }
  const points=[]
  function push(point) {
    const last=points.at(-1)
    const p=swap(point)
    p.d=last ? last.d+distance(p,last) : 0
    if (!last || p.d>last.d) points.push(p)
  }
  function toward(p,q,r) {
    const t=r/(distance(p,q)||1)
    return {x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t}
  }
  push(corners[0])
  for(let i=1;i<=2;i++) {
    const p=corners[i],r=Math.min(16,distance(p,corners[i-1])/2,distance(p,corners[i+1])/2)
    const v=toward(p,corners[i-1],r),w=toward(p,corners[i+1],r)
    for(let k=0;k<=8;k++) {
      const t=k/8,u=1-t
      push({x:v.x*u*u+2*p.x*u*t+w.x*t*t,y:v.y*u*u+2*p.y*u*t+w.y*t*t})
    }
  }
  push(corners.at(-1))
  const length=points.at(-1).d
  function at(fraction) {
    const d=clamp(fraction,0,1)*length
    for(let i=1;i<points.length;i++) {
      const p=points[i-1],q=points[i]
      if(q.d<d) continue
      const t=(d-p.d)/(q.d-p.d)
      return {x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t,angle:Math.atan2(q.y-p.y,q.x-p.x)}
    }
    return {...points.at(-1),angle:0}
  }
  function hit(p,margin) {
    for (let i=1;i<points.length;i++) {
      const v=points[i-1],w=points[i],x=w.x-v.x,y=w.y-v.y
      const t=clamp(((p.x-v.x)*x+(p.y-v.y)*y)/(x*x+y*y),0,1)
      if (distance(p,{x:v.x+t*x,y:v.y+t*y})<margin) return true
    }
    return false
  }
  return {points,at,hit,length}
}
