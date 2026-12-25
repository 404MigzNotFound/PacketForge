export default {
  name:'DDoS SYN Flood', icon:'waves', duration:60, level:'Easy',
  description:'A burst of simulated TCP connection requests is overloading the web server.',
  hint:'Look at the source range of the SYN events. Drop TCP traffic from 198.51.100.0/24 to port 443 while keeping other clients online.',
  interval:0.16, damage:0.6, target:'web',
  sample:i=>({protocol:'TCP',srcIP:'198.51.100.'+(1+i*17%253),port:443,payload:'SYN · connection burst'})
}
