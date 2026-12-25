import {ink,shape,line,oval,noise,inside} from './terrain.js'
import {clamp} from './camera.js'

export function surface(w,h) {
  const layer=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas')
  layer.width=w;layer.height=h
  return layer
}
export function drawCable(c,wire,kind) {
  c.lineJoin=c.lineCap='round'
  c.beginPath()
  for(const p of wire.points) c.lineTo(p.x,p.y)
  for(const [color,width] of [['#93895c',21],['#f7d99a',18],['#b8945e',13],['#493f32',10],['#343832',7],[kind==='fiber'?'#62ada7':'#da8853',4]]) {
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  for(let i=9;i<wire.length-3;i+=29) {
    const p=wire.at(i/wire.length)
    c.save();c.translate(p.x,p.y);c.rotate(p.angle)
    for(const dir of [-1,1]) {
      c.fillStyle='#564a39';c.fillRect(-2,dir*6.5-1.8,4,3.6)
      c.fillStyle='#f7d892';c.fillRect(-1,dir*6.5-1.3,2,2.6)
    }
    c.restore()
  }
  for(const t of [0,1]) {
    const p=wire.at(t)
    c.save();c.translate(p.x,p.y);c.rotate(p.angle)
    c.fillStyle='#413c31';c.fillRect(-8,-7,16,14)
    c.fillStyle='#c1bb99';c.fillRect(-7,-5,14,6)
    c.fillStyle='#786e5b';c.fillRect(-5,-5,3,9);c.fillRect(2,-5,3,9)
    c.restore()
  }
}

export function paintDevice(c,n,p,img,night) {
  if(!img?.naturalWidth)return
  c.save()
  c.translate(p.x,p.y)
  oval(c,10,7,72,26,'#644a2644')
  shape(c,[[-59,3],[8,39],[80,3],[61,-20],[0,-33]],'#39472155')
  if(img?.naturalWidth) {
    if(night) c.filter='brightness(78%) saturate(85%)'
    c.drawImage(img,-76,-135,152,174)
    c.filter='none'
  }
  c.restore()
}

export function label(c,n,p,online,scale,night,compact) {
  const k=clamp((compact ? .79 : 1)/scale,.82,compact?1.96:1.18)
  c.save()
  c.font='800 13.5px "Plus Jakarta Sans",sans-serif'
  const name=n.name.length>20?n.name.slice(0,19)+'…':n.name
  const w=Math.max(98,Math.min(163,c.measureText(name).width+31))
  const h=39
  const side=compact?({gateway:-1,router:1,firewall:-1,switch:1}[n.type]||0):0
  const x=p.x+side*(59+w*k/2)
  const y=side?p.y-21-h*k/2:p.y+32
  c.translate(x,y);c.scale(k,k)
  c.fillStyle='#2f362d45'
  c.beginPath();c.roundRect(-w/2,3,w,h,10);c.fill()
  c.beginPath();c.roundRect(-w/2,0,w,h,10)
  c.fillStyle=night?'#3a3731':'#fff9e9';c.fill()
  c.strokeStyle=night?'#b8a781':'#38372d';c.lineWidth=1.45;c.stroke()
  c.textAlign='center';c.fillStyle=night?'#fff4df':'#1e242b'
  c.fillText(name,5,16,w-29)
  const dot=-Math.min(w-29,c.measureText(name).width)/2-4
  oval(c,dot,11.5,3.5,3.5,online?'#10b981':'#eb9a39','#33513e',.85)
  c.fillStyle=night?'#e4d4b6':'#526058';c.font='550 11px "JetBrains Mono",monospace'
  c.fillText(n.address.split('/')[0],0,31,w-10)
  c.restore()
  return {x:x-w*k/2,y,w:w*k,h:h*k,node:n}
}

const ledPoints={
  gateway:[[-13,-7],[21,-105]],router:[[-6,-6],[23,-105],[-33,-109]],
  firewall:[[-25,-10],[-14,-2]],switch:[[-49,-11],[-25,0],[35,-70]],
  dns:[[27,-28],[-37,-61]],web:[[-3,-24],[-3,-9]],db:[[17,-56],[24,-34],[17,-9]]
}
export function lighting(c,p,type,night,time,index) {
  const lights=ledPoints[type]
  for(let i=0;i<lights.length;i++) {
    const [x,y]=lights[i]
    const on=Math.sin(time*(3+i)+index*13+i)>-.45
    if(!on&&!night) continue
    const v=type==='firewall'||y<-90?'#ffb55a':'#83f2b0'
    const a=p.x+x,b=p.y+y
    if(night) {
      oval(c,a,b,on?9:5,on?9:5,v+'20')
      oval(c,a,b,4,4,v+'48')
    }
    oval(c,a,b,on?2.25:1.55,on?2.25:1.55,on?v:'#75b58a',ink,.6)
  }
  if(type==='web') {
    for(let i=0;i<3;i++) {
      const t=(time*.38+i/3)%1
      oval(c,p.x+24+t*13+Math.sin(t*5)*3,p.y-108-t*38,3+t*6,3+t*5,'rgba(255,252,230,'+(.7-.7*t)+')')
    }
  }
}

export function drawParcel(c,x,y,angle,bad,inspection,scale,night) {
  const s=clamp(.87/scale,.84,1.32)
  const color=inspection?'#ffac34':bad?'#d96b43':'#10b981'
  c.save();c.translate(x,y)
  c.scale(s,s)
  oval(c,1,1,8,3.5,'#3d342880')
  c.translate(0,-5);c.rotate(angle)
  oval(c,0,0,12,10,color+(night?'56':'30'))
  c.lineWidth=1.65;c.strokeStyle='#283831'
  c.beginPath();c.roundRect(-8,-5,16,10,5)
  c.fillStyle=color;c.fill();c.stroke()
  line(c,[[-3,-3],[-3,3]],'#fff4c9',2.1)
  line(c,[[1,-2],[4,-2]],'#ffffe0',1.9)
  c.restore()
}
export function impact(c,p,t) {
  c.save();c.translate(p.x-38,p.y-3)
  c.globalAlpha=1-t
  oval(c,-27*t,-13*Math.sin(t*Math.PI),5*(1-t)+2,4,'#ed7644','#88371f')
  for(let j=0;j<11;j++) {
    const angle=2*Math.PI*j/11
    const d=(.55+noise(j))*t*49
    c.save();c.translate(Math.cos(angle)*d-t*13,Math.sin(angle)*d-26*t+32*t*t)
    c.rotate(t*7+j)
    c.fillStyle=['#ffcd55','#d84927','#ff8351'][j%3];c.fillRect(-3,-3,6,6)
    c.strokeStyle='#9a472b';c.lineWidth=1;c.strokeRect(-3,-3,6,6)
    c.restore()
  }
  c.restore()
}

export function waveMap(view,coast) {
  const {minX,minY,maxX,maxY}=view
  const step=Math.max(90,(maxX-minX)/20,(maxY-minY)/12)
  const samples=[]
  for(let i=Math.floor(minX/step);i<=maxX/step;i++) for(let j=Math.floor(minY/step);j<=maxY/step;j++) {
    const n=17*i+j*3
    const x=i*step+noise(n)*step
    const y=j*step+noise(n+1)*step
    if(inside(x,y,coast)||inside(x,y-38,coast)) continue
    samples.push({x,y,n,length:5+noise(n+2)*10,star:noise(n)<.12})
  }
  return samples
}

export function ripples(c,samples,time,night) {
  const water=night?'#c4efe444':'#fcfff0ac'
  for(const sample of samples) {
    const {n,length}=sample
    const x=sample.x+3*Math.sin(time*.52+n)
    const y=sample.y-1.7*Math.cos(time+n*.7)
    c.globalAlpha=.58+.32*Math.sin(time+n)
    line(c,[[x-length,y],[x+length,y]],water,2.5)
    line(c,[[x+5,y+5],[x+11,y+5]],water,1.8)
    if(sample.star) {
      line(c,[[x+18,y-9],[x+18,y-1]],water,2)
      line(c,[[x+14,y-5],[x+22,y-5]],water,2)
    }
  }
  c.globalAlpha=1
}

export function sailboat(c,x,y,time,night) {
  c.save();c.translate(x+Math.sin(time*.4)*5,y+Math.sin(1.35*time)*1.7)
  oval(c,0,4,29,7,'#396a644a')
  line(c,[[-27,1],[-30,3],[-25,6],[-17,7]],'#e5fff4',2)
  line(c,[[15,6],[30,3]],'#e5fff4',2)
  c.rotate(Math.sin(time*.8)*.055-.06)
  shape(c,[[-24,-6],[24,-6],[16,3],[-16,3]],'#cf6946','#574838',1.8)
  line(c,[[0,-2],[0,-53]],'#5f5037',2.5)
  shape(c,[[3,-48],[22,-12],[3,-12]],night?'#dab885':'#fff5d6','#63594a')
  shape(c,[[-4,-38],[-20,-12],[-4,-12]],'#f5ba69','#66523b')
  shape(c,[[1,-54],[13,-51],[1,-47]],'#eb7346','#64382b',1)
  c.restore()
}
