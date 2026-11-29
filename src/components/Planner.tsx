import { useState } from 'react';
import { KINDS, plantingsOf, type State } from '../store';
import { PLANT_BY_ID, familyColor } from '../data/plants';
import { MONTH_NAMES } from '../data/monthly';
import { amountFor, periodOf, planningContext } from '../logic/garden';

const SHORT = MONTH_NAMES.map((m) => m[0]);
const years = () => { const y = new Date().getFullYear(); return [y - 1, y, y + 1]; };

/** Jahresplan: pro Beet ein Zeitstrahl über zwölf Monate */
export function YearPlan({ state, onShow }: { state: State; onShow: (id: string) => void }) {
  const [year, setYear] = useState(planningContext().year);
  const now = new Date(), cur = year === now.getFullYear() ? now.getMonth() + 1 : 0;
  const beds = state.objects.filter((o) => KINDS[o.kind].plantable);
  const grid = { display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 2 } as const;
  return <>
    <div className="chips" role="group" aria-label="Jahr">{years().map((y) => <button key={y} className="chip" aria-pressed={y === year} onClick={() => setYear(y)}>{y}</button>)}</div>
    <div className="row small muted wrap" style={{ gap: 12 }}>
      <span className="row" style={{ gap: 4 }}><span style={{ width: 14, height: 8, borderRadius: 2, border: '1.5px dashed #8A8A6A' }} />Fensterbank</span>
      <span className="row" style={{ gap: 4 }}><span style={{ width: 14, height: 8, borderRadius: 2, background: '#7FAF4A', opacity: 0.5 }} />im Beet</span>
      <span className="row" style={{ gap: 4 }}><span style={{ width: 14, height: 8, borderRadius: 2, background: '#7FAF4A' }} />Ernte</span>
    </div>
    {beds.length === 0 && <div className="note info">Noch keine Beete angelegt.</div>}
    {beds.map((o) => {
      const list = [...plantingsOf(o, year)].sort((a, b) => periodOf(a).from - periodOf(b).from);
      return (
        <div key={o.id} className="card" style={{ gap: 6 }}>
          <div className="row between"><button className="linkbtn" style={{ color: 'var(--ink)', fontSize: 15, padding: 0 }} onClick={() => onShow(o.id)}>{o.name}</button><span className="small muted">{KINDS[o.kind].label}</span></div>
          <div style={grid} aria-hidden="true">{SHORT.map((m, i) => <span key={i} className="small" style={{ textAlign: 'center', fontWeight: i + 1 === cur ? 700 : 400, color: i + 1 === cur ? 'var(--green)' : 'var(--muted)' }}>{m}</span>)}</div>
          {list.length === 0 && <div className="small muted">Leer in {year}</div>}
          {list.map((pl) => {
            const p = PLANT_BY_ID[pl.plant]; if (!p) return null;
            const per = periodOf(pl), color = familyColor(p.family);
            const pre = pl.origin === undefined && !p.perennial ? (p.pre ?? []).filter((m) => m < per.from) : [];
            return (
              <div key={pl.id} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="small" style={{ fontWeight: 600 }}>{p.name}{pl.variety ? ` ‘${pl.variety}’` : ''}</span>
                <div style={grid} aria-label={`${p.name}: ${MONTH_NAMES[per.from - 1]} bis ${MONTH_NAMES[per.to - 1]}`}>
                  {MONTH_NAMES.map((_, i) => {
                    const m = i + 1, inBed = m >= per.from && m <= per.to, harvest = inBed && p.harvest.includes(m);
                    return <div key={m} style={{ height: 12, borderRadius: 3, outline: m === cur ? '2px solid var(--green)' : undefined,
                      background: harvest ? color : inBed ? color + '80' : 'var(--line)', border: pre.includes(m) ? `1.5px dashed ${color}` : undefined, boxSizing: 'border-box' }} />;
                  })}
                </div>
              </div>);
          })}
        </div>);
    })}
  </>;
}

interface Step { month: number; text: string; detail: string; bed: string; id: string }

/** Anzuchtplan für die Fensterbank, mit Mengen */
export function SeedlingPlan({ state, onShow }: { state: State; onShow: (id: string) => void }) {
  const year = planningContext().year;
  const steps: Step[] = [];
  for (const o of state.objects.filter((x) => KINDS[x.kind].plantable)) {
    const list = plantingsOf(o, year);
    for (const pl of list) {
      const p = PLANT_BY_ID[pl.plant];
      if (!p?.pre?.length || p.perennial || pl.origin !== undefined) continue;
      const per = periodOf(pl);
      const pre = p.pre.filter((m) => m < per.from);
      if (!pre.length) continue;
      const a = amountFor(o, pl, list);
      const n = a ? `${a.seeds} Samen für ca. ${a.plants} ${a.plants === 1 ? 'Pflanze' : 'Pflanzen'}` : '';
      const name = `${p.name}${pl.variety ? ` ‘${pl.variety}’` : ''}`;
      const start = Math.min(...pre);
      steps.push({ month: start, text: `${name} aussäen`, detail: `${n}. Hell und warm auf die Fensterbank.`, bed: o.name, id: o.id });
      if (start + 1 < per.from) steps.push({ month: start + 1, text: `${name} pikieren`, detail: 'Bei den ersten echten Blättern einzeln in kleine Töpfe setzen.', bed: o.name, id: o.id });
      steps.push({ month: per.from, text: `${name} abhärten und auspflanzen`, detail: 'Eine Woche lang tagsüber ins Freie, dann ins Beet. Wärmeliebende erst nach den Eisheiligen.', bed: o.name, id: o.id });
    }
  }
  const months = [...new Set(steps.map((s) => s.month))].sort((a, b) => a - b);
  const now = new Date().getMonth() + 1;
  return <>
    <p className="small muted">Was du für die Saison {year} auf der Fensterbank vorziehen solltest. Mengen aus Beetgröße und Pflanzabstand, mit etwas Reserve.</p>
    {months.length === 0 && <div className="note info">In der Saison {year} ist nichts eingeplant, was vorgezogen wird. Plane Tomaten, Paprika, Sellerie oder Kohl in deine Beete, dann erscheint hier der Anzuchtplan.</div>}
    {months.map((m) => (
      <div key={m} className="card" style={{ gap: 4 }}>
        <div className="row between"><h3 style={{ fontSize: 17 }}>{MONTH_NAMES[m - 1]}</h3>{m === now && <span className="tag good">jetzt</span>}</div>
        <div className="list">{steps.filter((s) => s.month === m).map((s, i) => (
          <div key={i} className="list-item" style={{ flexDirection: 'column', gap: 2, padding: '8px 0' }}>
            <span style={{ fontWeight: 600 }}>{s.text}</span>
            <span className="small muted">{s.detail}</span>
            <button className="linkbtn" style={{ padding: 0, minHeight: 28 }} onClick={() => onShow(s.id)}>für {s.bed}</button>
          </div>))}</div>
      </div>))}
  </>;
}
