export default {
  name:'SQL Injection Wave', icon:'database', duration:60, level:'Medium',
  description:'Marked database injection attempts arrive alongside legitimate web requests.',
  hint:'SQLi is a separate protocol label in this lab. Drop that label and keep normal HTTP requests flowing.',
  interval:0.41, damage:1.6, target:'web',
  sample:i=>({protocol:'SQLi',srcIP:'192.0.2.'+(2+i*19%250),port:80,payload:'Invalid query · login form'})
}
