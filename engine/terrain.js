export const ink='#1e242b'
export function noise(n) {
  const v=Math.sin(n*37.173+76.54)*12793.1
  return v-Math.floor(v)
}
export function shape(c,points,fill,stroke,width=1.5) {
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
  if(fill) {c.fillStyle=fill;c.fill()}
  if(stroke) {c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
export function line(c,points,stroke,width=1) {
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.strokeStyle=stroke;c.lineWidth=width;c.stroke()
}
export function oval(c,x,y,rx,ry,fill,stroke,width=1.4) {
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
  if(fill) {c.fillStyle=fill;c.fill()}
  if(stroke) {c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function inside(x,y,points) {
  let ok=false
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const [a,b]=points[i],[u,v]=points[j]
    if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a) ok=!ok
  }
  return ok
}

// Clip the rectangular stock to the two projected 2:1 axes. The margin is
// measured in scene units so all four bevels survive free-form layouts.
export function outline(positions) {
  const nodes=positions.length?positions:[{x:0,y:0}]
  const extreme=(fn,op)=>op(...nodes.map(fn))
  const x0=extreme(p=>p.x,Math.min)-115,x1=extreme(p=>p.x,Math.max)+115
  const y0=extreme(p=>p.y,Math.min)-83,y1=extreme(p=>p.y,Math.max)+95
  let edge=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
  for(const u of [-1,1]) for(const v of [-2,2]) {
    const limit=extreme(p=>u*p.x+v*p.y,Math.max)+(v>0?224:199)
    const out=[]
    for(let i=0;i<edge.length;i++) {
      const [a,b]=edge[i],[x,y]=edge[(i+1)%edge.length]
      const from=u*a+v*b-limit,to=u*x+v*y-limit
      if(from<=0) out.push([a,b])
      if(from*to<0) out.push([a+(x-a)*from/(from-to),b+(y-b)*from/(from-to)])
    }
    edge=out
  }
  return edge
}

export function grid(element,camera) {
  let s=camera.scale
  while(s<1) s*=2
  while(s>=2) s/=2
  const x=camera.x-Math.round(camera.x/(108*s))*108*s
  const y=camera.y-Math.round(camera.y/(54*s))*54*s
  element.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+s+')'
}

function edgeBand(c,x,y,a,b,night,idx) {
  if(x-a<=0) return
  const span=x-a,tilt=(y-b)/span
  const shaded=tilt<0
  c.save()
  c.transform(1,tilt,0,1,a,b)
  const band=(height,size,color)=>{
    c.fillStyle=color;c.fillRect(0,height,span,size)
  }
  band(0,36,shaded?'#34434c':'#52636a')
  band(32,4,'#2c353e')
  band(30,1.6,shaded?'#728189':'#adbbc0')
  band(10,19,'#322a27')
  band(11,16,shaded?'#ad623c':'#da8d53')
  band(11,2,shaded?'#db9559':'#ffbc77')
  band(25,2,shaded?'#78442e':'#b7683d')
  band(5,1.6,'#efb469')
  band(7,2,shaded?'#46595c':'#92a6a5')
  c.beginPath();c.rect(0,0,span,35);c.clip()
  const grain=Math.min(56,Math.ceil(span/8))
  for(let i=0;i<grain;i++) {
    const s=noise(i+11*idx)*span-18,t=14+noise(i+52)*10
    line(c,[[s,t],[s+8,t-.6],[s+noise(i+7)*54+11,t+.5]],i%3?'#80422870':'#ffd28394',.78)
    line(c,[[s,30+i%4],[s+22,30+i%4]],'#b3bec04b',.6)
  }
  for(const pos of [0,span-14]) {
    c.fillStyle=shaded?'#45525b':'#66777a'
    c.fillRect(pos,6,14,26)
    line(c,[[pos,6],[pos,32],[pos+14,32],[pos+14,6]],ink,1.4)
    line(c,[[pos+1,7],[pos+1,30]],'#99aeb2',1.1)
    for(const h of [12,26]) {
      oval(c,pos+7,h,2.6,2.7,'#e4bd77',ink,1)
      line(c,[[pos+6,h+1],[pos+8,h-1]],ink,1)
    }
  }
  if(span>168) {
    const start=span*.5-35
    c.fillStyle='#3b484e';c.fillRect(start,11,70,16)
    for(let j=0;j<10;j++) {
      const X=start+8+6*j
      line(c,[[X,15],[X-3,23]],ink,3.4)
      line(c,[[X+2,15],[X-1,23]],'#839596',1)
    }
  }
  if(night) band(0,35,'#151b235e')
  c.restore()
  line(c,[[x,y],[x,y+35],[a,b+35],[a,b]],ink,1.8)
}

function via(c,x,y,r=2) {
  oval(c,x,y,r,r*.62,'#d8a362','#604e33',.65)
  oval(c,x,y,r*.5,r*.31,'#192925')
}

function traces(c,edge,night) {
  const xs=edge.map(p=>p[0]),ys=edge.map(p=>p[1])
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
  const count=Math.min(95,Math.ceil((x1-x0)*(y1-y0)/9800))
  c.save()
  c.globalAlpha=night ? .55 : .72
  for(let i=0;i<count;i++) {
    const x=x0+(x1-x0)*noise(i+2),y=y0+(y1-y0)*noise(77+i)
    const width=32+noise(i+4)*48,height=12+noise(i+30)*26
    c.save();c.translate(x,y);c.scale(i%2?1:-1,i%3?1:-1)
    const colors=['#936645','#7c6341','#577363','#ad7947','#69806b']
    for(let k=0;k<2+(i%3);k++) {
      const a=width+k*3,b=height+k*3
      const X=a+b+24,Y=a*.5-b*.5+12
      line(c,[[k*5,-k*2.5],[a+k*5,a*.5-k*2.5],[a+b+k*5,a*.5-b*.5-k*2.5],[X+k*5,Y-k*2.5]],colors[i%5],i%3?1.05:1.35)
      via(c,k*5,-k*2.5)
      via(c,X+k*5,Y-k*2.5)
    }
    c.restore()
  }
  c.restore()
}

function post(c,x,y,night) {
  c.save();c.translate(x,y)
  oval(c,3,1,15,8,'#0c151a80')
  oval(c,0,0,13,6.8,'#bf8848','#162327',1.8)
  oval(c,0,-2,12.4,6.5,'#fed283','#6c4928',1)
  const hex=[[0,-6],[10,-3],[10,3],[0,6],[-10,3],[-10,-3]]
  shape(c,[[10,-13],[10,0],[0,3],[-10,0],[-10,-13]],'#b57232',ink,1.55)
  shape(c,[[-9,-13],[0,-10],[0,2],[-9,-1]],'#e9a854')
  line(c,[[-7,-10],[-7,-2]],'#ffda82',1.6)
  c.translate(0,-13)
  shape(c,hex,night?'#d99d48':'#fdd27e',ink,1.5)
  line(c,[[-8,-3],[0,-5.5],[7,-3.5]],'#fff1b3',1.3)
  oval(c,0,0,4.8,2.7,'#3d3930','#a16b32',1.25)
  line(c,[[-3,1],[2,1]],'#bb8247',.9)
  c.restore()
}

function capacitor(c,x,y,s) {
  c.save();c.translate(x,y);c.scale(s,s)
  oval(c,3,1,10,4,'#111c20aa')
  shape(c,[[-7,-13],[7,-13],[7,0],[4,3],[-4,3],[-7,0]],'#354754',ink,1.2)
  line(c,[[-4,-12],[-4,1]],'#98b2ab',2.8)
  line(c,[[5,-11],[5,0]],'#14252f',1.5)
  oval(c,0,-13,7.5,4,'#cbd4c9',ink,1.25)
  line(c,[[-4,-15],[4,-11]],'#788789',1)
  line(c,[[-4,-11],[4,-15]],'#788789',1)
  c.restore()
}

function components(c,x,y,dir,variant) {
  if(variant===0) {
    capacitor(c,x-7,y-3*dir,.91);capacitor(c,x+7,y+3*dir,.76)
    return
  }
  c.save();c.transform(1,.5*dir,-1,.5*dir,x,y)
  if(variant===1) {
    for(let k=-2;k<=2;k++) {
      c.fillStyle='#ccab6f';c.fillRect(4*k-1,-12,2,24)
    }
    c.fillStyle='#131e20';c.fillRect(-12,-8,24,16)
    c.fillStyle='#394444';c.fillRect(-10,-7,20,12)
    oval(c,-7,-4,1.6,1.6,'#d59b57')
    line(c,[[-2,-2],[6,-2]],'#62716d',1)
  } else {
    for(let i=-1;i<=1;i++) {
      const at=i*9
      c.fillStyle='#15231e';c.fillRect(at-4,-7,8,16)
      c.fillStyle='#c2c7ae';c.fillRect(at-3,-7,6,13)
      c.fillStyle=variant===2?'#b27547':'#27343a';c.fillRect(at-3,-4,6,7)
      c.fillStyle=variant===2?'#edb26d':'#82878a';c.fillRect(at-3,-4,6,1.5)
    }
  }
  c.restore()
}

function controller(c,x,y,night) {
  c.save()
  c.translate(x,y)
  // Fan the four banks of gold legs into the copper routing on the deck.
  for(let i=0;i<4;i++) {
    c.save();c.scale(i%2?-1:1,i>1?-1:1)
    for(let j=0;j<4;j++) {
      const a=12+j*4,b=-11+j*2
      line(c,[[a,b],[a+19,b-9.5],[a+33+4*j,b-9.5],[a+44+4*j,b-15]],night?'#7a5d40':'#ad7947',1.15)
      via(c,a+44+4*j,b-15,2.1)
    }
    c.restore()
  }
  c.save();c.transform(1,.5,-1,.5,0,0)
  for(let i=0;i<4;i++) {
    c.rotate(Math.PI/2)
    for(let j=-12;j<=12;j+=4) {
      c.fillStyle='#917044';c.fillRect(j-1.45,14,2.9,8)
      c.fillStyle='#f2cf88';c.fillRect(j-1.15,14,2.3,5)
    }
  }
  c.restore()
  shape(c,[[-31,0],[0,-16],[31,0],[31,5],[0,21],[-31,5]],'#0e181d',ink,1.7)
  shape(c,[[-31,0],[0,-16],[31,0],[0,16]],'#404b4b','#111d20',2)
  line(c,[[-28,0],[0,-14],[28,0]],'#718281',1.1)
  oval(c,-20,0,2.1,1.2,'#eace96')
  c.transform(1,.5,0,1,-10,-1)
  c.fillStyle='#cfceab';c.font='bold 10px monospace';c.fillText('PF',0,0)
  line(c,[[0,3],[14,3]],'#788985',1)
  c.restore()
}

export function workbench(c,edge,nodes,night) {
  c.lineJoin=c.lineCap='round'
  const drop=(x,y)=>edge.map(([u,v])=>[x+u,y+v])
  for(const [d,w,shade] of [[49,21,'#2d584c16'],[46,12,'#263d3820'],[42,6,'#1c35312b']]) shape(c,drop(4,d),shade,shade,w)
  shape(c,drop(0,36),'#293339',ink,2.6)
  for(let i=0;i<edge.length;i++) edgeBand(c,...edge[i],...edge[(i+1)%edge.length],night,i)
  shape(c,drop(0,5),'#3b544d',ink,2)
  shape(c,drop(0,2),'#d59c52','#182725',1.2)
  shape(c,edge,night?'#1E2B27':'#23332E',ink,2)
  c.save()
  c.clip()
  traces(c,edge,night)
  c.restore()
  c.save()
  shape(c,edge,null,ink,2)
  c.clip()
  for(const [width,color] of [[20,'#243730'],[15,'#a47d4b'],[12,'#2c4339'],[6,'#456154'],[3,'#75917c']]) {
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  c.restore()
  const mid=edge.reduce(([x,y],[a,b])=>[x+a/edge.length,y+b/edge.length],[0,0])
  const pins=[]
  for(let i=0;i<edge.length;i++) {
    const [a,b]=edge[i],[u,v]=edge[(i+1)%edge.length]
    const len=Math.hypot(u-a,v-b)
    const center=t=>{
      const x=a+(u-a)*t,y=b+(v-b)*t
      const dx=mid[0]-x,dy=mid[1]-y,d=Math.hypot(dx,dy*2)||1
      return [x+dx/d*36,y+dy/d*36]
    }
    const [x,y]=center(0)
    const clear=(x,y,r)=>!nodes.some(n=>Math.abs(x-n.x)<r+67&&y>n.y-96-r&&y<n.y+93+r)
    if(clear(x,y,1)&&!pins.some(([u,v])=>Math.hypot(x-u,y-v)<48)) pins.push([x,y])
    const count=Math.min(12,Math.floor(len/61))
    for(let j=1;j<=count;j++) {
      const [x,y]=center(j/(count+1))
      if(clear(x,y,13)&&inside(x,y,edge)) components(c,x,y,(u-a)*(v-b)<0?-1:1,(j+2*i)%5)
    }
  }
  for(const [x,y] of pins)post(c,x,y,night)
  const xs=edge.map(p=>p[0]),ys=edge.map(p=>p[1])
  const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys)
  const slots=w>h?[[.31,.22],[.54,.75]]:[[.25,.27],[.72,.43]]
  for(const [u,v] of slots) {
    const x=Math.min(...xs)+w*u,y=Math.min(...ys)+h*v
    if(inside(x-70,y-30,edge)&&inside(x+70,y+30,edge)&&
      !nodes.some(n=>Math.abs(x-n.x)<116&&y>n.y-140&&y<n.y+106)) controller(c,x,y,night)
  }
}
