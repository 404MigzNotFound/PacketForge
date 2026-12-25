import {devices} from '../core/devices.js'
import {Camera,distance,clamp} from './camera.js'
import {cable} from './cables.js'
import {grid,drawCable,drawDevice,surface,glow} from './layers.js'

export class Board {
  camera=new Camera()
  sprites={}
  routes=new Map()
  cache=surface(1,1)
  glows=[glow('#12f5a6'),glow('#ef4444')]
  hits=[]
  dirty=true
  selected=null
  hover=null
  pointer=null

  constructor(root,sim) {
    this.root=root
    this.sim=sim
    this.canvas=root.querySelector('.motion')
    this.ctx=this.canvas.getContext('2d')
    this.back=root.querySelector('.substrate')
    for (const type in devices) {
      const sprite=new Image()
      sprite.onload=()=>{this.dirty=true}
      sprite.src=new URL('../assets/'+type+'.svg',import.meta.url)
      this.sprites[type]=sprite
    }
    Promise.all([document.fonts.load('bold 15px "Space Grotesk"'),document.fonts.load('500 13px "JetBrains Mono"')]).then(()=>this.dirty=true)
    this.observer=new ResizeObserver(()=>this.resize())
    this.observer.observe(root)
    this.resize()
  }

  resize() {
    this.w=this.root.clientWidth
    this.h=this.root.clientHeight
    this.dpr=Math.min(3,devicePixelRatio||1,Math.sqrt(7000000/Math.max(1,this.w*this.h)))
    this.canvas.width=Math.round(this.w*this.dpr)
    this.canvas.height=Math.round(this.h*this.dpr)
    this.fit()
  }

  fit() {
    this.camera.fit(this.sim.net.nodes,this.w,this.h)
    this.dirty=true
    this.updateZoom()
  }

  zoom(factor,p={x:this.w/2,y:this.h/2}) {
    this.camera.zoom(factor,p)
    this.updateZoom()
  }

  updateZoom() {
    this.root.querySelector('#zoom-value').textContent=Math.round(this.camera.scale/this.camera.base*100)+'%'
  }

  cacheScene() {
    const {camera:a,dpr,sim}=this, net=sim.net
    const pad=this.pad=96
    const w=this.w+2*pad,h=this.h+2*pad
    const width=Math.ceil(w*dpr),height=Math.ceil(h*dpr)
    if (this.back.width!==width || this.back.height!==height) {
      this.back.width=this.cache.width=width
      this.back.height=this.cache.height=height
      this.back.style.width=w+'px'
      this.back.style.height=h+'px'
    }
    this.snapshot={scale:a.scale,x:a.x,y:a.y}
    const c=this.cache.getContext('2d',{alpha:false})
    c.setTransform(dpr,0,0,dpr,0,0)
    grid(c,w,h,a.x+pad,a.y+pad,a.scale)
    c.translate(a.x+pad,a.y+pad)
    c.scale(a.scale,a.scale)
    this.routes.clear()
    const nodes=new Map(net.nodes.map(n=>[n.id,a.project(n)]))
    const linked=new Set()
    for(const link of net.links) {
      const wire=cable(nodes.get(link.a),nodes.get(link.b),a.vertical)
      linked.add(link.a);linked.add(link.b)
      drawCable(c,wire,link.kind)
      this.routes.set(link.a+'-'+link.b,{wire,link,reverse:false})
      this.routes.set(link.b+'-'+link.a,{wire,link,reverse:true})
    }
    this.textScale=clamp((a.vertical ? .84 : 1)/a.scale,.94,a.vertical ? 1.88 : 1.32)
    for(const n of net.nodes) {
      drawDevice(c,n,nodes.get(n.id),this.sprites[n.type],this.side(n),this.textScale,linked.has(n.id))
    }
    this.back.getContext('2d',{alpha:false}).drawImage(this.cache,0,0)
    this.dirty=false
  }

  side(n) {return this.camera.vertical && !devices[n.type].endpoint}

  transform() {
    const a=this.camera
    if (this.dirty) this.cacheScene()
    const s=this.snapshot,scale=a.scale/s.scale
    const x=a.x-(s.x+this.pad)*scale,y=a.y-(s.y+this.pad)*scale
    const now=performance.now()
    const moving=x!==this.tx || y!==this.ty || scale!==this.ts
    if (moving) {
      this.back.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')'
      this.tx=x;this.ty=y;this.ts=scale;this.movedAt=now
    }
    if (x>0 || y>0 || x+(this.w+2*this.pad)*scale<this.w || y+(this.h+2*this.pad)*scale<this.h ||
        (scale!==1 && now-this.movedAt>95)) {
      this.cacheScene()
      this.back.style.transform='translate3d(-96px,-96px,0)'
      this.tx=this.ty=-96;this.ts=1
    }
  }

  hit(pos,patching=false) {
    const view=this.camera
    if (!patching) {
      const p=this.hits.find(h=>distance(h,pos)<11)
      if(p) return {packet:p.packet}
    }
    const point=view.project(view.world(pos))
    for(const node of [...this.sim.net.nodes].reverse()) {
      const p=view.project(node),x=point.x-p.x,y=point.y-p.y
      const label=this.side(node) ? x>=55 && x<220 && Math.abs(y)<24 : Math.abs(x)<76 && y>=40 && y<=85
      if ((Math.abs(x)<=49 && Math.abs(y)<=43) || label) return {node}
    }
    for(const {link,wire,reverse} of this.routes.values()) {
      if(!reverse && wire.hit(point,9/view.scale)) return {link}
    }
    return {}
  }

  draw() {
    if(!this.w || !this.h) return
    this.transform()
    const {sim,camera:a,ctx:c,dpr}=this
    c.setTransform(dpr,0,0,dpr,0,0)
    c.clearRect(0,0,this.w,this.h)
    c.save()
    c.translate(a.x,a.y)
    c.scale(a.scale,a.scale)
    const highlight=(node,color,size=51)=>{
      const p=a.project(node)
      c.strokeStyle=color;c.lineWidth=1.7
      c.beginPath();c.roundRect(p.x-size,p.y-size,size*2,size*2,14);c.stroke()
    }
    if(this.hover?.node) highlight(this.hover.node,'#a1e8db99')
    if(this.hover?.link) {
      const l=this.hover.link,route=this.routes.get(l.a+'-'+l.b)
      if(route) {
        c.strokeStyle='#86ffdd88';c.lineWidth=7
        c.beginPath()
        for (const p of route.wire.points) c.lineTo(p.x,p.y)
        c.stroke()
      }
    }
    if(this.selected) {
      highlight(this.selected,'#31e4ad')
      if(this.pointer) {
        const start=a.project(this.selected),end=a.project(a.world(this.pointer))
        c.setLineDash([7,5]);c.beginPath()
        c.moveTo(start.x,start.y);c.lineTo(end.x,end.y);c.stroke()
        c.setLineDash([])
      }
    }
    this.hits.length=0
    for(const p of sim.active) {
      const route=this.routes.get(p.path[p.hop].id+'-'+p.path[p.hop+1].id)
      if (!route) continue
      const {wire,reverse}=route
      const spot=wire.at(reverse ? 1-p.phase : p.phase)
      const bad=p.malicious
      this.hits.push({x:spot.x*a.scale+a.x,y:spot.y*a.scale+a.y,packet:p})
      c.save()
      c.translate(spot.x,spot.y);c.rotate(spot.angle+(reverse?Math.PI:0))
      c.drawImage(this.glows[+bad],-17,-17,34,34)
      c.fillStyle=bad?'#ef4444':'#12e8a7'
      c.globalAlpha=.35;c.fillRect(-15,-2,14,4);c.globalAlpha=1
      c.beginPath();c.roundRect(-5.5,-3.8,11,7.6,2);c.fill()
      c.fillStyle=bad?'#ffd9d5':'#dafff5';c.fillRect(-3,-2,6,4)
      c.restore()
    }
    for (const pulse of sim.pulses) {
      const t=clamp((sim.time-pulse.time)/.48,0,1)
      c.globalAlpha=1-t;highlight(pulse.node,'#ef4444',45+23*t)
    }
    c.restore()
  }
}
