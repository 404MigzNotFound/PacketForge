export default {
  name:'ARP Spoofing', icon:'layers', duration:60, level:'Hard',
  description:'False address announcements share a simulated bridge with legitimate ARP messages.',
  hint:'This lab models a bridged firewall. Drop ARP from 10.0.0.250/32 with port * and allow ordinary announcements.',
  interval:0.27, damage:1.05,
  sample:()=>({protocol:'ARP',srcIP:'10.0.0.250',port:null,payload:'Conflicting gateway mapping'})
}
