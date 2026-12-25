export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)

// Display positions for the original starter anchors. Shared networks retain
// their original coordinates. A moved device uses its free-form position.
const campus={
  gateway:[-408,0,-438,-20], router:[-208,0,-244,96],
  firewall:[-8,0,-50,-36], switch:[192,0,144,84],
  dns:[410,-183,144,-133], web:[410,0,354,-55], db:[410,183,365,151]
}
export function locationOf(node) {
  const slot=campus[node.type]
  return slot && slot[0]===node.x && slot[1]===node.y ? {x:slot[2],y:slot[3]} : node
}

export class Camera {
  scale=1
  base=1
  x=0
  y=0
  vertical=false
  stretch=1
  project(p) {
    return this.vertical ? {x:p.y*1.62,y:p.x*.9} : {x:p.x*this.stretch,y:p.y}
  }
  screen(node) {
    const p=this.project(node)
    return {x:p.x*this.scale+this.x,y:p.y*this.scale+this.y}
  }
  world(point) {
    const x=(point.x-this.x)/this.scale, y=(point.y-this.y)/this.scale
    return this.vertical ? {x:y/.9,y:x/1.62} : {x:x/this.stretch,y}
  }
  zoom(factor,anchor) {
    const next=clamp(this.scale*factor,Math.min(.18,this.base),Math.max(3,this.base*3))
    const ratio=next/this.scale
    this.x=anchor.x+(this.x-anchor.x)*ratio
    this.y=anchor.y+(this.y-anchor.y)*ratio
    this.scale=next
  }
  fit(nodes,width,height) {
    this.vertical=width<680 && width<height*1.38
    this.stretch=this.vertical?1:clamp(width/Math.max(1,height-100)*.465,1,1.42)
    const points=nodes.length?nodes.map(n=>this.project(n)):[{x:0,y:0}]
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
    const available=Math.max(135,height-(this.vertical?152:102))
    const wide=Math.max(140,width-(this.vertical?14:28))/(right-left+(this.vertical?223:268)*this.stretch)
    this.scale=this.base=Math.min(1.45,wide,available/(bottom-top+(this.vertical?217:265)))
    this.x=width/2-(left+right)*this.scale/2
    this.y=height/2-((top+bottom)/2+(this.vertical?-4:10))*this.scale+(this.vertical?6:0)
  }
}
