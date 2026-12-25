import {cidr, includes} from './ipv4.js'

export const protocols = ['TCP', 'UDP', 'ICMP', 'HTTP', 'SQLi', 'ARP']
export const any = '0.0.0.0/0'
export const allowAll = {action:'ALLOW', protocol:'ANY', source:any, port:'*'}

export function readRule({action, protocol, source, port}) {
  if (!['ALLOW','DROP'].includes(action) || !['ANY',...protocols].includes(protocol)) throw Error('Choose an action and protocol.')
  if (!cidr(source)) throw Error('Use a source CIDR such as 192.0.2.0/24.')
  if (port !== '*' && (!['number','string'].includes(typeof port) || !/^[1-9]\d{0,4}$/.test(port) || +port > 65535)) throw Error('Use a port from 1 to 65535 or * for any port.')
  if (['ICMP','ARP'].includes(protocol) && port !== '*') throw Error('Use * for protocols without ports.')
  return {action, protocol, source, port:String(port)}
}

export function verdict(rules, packet) {
  const index = rules.findIndex(r => (r.protocol === 'ANY' || r.protocol === packet.protocol)
    && (r.port === '*' || r.port === String(packet.port))
    && includes(r.source, packet.srcIP))
  return {action: rules[index]?.action ?? 'ALLOW', rule:index + 1}
}
