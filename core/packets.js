import {ipOf,cidr} from './ipv4.js'

const traffic = {
  web:[['HTTP',80,'GET /index.html'],['TCP',443,'ACK · secure session'],['HTTP',80,'GET /assets/site.css'],['TCP',443,'SYN · new session']],
  dns:[['UDP',53,'A · portal.example'],['UDP',53,'AAAA · api.example'],['TCP',53,'DNS response retry']],
  db:[['TCP',5432,'Read · inventory'],['TCP',3306,'Session keepalive'],['TCP',5432,'Read · orders']]
}

function sourceHost(gateway, random) {
  const {network,end}=cidr(gateway.address)
  const trim=end-network>1?1:0
  const address=network+trim+Math.floor(random()*(end-network+1-2*trim))
  return [24,16,8,0].map(shift=>(address>>>shift)&255).join('.')
}

export function packet(path,id,hostile=null,random=Math.random) {
  const last = path.at(-1)
  const group = traffic[last.type]
  const [protocol,port,payload] = id%17===0 ? ['ARP',null,'Address announcement'] :
    id%7===0 ? ['ICMP',null,'Echo request'] : group[Math.floor(random()*group.length)]
  const source = ipOf(path[0])
  return {
    id, path, hop:0, phase:0, age:0, action:'TRANSIT', matches:[],
    srcIP:protocol==='ARP' ? source : sourceHost(path[0],random),
    dstIP:ipOf(last), protocol, port, payload, malicious:!!hostile,
    mbits:0.8+random()*5, delay:Math.round(3+3*path.length+random()*11),
    ...hostile
  }
}
