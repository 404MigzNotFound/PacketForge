export default {
  name:'Port Scan', icon:'scan', duration:60, level:'Medium',
  description:'One simulated client is contacting different service ports across the network.',
  hint:'Find the repeating source in the log. Match its single address with /32 and use * for all destination ports.',
  interval:0.34, damage:1.2,
  sample:i=>({protocol:'TCP',srcIP:'192.0.2.86',port:[21,22,23,25,80,139,443,8080,3306][i%9],payload:'Probe · service discovery'})
}
