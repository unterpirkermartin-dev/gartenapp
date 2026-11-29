import { useRef, useState } from 'react';
import { KINDS, plantingsOf, updateObject, type GardenObject, type State } from '../store';
import { PLANT_BY_ID } from '../data/plants';
import { TREE_BY_ID } from '../data/trees';
import { MONTH_NAMES } from '../data/monthly';
import { DIAGNOSE_SYSTEM, SCAN_SYSTEM, SCHNITT_SYSTEM, askClaude, getApiKey, parseJson, type Msg } from '../logic/ai';
import { effectiveSun } from '../logic/sun';
import { savePhoto, shrink, toBase64 } from '../photos';

/** Einfache Darstellung von **fett** und Zeilenumbrüchen */
export function RichText({ text }: { text: string }) {
  return <div className="small" style={{ lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
    {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part.replace(/^#+\s*/gm, '')}</span>)}
  </div>;
}

function NoKey() {
  return <div className="note info">Für diese Funktion braucht die App einen KI-Schlüssel. Trage ihn unter <strong>Mehr → KI-Funktionen</strong> ein. Eine Anfrage kostet meist nur wenige Cent.</div>;
}

function PhotoInput({ onPick, label }: { onPick: (f: File) => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return <>
    <button className="btn primary block" onClick={() => ref.current?.click()}>{label}</button>
    <input ref={ref} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ''; }} />
  </>;
}

function context(state: State, obj: GardenObject): string {
  const now = new Date(), y = now.getFullYear();
  const lines = [`Monat: ${MONTH_NAMES[now.getMonth()]} ${y}`, `Ort: Hobbygarten in Österreich, ungefähr ${state.garden?.lat.toFixed(2)}° N, ${state.garden?.lng.toFixed(2)}° O`, `Objekt: ${KINDS[obj.kind].label} „${obj.name}“`];
  if (KINDS[obj.kind].plantable) {
    lines.push(`Sonne: ${effectiveSun(state, obj).sun}`);
    const now_ = plantingsOf(obj, y).map((p) => PLANT_BY_ID[p.plant]?.name).filter(Boolean);
    const prev = plantingsOf(obj, y - 1).map((p) => PLANT_BY_ID[p.plant]?.name).filter(Boolean);
    if (now_.length) lines.push(`Bepflanzung ${y}: ${now_.join(', ')}`);
    if (prev.length) lines.push(`Vorjahr: ${prev.join(', ')}`);
  }
  if (obj.species) lines.push(`Art: ${TREE_BY_ID[obj.species]?.name}${obj.variety ? `, Sorte ${obj.variety}` : ''}${obj.plantedYear ? `, gepflanzt ${obj.plantedYear}` : ''}${obj.form ? `, Wuchsform ${obj.form}` : ''}${obj.height ? `, Höhe ca. ${obj.height} m` : ''}`);
  const log = (obj.log ?? []).slice(0, 3).map((e) => `${e.date}: ${e.text.slice(0, 160)}`);
  if (log.length) lines.push(`Letzte Tagebucheinträge:\n${log.join('\n')}`);
  try {
    const w = JSON.parse(localStorage.getItem('gartenapp-wetter') ?? 'null');
    if (w?.days) lines.push(`Wetter der letzten Tage: ${w.days.slice(0, 3).map((d: { tmin: number; tmax: number; rain: number }) => `${Math.round(d.tmin)} bis ${Math.round(d.tmax)} °C, ${Math.round(d.rain)} mm`).join('; ')}`);
  } catch { /* */ }
  return lines.join('\n');
}

function addLog(obj: GardenObject, text: string, photo?: string) {
  updateObject(obj.id, { log: [{ date: new Date().toISOString().slice(0, 10), text, photo }, ...(obj.log ?? [])] });
}

// ---------------- Diagnose ----------------
export function Diagnose({ state, obj }: { state: State; obj: GardenObject }) {
  const plants = plantingsOf(obj, new Date().getFullYear()).map((p) => PLANT_BY_ID[p.plant]).filter(Boolean);
  const [plant, setPlant] = useState(obj.species ? TREE_BY_ID[obj.species]?.name ?? '' : plants[0]?.name ?? '');
  const [desc, setDesc] = useState('');
  const [img, setImg] = useState<{ blob: Blob; url: string; b64: string } | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);
  if (!getApiKey()) return <NoKey />;

  async function send(next: Msg[]) {
    setBusy(true); setErr('');
    try { const a = await askClaude(DIAGNOSE_SYSTEM, next); setMsgs([...next, { role: 'assistant', content: a }]); }
    catch (e) { setErr((e as Error).message); setMsgs(next.slice(0, -1).length ? next.slice(0, -1) : []); }
    setBusy(false);
  }
  async function start() {
    const text = `${context(state, obj)}\nBetroffene Pflanze: ${plant || 'unbekannt'}\nBeobachtung: ${desc || '(keine Beschreibung)'}`;
    const content: Msg['content'] = img ? [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img.b64 } }, { type: 'text', text }] : text;
    await send([{ role: 'user', content }]);
  }
  const last = [...msgs].reverse().find((m) => m.role === 'assistant')?.content as string | undefined;

  if (!msgs.length) return <>
    <p className="small muted">Fotografiere die betroffenen Blätter oder Früchte aus der Nähe, bei Tageslicht. Am besten ein Foto vom Schaden und eines von der ganzen Pflanze.</p>
    <div className="field">
      <label className="label" htmlFor="dpl">Welche Pflanze?</label>
      <input id="dpl" className="input" list="dpl-list" value={plant} onChange={(e) => setPlant(e.target.value)} placeholder="z. B. Tomate" />
      <datalist id="dpl-list">{plants.map((p) => <option key={p.id} value={p.name} />)}</datalist>
    </div>
    {img ? <img src={img.url} alt="Ausgewähltes Foto" style={{ width: '100%', borderRadius: 12 }} />
      : <PhotoInput label="Foto aufnehmen oder auswählen" onPick={async (f) => { const blob = await shrink(f); setImg({ blob, url: URL.createObjectURL(blob), b64: await toBase64(blob) }); }} />}
    <div className="field">
      <label className="label" htmlFor="ddesc">Was fällt dir auf?</label>
      <textarea id="ddesc" className="input" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="z. B. untere Blätter gelb mit braunen Flecken, seit einer Woche" />
    </div>
    {err && <div className="note bad">{err}</div>}
    <button className="btn primary" disabled={busy || (!img && desc.trim().length < 5)} onClick={start}>{busy ? 'Die KI schaut sich das an …' : 'Diagnose starten'}</button>
  </>;

  return <>
    {img && <img src={img.url} alt="Foto zur Diagnose" style={{ width: '100%', borderRadius: 12, maxHeight: 220, objectFit: 'cover' }} />}
    {msgs.slice(1).map((m, i) => (
      <div key={i} className={m.role === 'assistant' ? 'card' : 'note info'}>{m.role === 'assistant' ? <RichText text={m.content as string} /> : <span className="small">{m.content as string}</span>}</div>
    ))}
    {err && <div className="note bad">{err}</div>}
    <div className="field">
      <label className="label" htmlFor="drep">Antwort oder weitere Frage</label>
      <textarea id="drep" className="input" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="z. B. 1. die unteren Blätter 2. gieße jeden Abend" />
    </div>
    <div className="row wrap">
      <button className="btn primary grow" disabled={busy || !reply.trim()} onClick={() => { send([...msgs, { role: 'user', content: reply.trim() }]); setReply(''); }}>{busy ? 'Moment …' : 'Senden'}</button>
      {last && <button className="btn secondary grow" disabled={saved} onClick={async () => {
        const photo = img ? await savePhoto(img.blob) : undefined;
        addLog(obj, `Diagnose${plant ? ` (${plant})` : ''}: ${last.replace(/\*\*/g, '').slice(0, 1200)}`, photo);
        setSaved(true);
      }}>{saved ? 'Im Tagebuch ✓' : 'Ins Tagebuch'}</button>}
    </div>
    <p className="small muted">Die KI kann sich irren. Bei wertvollen Pflanzen oder Unsicherheit hilft die Gartenberatung der Landwirtschaftskammer.</p>
  </>;
}

// ---------------- Schnittassistent ----------------
interface Mark { nr: number; x: number; y: number; art: string; aktion: string; grund: string }
interface PruneResult { bildqualitaet: string; zusammenfassung: string; marken: Mark[]; hinweise: string[] }

export function PruneAssistant({ state, obj }: { state: State; obj: GardenObject }) {
  const [img, setImg] = useState<{ blob: Blob; url: string; b64: string } | null>(null);
  const [res, setRes] = useState<PruneResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [active, setActive] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  if (!getApiKey()) return <NoKey />;
  if (!obj.species) return <div className="note info">Wähle zuerst im Steckbrief die Art des Baums. Der richtige Schnitt hängt stark davon ab.</div>;

  async function analyse() {
    if (!img) return;
    setBusy(true); setErr(''); setRes(null);
    try {
      const text = await askClaude(SCHNITT_SYSTEM, [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img.b64 } },
        { type: 'text', text: context(state, obj) }
      ] }], 2000);
      const r = parseJson<PruneResult>(text);
      if (!r) throw new Error('Die Antwort der KI war nicht lesbar. Bitte noch einmal versuchen.');
      r.marken = (r.marken ?? []).filter((m) => m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1);
      setRes(r);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  return <>
    {!img && <>
      <p className="small muted">Fotografiere den ganzen Baum von der Seite, mit etwas Abstand, möglichst ohne Laub und vor ruhigem Hintergrund. Die Krone sollte das Bild ausfüllen.</p>
      <PhotoInput label="Baum fotografieren" onPick={async (f) => { const blob = await shrink(f); setImg({ blob, url: URL.createObjectURL(blob), b64: await toBase64(blob) }); setRes(null); }} />
    </>}
    {img && <div style={{ position: 'relative' }}>
      <img src={img.url} alt="Foto des Baums" style={{ width: '100%', borderRadius: 12, display: 'block' }} />
      {res?.marken.map((m) => (
        <button key={m.nr} aria-label={`Marke ${m.nr}: ${m.art}`} onClick={() => setActive(m.nr)}
          style={{ position: 'absolute', left: `${m.x * 100}%`, top: `${m.y * 100}%`, transform: 'translate(-50%, -50%)', width: 32, height: 32, borderRadius: 16,
            border: '3px solid #fff', background: active === m.nr ? '#B3261E' : '#E8890C', color: '#fff', fontWeight: 700, fontSize: 14, boxShadow: '0 1px 4px rgba(0,0,0,0.5)', padding: 0 }}>{m.nr}</button>
      ))}
    </div>}
    {img && !res && <div className="row">
      <button className="btn primary grow" disabled={busy} onClick={analyse}>{busy ? 'Die KI schaut sich den Baum an …' : 'Schnitt vorschlagen'}</button>
      <button className="btn secondary" disabled={busy} onClick={() => setImg(null)}>Anderes Foto</button>
    </div>}
    {err && <div className="note bad">{err}</div>}
    {res && <>
      {res.bildqualitaet !== 'gut' && <div className="note info">Bildqualität: {res.bildqualitaet}.</div>}
      <div className="card"><RichText text={res.zusammenfassung} /></div>
      {res.marken.length > 0 && <div className="card" style={{ padding: '4px 14px' }}><div className="list">
        {res.marken.map((m) => (
          <button key={m.nr} className="list-item" onClick={() => setActive(m.nr)} style={{ border: 'none', borderBottom: '1px solid var(--line)', background: active === m.nr ? 'var(--orange-soft)' : 'none', textAlign: 'left', width: '100%' }}>
            <span className="step-num" style={{ background: '#E8890C', color: '#fff' }}>{m.nr}</span>
            <div className="grow"><div style={{ fontWeight: 600 }}>{m.art}: {m.aktion}</div><div className="small muted">{m.grund}</div></div>
          </button>))}
      </div></div>}
      {res.hinweise?.length > 0 && <div className="note info">{res.hinweise.map((h, i) => <div key={i}>• {h}</div>)}</div>}
      <p className="small muted">Die Markierungen sind ungefähr. Schau dir jeden Ast vor dem Schnitt selbst an: im Zweifel lieber weniger schneiden.</p>
      <div className="row wrap">
        <button className="btn secondary grow" disabled={saved} onClick={async () => {
          const photo = await savePhoto(img!.blob);
          addLog(obj, `Schnittvorschlag: ${res.zusammenfassung.replace(/\*\*/g, "")} ${res.marken.map((m) => `(${m.nr}) ${m.art}: ${m.aktion}`).join('; ')}`, photo);
          setSaved(true);
        }}>{saved ? 'Im Tagebuch ✓' : 'Ins Tagebuch'}</button>
        <button className="btn secondary grow" onClick={() => { setImg(null); setRes(null); setSaved(false); }}>Neues Foto</button>
      </div>
    </>}
  </>;
}

// ---------------- Beet scannen ----------------
interface Found { name: string; id: string; sicherheit: string; art: string; anteil: number; hinweis: string }
interface ScanResult { bildqualitaet: string; pflanzen: Found[]; zusammenfassung: string }

export function BedScan({ state, obj, year, onApply }: { state: State; obj: GardenObject; year: number; onApply: (items: { id: string; share: number }[]) => void }) {
  const [img, setImg] = useState<{ blob: Blob; url: string; b64: string } | null>(null);
  const [res, setRes] = useState<ScanResult | null>(null);
  const [pick, setPick] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  if (!getApiKey()) return <NoKey />;
  const own = plantingsOf(obj, year).map((p) => p.plant);

  async function scan() {
    if (!img) return;
    setBusy(true); setErr(''); setRes(null);
    try {
      const catalog = Object.values(PLANT_BY_ID).map((p) => `${p.id}=${p.name}`).join(', ');
      const text = await askClaude(SCAN_SYSTEM(catalog), [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img.b64 } },
        { type: 'text', text: context(state, obj) }
      ] }], 2000);
      const r = parseJson<ScanResult>(text);
      if (!r) throw new Error('Die Antwort der KI war nicht lesbar. Bitte noch einmal versuchen.');
      r.pflanzen = (r.pflanzen ?? []).map((p) => ({ ...p, id: PLANT_BY_ID[p.id] ? p.id : '' }));
      setRes(r);
      // Vorauswahl: erkannte Kulturen, die sicher oder wahrscheinlich sind und noch nicht eingetragen
      setPick(Object.fromEntries(r.pflanzen.map((p, i) => [i, !!p.id && p.art === 'kultur' && p.sicherheit !== 'unsicher' && !own.includes(p.id)])));
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  if (!img) return <>
    <p className="small muted">Fotografiere das ganze Beet schräg von oben, bei Tageslicht. Die KI erkennt Gemüse, Kräuter und Blumen, auch was von selbst aufgegangen ist, und zeigt Beikräuter mit Tipps.</p>
    <PhotoInput label="Beet fotografieren" onPick={async (f) => { const blob = await shrink(f); setImg({ blob, url: URL.createObjectURL(blob), b64: await toBase64(blob) }); }} />
  </>;

  return <>
    <img src={img.url} alt="Foto des Beets" style={{ width: '100%', borderRadius: 12, maxHeight: 240, objectFit: 'cover' }} />
    {!res && <div className="row">
      <button className="btn primary grow" disabled={busy} onClick={scan}>{busy ? 'Die KI erkennt die Pflanzen …' : 'Pflanzen erkennen'}</button>
      <button className="btn secondary" disabled={busy} onClick={() => setImg(null)}>Anderes Foto</button>
    </div>}
    {err && <div className="note bad">{err}</div>}
    {res && <>
      {res.bildqualitaet !== 'gut' && <div className="note info">Bildqualität: {res.bildqualitaet}. Ein Foto aus der Nähe bei Tageslicht verbessert die Erkennung.</div>}
      {res.zusammenfassung && <div className="card"><RichText text={res.zusammenfassung} /></div>}
      <div className="card" style={{ padding: '4px 14px' }}><div className="list">
        {res.pflanzen.map((p, i) => {
          const inBed = !!p.id && own.includes(p.id);
          return (
            <label key={i} className="list-item" style={{ cursor: p.id && !inBed ? 'pointer' : 'default' }}>
              <input type="checkbox" checked={!!pick[i]} disabled={!p.id || inBed} onChange={(e) => setPick({ ...pick, [i]: e.target.checked })} style={{ width: 22, height: 22, marginTop: 2, flex: 'none' }} />
              <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ fontWeight: 600 }}>{p.name} {p.art === 'beikraut' && <span className="tag">Beikraut</span>} {p.sicherheit !== 'sicher' && <span className={`tag ${p.sicherheit === 'unsicher' ? 'bad' : ''}`}>{p.sicherheit}</span>}</div>
                {p.hinweis && <div className="small muted">{p.hinweis}</div>}
                {inBed && <div className="small" style={{ color: 'var(--green)' }}>Schon im Beet eingetragen</div>}
                {!p.id && p.art === 'kultur' && <div className="small muted">Nicht in der Pflanzendatenbank, wird nur ins Tagebuch übernommen.</div>}
              </div>
            </label>);
        })}
      </div></div>
      <p className="small muted">Prüfe die Auswahl: Die KI kann sich irren, besonders bei jungen Keimlingen.</p>
      {done ? <div className="note good">Übernommen und im Tagebuch gespeichert.</div> :
        <button className="btn primary" onClick={async () => {
          const chosen = res.pflanzen.filter((_, i) => pick[i] && res.pflanzen[i].id);
          onApply(chosen.map((p) => ({ id: p.id, share: Math.max(0.5, Math.round(p.anteil * 8) / 2) })));
          const photo = await savePhoto(img.blob);
          addLog(obj, `Beet-Scan: ${res.pflanzen.map((p) => `${p.name}${p.art === 'beikraut' ? ' (Beikraut)' : ''}`).join(', ')}`, photo);
          setDone(true);
        }}>{Object.values(pick).some(Boolean) ? `${Object.values(pick).filter(Boolean).length} ins Beet übernehmen` : 'Nur im Tagebuch speichern'}</button>}
    </>}
  </>;
}
