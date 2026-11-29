import { useState } from 'react';
import { getAreas, saveAreas, uid, type Area, type Garden, type LatLng } from '../store';
import { polygonArea } from '../geo';
import { BoundaryEditor } from './BoundaryEditor';
import { LocationPicker, type Loc } from './LocationPicker';

const centerOf = (b: LatLng[]): LatLng => [b.reduce((a, p) => a + p[0], 0) / b.length, b.reduce((a, p) => a + p[1], 0) / b.length];

/** Liste der Gartenflächen mit Umbenennen, Bearbeiten, Löschen und Hinzufügen */
export function AreasCard({ garden, onEdit, onAdd }: { garden: Garden; onEdit: (id: string) => void; onAdd: () => void }) {
  const areas = getAreas(garden);
  const [confirm, setConfirm] = useState<string | null>(null);
  const rename = (id: string, name: string) => saveAreas(areas.map((a) => (a.id === id ? { ...a, name } : a)));
  return (
    <div className="card">
      <h2 style={{ fontSize: 18 }}>Gartenflächen</h2>
      <p className="small muted">Mehrere Flächen sind möglich, nebeneinander oder an verschiedenen Orten.</p>
      <div className="list">
        {areas.map((a) => (
          <div key={a.id} className="list-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <div className="row">
              <input className="input grow" aria-label="Name der Fläche" value={a.name} onChange={(e) => rename(a.id, e.target.value)} />
              <span className="small muted" style={{ whiteSpace: 'nowrap' }}>ca. {Math.round(polygonArea(a.boundary))} m²</span>
            </div>
            <div className="row">
              <button className="btn small secondary" onClick={() => onEdit(a.id)}>Grenze bearbeiten</button>
              {areas.length > 1 && (confirm === a.id
                ? <><button className="btn small danger" onClick={() => saveAreas(areas.filter((x) => x.id !== a.id))}>Wirklich löschen</button><button className="btn small secondary" onClick={() => setConfirm(null)}>Abbrechen</button></>
                : <button className="btn small danger" onClick={() => setConfirm(a.id)}>Löschen</button>)}
            </div>
          </div>
        ))}
      </div>
      <button className="btn primary" onClick={onAdd}>+ Weitere Fläche hinzufügen</button>
      <p className="small muted">Beim Löschen einer Fläche bleiben Beete und Bäume darauf erhalten.</p>
    </div>
  );
}

/** Ablauf zum Bearbeiten oder Neuanlegen einer Fläche */
export function AreaFlow({ garden, areaId, onClose }: { garden: Garden; areaId: string | 'neu'; onClose: () => void }) {
  const areas = getAreas(garden);
  const existing = areas.find((a) => a.id === areaId);
  const [name, setName] = useState(`Fläche ${areas.length + 1}`);
  const [where, setWhere] = useState<'nah' | 'anders'>('nah');
  const [loc, setLoc] = useState<Loc | null>(null);
  const [step, setStep] = useState<'info' | 'map'>(existing ? 'map' : 'info');
  const others = areas.filter((a) => a.id !== areaId).map((a) => a.boundary);

  if (step === 'map') {
    const center: LatLng = existing ? centerOf(existing.boundary) : where === 'anders' && loc ? loc.center : [garden.lat, garden.lng];
    return <BoundaryEditor center={center} initial={existing?.boundary} title={existing?.name ?? name} others={others}
      onBack={existing ? onClose : () => setStep('info')}
      onDone={(boundary) => {
        if (existing) saveAreas(areas.map((a) => (a.id === existing.id ? { ...a, boundary } : a)));
        else saveAreas([...areas, { id: uid(), name: name.trim() || `Fläche ${areas.length + 1}`, boundary } as Area]);
        onClose();
      }} />;
  }
  return (
    <div className="welcome">
      <h2 style={{ fontSize: 26 }}>Neue Gartenfläche</h2>
      <div className="field">
        <label className="label" htmlFor="areaname">Name</label>
        <input id="areaname" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Obstwiese, Acker, Schrebergarten" />
      </div>
      <div className="field">
        <span className="label">Wo liegt sie?</span>
        <div className="chips">
          <button className="chip" aria-pressed={where === 'nah'} onClick={() => setWhere('nah')}>In der Nähe des Hauptgartens</button>
          <button className="chip" aria-pressed={where === 'anders'} onClick={() => setWhere('anders')}>An einer anderen Adresse</button>
        </div>
      </div>
      {where === 'anders' && <LocationPicker value={loc} onChange={setLoc} />}
      <div className="row">
        <button className="btn secondary" onClick={onClose}>Abbrechen</button>
        <button className="btn primary grow" disabled={where === 'anders' && !loc} onClick={() => setStep('map')}>Weiter zum Luftbild</button>
      </div>
    </div>
  );
}

export { centerOf };
