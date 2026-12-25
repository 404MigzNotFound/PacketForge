export function rank(score) {
  if (score>=3000) return 'S'
  if (score>=1800) return 'A'
  if (score>=900) return 'B'
  if (score>=300) return 'C'
  return 'D'
}

export function award(packet) {
  if (packet.action==='DROP') return packet.malicious ? 15 : -20
  return packet.malicious ? -25 : 6
}

export function result(sim) {
  const passed=sim.hp>0 && sim.valid>0 && sim.valid>=sim.offered*.8 && sim.prevented>=sim.attacks*.8 && sim.attacks>0
  return {passed,score:sim.score,rank:rank(sim.score),health:Math.ceil(sim.hp)}
}
