import {mission,recordFor} from '../scenarios/missions.js'
import {ipOf,includes,cidr} from './ipv4.js'
import {any} from './acl.js'

const external=last=>[1,2,3,4,last]
const web=external(6),dns=external(5)
const client='203.0.113.45'
const flow=(key,path,srcIP,protocol,port,payload,malicious=false)=>({key,path,srcIP,protocol,port,payload,malicious})
const https=flow('https',web,client,'TCP',443,'HTTPS · client')
const lookup=flow('dns',dns,'203.0.113.18','UDP',53,'DNS · client')
const traffic={
  subnet:[
    flow('web',web,'10.0.1.12','HTTP',80,'Web · return path'),
    flow('db',external(7),'10.0.1.46','TCP',5432,'Database · return path')
  ],
  vlan:[
    flow('staff',[5,4,7],null,'TCP',443,'Staff → Servers'),
    flow('guest',[6,4,7],null,'TCP',443,'Guest → Servers',true),
    flow('lateral',[6,4,5],null,'TCP',445,'Guest → Staff',true)
  ],
  nat:[
    flow('https',web,'192.0.2.10','TCP',443,'Public HTTPS'),
    flow('ssh',web,'192.0.2.83','TCP',22,'Public SSH',true)
  ],
  trust:[
    https,flow('telnet',web,client,'TCP',23,'Telnet',true),
    flow('spoof',web,'10.45.0.5','TCP',443,'Spoofed HTTPS',true),
    lookup,flow('smb',web,'203.0.113.18','TCP',445,'SMB',true),
    flow('forged',dns,'10.0.0.19','UDP',53,'Spoofed DNS',true),
    flow('other',web,client,'TCP',8080,'Unapproved service',true)
  ],
  flood:[
    flow('client',web,client,'TCP',443,'Client · 3/s'),
    flow('burst',web,'192.0.2.70','TCP',443,'SYN burst · 9/s',true),
    flow('syn',web,null,'TCP',443,'Half-open SYN',true),
    flow('bot',web,null,'TCP',443,'Bot · 198.51.100.0/24',true)
  ],
  breach:[
    flow('host',[7,4,5],null,'TCP',445,'Host 07 → DNS',true),
    https,flow('injection',web,'192.0.2.50','SQLi',80,'SQLi alert',true),
    lookup,flow('scan',web,'192.0.2.86','TCP',22,'Scanner alert',true)
  ]
}

const drop=(p,reason)=>{p.action='DROP';p.reason=reason}
const status=(pass,value)=>({pass,value})
const flag=ok=>status(ok,ok?'OK':'Fix')

export class Puzzle {
  constructor(net) {
    this.net=net
    this.spec=mission(net.mission.id)
    this.nodes=new Map(net.nodes.map(n=>[n.id,n]))
    this.flows=traffic[this.spec.id].map(f=>({
      ...f,path:f.path.map(id=>this.nodes.get(id)),count:0,next:0
    }))
    this.epoch=0
    this.stage=0
    this.rates=new Map()
    this.changed()
  }

  get config() {return this.net.mission}
  get rules() {return this.nodes.get(3).rules}

  changed() {
    const key=JSON.stringify([this.config,this.rules,this.net.nodes.map(n=>n.address)])
    if(key===this.signature) return
    this.signature=key
    this.epoch++
    this.samples=new Map()
    // An ACL edit cannot reconnect a quarantined switch port.
    this.stage=this.spec.id==='breach'&&this.stage&&this.config.vlan===999?1:0
    this.update()
  }

  spawn(sim) {
    const flood=this.spec.id==='flood'
    for(const [index,f] of this.flows.entries()) {
      if(flood) {
        if(sim.time+1e-7<f.next) continue
        f.next+=1/[3,9,2,2][index]
      } else {
        if(sim.time<sim.nextGood) return
        if(index!==sim.serial%this.flows.length) continue
        sim.nextGood=sim.time+.18
      }
      f.count++
      const {path,key,protocol,payload,malicious}=f
      const p={id:++sim.serial,epoch:this.epoch,key,path,hop:0,phase:0,age:0,matches:[],action:'TRANSIT',
        srcIP:f.srcIP||ipOf(path[0]),dstIP:ipOf(path.at(-1)),protocol,port:f.port,payload,malicious,
        mbits:protocol==='UDP' ? .75 : malicious ? .5 : 3,delay:4+path.length*3}
      if(key==='bot') p.srcIP='198.51.100.'+(1+(f.count*37)%254)
      if(key==='syn') p.srcIP='192.0.2.'+(100+f.count%140)
      if(key==='scan') p.port=[22,3389,443,445][f.count%4]
      if(this.spec.id==='nat') p.dstIP=ipOf(this.nodes.get(2))
      if(malicious) sim.attacks++
      else sim.offered++
      sim.active.push(p)
    }
  }

  arrive(p,node,time) {
    const c=this.config
    if(c.id==='flood'&&node.type==='firewall') {
      const recent=(this.rates.get(p.srcIP)||[]).filter(t=>time-t<.99999)
      recent.push(time)
      this.rates.set(p.srcIP,recent)
      if(p.action==='DROP') return
      if(c.cookies&&p.key==='syn') return drop(p,'SYN cookie · handshake incomplete')
      if(c.limit&&recent.length>c.limit) return drop(p,'Rate limit · '+recent.length+'/s')
    }
    if(p.action==='DROP') return
    if(c.id==='subnet'&&node===p.path.at(-1)) {
      const gw=c.gateways[node.id-6]
      if(includes(node.address,p.srcIP)) return drop(p,'ARP timeout · client mistaken for local host')
      if(gw!==ipOf(this.nodes.get(2))) return drop(p,'Unreachable gateway · '+gw)
      p.reason='Reply via '+gw
    }
    if(c.id==='vlan'&&node.type==='switch') {
      const src=c.tags[p.path[0].id-5],dst=c.tags[p.path.at(-1).id-5]
      p.reason='VLAN '+src+' → '+dst
      if(src!==dst&&c.restrict&&!(src===10&&dst===30)) drop(p,p.reason+' · restricted')
    }
    if(c.id==='nat'&&node.type==='router') {
      p.original=p.dstIP+':'+p.port
      const mapping=c.forwards.find(row=>row.port===p.port)
      if(!mapping) return drop(p,'No static mapping')
      p.dstIP=mapping.ip
      p.port=mapping.target
      p.reason='Static PAT → '+p.dstIP+':'+p.port
      if(p.dstIP!==ipOf(this.nodes.get(6))||![22,8443].includes(p.port)) return drop(p,'No listener · '+p.dstIP+':'+p.port)
      if(p.key==='https'&&p.port!==8443) drop(p,'Wrong service · expected HTTPS')
    }
    if(c.id==='breach'&&node.type==='switch'&&p.key==='host'&&c.vlan===999) drop(p,'VLAN 999 · quarantine')
  }

  observe(p) {
    if(p.epoch!==this.epoch) return
    const samples=this.samples.get(p.key)||[]
    let ok=p.malicious===(p.action==='DROP')
    if(p.key==='bot') {
      const rule=this.rules[p.matches.at(-1)?.rule-1]
      const range=rule&&cidr(rule.source)
      ok=ok&&range?.width===24&&includes(rule.source,'198.51.100.1')
    }
    if(p.key==='burst') ok=ok&&p.reason?.startsWith('Rate limit')
    if(p.key==='syn') ok=ok&&p.reason?.startsWith('SYN cookie')
    if(p.key==='ssh') ok=ok&&!this.config.forwards.some(r=>r.port===22||r.target===22)
    samples.push({ok,bits:p.mbits})
    if(samples.length>4) samples.shift()
    this.samples.set(p.key,samples)
    this.update()
  }

  measure(keys,min=100,weighted=false) {
    let good=0,total=0
    for(const key of keys) {
      const samples=this.samples.get(key)
      if(!samples||samples.length<(key==='scan'?4:2)) return status(false,'…')
      for(const sample of samples) {
        const units=weighted?sample.bits:1
        total+=units
        if(sample.ok) good+=units
      }
    }
    return status(good*100>=total*min,Math.floor(good*100/total)+'%')
  }

  update() {
    const rate=(...args)=>this.measure(...args)
    const c=this.config
    switch(c.id) {
      case 'subnet':
        this.goals=[rate(['web'],95),rate(['db'],95)]
        break
      case 'vlan': {
        const count=c.tags.filter((n,i)=>n===(i+1)*10).length
        this.goals=[status(count===3,count+'/3'),rate(['staff'],95),rate(['guest','lateral'])]
        break
      }
      case 'nat':
        this.goals=[rate(['https'],95),rate(['ssh'])]
        break
      case 'trust': {
        const last=this.rules.at(-1)
        const closed=last?.action==='DROP'&&last.protocol==='ANY'&&last.source===any&&last.port==='*'&&
          this.rules.every(r=>r.action==='DROP'||(r.protocol==='TCP'&&r.port==='443')||(r.protocol==='UDP'&&r.port==='53'))
        this.goals=[rate(['dns','https'],95),rate(['telnet','smb','spoof','forged','other']),flag(closed)]
        break
      }
      case 'flood':
        this.goals=[rate(['client'],95),rate(['syn','burst']),rate(['bot'])]
        break
      case 'breach': {
        // Each stage needs fresh traffic after the previous gate opens.
        const host=this.stage>=1?flag(true):rate(['host'])
        const threat=this.stage>=2?flag(true):this.stage===1?rate(['scan','injection']):status(false,'—')
        const service=this.stage===2?rate(['dns','https'],99,true):status(false,'—')
        this.goals=[host,threat,service]
        if(this.stage===0&&host.pass || this.stage===1&&threat.pass) {
          this.stage++
          this.epoch++
          this.samples.clear()
        }
        break
      }
    }
  }

  result(sim) {
    const expired=this.spec.duration>0 && sim.time>=this.spec.duration
    const passed=sim.hp>0&&!expired&&this.goals.every(g=>g.pass)
    if(!passed&&!expired&&sim.hp>0) return null
    const ms=Math.max(1,Math.round(sim.time*1000))
    return {passed,ms,health:Math.ceil(sim.hp),...(passed?recordFor(this.spec.id,ms):{})}
  }
}
