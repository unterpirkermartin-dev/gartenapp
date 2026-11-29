import { useState } from 'react';
import type { LatLng } from '../store';

interface Hit { display_name: string; lat: string; lon: string }
export interface Loc { center: LatLng; address: string }

export function LocationPicker({ value, onChange }: { value: Loc | null; onChange: (l: Loc) => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function search() {
    setBusy(true); setErr(''); setHits([]);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=at,de,ch,it&accept-language=de&q=${encodeURIComponent(q)}`;
      const data: Hit[] = await (await fetch(url)).json();
      if (!data.length) setErr('Nichts gefunden. Versuche es mit Straße, Hausnummer und Ort.');
      setHits(data);
    } catch { setErr('Suche nicht erreichbar. Prüfe die Internetverbindung oder nutze den Standort.'); }
    setBusy(false);
  }
  function gps() {
    setErr('');
    if (!navigator.geolocation) { setErr('Dein Gerät unterstützt keine Standortabfrage.'); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setBusy(false); onChange({ center: [p.coords.latitude, p.coords.longitude], address: 'Aktueller Standort' }); },
      () => { setBusy(false); setErr('Standort nicht verfügbar. Bitte Standortfreigabe erlauben oder Adresse eingeben.'); },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  return <>
    <form className="field" onSubmit={(e) => { e.preventDefault(); if (q.trim().length > 2) search(); }}>
      <label className="label" htmlFor="addr">Adresse</label>
      <div className="row">
        <input id="addr" className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Straße Hausnummer, Ort" autoComplete="street-address" />
        <button className="btn primary" type="submit" disabled={busy || q.trim().length < 3}>Suchen</button>
      </div>
    </form>
    {hits.length > 0 && <div className="card" style={{ padding: 6 }}>
      {hits.map((h) => (
        <button key={h.lat + h.lon} className="linkbtn" style={{ padding: '10px 10px', color: 'var(--ink)', fontWeight: 500 }}
          onClick={() => { onChange({ center: [+h.lat, +h.lon], address: h.display_name }); setHits([]); }}>{h.display_name}</button>
      ))}
    </div>}
    <button className="btn outline block" onClick={gps} disabled={busy}>Aktuellen Standort verwenden</button>
    {err && <div className="note bad">{err}</div>}
    {value && <div className="note good"><strong>Gefunden:</strong> {value.address}</div>}
  </>;
}
