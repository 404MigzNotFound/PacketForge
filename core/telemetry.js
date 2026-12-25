export class Telemetry {
  constructor() {
    this.allowed=0
    this.blocked=0
    this.window=[]
    this.throughput=[]
    this.latency=[]
    this.next=0
  }
  record(p,time) {
    if (p.action==='DROP') this.blocked++
    else {
      this.allowed++
      this.window.push({time,bits:p.mbits,ms:p.delay+(p.malicious ? 35 : 0)})
    }
  }
  sample(time) {
    if (time<this.next) return
    this.next=time+.16
    while (this.window.length && time-this.window[0].time>1) this.window.shift()
    const n=this.window.length
    this.throughput.push(this.window.reduce((sum,s)=>sum+s.bits,0))
    this.latency.push(this.window.reduce((sum,s)=>sum+s.ms,0)/(n||1))
    for (const values of [this.throughput,this.latency]) if (values.length>72) values.shift()
  }
}
