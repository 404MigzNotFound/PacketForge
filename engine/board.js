import {devices} from '../core/devices.js'
import {Camera,locationOf,distance,clamp} from './camera.js'
import {portName,vlanAt,accepts} from '../core/ports.js'
import {cable,allocatePorts,jack,pickPort} from './cables.js'
import {outline,grid,workbench,shape} from './terrain.js'
import {drawCable,drawPlug,paintDevice,label,surface,drawParcel,lighting,impact} from './layers.js'

const frameOf=a=>({x:a.x,y:a.y,scale:a.scale})
const night=()=>document.documentElement.dataset.theme==='night'

export class Board {
  camera=new Camera()
  sprites={}
  routes=new Map()
  positions=new Map()
  linked=new Set()
  cache=surface(1,1)
  hits=[]
  labels=[]
  dirty=true
  selected=null
  hover=null
  pointer=null
  dragging=null
  motion=matchMedia('(prefers-reduced-motion: reduce)')

  constructor(root,sim) {
    this.root=root
    this.water=document.getElementById('water')
    this.zoomLabel=root.querySelector('#zoom-value')
    this.sim=sim
    this.canvas=root.querySelector('.motion')
    this.portTip=document.createElement('div')
    this.portTip.id='port-tip'
    this.portTip.hidden=true
    root.append(this.portTip)
    this.ctx=this.canvas.getContext('2d')
    this.back=root.querySelector('.substrate')
    for (const type in devices) {
      const sprite=new Image()
      sprite.onload=()=>{this.dirty=true}
      sprite.src=new URL('../assets/'+type+'.svg?bench=1',import.meta.url)
      this.sprites[type]=sprite
    }
    Promise.all([document.fonts.load('800 13px "Plus Jakarta Sans"'),document.fonts.load('550 11px "JetBrains Mono"')]).then(()=>this.dirty=true)
    this.observer=new ResizeObserver(()=>this.resize())
    this.observer.observe(root)
    this.resize()
  }

  resize() {
    this.w=this.root.clientWidth
    this.h=this.root.clientHeight
    this.dpr=clamp(devicePixelRatio||1,1,2)
    this.canvas.width=Math.round(this.w*this.dpr)
    this.canvas.height=Math.round(this.h*this.dpr)
    this.fit()
  }

  location(n) {return locationOf(n)}
  screen(n) {return this.camera.screen(this.location(n))}

  fit() {
    this.flight=this.home=this.focused=null
    this.camera.fit(this.sim.net.nodes.map(locationOf),this.w,this.h)
    this.dirty=true
    this.updateZoom()
  }
  zoom(factor,p={x:this.w/2,y:this.h/2}) {
    this.flight=null
    this.camera.zoom(factor,p)
    this.updateZoom()
  }
  updateZoom() {
    const percent=Math.round(this.camera.scale/this.camera.base*100)
    if(this.percent===percent)return
    this.percent=percent
    this.zoomLabel.textContent=percent+'%'
  }
  fly(node) {
    const a=this.camera,from=frameOf(a)
    if(!node && !this.home) return
    let to=this.home
    if(node) {
      this.home??=from
      const p=a.project(locationOf(node))
      const scale=Math.min(2.5,Math.max(a.base*1.55,1.04,a.scale))
      const spot=this.w<640 ? .5 : .34
      to={x:this.w*spot-p.x*scale,y:this.h*.53-p.y*scale,scale}
    } else this.home=null
    this.focused=node
    this.flight={start:performance.now(),from,to}
  }
  animate(now) {
    if(!this.flight) return
    const {start,from,to}=this.flight
    const t=this.motion.matches?1:clamp((now-start)/400,0,1)
    const v=t*t*(3-2*t)
    for(const key of ['x','y','scale']) this.camera[key]=from[key]+(to[key]-from[key])*v
    if(t===1) {
      Object.assign(this.camera,to)
      this.flight=null;this.dirty=true
    }
    this.updateZoom()
  }

  setDrag(node) {
    if(this.dragging!==node) {
      this.dragging=node;this.dirty=true
      this.dragImage=null
      const img=node&&this.sprites[node.type]
      if(img?.naturalWidth) {
        // Keep moving a detailed rack independent of the SVG drawing cost.
        const k=clamp(Math.ceil(this.dpr*this.camera.scale),1,4)
        this.dragImage=surface(176*k,198*k)
        this.dragImage.getContext('2d').drawImage(img,0,0,176*k,198*k)
      }
    }
  }
  wire(link) {
    const {a,b}=link
    const wire=cable(this.positions.get(a),this.positions.get(b),this.camera.vertical,this.ports.get(link))
    this.routes.set(a+'-'+b,{link,wire,reverse:false})
    this.routes.set(b+'-'+a,{link,wire,reverse:true})
    return wire
  }

  cacheScene() {
    const {camera:a,dpr,sim}=this,net=sim.net
    const pad=this.pad=112
    const w=this.w+2*pad,h=this.h+2*pad
    const width=Math.ceil(w*dpr),height=Math.ceil(h*dpr)
    if (this.back.width!==width || this.back.height!==height) {
      this.back.width=this.cache.width=width
      this.back.height=this.cache.height=height
      this.back.style.width=w+'px'
      this.back.style.height=h+'px'
    }
    const dark=this.dark=night()
    this.snapshot=frameOf(a)
    grid(this.water,a)
    this.positions.clear()
    this.linked.clear()
    this.routes.clear()
    this.labels.length=0
    for(const n of net.nodes) this.positions.set(n.id,a.project(locationOf(n)))
    // Freeze the bare workbench while a chassis is in hand. Removing the
    // chassis from the static layer no longer redraws the PCB or its traces.
    const view=[width,height,dpr,a.scale,a.x,a.y,dark].join('/')
    const k=dpr*a.scale,x=dpr*(a.x+pad),y=dpr*(a.y+pad)
    if(!this.dragging||view!==this.deckView) {
      const deck=this.cache.getContext('2d')
      deck.resetTransform()
      deck.clearRect(0,0,width,height)
      deck.setTransform(k,0,0,k,x,y)
      const nodes=Array.from(this.positions.values())
      workbench(deck,outline(nodes),nodes,dark)
      this.deckView=view
    }
    const c=this.back.getContext('2d')
    c.resetTransform()
    c.globalCompositeOperation='copy'
    c.drawImage(this.cache,0,0)
    c.globalCompositeOperation='source-over'
    c.setTransform(k,0,0,k,x,y)
    c.lineJoin=c.lineCap='round'
    this.ports=allocatePorts(net,this.positions,sim.io.plan)
    const plugs=[]
    this.movingLinks=[]
    for(const l of net.links) {
      const wire=this.wire(l)
      this.linked.add(l.a);this.linked.add(l.b)
      if(this.dragging && (this.dragging.id===l.a||this.dragging.id===l.b)) {
        this.movingLinks.push(l)
      } else {
        drawCable(c,wire,l.kind)
        plugs.push({wire,kind:l.kind})
      }
    }
    this.order=net.nodes.slice().sort((u,v)=>this.positions.get(u.id).y-this.positions.get(v.id).y)
    for(const n of this.order) {
      if(this.dragging!==n) paintDevice(c,n,this.positions.get(n.id),this.sprites[n.type],dark)
    }
    for(const {wire,kind} of plugs) for(const end of wire.ends) drawPlug(c,end,kind)
    for(const n of this.order) if(this.dragging!==n) {
      this.labels.push(label(c,n,this.positions.get(n.id),this.linked.has(n.id),a.scale,dark,a.vertical))
    }
    this.dirty=false
  }

  transform(now) {
    const a=this.camera
    if(this.dirty || this.dark!==night()) this.cacheScene()
    const s=this.snapshot,scale=a.scale/s.scale
    const x=a.x-(s.x+this.pad)*scale,y=a.y-(s.y+this.pad)*scale
    if(x!==this.tx || y!==this.ty || scale!==this.ts) {
      this.back.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')'
      grid(this.water,a)
      this.tx=x;this.ty=y;this.ts=scale;this.movedAt=now
    }
    if(x>0 || y>0 || x+(this.w+2*this.pad)*scale<this.w || y+(this.h+2*this.pad)*scale<this.h ||
        (scale!==1&&!this.flight&&now-this.movedAt>95)) {
      this.cacheScene()
      this.back.style.transform='translate3d(-'+this.pad+'px,-'+this.pad+'px,0)'
      this.tx=this.ty=-this.pad;this.ts=1
    }
  }

  hit(pos,patching=false) {
    const a=this.camera
    const point=a.project(a.world(pos))
    for(const box of this.labels) {
      if(point.x>=box.x&&point.x<=box.x+box.w&&point.y>=box.y&&point.y<=box.y+box.h) return {node:box.node}
    }
    for(let i=this.order?.length-1;i>=0;i--) {
      const node=this.order[i],p=this.positions.get(node.id)
      const x=point.x-p.x,y=point.y-p.y
      if(Math.abs(x)>76||y < -49||y>24) continue
      const port=pickPort(node,x,y,a.scale)
      if(port) return {node,port}
    }
    if(!patching) {
      const hit=this.hits.find(h=>distance(h,pos)<Math.max(9,7*a.scale))
      if(hit) return {packet:hit.packet}
    }
    for(const node of [...this.order||[]].reverse()) {
      const p=this.positions.get(node.id),x=point.x-p.x,y=point.y-p.y
      const {type}=node
      const top={gateway:-143,router:-62,firewall:-84,switch:-68,dns:-106,web:-141,db:-129}[type]
      const wide=type==='router'||type==='switch'||type==='firewall'
      if(type==='router'&&((Math.abs(x+25-(y+56)*.14)<7&&y>=-136&&y<-53)||
          (Math.abs(x-61+(y+19)*.14)<7&&y>=-98&&y<-16))) return {node}
      if(Math.abs(x)<(wide?73:56)&&y>=top&&y<=34) return {node}
    }
    for(const {link,wire,reverse} of this.routes.values()) {
      if(!reverse && wire.hit(point,Math.max(10,9/a.scale))) return {link}
    }
    return {}
  }

  portLights(c) {
    const {sim,camera:a}=this
    const hover=this.dragging?null:this.hover
    const node=hover?.node
    const target=hover?.port&&sim.io.get(node.id,hover.port)
    const tip=this.portTip
    if(!target) {if(!tip.hidden) tip.hidden=true}
    else {
      const p=this.positions.get(node.id),socket=jack(node,hover.port)
      const x=p.x+socket.x,y=p.y+socket.y
      const vlan=vlanAt(sim.net,node,hover.port)
      const label=portName(node,hover.port)+(vlan===null?'':vlan?' · VLAN '+vlan:' · Trunk')
      const occupied=target.link
      const ok=!occupied&&(!this.patchKind||accepts(node,target.n,this.patchKind))
      const state=occupied?'RX '+target.rx+'  TX '+target.tx:ok?'Free':'Change medium'
      const str=label+' · '+state
      if(tip.textContent!==str) tip.textContent=str
      if(tip.hidden) tip.hidden=false
      const t='translate3d('+clamp(x*a.scale+a.x-101,5,this.w-209)+'px,'+
        clamp(y*a.scale+a.y-55,4,this.h-55)+'px,0)'
      if(t!==this.tipPosition) {tip.style.transform=t;this.tipPosition=t}
      c.beginPath();c.arc(x,y,Math.max(6,8/a.scale),0,Math.PI*2)
      c.lineWidth=4/a.scale;c.strokeStyle='#1e242b';c.stroke()
      c.lineWidth=2/a.scale;c.strokeStyle=ok?'#86ffc3':'#ffca62';c.stroke()
    }
    for(const port of sim.io.connected) {
      const elapsed=sim.time-port.last
      if(elapsed>.27) continue
      const base=this.positions.get(port.node.id),socket=jack(port.node,port.n)
      const x=base.x+socket.x,y=base.y+socket.y
      c.beginPath();c.arc(x,y-4,2.1,0,Math.PI*2)
      c.fillStyle=sim.time-port.lastDrop<.27?'#ff714a':port.direction==='rx'?'#73ffc4':'#ffce61'
      c.fill()
    }
  }

  covered(spot) {
    for(const box of this.labels) {
      if(spot.x>box.x-4&&spot.x<box.x+box.w+4&&spot.y>box.y-1&&spot.y<box.y+box.h+9)return true
    }
    return false
  }
  draw() {
    if(!this.w || !this.h) return
    if(this.dpr!==clamp(devicePixelRatio||1,1,2)) this.resize()
    const now=performance.now()
    this.animate(now);this.transform(now)
    const {sim,camera:a,ctx:c,dpr,dark,dragging}=this
    const time=this.motion.matches?0:now/1000
    c.setTransform(dpr,0,0,dpr,0,0)
    c.clearRect(0,0,this.w,this.h)
    c.save()
    c.translate(a.x,a.y);c.scale(a.scale,a.scale)
    c.lineCap=c.lineJoin='round'
    if(dragging) {
      const point=a.project(locationOf(dragging))
      const prev=this.positions.get(dragging.id)
      const moved=prev.x!==point.x||prev.y!==point.y
      this.positions.set(dragging.id,point)
      for(const link of this.movingLinks) {
        const wire=moved?this.wire(link):this.routes.get(link.a+'-'+link.b).wire
        drawCable(c,wire,link.kind)
      }
      paintDevice(c,dragging,point,this.dragImage||this.sprites[dragging.type],dark)
      for(const link of this.movingLinks) {
        const {wire}=this.routes.get(link.a+'-'+link.b)
        for(const end of wire.ends) drawPlug(c,end,link.kind)
      }
      label(c,dragging,point,this.linked.has(dragging.id),a.scale,dark,a.vertical)
    }
    const highlight=(node,color)=>{
      const p=this.positions.get(node.id)
      if(!p)return
      const {x,y}=p
      shape(c,[[x-74,y-4],[x,y+27],[x+74,y-4],[x+74,y+5],[x,y+33],[x-74,y+5]],color+'66',color,2.8)
    }
    if(this.hover?.node&&!this.hover.port)highlight(this.hover.node,'#fff1be')
    if(this.focused)highlight(this.focused,'#ffc15a')
    if(this.hover?.link) {
      const l=this.hover.link,route=this.routes.get(l.a+'-'+l.b)
      if(route) {
        c.strokeStyle='#ffdc7790';c.lineWidth=9;c.beginPath()
        for (const p of route.wire.points)c.lineTo(p.x,p.y)
        c.stroke()
      }
    }
    if(this.selected) {
      highlight(this.selected,'#ff9b45')
      const base=this.positions.get(this.selected.id)
      const socket=this.selectedPort&&jack(this.selected,this.selectedPort)
      const start=socket?{x:base.x+socket.x,y:base.y+socket.y}:base
      if(socket) {
        c.beginPath();c.arc(start.x,start.y,7,0,Math.PI*2)
        c.lineWidth=2;c.strokeStyle='#ffce61';c.stroke()
      }
      if(start&&this.pointer) {
        const end=a.project(a.world(this.pointer))
        c.setLineDash([7,5]);c.lineWidth=3;c.strokeStyle=dark?'#ffdf81':'#a44027'
        c.beginPath();c.moveTo(start.x,start.y);c.lineTo(end.x,end.y);c.stroke();c.setLineDash([])
      }
    }
    for(const n of this.order)if(this.sprites[n.type]?.naturalWidth)lighting(c,this.positions.get(n.id),n.type,dark,time,n.id)
    this.portLights(c)
    this.hits.length=0
    for(const p of sim.active) {
      const from=p.path[p.hop],next=p.path[p.hop+1]
      const route=this.routes.get(from.id+'-'+next.id)
      if(!route)continue
      const {wire,reverse}=route
      const spot=wire.at(reverse?1-p.phase:p.phase)
      if(this.covered(spot))continue
      const inspect=next.type==='firewall'&&p.phase>.67 || from.type==='firewall'&&p.phase<.17
      this.hits.push({x:spot.x*a.scale+a.x,y:spot.y*a.scale+a.y-5,packet:p})
      drawParcel(c,spot.x,spot.y,spot.angle+(reverse?Math.PI:0),p.malicious,inspect,a.scale,dark)
    }
    for(const pulse of sim.pulses) {
      const p=this.positions.get(pulse.node.id)
      if(p)impact(c,p,clamp((sim.time-pulse.time)/.48,0,1))
    }
    c.restore()
  }
}
