import {PortTraffic} from './ports.js'
import {Puzzle} from './puzzle.js'
import {routes} from './routes.js'
import {packet} from './packets.js'
import {Telemetry} from './telemetry.js'
import {award,result} from './ranking.js'
import {verdict} from './acl.js'
import {scenarios} from '../scenarios/index.js'

export class Simulation {
  constructor(net,events={},random=Math.random) {
    this.events=events
    this.random=random
    this.reset(net)
  }

  reset(net) {
    this.net=net
    this.puzzle=net.mission?new Puzzle(net):null
    this.mode=this.puzzle?.spec??scenarios[net.scenario]
    this.log=[]
    this.metrics=new Telemetry()
    this.hp=100
    this.time=this.score=this.serial=this.attacks=this.prevented=this.valid=this.offered=0
    this.nextGood=0
    this.nextBad=1
    this.ended=null
    this.running=true
    this.io=null
    this.rewire()
    // Fill the initial instrument history with actual practice traffic.
    if (!this.puzzle && !this.mode.duration && this.paths.length) {
      this.time=this.nextGood=this.metrics.next=-15
      for(let i=0;i<900;i++) this.advance(1/60)
      this.time=0
    }
  }

  rewire() {
    this.active=[]
    this.pulses=[]
    this.paths=routes(this.net)
    this.targets=this.paths.filter(path=>path.at(-1).type===this.mode.target)
    if (!this.targets.length) this.targets=this.paths
    this.io=new PortTraffic(this.net,this.io)
  }

  spawn(bad) {
    const pool=bad ? this.targets : this.paths
    if (bad) this.attacks++
    else this.offered++
    if (!pool.length) return
    const path=pool[Math.floor(this.random()*pool.length)]
    const hostile=bad ? this.mode.sample(this.attacks) : null
    const p=packet(path,++this.serial,hostile,this.random)
    this.active.push(p)
  }

  finish(p) {
    const blocked=p.action==='DROP'
    if (!blocked) p.action='ALLOW'
    if (p.malicious && blocked) this.prevented++
    if (!p.malicious && !blocked) this.valid++
    if (p.malicious && !blocked) {
      const before=this.hp
      this.hp=Math.max(0,this.hp-this.mode.damage)
      if (before>=50 && this.hp<50) this.events.alert?.()
    }
    if (blocked || p.malicious) {
      this.pulses.push({node:p.path[p.hop],time:this.time})
      if (blocked) this.events.drop?.()
    }
    p.time=this.time
    this.score=Math.max(0,this.score+award(p))
    this.metrics.record(p,this.time)
    this.puzzle?.observe(p)
    this.log.unshift(p)
    if (this.log.length>350) this.log.pop()
  }

  move(p,dt) {
    const from=p.path[p.hop], next=p.path[p.hop+1]
    const path=this.io.paths.get(from.id+'-'+next.id)
    const fiber=path?.from.kind==='fiber'
    if(p.age===0) this.io.send(path,p,this.time)
    p.age+=dt
    p.phase+=dt/(fiber ? .48 : .62)
    if (p.phase<1) return true
    p.phase-=1
    p.hop++
    if (next.type==='firewall') {
      const decision=verdict(next.rules,p)
      p.matches.push({...decision,name:next.name})
      if (decision.action==='DROP') p.action='DROP'
    }
    this.puzzle?.arrive(p,next,this.time)
    this.io.receive(path,p,this.time,this.puzzle)
    if (p.action==='DROP' || p.hop===p.path.length-1) {
      this.finish(p)
      return false
    }
    this.io.send(this.io.paths.get(next.id+'-'+p.path[p.hop+1].id),p,this.time)
    return true
  }

  advance(dt) {
    if (!this.running) return
    this.time+=dt
    const timed=this.mode.duration
    if (this.puzzle) this.puzzle.spawn(this)
    else if (!timed || this.time<timed) {
      if (this.time>=this.nextGood) {
        this.spawn(false)
        this.nextGood=this.time+.135+this.random()*.15
      }
      if (timed && this.time>=this.nextBad) {
        this.spawn(true)
        this.nextBad=this.time+this.mode.interval
      }
    }
    this.active=this.active.filter(p=>this.move(p,dt))
    while(this.pulses.length && this.time-this.pulses[0].time>.48) this.pulses.shift()
    this.metrics.sample(this.time)
    if(this.puzzle) {
      const outcome=this.puzzle.result(this)
      if(outcome) {
        this.running=false
        this.ended=outcome
        this.events.end?.(outcome)
      }
    } else if (timed && (!this.hp || (this.time>=timed && !this.active.length))) {
      this.running=false
      this.ended=result(this)
      this.events.end?.(this.ended)
    }
  }

  tick(dt) {
    let remaining=Math.min(.5,dt)
    while (remaining>0 && this.running) {
      const step=Math.min(remaining,1/60)
      this.advance(step)
      remaining-=step
    }
  }
}
