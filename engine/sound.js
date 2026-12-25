import {read,save} from '../core/storage.js'

export class Sound {
  muted=!!read('muted',false)
  lastDrop=0

  unlock() {
    if (this.muted || !window.AudioContext) return
    try {
      this.context??=new AudioContext()
      if (this.context.state==='suspended') this.context.resume().catch(()=>{})
    } catch { this.context=null }
  }

  toggle() {
    this.muted=!this.muted
    save('muted',this.muted)
    this.unlock()
    this.play('snap')
  }

  tone(from,to,length,volume,type='sine',delay=0) {
    const ctx=this.context
    const o=ctx.createOscillator(),g=ctx.createGain(),start=ctx.currentTime+delay
    o.type=type
    o.frequency.setValueAtTime(from,start)
    o.frequency.exponentialRampToValueAtTime(to,start+length)
    g.gain.setValueAtTime(.0001,start)
    g.gain.exponentialRampToValueAtTime(volume,start+.003)
    g.gain.exponentialRampToValueAtTime(.0001,start+length)
    o.connect(g).connect(ctx.destination)
    o.start(start)
    o.stop(start+length+.01)
  }

  play(name='click') {
    if (this.muted || this.context?.state!=='running') return
    if (name==='snap') {
      this.tone(1500,180,.045,.12,'triangle')
      this.tone(800,80,.085,.12,'square',.035)
    } else if (name==='drop') {
      if (this.context.currentTime-this.lastDrop<.26) return
      this.lastDrop=this.context.currentTime
      this.tone(165,37,.14,.16)
    } else if (name==='alert') {
      this.tone(620,620,.24,.1)
      this.tone(880,880,.32,.09,'sine',.13)
    } else this.tone(880,240,.055,.07,'triangle')
  }
}
