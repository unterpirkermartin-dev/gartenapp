import { useState } from 'react';
import { setState, type LatLng } from '../store';
import { BoundaryEditor } from './BoundaryEditor';

interface Hit { display_name: string; lat: string; lon: string }

export function Setup() {
  const [step, setStep] = useState(0);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [loc, setLoc] = useState<{ center: LatLng; address: string } | null>(null);

  async function search() {
    setBusy(true); setErr(''); setHits([]);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=at,de,ch,it&accept-language=de&q=${encodeURIComponent(q)}`;
      const res = await fetch(url);
      const data: Hit[] = await res.json();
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
      (p) => { setBusy(false); setLoc({ center: [p.coords.latitude, p.coords.longitude], address: 'Aktueller Standort' }); },
      () => { setBusy(false); setErr('Standort nicht verfügbar. Bitte Standortfreigabe erlauben oder Adresse eingeben.'); },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  if (step === 2 && loc) {
    return <BoundaryEditor center={loc.center} onBack={() => setStep(1)}
      onDone={(boundary, zoom) => setState((s) => ({ ...s, garden: { lat: loc.center[0], lng: loc.center[1], zoom, address: loc.address, boundary } }))} />;
  }

  return (
    <div className="welcome">
      {step === 0 && <>
        <div className="logo"><svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#F6F5EF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22V11" /><path d="M12 11c0-4 3-7 8-7 0 5-3 8-8 7z" /><path d="M12 14c0-3-2.5-5.5-7-5.5 0 4 2.5 6.5 7 5.5z" /></svg></div>
        <h1 style={{ fontSize: 30, lineHeight: 1.15 }}>Richten wir deinen Garten ein</h1>
        <p className="muted" style={{ fontSize: 16, lineHeight: 1.5 }}>In wenigen Minuten steht deine Gartenkarte. Danach weiß die App, was wann in deinem Garten zu tun ist.</p>
        <div className="row"><span className="step-num">1</span>Standort angeben</div>
        <div className="row"><span className="step-num">2</span>Grundstück auf dem Luftbild markieren</div>
        <div className="row muted"><span className="step-num" style={{ background: 'var(--chip)', color: 'var(--muted)' }}>3</span>Danach Haus, Bäume und Beete auf der Karte ergänzen</div>
        <button className="btn primary block" onClick={() => setStep(1)}>Los geht’s</button>
        <p className="small muted">Deine Daten bleiben auf diesem Gerät. Unter „Mehr“ kannst du eine Sicherung speichern.</p>
      </>}
      {step === 1 && <>
        <p className="small muted">Schritt 1 von 2</p>
        <h2 style={{ fontSize: 26 }}>Wo liegt dein Garten?</h2>
        <p className="muted">Damit kennt die App das Luftbild, dein Klima und den Sonnenstand.</p>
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
              onClick={() => { setLoc({ center: [+h.lat, +h.lon], address: h.display_name }); setHits([]); }}>{h.display_name}</button>
          ))}
        </div>}
        <button className="btn outline block" onClick={gps} disabled={busy}>Aktuellen Standort verwenden</button>
        {err && <div className="note bad">{err}</div>}
        {loc && <div className="note good"><strong>Gefunden:</strong> {loc.address}</div>}
        <div className="row">
          <button className="btn secondary" onClick={() => setStep(0)}>Zurück</button>
          <button className="btn primary grow" disabled={!loc} onClick={() => setStep(2)}>Weiter zum Luftbild</button>
        </div>
        <p className="small muted">Adresssuche: OpenStreetMap Nominatim</p>
      </>}
    </div>
  );
}
