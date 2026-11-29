import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import type { Shot } from '../types'

function Fit({ points }: { points: [number, number][] }) {
  const map = useMap()
  const key = points.map((p) => p.join(',')).join('|')
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 17)
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 18 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map])
  return null
}

/** Where each shot on one hole finished, from the GPS saved by the phone app, joined in order. */
export function ShotMap({ shots, className = 'h-[300px]' }: { shots: Shot[]; className?: string }) {
  const placed = shots.filter((s) => s.location)
  const points = placed.map((s) => [s.location!.lat, s.location!.lng] as [number, number])
  if (!points.length) return null
  return (
    <div className={`relative isolate overflow-hidden rounded-md border border-line ${className}`}>
      <MapContainer center={points[0]} zoom={17} scrollWheelZoom={false} className="size-full">
        <TileLayer
          attribution='Tiles &copy; Esri, Maxar, Earthstar Geographics'
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          maxZoom={19}
        />
        <Fit points={points} />
        <Polyline positions={points} pathOptions={{ color: '#fffdf7', weight: 3, dashArray: '6 6', opacity: 0.9 }} />
        {placed.map((s, i) => (
          <CircleMarker
            key={s.shotNumber}
            center={points[i]}
            radius={11}
            pathOptions={{ color: '#fffdf7', weight: 2, fillColor: i === placed.length - 1 ? '#c8262c' : '#0f3a2a', fillOpacity: 1 }}
          >
            <Tooltip permanent direction="center" className="shot-label">
              {s.shotNumber}
            </Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  )
}
