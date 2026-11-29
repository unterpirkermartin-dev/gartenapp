import { useState } from 'react';
import { endPerennial, type GardenObject, type Planting } from '../store';
import { FEEDER_LABEL, PLANT_BY_ID, familyColor } from '../data/plants';
import { MONTH_NAMES, monthRange } from '../data/monthly';
import { amountFor, periodOf } from '../logic/garden';

const SHORT = MONTH_NAMES.map((m) => m.slice(0, 3));

/** Kleiner Jahresbalken: in welchen Monaten die Pflanze im Beet steht */
export function MonthBar({ from, to, color }: { from: number; to: number; color: string }) {
  return <div aria-label={`${MONTH_NAMES[from - 1]} bis ${MONTH_NAMES[to - 1]}`} style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 2, marginTop: 4 }}>
    {SHORT.map((m, i) => <div key={m} title={m} style={{ height: 6, borderRadius: 2, background: i + 1 >= from && i + 1 <= to ? color : 'var(--line)' }} />)}
  </div>;
}

interface Props { obj: GardenObject; list: Planting[]; year: number; round: boolean; save: (l: Planting[]) => void }

export function PlantingList({ obj, list, year, round, save }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const upd = (id: string, patch: Partial<Planting>) => save(list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const sorted = [...list].sort((a, b) => periodOf(a).from - periodOf(b).from);
  return (
    <div className="card" style={{ padding: '4px 14px' }}><div className="list">
      {sorted.map((pl) => {
        const p = PLANT_BY_ID[pl.plant];
        const per = periodOf(pl);
        const carried = pl.origin !== undefined;
        const color = familyColor(p?.family ?? '');
        const isOpen = open === pl.id;
        return (
          <div key={pl.id} className="list-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <span className="dot" style={{ background: color, marginTop: 5 }} />
              <div className="grow">
                <div style={{ fontWeight: 600 }}>{p?.name ?? pl.plant}{pl.variety ? ` ‘${pl.variety}’` : ''}</div>
                <div className="small muted">{carried ? `mehrjährig, im Beet seit ${pl.origin}` : `${monthRange(Array.from({ length: per.to - per.from + 1 }, (_, i) => per.from + i))}${p ? ` · ${FEEDER_LABEL[p.feeder]}` : ''}`}</div>
                <MonthBar from={per.from} to={per.to} color={color} />
                {!carried && (() => { const a = amountFor(obj, pl, list); return a && <div className="small muted" style={{ marginTop: 4 }}>ca. {a.plants} {a.plants === 1 ? 'Pflanze' : 'Pflanzen'} · {a.direct ? `${a.seeds} Samen direkt säen` : p?.pre?.length ? `${a.seeds} Samen vorziehen` : 'als Jungpflanze setzen'}</div>; })()}
              </div>
              <button className="iconbtn" aria-expanded={isOpen} aria-label={`${p?.name} bearbeiten`} onClick={() => setOpen(isOpen ? null : pl.id)}>{isOpen ? '▴' : '✎'}</button>
            </div>
            {isOpen && (carried ? <div className="row wrap">
              <p className="small muted grow">Mehrjährige Pflanzen bleiben automatisch im Beet, bis du sie entfernst.</p>
              <button className="btn small danger" onClick={() => endPerennial(obj.id, pl.origin!, pl.id, year - 1)}>Ab {year} nicht mehr im Beet</button>
            </div> : <>
              <div className="field">
                <label className="label" htmlFor={`var-${pl.id}`}>Sorte</label>
                <input id={`var-${pl.id}`} className="input" value={pl.variety ?? ''} placeholder="z. B. Ochsenherz" onChange={(e) => upd(pl.id, { variety: e.target.value || undefined })} />
              </div>
              <div className="row">
                <div className="field grow">
                  <label className="label" htmlFor={`from-${pl.id}`}>Im Beet ab</label>
                  <select id={`from-${pl.id}`} className="input" value={pl.from ?? ''} onChange={(e) => upd(pl.id, { from: e.target.value ? +e.target.value : undefined })}>
                    <option value="">Automatisch ({MONTH_NAMES[per.from - 1]})</option>
                    {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                </div>
                <div className="field grow">
                  <label className="label" htmlFor={`to-${pl.id}`}>bis</label>
                  <select id={`to-${pl.id}`} className="input" value={pl.to ?? ''} onChange={(e) => upd(pl.id, { to: e.target.value ? +e.target.value : undefined })}>
                    <option value="">Automatisch ({MONTH_NAMES[per.to - 1]})</option>
                    {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                </div>
              </div>
              <div className="row">
                {!round && <><span className="small grow">Platz im Beet</span>
                  <button className="iconbtn" aria-label="Weniger Platz" onClick={() => upd(pl.id, { share: Math.max(0.5, pl.share - 0.5) })}>−</button>
                  <button className="iconbtn" aria-label="Mehr Platz" onClick={() => upd(pl.id, { share: pl.share + 0.5 })}>+</button></>}
                <button className="btn small danger" style={{ marginLeft: round ? 'auto' : 8 }} onClick={() => save(list.filter((x) => x.id !== pl.id))}>Entfernen</button>
              </div>
            </>)}
          </div>);
      })}
    </div></div>
  );
}
