import {devices} from './devices.js'

// A gateway is an ingress, and application servers never forward traffic.
export function routes({nodes,links}) {
  const routes = []
  const neighbors = new Map(nodes.map(n=>[n.id,[]]))
  for (const {a,b} of links) {
    neighbors.get(a).push(b)
    neighbors.get(b).push(a)
  }
  const byId = new Map(nodes.map(n=>[n.id,n]))
  for (const source of nodes.filter(n=>n.type === 'gateway')) {
    const seen = new Set([source.id])
    const queue = [[source]]
    for (const path of queue) {
      const last = path.at(-1)
      if (devices[last.type].endpoint) {
        routes.push(path)
        continue
      }
      for (const id of neighbors.get(last.id)) {
        if (seen.has(id)) continue
        seen.add(id)
        const node = byId.get(id)
        if (node.type !== 'gateway') queue.push([...path,node])
      }
    }
  }
  return routes
}
