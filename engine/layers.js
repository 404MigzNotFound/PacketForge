import {ink,shape,line,oval,noise} from './terrain.js'
import {clamp} from './camera.js'

export function surface(w,h) {
  const layer=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas')
  layer.width=w;layer.height=h
  return layer
}

export function drawCable(c,wire,kind) {
  c.save()
  const fiber=kind==='fiber'
  c.lineJoin=c.lineCap='round'
  c.beginPath()
  for(const p of wire.points)c.lineTo(p.x,p.y+3)
  c.strokeStyle='#0d1518a1';c.lineWidth=11;c.stroke()
  c.beginPath()
  for(const p of wire.points)c.lineTo(p.x,p.y)
  function strand(color,width) {
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  if(fiber) {
    strand('#75ebcb20',20);strand('#97fada30',14)
    strand('#151f28',10);strand('#307872',7.5)
    strand('#62d6ac',4.5);strand('#d3ffdb',2)
  } else {
    strand('#111d24',10.6);strand('#7f4333',8.1);strand('#db7440',6.2)
    c.beginPath()
    const step=Math.max(4.6,wire.length/220)
    for(let d=2;d<wire.length;d+=step) {
      const p=wire.at(d/wire.length),u=Math.cos(p.angle),v=Math.sin(p.angle)
      c.moveTo(p.x-u*1.7-v*3,p.y-v*1.7+u*3)
      c.lineTo(p.x+u*1.7+v*3,p.y+v*1.7-u*3)
    }
    strand('#833e2a',1.65)
    c.beginPath()
    for(let d=2;d<wire.length;d+=step) {
      const p=wire.at(d/wire.length),u=Math.cos(p.angle),v=Math.sin(p.angle)
      c.moveTo(p.x+u*1.4+v*.6,p.y+v*1.4-u*.6)
      c.lineTo(p.x-u*.3+v*2.7,p.y-v*.3-u*2.7)
    }
    strand('#ffc283',1.5)
  }
  c.restore()
}

// The jacket is behind the hardware. Draw its plug and strain relief over the
// front metalwork, exactly at the two points used by wire.at(0) and wire.at(1).
export function drawPlug(c,end,kind) {
  const fiber=kind==='fiber'
  const {x,y,length,dir}=end
  c.save();c.translate(x,y);c.transform(dir,.16,0,1,0,0)
  if(length>16) {
    line(c,[[9,0],[length,0]],'#19232b',9.5)
    line(c,[[9,0],[length,0]],fiber?'#48aa99':'#cc6a3c',6.8)
    line(c,[[10,-1],[length,-1]],fiber?'#c7ffdf':'#ffa76b',2)
    if(!fiber) for(let i=17;i<length-1;i+=4.6) line(c,[[i-1,2.5],[i+1,-2.5]],'#904631',1.25)
  }
  shape(c,[[-1,-4],[4,-7],[11,-6],[12,3],[7,6],[0,5]],fiber?'#8eaba8':'#c2b89c',ink,1.35)
  shape(c,[[0,-4],[4,-6],[10,-5],[7,-3]],'#eff0db')
  if(!fiber) {
    for(let i=1;i<=5;i+=1.6)line(c,[[i,-2],[i,2]],'#9f6328',.9)
    line(c,[[2,-4],[6,-8],[12,-8]],'#e7dabe',1.4)
  }
  shape(c,[[7,-5],[13,-5],[17,-3],[17,3],[13,5],[7,5]],fiber?'#2d817d':'#b55132',ink,1.35)
  line(c,[[8,-3.5],[13,-3.5],[16,-2]],fiber?'#8cebd2':'#ffae65',1.8)
  for(let i=9;i<16;i+=2.5)line(c,[[i,-1],[i,3]],ink,1)
  c.restore()
}

export function paintDevice(c,n,p,img,night) {
  if(!img?.width)return
  c.save()
  c.translate(p.x,p.y)
  const wide=['switch','router','firewall'].includes(n.type)
  const size=wide?74:57
  const reach=wide?16:34
  const skew=wide?20:3
  shape(c,[[-size,0],[skew,33],[size+reach,11],[size+reach-8,-10],[8,-30]],'#10161960')
  oval(c,6,5,size,24,'#09161650')
  oval(c,1,3,size*.86,21,'#0a121796')
  if(night)c.filter='brightness(79%) saturate(82%)'
  c.drawImage(img,-88,-153,176,198)
  c.restore()
}

export function label(c,n,p,online,scale,night,compact) {
  const k=clamp((compact ? .74 : 1)/scale,.82,compact?1.96:1.18)
  c.save()
  c.font='800 13.5px "Plus Jakarta Sans",sans-serif'
  const name=n.name.length>20?n.name.slice(0,19)+'…':n.name
  const w=Math.max(98,Math.min(163,c.measureText(name).width+31))
  const h=39
  const side=compact?({gateway:-1,router:1,firewall:-1,switch:1}[n.type]||0):0
  const x=p.x+side*((n.type==='router'?73:59)+w*k/2)-(compact&&n.type==='dns'?18:0)
  const y=side?p.y-(n.type==='switch'?60:21)-h*k/2:p.y+(n.type==='web'?30:37)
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

const lamps={
  gateway:[[-9, -1.5],[25,-139,1],[26,-21]],
  router:[[12,12],[16,14],[20,16,1]],
  firewall:[[-12,13],[-6,16,1],[0,19,1],[59,-14.5,1]],
  switch:Array.from({length:12},(_,i)=>{
    const x=9.5+i*7.8
    return [x-71,-23+x*.5-(i%3?18:8)-4.2,i%4===0]
  }),
  dns:[[-40,-29],[-27,-22.5],[-14,-16],[-8,2,1],[39,-21.5,1]],
  web:Array.from({length:6},(_,i)=>[-12,-82.75+i*11.5,i===4]),
  db:Array.from({length:10},(_,i)=>[i%2?-5.5:-31.5,(i%2?-56.75:-69.75)+12*Math.floor(i/2),i%3===0])
}

function inspectionGate(c,t,night) {
  c.save()
  c.transform(1,.5,0,1,-68,-10)
  const y=-27+(1+Math.sin(3.8*t))*9
  c.fillStyle=night?'#fa6b3e45':'#ffac5526'
  c.fillRect(7,-28,37,20)
  line(c,[[7,y],[44,y]],'#ff66334d',7)
  line(c,[[7,y],[44,y]],'#ff742e',3)
  line(c,[[7,y],[44,y]],'#ffed98',1.2)
  for(const x of [6,46]) {
    line(c,[[x,-28],[x,-7]],'#ff9141',1.65)
    oval(c,x,y,2.2,2.2,'#fffac5')
  }
  c.restore()
}

export function lighting(c,p,type,night,time,index) {
  const lights=lamps[type]
  for(let i=0;i<lights.length;i++) {
    const [x,y,amber]=lights[i]
    const on=Math.sin(time*(3.5+i%5)+index*11+i*7)>-.28
    const v=amber?'#ffb14c':'#65ffad'
    const a=p.x+x,b=p.y+y
    const size=type==='switch'?1.35:type==='db'?1.5:1.9
    if(night||on) oval(c,a,b,size*(night?3.4:2),size*(night?3.4:2),v+(on?'42':'20'))
    if(type==='web') {
      line(c,[[a-4,b-2],[a+4,b+2]],on?v:'#356566',2.1)
    } else oval(c,a,b,size,size,on?v:amber?'#a56935':'#438370',ink,.45)
  }
  if(type==='firewall') {
    c.save();c.translate(p.x,p.y);inspectionGate(c,time,night);c.restore()
  }
  if(type==='web') for(const y of [-81,-45]) {
    c.save();c.transform(1,-.5,0,1,p.x+28,p.y+10+y)
    c.rotate(time*3.7)
    c.beginPath()
    for(let j=0;j<7;j++) {
      c.rotate(2*Math.PI/7)
      c.moveTo(1,-6);c.quadraticCurveTo(-3,-9,-1,-12)
    }
    c.lineWidth=2;c.strokeStyle=night?'#7cc2bd':'#acc6c4';c.stroke()
    c.restore()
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
  c.save();c.translate(p.x-46,p.y-18)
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
