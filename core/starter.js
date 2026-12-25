import {insertNode,connect} from './devices.js'
import {any} from './acl.js'

export function starter() {
  const net = {version:1, scenario:'normal', nodes:[], links:[]}
  const add = (type,x,y=0) => insertNode(net,type,x,y)
  const gateway = add('gateway',-408)
  const router = add('router',-208)
  const firewall = add('firewall',-8)
  const hub = add('switch',192)
  const servers = [add('dns',410,-183),add('web',410),add('db',410,183)]
  firewall.rules.push(
    {action:'ALLOW',protocol:'UDP',source:any,port:'53'},
    {action:'ALLOW',protocol:'HTTP',source:any,port:'80'},
    {action:'DROP',protocol:'TCP',source:any,port:'23'}
  )
  connect(net,gateway.id,router.id,'fiber')
  connect(net,router.id,firewall.id,'copper')
  connect(net,firewall.id,hub.id,'copper')
  for (const server of servers) connect(net,hub.id,server.id,'copper')
  return net
}
