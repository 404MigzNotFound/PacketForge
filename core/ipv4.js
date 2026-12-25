export function address(value) {
  if (typeof value !== 'string') return null
  const parts = value.split('.')
  if (parts.length !== 4 || parts.some(x => !/^(0|[1-9]\d{0,2})$/.test(x) || +x > 255)) return null
  return parts.reduce((sum, x) => sum * 256 + +x, 0)
}

export function cidr(value) {
  if (typeof value !== 'string') return null
  const [ip, width, ...extra] = value.split('/')
  const number = address(ip)
  if (extra.length || number === null || !/^(0|[1-9]\d?)$/.test(width) || +width > 32) return null
  const size = 2 ** (32 - +width)
  const network = Math.floor(number / size) * size
  return {ip, width: +width, network, end: network + size - 1}
}

export function includes(range, ip) {
  const parsed = cidr(range), number = address(ip)
  return !!parsed && number !== null && number >= parsed.network && number <= parsed.end
}

export const ipOf = node => node.address.split('/')[0]
