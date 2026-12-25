import {planPorts} from '../core/ports.js'
import {distance,clamp} from './camera.js'

// Jack centers in each SVG's local coordinate system. The first list faces
// the left edge of the chassis, the second faces the right.
const switchPorts=Array.from({length:24},(_,i)=>{
  const u=9.5+Math.floor(i/2)*7.8
  return [u-71,-23+u*.5-(i%2?8:18)]
})
const sockets={
  gateway:[[[-36,-15],[-20,-7]],[[35,-8.5],[18,0]]],
  router:[[[-58,-22],[-41,-13.5]],[[57,3.5]]],
  firewall:[[[-52,-15],[-35,-6.5]],[[51,-2.5],[38,4]]],
  switch:[switchPorts,[[60,.5],[44,11.5]]],
  dns:[[[-41,-14.5],[-26,-7]],[[40,-8]]],
  web:[[[-42,-15],[-28,-8]],[[37,-7.5]]],
  db:[[[-46,-12.5],[-32,-5.5]],[[42,-6.5]]]
}
const widths={gateway:48,router:71,firewall:68,switch:78,dns:52,web:53,db:57}

// Use one physical layout for rendering, hover detection and the cable tool.
// An assignment survives camera rotation and changes to the rest of the rack.
const jacks=Object.fromEntries(Object.entries(sockets).map(([type,sides])=>[
  type,sides.flatMap((list,i)=>list.map(([x,y])=>({x,y,dir:i||type==='switch'&&x>-14?1:-1,width:widths[type]})))
]))
export function jack(node,n) {return jacks[node.type][n-1]}
export function pickPort(node,x,y,scale) {
  let margin=Math.min(7.2,Math.max(4.8,3/scale)),hit=null
  for(const [i,p] of jacks[node.type].entries()) {
    const d=Math.hypot(x-p.x,y-p.y)
    if(d<margin) {hit=i+1;margin=d}
  }
  return hit
}

export function allocatePorts(net,positions,plan=planPorts(net)) {
  const byId=new Map(net.nodes.map(n=>[n.id,n]))
  const ports=new Map()
  for(const [link,[a,b]] of plan) {
    ports.set(link,[jack(byId.get(link.a),a),jack(byId.get(link.b),b)])
  }
  return ports
}

function plug(point,port) {
  const {dir}=port
  const length=Math.max(17,port.width-dir*port.x+6)
  const x=point.x+port.x,y=point.y+port.y
  return {x,y,dir,length,exit:{x:x+dir*length,y:y+length*.16}}
}

// Rounded strain reliefs, a service loop for same-side sockets, and an
// arc-length lookup shared by cable rendering, hit testing and packet motion.
export function cable(start,end,vertical=false,ports) {
  const side=start.x<=end.x?1:-1
  const pad=Math.min(distance(start,end)*.22,vertical?46:55)
  const a=plug(start,ports?.[0]??{x:pad*side,y:0,dir:side,width:pad})
  const b=plug(end,ports?.[1]??{x:-pad*side,y:0,dir:-side,width:pad})
  const u=a.exit,v=b.exit
  const dx=v.x-u.x,dy=v.y-u.y
  const points=[]
  function push({x,y}) {
    const last=points.at(-1)
    const d=last?last.d+Math.hypot(last.x-x,last.y-y):0
    if(!last||d>last.d+.00001) points.push({x,y,d})
  }
  function curve(p,q,r,s,n=12) {
    for(let i=1;i<=n;i++) {
      const t=i/n,k=1-t
      push({x:p.x*k*k*k+3*q.x*k*k*t+3*r.x*k*t*t+s.x*t*t*t,
        y:p.y*k*k*k+3*q.y*k*k*t+3*r.y*k*t*t+s.y*t*t*t})
    }
  }
  push(a);push(u)
  if(a.dir===b.dir&&Math.abs(dx)>112) {
    // A long return around the back of a device must clear its faceplate.
    const reverse=dx*a.dir<0
    const outer=reverse?u:v,inner=reverse?v:u
    const base=reverse?start:end
    const y=inner.y<base.y-70?base.y-95:base.y+35
    const bend={x:outer.x+a.dir*17,y}
    const join={x:inner.x+a.dir*34,y}
    const turn={x:bend.x+a.dir*13,y:outer.y+3}
    const edge={x:bend.x+a.dir*13,y}
    const reach={x:inner.x+a.dir*21,y:inner.y+4}
    if(reverse) {
      curve(outer,turn,edge,bend)
      push(join)
      curve(join,{x:inner.x+a.dir*9,y},reach,inner)
    } else {
      curve(inner,reach,{x:inner.x+a.dir*9,y},join)
      push(bend)
      curve(bend,edge,turn,outer)
    }
  } else if(a.dir===b.dir) {
    const out=a.dir>0?Math.max(u.x,v.x):Math.min(u.x,v.x)
    const x=out+a.dir*clamp(Math.abs(dy)*.05,10,26)
    const radius=Math.min(26,Math.abs(dy)*.35)*Math.sign(dy)
    curve(u,{x:u.x+a.dir*14,y:u.y+2},{x,y:u.y+3},{x,y:u.y+radius},7)
    push({x,y:v.y-radius})
    curve({x,y:v.y-radius},{x,y:v.y+3},{x:v.x+b.dir*14,y:v.y+2},v,7)
  } else if(dx*a.dir < -32||(Math.abs(dx)<12&&Math.abs(dy)<56)) {
    const y=Math.abs(dy)>105?(u.y+v.y)/2:Math.max(start.y,end.y)+48
    const middle={x:(u.x+v.x)/2,y}
    curve(u,{x:u.x+a.dir*28,y:u.y+6},{x:u.x+a.dir*26,y},middle)
    curve(middle,{x:v.x+b.dir*26,y},{x:v.x+b.dir*28,y:v.y+6},v)
  } else {
    const reach=clamp(Math.abs(dx)*.32,10,62)
    const bow=Math.abs(dy)<Math.abs(dx)*.25?Math.min(54,Math.abs(dx)*.33):3
    curve(u,{x:u.x+a.dir*reach,y:u.y+bow},{x:v.x+b.dir*reach,y:v.y+bow},v)
  }
  push(b)
  if(points.length<2) push({x:a.x+1,y:a.y})
  const length=points.at(-1).d
  for(let i=1;i<points.length;i++) {
    const p=points[i-1],q=points[i]
    q.angle=Math.atan2(q.y-p.y,q.x-p.x)
  }
  function at(fraction) {
    const d=clamp(fraction,0,1)*length
    for(let i=1;i<points.length;i++) {
      const p=points[i-1],q=points[i]
      if(q.d<d) continue
      const t=(d-p.d)/(q.d-p.d)
      return {x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t,angle:q.angle}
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
  return {points,at,hit,length,ends:[a,b]}
}
