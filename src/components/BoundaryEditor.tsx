import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { createBaseMap, currentLayer, LAYER_LABEL, type LayerId } from '../mapbase';
import { polygonArea } from '../geo';
import type { LatLng } from '../store';

interface Props { center: LatLng; initial?: LatLng[]; title?: string; others?: LatLng[][]; onDone: (pts: LatLng[], zoom: number) => void; onBack?: () => void }

export function BoundaryEditor({ center, initial, title, others, onDone, onBack }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const [pts, setPts] = useState<LatLng[]>(initial ?? []);
  const [layerName, setLayerName] = useState<LayerId>(currentLayer());
  const [kat, setKat] = useState(true);
  const base = useRef<ReturnType<typeof createBaseMap> | null>(null);

  useEffect(() => {
    if (!el.current) return;
    base.current = createBaseMap(el.current, center, 19, true);
    const map = base.current.map;
    mapRef.current = map;
    others?.forEach((o) => o.length >= 3 && L.polygon(o, { color: '#fff', weight: 2, opacity: 0.6, fill: false, interactive: false }).addTo(map));
    if (initial && initial.length >= 3) map.fitBounds(L.latLngBounds(initial), { padding: [40, 40], maxZoom: 20 });
    layer.current = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => setPts((p) => [...p, [e.latlng.lat, e.latlng.lng]]));
    return () => { map.remove(); };
  }, []); // eslint-disable-line

  useEffect(() => {
    const g = layer.current; if (!g) return;
    g.clearLayers();
    if (pts.length >= 2) {
      const shape = pts.length >= 3 ? L.polygon(pts, { color: '#fff', weight: 3, dashArray: '8 6', fillColor: '#fff', fillOpacity: 0.12, interactive: false })
        : L.polyline(pts, { color: '#fff', weight: 3, dashArray: '8 6', interactive: false });
      shape.addTo(g);
    }
    pts.forEach((p, i) => {
      const m = L.marker(p, { draggable: true, icon: L.divIcon({ className: 'vertex', iconSize: [16, 16] }) }).addTo(g);
      m.on('dragend', () => { const ll = m.getLatLng(); setPts((old) => old.map((q, j) => (j === i ? [ll.lat, ll.lng] : q))); });
    });
  }, [pts]);

  const area = polygonArea(pts);
  return (
    <div className="app">
      <div className="setup-map">
        <div ref={el} className="map" />
        <div className="map-top">
          <span className="pill dark">{title ? `${title}: ` : ''}{pts.length < 3 ? `Tippe die Ecken der Fläche an (${pts.length} gesetzt)` : `${pts.length} Ecken · ca. ${Math.round(area)} m²`}</span>
          <button className="pill" onClick={() => base.current && setLayerName(base.current.nextLayer())}>{LAYER_LABEL[layerName]} ⇄</button>
          <button className="pill" aria-pressed={kat} onClick={() => { base.current?.setKataster(!kat); setKat(!kat); }}>Grundstücksgrenzen {kat ? 'aus' : 'ein'}</button>
        </div>
      </div>
      <div className="setup-bar">
        <p className="small muted">Tipp: Die eingeblendeten Linien sind die Grundstücksgrenzen aus dem Kataster. Setze die Ecken darauf. Ist das Luftbild unscharf, wechsle oben das Luftbild. Ecken lassen sich nachträglich verschieben.</p>
        <div className="row">
          {onBack && <button className="btn secondary" onClick={onBack}>Zurück</button>}
          <button className="btn secondary" disabled={!pts.length} onClick={() => setPts((p) => p.slice(0, -1))}>Rückgängig</button>
          <button className="btn primary grow" disabled={pts.length < 3} onClick={() => onDone(pts, mapRef.current?.getZoom() ?? 19)}>Fertig</button>
        </div>
      </div>
    </div>
  );
}
