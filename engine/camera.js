export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)

export class Camera {
  constructor() {
    this.scale=this.base=1
    this.x=this.y=0
    this.vertical=false
    this.stretch=1
  }
  project(p) {
    return this.vertical ? {x:p.y*1.12,y:p.x*.78} : {x:p.x*this.stretch,y:p.y}
  }
  screen(node) {
    const p=this.project(node)
    return {x:p.x*this.scale+this.x, y:p.y*this.scale+this.y}
  }
  world(point) {
    const x=(point.x-this.x)/this.scale, y=(point.y-this.y)/this.scale
    return this.vertical ? {x:y/.78,y:x/1.12} : {x:x/this.stretch,y}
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
    this.stretch=this.vertical ? 1 : clamp(width/Math.max(1,height)*.52,1,1.4)
    const points=nodes.length ? nodes.map(n=>this.project(n)) : [{x:0,y:0}]
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
    const left=Math.min(...xs), right=Math.max(...xs), top=Math.min(...ys), bottom=Math.max(...ys)
    const available=this.vertical ? height-109 : height-28
    this.scale=this.base=Math.min(1.38,Math.max(100,width-28)/(right-left+(this.vertical?196:170)),Math.max(120,available)/(bottom-top+162))
    this.x=width/2-(left+right)*this.scale/2
    this.y=height/2-((top+bottom)/2+19)*this.scale+(this.vertical?5:0)
  }
}
