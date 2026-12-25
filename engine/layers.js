export function surface(width,height) {
  const layer=typeof OffscreenCanvas==='function' ? new OffscreenCanvas(width,height) : document.createElement('canvas')
  layer.width=width
  layer.height=height
  return layer
}

export function grid(ctx,w,h,x,y,scale) {
  while (scale<.65) scale*=2
  while (scale>1.45) scale/=2
  const gap=22*scale
  ctx.fillStyle='#0e1116'
  ctx.fillRect(0,0,w,h)
  ctx.fillStyle='#35404c'
  for(let i=x%gap;i<w;i+=gap) for(let j=y%gap;j<h;j+=gap) {
    ctx.fillRect(i-.8,j-.8,1.55,1.55)
  }
  ctx.fillStyle='#46515c'
  const step=gap*5
  for(let i=x%step;i<w;i+=step) for(let j=y%step;j<h;j+=step) {
    ctx.fillRect(i-3.6,j-.55,7.2,1.1)
    ctx.fillRect(i-.55,j-3.6,1.1,7.2)
  }
}

export function drawCable(c,wire,kind) {
  const points=wire.points
  c.lineCap='round';c.lineJoin='round'
  c.beginPath()
  for (const p of points) c.lineTo(p.x,p.y)
  c.strokeStyle='#070b10'
  c.lineWidth=6;c.stroke()
  c.strokeStyle=kind==='fiber'?'#39ddcb':'#25c596'
  c.lineWidth=2.3;c.stroke()
  for(const p of [points[0],points.at(-1)]) {
    c.beginPath();c.arc(p.x,p.y,4,0,Math.PI*2)
    c.fillStyle='#081912';c.fill()
    c.lineWidth=1.7;c.stroke()
    c.beginPath();c.arc(p.x,p.y,1.6,0,Math.PI*2)
    c.fillStyle='#86ffe3';c.fill()
  }
}

export function glow(color) {
  const s=surface(80,80),c=s.getContext('2d')
  const g=c.createRadialGradient(40,40,0,40,40,40)
  g.addColorStop(0,color+'c0');g.addColorStop(.4,color+'46');g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(0,0,80,80)
  return s
}

export function drawDevice(c,n,point,asset,side,textScale,online) {
  c.save()
  c.translate(point.x,point.y)
  if(asset?.naturalWidth) c.drawImage(asset,-52,-50,104,98)
  const labelX=side ? 63 : 0,labelY=side ? -2 : 56
  c.translate(labelX,labelY)
  c.scale(textScale,textScale)
  c.textAlign=side?'left':'center'
  c.font='bold 15px "Space Grotesk", sans-serif'
  c.lineWidth=4;c.strokeStyle='#0e1116'
  const label=n.name.length>20?n.name.slice(0,19)+'…':n.name
  const center=side?12:5
  const led=side ? 0 : -Math.min(c.measureText(label).width,152)/2-5
  c.strokeText(label,center,0,152)
  c.fillStyle='#f0f4fa';c.fillText(label,center,0,152)
  c.beginPath();c.arc(led,-5,3.1,0,Math.PI*2)
  c.fillStyle=online?'#32df98':'#f59e0b';c.fill()
  c.font='500 12.5px "JetBrains Mono", monospace'
  const address=n.address.split('/')[0]
  c.strokeText(address,side?12:0,18)
  c.fillStyle='#9eabba';c.fillText(address,side?12:0,18)
  c.restore()
}
