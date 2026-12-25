export function drawTrace(canvas,values,color) {
  const scale=Math.min(window.devicePixelRatio||1,2)
  const w=canvas.clientWidth,h=canvas.clientHeight
  if (!w || !h) return
  if (canvas.width!==Math.round(w*scale) || canvas.height!==Math.round(h*scale)) {
    canvas.width=Math.round(w*scale)
    canvas.height=Math.round(h*scale)
  }
  const c=canvas.getContext('2d')
  c.setTransform(scale,0,0,scale,0,0)
  c.clearRect(0,0,w,h)
  c.lineWidth=1
  c.strokeStyle=document.documentElement.dataset.theme==='night'?'#faddaa21':'#7466422d'
  c.beginPath()
  for(let i=0;i<=12;i++) {
    const x=Math.floor(i*(w-1)/12)+.5
    c.moveTo(x,0);c.lineTo(x,h)
  }
  for(let i=0;i<=4;i++) {
    const y=Math.floor(i*(h-1)/4)+.5
    c.moveTo(0,y);c.lineTo(w,y)
  }
  c.stroke()
  const max=Math.max(16,...values)*1.12
  const path=new Path2D()
  let y=h-3
  path.moveTo(0,y)
  for(let i=0;i<72;i++) {
    const v=values[i+values.length-72]||0
    y=h-3-(h-6)*v/max
    path.lineTo((w-4)*i/71,y)
  }
  c.strokeStyle=color;c.lineWidth=1.65;c.lineJoin='round'
  c.stroke(path)
  path.lineTo(w-4,h);path.lineTo(0,h)
  c.fillStyle=color+'21';c.fill(path)
  c.beginPath();c.arc(w-4,y,3,0,Math.PI*2)
  c.fillStyle=color;c.fill()
}
