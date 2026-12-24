import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import api, { errMsg } from '../api/client';

export default function MapView() {
  const [data, setData] = useState({ last_seen: [], credible_sightings: [] });
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/map').then((r) => setData(r.data.data)).catch((e) => setErr(errMsg(e)));
  }, []);

  const none = data.last_seen.length === 0 && data.credible_sightings.length === 0;

  return (
    <div className="container">
      <h2>Map</h2>
      <p>
        <span style={{ color: '#dc2626' }}>●</span> Last seen &nbsp;
        <span style={{ color: '#2563eb' }}>●</span> Credible sighting
      </p>
      {err && <p className="error">{err}</p>}
      {none && !err && <p>No cases with coordinates yet. Add latitude and longitude when creating a case or sighting.</p>}
      <MapContainer center={[33.6, 73.05]} zoom={10} style={{ height: 480, borderRadius: 8 }}>
        <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {data.last_seen.map((p, i) => (
          <CircleMarker key={'a' + i} center={[Number(p.lat), Number(p.lng)]} radius={9} pathOptions={{ color: '#dc2626' }}>
            <Popup><b>{p.reference_no}</b><br />Last seen: {p.city}<br />{new Date(p.time).toLocaleString()}</Popup>
          </CircleMarker>
        ))}
        {data.credible_sightings.map((p, i) => (
          <CircleMarker key={'b' + i} center={[Number(p.lat), Number(p.lng)]} radius={9} pathOptions={{ color: '#2563eb' }}>
            <Popup><b>{p.reference_no}</b><br />Credible sighting: {p.city}<br />{new Date(p.time).toLocaleString()}</Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}