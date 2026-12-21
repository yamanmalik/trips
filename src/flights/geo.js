// Map maths for the Flights view: the same Natural Earth projection and 1000x520 box
// as src/data/worldMap.js, great-circle arcs and distances. No libraries, no network.
const SCALE = 183.5329
const TX = 500
const TY = 297.2205
const RAD = Math.PI / 180
const EARTH_MI = 3958.8
export const EARTH_AROUND_MI = 24901

export function project(lon, lat) {
  const l = lon * RAD
  const p = lat * RAD
  const p2 = p * p
  const p4 = p2 * p2
  const x = l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)))
  const y = p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))
  return [TX + SCALE * x, TY - SCALE * y]
}

const toVec = (lon, lat) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)]

// Angle between two points, in radians.
function angle(a, b) {
  const [x1, y1, z1] = toVec(a[0], a[1])
  const [x2, y2, z2] = toVec(b[0], b[1])
  const cross = Math.hypot(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2)
  return Math.atan2(cross, x1 * x2 + y1 * y2 + z1 * z2)
}

export const distanceMi = (a, b) => Math.round(angle(a, b) * EARTH_MI)

// Rough gate-to-gate time: 500 mph cruise plus half an hour for take-off and landing.
export const hoursFor = (mi) => mi / 500 + 0.5

// SVG path along the shortest route, split where it crosses the edge of the map.
export function arcPath(a, b) {
  const w = angle(a, b)
  if (!w) return ''
  const n = Math.max(8, Math.ceil(w / (2 * RAD)))
  const va = toVec(a[0], a[1])
  const vb = toVec(b[0], b[1])
  let d = ''
  let prevLon = null
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const s1 = Math.sin((1 - t) * w) / Math.sin(w)
    const s2 = Math.sin(t * w) / Math.sin(w)
    const x = s1 * va[0] + s2 * vb[0]
    const y = s1 * va[1] + s2 * vb[1]
    const z = s1 * va[2] + s2 * vb[2]
    const lon = Math.atan2(y, x) / RAD
    const lat = Math.atan2(z, Math.hypot(x, y)) / RAD
    const [px, py] = project(lon, lat)
    const jump = prevLon !== null && Math.abs(lon - prevLon) > 180
    d += `${i === 0 || jump ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`
    prevLon = lon
  }
  return d
}
