import { useState } from 'react';
import { setState } from '../store';
import { BoundaryEditor } from './BoundaryEditor';
import { LocationPicker, type Loc } from './LocationPicker';

export function Setup() {
  const [step, setStep] = useState(0);
  const [loc, setLoc] = useState<Loc | null>(null);

  if (step === 2 && loc) {
    return <BoundaryEditor center={loc.center} title="Hauptgarten" onBack={() => setStep(1)}
      onDone={(boundary, zoom) => setState((s) => ({ ...s, garden: { lat: loc.center[0], lng: loc.center[1], zoom, address: loc.address, boundary, areas: [{ id: 'haupt', name: 'Hauptgarten', boundary }] } }))} />;
  }

  return (
    <div className="welcome">
      {step === 0 && <>
        <div className="logo"><svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#F6F5EF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22V11" /><path d="M12 11c0-4 3-7 8-7 0 5-3 8-8 7z" /><path d="M12 14c0-3-2.5-5.5-7-5.5 0 4 2.5 6.5 7 5.5z" /></svg></div>
        <h1 style={{ fontSize: 30, lineHeight: 1.15 }}>Richten wir deinen Garten ein</h1>
        <p className="muted" style={{ fontSize: 16, lineHeight: 1.5 }}>In wenigen Minuten steht deine Gartenkarte. Danach weiß die App, was wann in deinem Garten zu tun ist.</p>
        <div className="row"><span className="step-num">1</span>Standort angeben</div>
        <div className="row"><span className="step-num">2</span>Erste Gartenfläche auf dem Luftbild markieren</div>
        <div className="row muted"><span className="step-num" style={{ background: 'var(--chip)', color: 'var(--muted)' }}>3</span>Weitere Flächen, Haus, Bäume und Beete ergänzen</div>
        <button className="btn primary block" onClick={() => setStep(1)}>Los geht’s</button>
        <p className="small muted">Deine Daten bleiben auf diesem Gerät. Unter „Mehr“ kannst du eine Sicherung speichern.</p>
      </>}
      {step === 1 && <>
        <p className="small muted">Schritt 1 von 2</p>
        <h2 style={{ fontSize: 26 }}>Wo liegt dein Garten?</h2>
        <p className="muted">Hast du mehrere Gartenflächen, beginne mit der wichtigsten. Weitere fügst du danach unter „Mehr“ hinzu.</p>
        <LocationPicker value={loc} onChange={setLoc} />
        <div className="row">
          <button className="btn secondary" onClick={() => setStep(0)}>Zurück</button>
          <button className="btn primary grow" disabled={!loc} onClick={() => setStep(2)}>Weiter zum Luftbild</button>
        </div>
        <p className="small muted">Adresssuche: OpenStreetMap Nominatim</p>
      </>}
    </div>
  );
}
