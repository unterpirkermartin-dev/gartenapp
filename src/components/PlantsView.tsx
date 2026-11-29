import { useState } from 'react';
import { setState, type State } from '../store';
import { PLANTS, PLANT_BY_ID, FEEDER_LABEL, KIND_LABEL, SUN_LABEL, familyColor, type PlantKind } from '../data/plants';
import { TREES } from '../data/trees';
import { monthRange } from '../data/monthly';
import { timingText } from '../logic/garden';
import { SeedStock } from './Extras';

type Filter = 'alle' | PlantKind | 'baeume' | 'saatgut';

export function PlantsView({ state }: { state: State }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState<Filter>('alle');
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (key: 'likes' | 'dislikes', id: string) => setState((s) => {
    const other = key === 'likes' ? 'dislikes' : 'likes';
    const has = s.prefs[key].includes(id);
    return { ...s, prefs: { ...s.prefs, [key]: has ? s.prefs[key].filter((x) => x !== id) : [...s.prefs[key], id], [other]: s.prefs[other].filter((x) => x !== id) } };
  });
  const ql = q.toLowerCase();
  const filters: [Filter, string][] = [['alle', 'Alle'], ['gemuese', 'Gemüse'], ['kraut', 'Kräuter'], ['blume', 'Blumen'], ['obst', 'Obst'], ['baeume', 'Obstbäume & Sträucher'], ['saatgut', 'Mein Saatgut']];

  return (
    <div className="scroll">
      <h1 style={{ fontSize: 26 }}>Pflanzen</h1>
      <input className="input" aria-label="Pflanze suchen" placeholder="Suchen" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips">{filters.map(([id, l]) => <button key={id} className="chip" aria-pressed={f === id} onClick={() => setF(id)}>{l}</button>)}</div>
      {f === 'saatgut' && <SeedStock state={state} />}
      {f !== 'baeume' && f !== 'saatgut' && <p className="small muted">Mit „Mag ich“ bevorzugen die Vorschläge eine Pflanze, „Nicht anbauen“ blendet sie aus.</p>}

      {f === 'saatgut' ? null : f === 'baeume' ? TREES.filter((t) => t.name.toLowerCase().includes(ql)).map((t) => (
        <div key={t.id} className="card">
          <button className="linkbtn" style={{ color: 'var(--ink)', fontSize: 16 }} onClick={() => setOpen(open === t.id ? null : t.id)}>{t.name}</button>
          <p className="small muted">{t.summary}</p>
          {open === t.id && <div className="list">{t.tasks.map((x, i) => <div key={i} className="list-item"><span className={`tag ${x.prune ? 'todo' : ''}`} style={{ minWidth: 92, textAlign: 'center' }}>{monthRange(x.months)}</span><div className="grow"><div style={{ fontWeight: 600, fontSize: 14 }}>{x.title}</div><div className="small muted">{x.detail}</div></div></div>)}</div>}
        </div>))
        : PLANTS.filter((p) => (f === 'alle' || p.kind === f) && p.name.toLowerCase().includes(ql)).map((p) => {
          const like = state.prefs.likes.includes(p.id), dis = state.prefs.dislikes.includes(p.id);
          return (
            <div key={p.id} className="card">
              <button className="row" style={{ border: 'none', background: 'none', padding: 0, textAlign: 'left', minHeight: 44 }} onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
                <span className="dot" style={{ background: familyColor(p.family) }} />
                <div className="grow"><div style={{ fontWeight: 600 }}>{p.name}</div><div className="small muted">{KIND_LABEL[p.kind]} · {p.family}</div></div>
                {like && <span className="tag good">Mag ich</span>}{dis && <span className="tag bad">Nicht anbauen</span>}
              </button>
              {open === p.id && <>
                <div className="small" style={{ lineHeight: 1.6 }}>
                  <div><strong>Nährstoffbedarf:</strong> {FEEDER_LABEL[p.feeder]}</div>
                  <div><strong>Standort:</strong> {p.sun.map((s) => SUN_LABEL[s]).join(', ')}</div>
                  <div><strong>Zeiten:</strong> {timingText(p)}</div>
                  <div><strong>Abstand:</strong> {p.spacing[0]} × {p.spacing[1]} cm{p.pot ? ' · für Töpfe geeignet' : ''}{p.perennial ? ' · mehrjährig' : ''}</div>
                </div>
                {p.good.length > 0 && <div className="chips"><span className="small" style={{ fontWeight: 600 }}>Gute Nachbarn:</span>{[...new Set(p.good)].map((g) => PLANT_BY_ID[g]).filter(Boolean).map((g) => <span key={g.id} className="tag good">{g.name}</span>)}</div>}
                {p.bad.length > 0 && <div className="chips"><span className="small" style={{ fontWeight: 600 }}>Schlechte Nachbarn:</span>{[...new Set(p.bad)].map((g) => PLANT_BY_ID[g]).filter(Boolean).map((g) => <span key={g.id} className="tag bad">{g.name}</span>)}</div>}
                {p.tip && <div className="note info">{p.tip}</div>}
                <div className="row">
                  <button className="chip" aria-pressed={like} onClick={() => toggle('likes', p.id)}>Mag ich</button>
                  <button className="chip" aria-pressed={dis} onClick={() => toggle('dislikes', p.id)}>Nicht anbauen</button>
                </div>
              </>}
            </div>);
        })}
    </div>
  );
}
