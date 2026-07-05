import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import type { GeoPoint } from '../types';

const dotIcon = (color: string, label?: string) =>
  L.divIcon({
    className: 'noordrive-marker',
    html: `<div style="background:${color};width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.4)"></div>${
      label ? `<div style="position:absolute;top:18px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:11px;font-weight:600;background:white;padding:1px 6px;border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,0.25)">${label}</div>` : ''
    }`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });

const carIcon = L.divIcon({
  className: 'noordrive-marker',
  html: `<div style="font-size:22px;transform:translate(-50%,-50%)">🚗</div>`,
  iconSize: [0, 0],
});

interface MapViewProps {
  pickup?: GeoPoint;
  dropoff?: GeoPoint;
  driverPosition?: GeoPoint;
  center?: GeoPoint;
  height?: string;
  extraMarkers?: { point: GeoPoint; color: string; label: string }[];
}

export default function MapView({ pickup, dropoff, driverPosition, center, height = '100%', extraMarkers }: MapViewProps) {
  const mapCenter = center ?? pickup ?? { lat: 14.7167, lng: -17.4677, label: 'Dakar' };

  return (
    <div style={{ height, width: '100%', borderRadius: 12, overflow: 'hidden' }}>
      <MapContainer
        center={[mapCenter.lat, mapCenter.lng]}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; OpenStreetMap contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {pickup && (
          <Marker position={[pickup.lat, pickup.lng]} icon={dotIcon('#0a8f4c', pickup.label)}>
            <Popup>Départ : {pickup.label}</Popup>
          </Marker>
        )}
        {dropoff && (
          <Marker position={[dropoff.lat, dropoff.lng]} icon={dotIcon('#e33', dropoff.label)}>
            <Popup>Arrivée : {dropoff.label}</Popup>
          </Marker>
        )}
        {pickup && dropoff && (
          <Polyline
            positions={[
              [pickup.lat, pickup.lng],
              [dropoff.lat, dropoff.lng],
            ]}
            pathOptions={{ color: '#0a8f4c', dashArray: '6 8', weight: 2 }}
          />
        )}
        {driverPosition && (
          <Marker position={[driverPosition.lat, driverPosition.lng]} icon={carIcon} />
        )}
        {extraMarkers?.map((m, i) => (
          <Marker key={i} position={[m.point.lat, m.point.lng]} icon={dotIcon(m.color, m.label)} />
        ))}
      </MapContainer>
    </div>
  );
}
