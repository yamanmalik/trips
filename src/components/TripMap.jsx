import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Free map: Leaflet + OpenStreetMap tiles. No API key needed (attribution is required by OSM).
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIB = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

export default function TripMap({ map }) {
  const el = useRef(null)
  const inst = useRef(null)
  const markers = useRef([])

  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { scrollWheelZoom: false, zoomControl: true, attributionControl: true })
    L.tileLayer(TILES, { attribution: ATTRIB, maxZoom: 19 }).addTo(m)
    markers.current = map.pins.map((p, i) => {
      const icon = L.divIcon({
        className: 'pin',
        html: `<span class="pin-dot" style="animation-delay:${i * 60}ms">${p.icon}</span>`,
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        popupAnchor: [0, -18],
      })
      return L.marker([p.lat, p.lng], { icon, title: p.name }).addTo(m).bindPopup(`<strong>${p.name}</strong>`)
    })
    const bounds = L.latLngBounds(map.pins.map((p) => [p.lat, p.lng]))
    const fit = () => {
      m.invalidateSize()
      m.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 })
    }
    fit()
    inst.current = m
    // Re-fit once the map is on screen and has its final size.
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setTimeout(fit, 350)
        io.disconnect()
      }
    })
    io.observe(el.current)
    return () => {
      io.disconnect()
      m.remove()
    }
  }, [map])

  const focus = (i) => {
    const p = map.pins[i]
    inst.current?.flyTo([p.lat, p.lng], Math.max(inst.current.getZoom(), 14), { duration: 0.8 })
    markers.current[i]?.openPopup()
  }

  return (
    <div className="tmap reveal">
      <h3 className="tmap-title">{map.title}</h3>
      <div className="tmap-map" ref={el} />
      <div className="tmap-chips">
        {map.pins.map((p, i) => (
          <button type="button" key={p.name} onClick={() => focus(i)}>
            <span aria-hidden="true">{p.icon}</span> {p.name}
          </button>
        ))}
      </div>
    </div>
  )
}
