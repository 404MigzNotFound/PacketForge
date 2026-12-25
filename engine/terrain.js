// The coastline has a broad shelf on the landward side and an exposed
// limestone edge facing the viewer. Free-form networks grow their own coast.
const coast=[
 [-567,-20],[-449,-79],[-410,-79],[-303,-132],[-202,-132],[-148,-105],
 [-92,-105],[13,-158],[50,-158],[142,-204],[232,-159],[271,-159],
 [391,-99],[429,-99],[489,-69],[489,-30],[448,-9],[448,22],[504,50],
 [504,125],[450,152],[450,175],[353,224],[294,224],[224,189],[128,189],
 [71,160],[13,160],[-68,119],[-110,119],[-233,181],[-302,181],[-405,130],
 [-405,101],[-543,32],[-567,20]
]

function hull(nodes) {
  const points=[]
  for(const {x,y} of nodes) for(const [u,v] of [[-131,-8],[-52,-73],[44,-73],[131,-17],[131,20],[35,93],[-47,93],[-131,28]]) {
    points.push([x+u,y+v])
  }
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  function half(list) {
    const edge=[]
    for(const p of list) {
      while(edge.length>1) {
        const a=edge.at(-2),b=edge.at(-1)
        if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0])) break
        edge.pop()
      }
      edge.push(p)
    }
    return edge.slice(0,-1)
  }
  return [...half(points),...half(points.reverse())]
}
export function shoreline(camera,positions,starter) {
  if(!starter || !positions.length) return hull(positions.length?positions:[{x:0,y:0}])
  const pts=coast.map(([x,y])=>camera.project({x,y})).map(p=>[p.x,p.y])
  return camera.vertical ? pts.reverse() : pts
}
export function noise(n) {
  const v=Math.sin(n*37.173+76.54)*12793.1
  return v-Math.floor(v)
}
export function shape(c,points,fill,stroke,width=1.5) {
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
  paint(c,fill,stroke,width)
}
export function paint(c,fill,stroke,width=1.5) {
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
  paint(c,fill,stroke,width)
}
export function inside(x,y,points) {
  let ok=false
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const [a,b]=points[i],[u,v]=points[j]
    if((b>y)!==(v>y) && x<(u-a)*(y-b)/(v-b)+a) ok=!ok
  }
  return ok
}
export const ink='#3d4439'
export function sea(c,w,h,x,y,s,night) {
  const grad=c.createLinearGradient(0,0,w*.75,h)
  grad.addColorStop(0,night?'#536264':'#cbe3dc')
  grad.addColorStop(.55,night?'#3b5255':'#a1cfc4')
  grad.addColorStop(1,night?'#34484c':'#7daea3')
  c.fillStyle=grad;c.fillRect(0,0,w,h)
  while(s<.48) s*=2
  while(s>1.6) s/=2
  const d=54*s
  c.beginPath()
  for(const k of [-.5,.5]) {
    const phase=(y-x*k)%d
    for(let j=phase-w*.5-d;j<h+w*.5+d;j+=d) {
      c.moveTo(0,j);c.lineTo(w,j+k*w)
    }
  }
  c.lineWidth=.8;c.strokeStyle=night?'#a1c9bf18':'#457e7829';c.stroke()
}

export function terrain(c,points,night) {
  c.lineJoin='round';c.lineCap='round'
  const moved=amount=>points.map(([x,y])=>[x,y+amount])
  shape(c,moved(36),'#59857750','#52867029',19)
  shape(c,moved(31),'#77b5ab',night?'#829e92':'#e1f4d7',10)
  shape(c,moved(31),'#5b774f','#394936',2.6)
  for(let i=0;i<points.length;i++) {
    const [x,y]=points[i],[a,b]=points[(i+1)%points.length]
    if(a>x) continue
    const dark=y<b
    const wall=[[x,y],[a,b],[a,b+31],[x,y+31]]
    shape(c,wall,dark?'#b4855a':'#d5a76f','#514c35',1.45)
    shape(c,[[x,y+19],[a,b+19],[a,b+26],[x,y+26]],dark?'#926947':'#bf8e5b')
    line(c,[[x,y+29],[a,b+29]],'#815c3f',2)
    const cuts=Math.floor((x-a)/22)
    for(let j=0;j<cuts;j++) {
      const t=(j+.5)/cuts,X=x+(a-x)*t,Y=y+(b-y)*t
      line(c,[[X,Y+13],[X-1,Y+18],[X+3,Y+22],[X+3,Y+26]],'#875c3d',1.25)
      line(c,[[X-9,Y+14],[X-6,Y+(dark?17:12)]],'#f2c989',2)
    }
  }
  shape(c,moved(11),'#74925e','#465632',2.2)
  shape(c,moved(5),'#91b168','#526637',1.6)
  shape(c,points,'#bed58a','#485237',2.4)
  c.save();c.clip()
  c.lineWidth=9;c.strokeStyle='#e1e9a2';c.stroke()
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
  const stride=Math.max(32,Math.sqrt((right-left)*(bottom-top)/650))
  for(let i=0;i<450;i++) {
    const x=left+noise(i+3)*(right-left),y=top+noise(i+72)*(bottom-top)
    if(i<100) {
      const r=stride*(.4+noise(i)*.7)
      shape(c,[[x-r,y],[x,y-r*.5],[x+r,y],[x,y+r*.5]],i%3?'#e6ecac43':'#84af6826')
    } else {
      const shade=i%4?'#89aa57':'#edf0aa'
      line(c,[[x-3,y-2],[x,y+1],[x+1,y-4]],shade,1.3)
      if(i%5===0) oval(c,x+5,y-1,2.7,1.5,'#fbebae')
    }
  }
  c.restore()
  if(night) shape(c,points,'#273b4b9e')
}

export function pine(c,x,y,r,night) {
  c.save();c.translate(x,y);c.scale(r,r)
  oval(c,5,0,20,7,'#394e3845')
  shape(c,[[-3,0],[-4,-20],[3,-21],[4,0],[0,2]],'#a8774b','#4d412b')
  for(const [w,v] of [[21,-12],[17,-25],[12,-37]]) {
    const z=v-w*1.65-3
    shape(c,[[0,z],[-w*.68,v-10],[-w,v-3],[-w*.72,v-2],[-w*.52,v+2],[0,v+6],[w,v-2],[w*.64,v-11]],night?'#305a50':'#639849','#324733',1.8)
    shape(c,[[0,z+3],[-w*.85,v-4],[-4,v-8]],night?'#54816b':'#a6c966')
    shape(c,[[0,z+5],[w*.88,v-3],[w*.18,v+2],[w*.35,v-6],[-1,v-5]],night?'#27483f':'#38765a')
  }
  c.restore()
}
export function shrub(c,x,y,s,night) {
  c.save();c.translate(x,y);c.scale(s,s)
  oval(c,4,2,19,6,'#45613655')
  c.beginPath();c.moveTo(-16,0);c.bezierCurveTo(-22,-10,-15,-18,-8,-16)
  c.bezierCurveTo(-3,-29,12,-23,12,-14);c.bezierCurveTo(24,-13,21,3,12,4);c.quadraticCurveTo(-9,9,-16,0)
  paint(c,night?'#476658':'#7aaf51',ink,1.7)
  line(c,[[-11,-11],[-6,-12],[0,-17],[4,-16]],night?'#688778':'#bdd96b',4)
  oval(c,4,-6,2,2,'#f9dd9a');oval(c,10,-9,1.9,2,'#f39050')
  c.restore()
}
export function lamp(c,x,y,night) {
  c.save();c.translate(x,y)
  oval(c,4,0,12,4,'#38483455')
  line(c,[[0,0],[0,-37]],'#39372b',5)
  line(c,[[-1,-2],[-1,-37]],'#c4935a',1.7)
  oval(c,0,0,5,2.5,'#765739',ink)
  shape(c,[[-5,-32],[-7,-45],[7,-45],[5,-32]],night?'#ffdd71':'#fff4bf','#41362a',2)
  shape(c,[[-9,-45],[0,-53],[9,-45]],'#cf6944','#3f382b',2)
  line(c,[[0,-45],[0,-33]],'#4f4334',1.2)
  if(night) {
    const light=c.createRadialGradient(0,-38,1,0,-38,48)
    light.addColorStop(0,'#ffdd77db');light.addColorStop(.35,'#ef933856');light.addColorStop(1,'#ffb53600')
    c.fillStyle=light;c.fillRect(-50,-88,100,100)
    oval(c,0,0,24,9,'#ffcc5838')
  }
  c.restore()
}

function fence(c,x,y,n,dir) {
  const u=x+n*20,v=y+n*10*dir
  for(const d of [-5,-13]) {
    line(c,[[x,y+d],[u,v+d]],'#66442e',6)
    line(c,[[x,y+d-1],[u,v+d-1]],'#dfaa68',3)
  }
  for(let j=0;j<=n;j++) {
    const a=x+20*j,b=y+10*j*dir
    line(c,[[a,b],[a,b-18]],'#684833',7)
    line(c,[[a-1,b-2],[a-1,b-17]],'#c38d52',3.5)
    oval(c,a,b-18,3.4,1.9,'#ffda91','#724e30',1)
  }
}

export function landscape(c,border,buildings,wires,starter,vertical,night,toMap) {
  const lamps=[]
  const space=(x,y,r)=>inside(x,y,border) && !buildings.some(p=>Math.abs(p.x-x)<r+61 && y>p.y-65 && y<p.y+92) && !wires.some(w=>w.hit({x,y},r+13))
  if(starter && !vertical) {
    for(const [x,y,n,dir] of [[-331,-81,4,-1],[-133,-83,3,1],[313,-109,3,1],[-302,154,3,1],[311,201,2,1]]) {
      const p=toMap({x,y});fence(c,p.x,p.y,n,dir)
    }
  }
  for(let i=0;i<border.length;i++) {
    const [a,b]=border[i],[u,v]=border[(i+1)%border.length]
    const x=(a+u)*.477,y=(b+v)*.452
    if(!space(x,y,10)) continue
    if(i%4===0) {
      lamp(c,x,y,night);lamps.push({x,y})
    } else {
      pine(c,x,y,.63+noise(i+9)*.39,night)
      if(space(x-17,y+8,6)) shrub(c,x-17,y+8,.62,night)
    }
  }
  if(starter&&!vertical) {
    const wood=[[-386,-62],[-357,-60],[-372,-42],[-270,-93],[-225,-95],[-205,-76],[-186,-88],[-154,-60],[39,-99],[284,-106],[271,-91],[415,-52],[444,89],[468,108],[-393,88],[15,120],[37,122],[15,105],[231,121],[-124,84]]
    wood.sort((a,b)=>a[1]-b[1]).forEach(([x,y],i)=>{
      const p=toMap({x,y})
      if(space(p.x,p.y,7)) pine(c,p.x,p.y,.65+noise(i)*.58,night)
    })
  }
  for(const p of buildings) {
    for(const side of [-1,1]) {
      const x=p.x+side*70,y=p.y+9
      if(inside(x,y,border)&&!wires.some(w=>w.hit({x,y},19))) shrub(c,x,y,.74,night)
    }
    const x=p.x-78,y=p.y-10
    if(space(x,y,2)&&!lamps.some(q=>Math.hypot(q.x-x,q.y-y)<72)) {
      lamp(c,x,y,night);lamps.push({x,y})
    }
  }
  for(let i=0;i<60;i++) {
    const [u,v]=border[i%border.length]
    const x=u*(.65+noise(i)*.31),y=v*(.67+noise(i+100)*.28)
    if(!space(x,y,6)) continue
    if(i%4===1) shrub(c,x,y,.56,night)
    else {
      for(let j=0;j<3;j++){
        const a=x+j*5,b=y+noise(j+i)*7
        line(c,[[a,b],[a-1,b-5]],'#65813d',1.5)
        oval(c,a-1,b-6,2.6,2.3,j===1?'#ee9051':'#ffefba','#ad893e',.6)
      }
    }
  }
  return lamps
}
