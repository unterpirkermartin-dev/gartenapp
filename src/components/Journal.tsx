import { useRef, useState } from 'react';
import { KINDS, plantingsOf, updateObject, type GardenObject, type Harvest, type LogEntry } from '../store';
import { PLANT_BY_ID } from '../data/plants';
import { TREE_BY_ID } from '../data/trees';
import { deletePhoto, savePhoto, shrink, usePhotoURL } from '../photos';

const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d: string) => new Date(d).toLocaleDateString('de-AT');

function Thumb({ id }: { id: string }) {
  const url = usePhotoURL(id);
  const [big, setBig] = useState(false);
  if (!url) return null;
  return <button onClick={() => setBig(!big)} style={{ border: 'none', padding: 0, background: 'none', width: big ? '100%' : 72 }} aria-label={big ? 'Foto verkleinern' : 'Foto vergrößern'}>
    <img src={url} alt="Foto aus dem Tagebuch" style={{ width: '100%', borderRadius: 8, display: 'block' }} />
  </button>;
}

/** Tagebuch mit Fotos */
export function Journal({ obj }: { obj: GardenObject }) {
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [confirm, setConfirm] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const k = KINDS[obj.kind];
  const log = obj.log ?? [];
  async function save() {
    const id = photo ? await savePhoto(photo) : undefined;
    updateObject(obj.id, { log: [{ date: today(), text: note.trim() || 'Foto', photo: id }, ...log] });
    setNote(''); setPhoto(null);
  }
  function remove(i: number) {
    const e = log[i]; if (e.photo) deletePhoto(e.photo);
    updateObject(obj.id, { log: log.filter((_, j) => j !== i) }); setConfirm(null);
  }
  return <>
    <div className="row">
      <input className="input grow" aria-label="Neuer Eintrag" placeholder={k.tree ? 'z. B. Winterschnitt gemacht' : 'z. B. gelbe Blätter an den Tomaten'} value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="iconbtn" aria-label="Foto hinzufügen" onClick={() => file.current?.click()} style={photo ? { background: 'var(--green-soft)' } : undefined}>📷</button>
      <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await shrink(f, 1200, 0.8)); e.target.value = ''; }} />
    </div>
    {photo && <div className="small muted">Foto angehängt.</div>}
    <button className="btn primary" disabled={!note.trim() && !photo} onClick={save}>Eintrag speichern</button>
    {log.map((e: LogEntry, i) => (
      <div key={i} className="row" style={{ alignItems: 'flex-start' }}>
        {e.photo && <Thumb id={e.photo} />}
        <div className="grow small" style={{ lineHeight: 1.5 }}><span className="muted">{fmtDate(e.date)}</span> · {e.text}</div>
        {confirm === i ? <button className="btn small danger" onClick={() => remove(i)}>Löschen</button>
          : <button className="iconbtn" style={{ width: 36, height: 36, fontSize: 16 }} aria-label="Eintrag löschen" onClick={() => setConfirm(i)}>×</button>}
      </div>))}
  </>;
}

const UNITS = ['kg', 'Stück', 'Bund'];
/** Erntebuch eines Beets oder Baums */
export function HarvestLog({ obj }: { obj: GardenObject }) {
  const y = new Date().getFullYear();
  const options = obj.species ? [TREE_BY_ID[obj.species]?.name ?? obj.name]
    : [...new Set([...plantingsOf(obj, y), ...plantingsOf(obj, y - 1)].map((p) => PLANT_BY_ID[p.plant]?.name).filter(Boolean))];
  const [plant, setPlant] = useState(options[0] ?? '');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState('kg');
  const list = obj.harvests ?? [];
  const add = () => {
    const a = parseFloat(amount.replace(',', '.'));
    if (!plant.trim() || isNaN(a) || a <= 0) return;
    updateObject(obj.id, { harvests: [{ date: today(), plant: plant.trim(), amount: a, unit }, ...list] });
    setAmount('');
  };
  const totals = new Map<string, number>();
  list.filter((h) => h.date.startsWith(String(y))).forEach((h) => totals.set(`${h.plant} (${h.unit})`, (totals.get(`${h.plant} (${h.unit})`) ?? 0) + h.amount));
  return <>
    <div className="row wrap">
      <input className="input" style={{ flex: '2 1 140px' }} aria-label="Was wurde geerntet" list={`ern-${obj.id}`} value={plant} onChange={(e) => setPlant(e.target.value)} placeholder="Was?" />
      <datalist id={`ern-${obj.id}`}>{options.map((o) => <option key={o} value={o} />)}</datalist>
      <input className="input" style={{ flex: '1 1 70px' }} aria-label="Menge" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Menge" />
    </div>
    <div className="row">
      <div className="chips grow" role="group" aria-label="Einheit">{UNITS.map((u) => <button key={u} className="chip" aria-pressed={unit === u} onClick={() => setUnit(u)}>{u}</button>)}</div>
      <button className="btn primary" disabled={!amount || !plant} onClick={add}>Eintragen</button>
    </div>
    {totals.size > 0 && <div className="note good">Ernte {y}: {[...totals].map(([k, v]) => `${k.replace(/ \((.+)\)$/, '')} ${Math.round(v * 10) / 10} ${k.match(/\((.+)\)$/)?.[1]}`).join(', ')}</div>}
    {list.slice(0, 5).map((h: Harvest, i) => (
      <div key={i} className="row small"><span className="muted">{fmtDate(h.date)}</span><span className="grow">{h.plant}: {h.amount.toLocaleString('de-AT')} {h.unit}</span>
        <button className="iconbtn" style={{ width: 36, height: 36, fontSize: 16 }} aria-label="Ernte löschen" onClick={() => updateObject(obj.id, { harvests: list.filter((_, j) => j !== i) })}>×</button></div>))}
  </>;
}
