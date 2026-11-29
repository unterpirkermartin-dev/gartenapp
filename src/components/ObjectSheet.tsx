import { useMemo, useState } from 'react';
import { KINDS, duplicateObject, plantingsOf, removeObject, rotateObject, setPlantings, uid, updateObject, type GardenObject, type Planting, type State } from '../store';
import { PLANTS, PLANT_BY_ID, SUN_LABEL, FEEDER_LABEL, familyColor, type PlantKind, type Sun } from '../data/plants';
import { TREES, TREE_BY_ID, TREE_FORMS } from '../data/trees';
import { monthRange } from '../data/monthly';
import { bedPlan, checkBed, maxCrops, planningContext, relation, suggestFor, timingText, type PlanItem } from '../logic/garden';
import { local, offset, polygonArea, polyPerp, rotatePts } from '../geo';
import { BedScan, Diagnose, PruneAssistant } from './AiViews';
import { HarvestLog, Journal } from './Journal';
import { effectiveSun, horizonFor, sunCategory } from '../logic/sun';

interface Props { state: State; obj: GardenObject; onClose: () => void; onSelect: (id: string) => void; year: number; setYear: (y: number) => void; openSuggest?: boolean }

function Num({ label, value, onChange, step = 0.1, min = 0.1, unit = 'm' }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; unit?: string }) {
  const id = useMemo(uid, []);
  const shown = String(Math.round(value * 100) / 100).replace('.', ',');
  const [text, setText] = useState<string | null>(null); // null = nicht in Bearbeitung
  return (
    <div className="field grow">
      <label className="label" htmlFor={id}>{label}</label>
      <div className="row" style={{ gap: 6 }}>
        <input id={id} className="input" type="text" inputMode="decimal" value={text ?? shown} data-step={step}
          onFocus={(e) => { setText(shown); e.target.select(); }}
          onChange={(e) => {
            const t = e.target.value.replace(/[^0-9.,]/g, '');
            setText(t);
            const v = parseFloat(t.replace(',', '.'));
            if (!isNaN(v) && v >= min) onChange(v);
          }}
          onBlur={() => setText(null)} />
        <span className="small muted">{unit}</span>
      </div>
    </div>
  );
}

export function ObjectSheet({ state, obj, onClose, onSelect, year, setYear, openSuggest }: Props) {
  const k = KINDS[obj.kind];
  const [view, setView] = useState<'main' | 'add' | 'suggest' | 'diagnose' | 'schnitt' | 'scan'>(openSuggest ? 'suggest' : 'main');
  const [confirmDel, setConfirmDel] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const set = (p: Partial<GardenObject>) => updateObject(obj.id, p);
  const list = plantingsOf(obj, year);
  const now = new Date();
  const thisYear = now.getFullYear();
  const years = [thisYear - 1, thisYear, thisYear + 1];

  const save = (l: Planting[]) => setPlantings(obj.id, year, l);
  const addPlant = (id: string, share = 1) => { if (!list.some((p) => p.plant === id)) save([...list, { id: uid(), plant: id, share }]); };

  const head = (
    <div className="sheet-head">
      {view !== 'main' && <button className="iconbtn" aria-label="Zurück" onClick={() => setView('main')}>‹</button>}
      <div className="grow">
        <h3 style={{ fontSize: 18 }}>{view === 'add' ? 'Pflanze hinzufügen' : view === 'suggest' ? 'Vorschläge' : view === 'diagnose' ? 'Foto-Diagnose' : view === 'schnitt' ? 'Schnittassistent' : view === 'scan' ? 'Beet scannen' : obj.name}</h3>
        <p className="small muted">{view === 'main' ? k.label : `${obj.name} · Saison ${view === 'scan' || view === 'diagnose' || view === 'schnitt' ? thisYear : year}`}</p>
      </div>
      {view === 'main' && <button className="btn small secondary" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>{collapsed ? 'Steckbrief' : 'Karte zeigen'}</button>}
      <button className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button>
    </div>
  );
  const rotateBtns = !k.round && (
    <div className="row" role="group" aria-label="Drehen">
      <button className="btn small secondary grow" onClick={() => rotateObject(obj, -15, rotatePts)}>⟲ 15°</button>
      <button className="btn small secondary grow" onClick={() => rotateObject(obj, -1, rotatePts)}>⟲ 1°</button>
      <button className="btn small secondary grow" onClick={() => rotateObject(obj, 1, rotatePts)}>1° ⟳</button>
      <button className="btn small secondary grow" onClick={() => rotateObject(obj, 15, rotatePts)}>15° ⟳</button>
    </div>
  );
  if (collapsed && view === 'main') return (
    <div className="sheet"><div className="grabber" />{head}
      <div className="sheet-body" style={{ paddingTop: 10, paddingBottom: 14 }}>
        <p className="small muted">Grün ✥ verschiebt, blau ändert die Größe{!k.round ? ', orange ⟳ dreht' : ''}{obj.poly ? ', weiße Punkte verschieben einzelne Ecken' : ''}.</p>
        {rotateBtns}
      </div>
    </div>
  );

  if (view === 'add') return <div className="sheet tall"><div className="grabber" />{head}<div className="sheet-body"><PlantPicker list={list} onPick={(id) => { addPlant(id); setView('main'); }} pot={!!k.container} /></div></div>;
  if (view === 'scan') return <div className="sheet tall"><div className="grabber" />{head}<div className="sheet-body"><BedScan state={state} obj={obj} year={thisYear}
    onApply={(items) => { const cur = plantingsOf(obj, thisYear); setPlantings(obj.id, thisYear, [...cur, ...items.filter((i) => !cur.some((p) => p.plant === i.id)).map((i) => ({ id: uid(), plant: i.id, share: i.share }))]); setYear(thisYear); }} /></div></div>;
  if (view === 'diagnose' || view === 'schnitt') return <div className="sheet tall"><div className="grabber" />{head}<div className="sheet-body">{view === 'diagnose' ? <Diagnose state={state} obj={obj} /> : <PruneAssistant state={state} obj={obj} />}</div></div>;
  if (view === 'suggest') return <div className="sheet tall"><div className="grabber" />{head}<div className="sheet-body"><Suggestions state={state} obj={obj} year={year} onAdd={addPlant} onRemove={(id) => save(list.filter((p) => p.plant !== id))} onPlan={(items) => save([...list, ...items.filter((i) => !list.some((p) => p.plant === i.plant.id)).map((i) => ({ id: uid(), plant: i.plant.id, share: i.share }))])} /></div></div>;

  // Neben dem Original ablegen, quer zur Länge versetzt
  const copySpot = () => {
    const gap = obj.w + 0.5;
    if (obj.poly) { const [px, py] = polyPerp(obj.poly); return offset(obj.center, px * gap, py * gap); }
    return k.round ? offset(obj.center, gap, 0) : local(obj, gap, 0);
  };
  const conflicts = k.plantable ? checkBed(state, obj, year) : [];
  const eff = k.plantable ? effectiveSun(state, obj) : null;
  const sunH = eff?.hours ?? null;
  const sunCat = sunH !== null ? sunCategory(sunH) : null;
  const species = obj.species ? TREE_BY_ID[obj.species] : undefined;

  return (
    <div className="sheet">
      <div className="grabber" />
      {head}
      <div className="sheet-body">
        <div className="field">
          <label className="label" htmlFor="objname">Name</label>
          <input id="objname" className="input" value={obj.name} onChange={(e) => set({ name: e.target.value })} />
        </div>

        {k.plantable && <>
          <div className="section-title">Bepflanzung</div>
          <div className="chips" role="group" aria-label="Saison">
            {years.map((y) => <button key={y} className="chip" aria-pressed={y === year} onClick={() => setYear(y)}>{y}</button>)}
          </div>
          {list.length === 0 ? <div className="note info">In der Saison {year} ist hier noch nichts eingetragen.</div> :
            <div className="card" style={{ padding: '4px 14px' }}><div className="list">
              {list.map((pl) => { const p = PLANT_BY_ID[pl.plant]; return (
                <div key={pl.id} className="list-item" style={{ alignItems: 'center' }}>
                  <span className="dot" style={{ background: familyColor(p?.family ?? '') }} />
                  <div className="grow"><div style={{ fontWeight: 600 }}>{p?.name ?? pl.plant}</div><div className="small muted">{p ? `${FEEDER_LABEL[p.feeder]} · Ernte ${monthRange(p.harvest)}` : ''}</div></div>
                  {!k.round && <div className="row" style={{ gap: 4 }} aria-label="Platzanteil">
                    <button className="iconbtn" aria-label="Weniger Platz" onClick={() => save(list.map((x) => x.id === pl.id ? { ...x, share: Math.max(0.5, x.share - 0.5) } : x))}>−</button>
                    <button className="iconbtn" aria-label="Mehr Platz" onClick={() => save(list.map((x) => x.id === pl.id ? { ...x, share: x.share + 0.5 } : x))}>+</button>
                  </div>}
                  <button className="iconbtn" aria-label={`${p?.name} entfernen`} onClick={() => save(list.filter((x) => x.id !== pl.id))}>×</button>
                </div>); })}
            </div></div>}
          {conflicts.filter((c) => c.rel === 'bad').map((c, i) => <div key={i} className="note bad">{PLANT_BY_ID[c.a].name} und {PLANT_BY_ID[c.b].name} vertragen sich nicht ({c.where}).</div>)}
          {conflicts.some((c) => c.rel === 'good') && <div className="note good">Gute Nachbarn: {conflicts.filter((c) => c.rel === 'good').map((c) => `${PLANT_BY_ID[c.a].name} + ${PLANT_BY_ID[c.b].name}${c.where !== 'im Beet' ? ` (${c.where})` : ''}`).join(', ')}</div>}
          <div className="row">
            <button className="btn primary grow" onClick={() => setView('suggest')}>Vorschläge</button>
            <button className="btn secondary grow" onClick={() => setView('add')}>Selbst wählen</button>
          </div>
          <button className="btn outline" onClick={() => setView('scan')}>🌿 Beet scannen: Pflanzen per Foto erkennen</button>
          <div className="field">
            <label className="label" htmlFor="sun">Sonne an dieser Stelle</label>
            <select id="sun" className="input" value={eff?.auto ? 'auto' : obj.sun ?? 'voll'}
              onChange={(e) => e.target.value === 'auto' ? set({ sunManual: false }) : set({ sun: e.target.value as Sun, sunManual: true })}>
              {sunCat && <option value="auto">Automatisch laut Sonnenkarte ({SUN_LABEL[sunCat].split(' (')[0]})</option>}
              {(Object.keys(SUN_LABEL) as Sun[]).map((s) => <option key={s} value={s}>{SUN_LABEL[s]}{sunCat ? ' (von Hand)' : ''}</option>)}
            </select>
          </div>
          {sunH !== null && sunCat && <div className={`note ${eff?.auto || sunCat === obj.sun ? 'good' : 'info'}`}>
            Laut Sonnenkarte: <strong>Ø {(Math.round(sunH * 10) / 10).toLocaleString('de-AT')} Std. Sonne</strong> pro Tag von Mai bis August{horizonFor(state, obj) ? ' (mit Bergen)' : ''}, also {SUN_LABEL[sunCat].split(' (')[0].toLowerCase()}.
            {eff?.auto ? ' Wird automatisch aktualisiert, wenn du das Beet verschiebst.' : ' Du hast die Sonne von Hand festgelegt, die Vorschläge nutzen deinen Wert.'}
          </div>}
        </>}

        {k.tree && <>
          <div className="section-title">Steckbrief</div>
          <div className="field">
            <label className="label" htmlFor="species">Art</label>
            <select id="species" className="input" value={obj.species ?? ''} onChange={(e) => set({ species: e.target.value || undefined, name: obj.name.startsWith(k.label) && e.target.value ? TREE_BY_ID[e.target.value].name : obj.name })}>
              <option value="">Bitte wählen</option>
              {TREES.filter((t) => t.kind === (obj.kind === 'baum' ? 'baum' : 'strauch')).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="row">
            <div className="field grow"><label className="label" htmlFor="variety">Sorte</label><input id="variety" className="input" value={obj.variety ?? ''} placeholder="z. B. Topaz" onChange={(e) => set({ variety: e.target.value })} /></div>
            <div className="field" style={{ width: 110 }}><label className="label" htmlFor="py">Pflanzjahr</label><input id="py" className="input" type="number" inputMode="numeric" value={obj.plantedYear ?? ''} onChange={(e) => set({ plantedYear: e.target.value ? +e.target.value : undefined })} /></div>
          </div>
          {obj.kind === 'baum' && <div className="field"><label className="label" htmlFor="form">Wuchsform</label>
            <select id="form" className="input" value={obj.form ?? ''} onChange={(e) => set({ form: e.target.value || undefined })}>
              <option value="">Unbekannt</option>{TREE_FORMS.map((f) => <option key={f}>{f}</option>)}
            </select></div>}
          {species ? <div className="card">
            <div style={{ fontWeight: 600 }}>Pflegekalender {species.name}</div>
            <p className="small muted">{species.summary}</p>
            <div className="list">{species.tasks.map((t, i) => (
              <div key={i} className="list-item"><span className={`tag ${t.prune ? 'todo' : ''}`} style={{ minWidth: 92, textAlign: 'center' }}>{monthRange(t.months)}</span>
                <div className="grow"><div style={{ fontWeight: 600, fontSize: 14 }}>{t.title}</div><div className="small muted">{t.detail}</div></div></div>))}</div>
          </div> : <div className="note info">Wähle die Art, dann zeigt die App Schnittzeiten und Pflege.</div>}
        </>}

        <div className="section-title">Maße und Lage</div>
        {obj.poly ? <>
          <div className="note info">Frei gezeichnete Form · ca. {Math.round(polygonArea(obj.poly) * 10) / 10} m² · {Math.round(obj.l * 10) / 10} m lang, {Math.round(obj.w * 10) / 10} m breit. Ziehe die weißen Eckpunkte auf der Karte, um die Form anzupassen.</div>
          {obj.height !== undefined && <div className="row"><Num label="Höhe" value={obj.height} onChange={(v) => set({ height: v })} step={0.5} /></div>}
          {rotateBtns}
          <button className="btn secondary" onClick={() => set({ poly: undefined, angle: 0 })}>In Rechteck mit Maßen umwandeln</button>
        </> : k.round ? <div className="row"><Num label={k.tree ? 'Kronendurchmesser' : 'Durchmesser'} value={obj.w} onChange={(v) => set({ w: v, l: v })} />
          {obj.height !== undefined && <Num label="Höhe" value={obj.height} onChange={(v) => set({ height: v })} step={0.5} />}</div>
          : <>
            <div className="row"><Num label="Breite" value={obj.w} onChange={(v) => set({ w: v })} /><Num label="Länge" value={obj.l} onChange={(v) => set({ l: v })} />
              {obj.height !== undefined && <Num label="Höhe" value={obj.height} onChange={(v) => set({ height: v })} step={0.5} />}</div>
            <div className="field">
              <label className="label" htmlFor="angle">Drehung: {obj.angle}°</label>
              <input id="angle" type="range" min={0} max={179} value={obj.angle} onChange={(e) => set({ angle: +e.target.value })} style={{ width: '100%', height: 32 }} />
            </div>
          </>}
        {obj.mount !== undefined && <div className="row"><Num label="Anbringhöhe über dem Boden" value={obj.mount} min={0} onChange={(v) => set({ mount: v })} /></div>}
        <p className="small muted">Auf der Karte: grüner Griff ✥ verschiebt, blaue Griffe ändern die Größe{!k.round ? ', oranger Griff ⟳ dreht' : ''}. Mit „Karte zeigen“ klappst du den Steckbrief ein.</p>

        {(k.plantable || k.tree) && <>
          <div className="section-title">Hilfe von der KI</div>
          <div className="row wrap">
            {k.tree && <button className="btn secondary grow" onClick={() => setView('schnitt')}>✂ Schnittassistent</button>}
            <button className="btn secondary grow" onClick={() => setView('diagnose')}>🔍 Foto-Diagnose</button>
          </div>
          <div className="section-title">Ernte</div>
          <HarvestLog obj={obj} />
        </>}

        <div className="section-title">Tagebuch</div>
        <Journal obj={obj} />

        <div className="section-title">Kopieren</div>
        <p className="small muted">Die Kopie wird direkt daneben abgelegt, mit gleicher Form, Größe und Drehung.</p>
        <div className="row wrap">
          <button className="btn secondary grow" onClick={() => onSelect(duplicateObject(obj, copySpot(), false).id)}>{k.label} kopieren</button>
          {k.plantable && list.length > 0 && <button className="btn secondary grow" onClick={() => onSelect(duplicateObject(obj, copySpot(), true).id)}>Mit Bepflanzung kopieren</button>}
        </div>

        <div style={{ marginTop: 12 }}>
          {confirmDel ? <div className="row"><button className="btn danger grow" onClick={() => { removeObject(obj.id); onClose(); }}>Wirklich löschen</button><button className="btn secondary" onClick={() => setConfirmDel(false)}>Abbrechen</button></div>
            : <button className="btn danger block" onClick={() => setConfirmDel(true)}>{k.label} löschen</button>}
        </div>
      </div>
    </div>
  );
}

function PlantPicker({ list, onPick, pot }: { list: Planting[]; onPick: (id: string) => void; pot: boolean }) {
  const [q, setQ] = useState('');
  const own = list.map((p) => p.plant);
  const items = PLANTS.filter((p) => !own.includes(p.id) && (!pot || p.pot) && p.name.toLowerCase().includes(q.toLowerCase()));
  return <>
    <input className="input" aria-label="Pflanze suchen" placeholder="Suchen, z. B. Kamille" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
    <div className="list">
      {items.map((p) => {
        const rels = own.map((o) => relation(p.id, o));
        const bad = own.filter((_, i) => rels[i] === 'bad').map((o) => PLANT_BY_ID[o].name);
        const good = own.filter((_, i) => rels[i] === 'good').map((o) => PLANT_BY_ID[o].name);
        return (
          <button key={p.id} className="list-item" style={{ border: 'none', borderBottom: '1px solid var(--line)', background: 'none', textAlign: 'left', width: '100%' }} onClick={() => onPick(p.id)}>
            <span className="dot" style={{ background: familyColor(p.family), marginTop: 4 }} />
            <div className="grow"><div style={{ fontWeight: 600 }}>{p.name}</div><div className="small muted">{p.family} · {FEEDER_LABEL[p.feeder]}</div></div>
            {bad.length > 0 && <span className="tag bad">nicht mit {bad.join(', ')}</span>}
            {bad.length === 0 && good.length > 0 && <span className="tag good">passt zu {good.join(', ')}</span>}
          </button>);
      })}
    </div>
  </>;
}

function Suggestions({ state, obj, year, onAdd, onRemove, onPlan }: { state: State; obj: GardenObject; year: number; onAdd: (id: string) => void; onRemove: (id: string) => void; onPlan: (items: PlanItem[]) => void }) {
  const base = planningContext();
  const ctx = year === base.year ? base : { year, window: year > new Date().getFullYear() ? [2, 3, 4, 5] : base.window, label: `für die Saison ${year}` };
  const sug = suggestFor(state, obj, ctx);
  const [variant, setVariant] = useState(0);
  const plan = bedPlan(state, obj, ctx, variant);
  const own = plantingsOf(obj, year).map((p) => p.plant);
  const [filter, setFilter] = useState<'alle' | PlantKind>('alle');
  const [showAll, setShowAll] = useState(false);
  const prev = plantingsOf(obj, year - 1).map((p) => PLANT_BY_ID[p.plant]?.name).filter(Boolean);
  // Reihenfolge beim Öffnen merken, damit die Liste beim Hinzufügen nicht springt
  // Abwechslung: höchstens zwei Pflanzen pro Familie unter den ersten Vorschlägen
  const order = useMemo(() => {
    const list = sug.filter((s) => filter === 'alle' || s.plant.kind === filter);
    const first: typeof list = [], rest: typeof list = [], perFam = new Map<string, number>();
    for (const s of list) { const n = perFam.get(s.plant.family) ?? 0; if (n < 2) { first.push(s); perFam.set(s.plant.family, n + 1); } else rest.push(s); }
    return [...first, ...rest].slice(0, showAll ? 999 : 12).map((s) => s.plant.id);
  }, [filter, showAll]); // eslint-disable-line
  const byId = new Map(sug.map((s) => [s.plant.id, s]));
  return <>
    <div className="note info">
      {SUN_LABEL[effectiveSun(state, obj).sun]} · {prev.length ? `Vorjahr: ${prev.join(', ')}` : 'Vorjahr: nichts eingetragen'} · Pflanzzeiten {ctx.label}
    </div>
    <div className="card">
      <div style={{ fontWeight: 600 }}>Im Beet ({year})</div>
      {own.length ? <div className="chips">{own.map((id) => (
        <button key={id} className="chip" aria-label={`${PLANT_BY_ID[id]?.name} entfernen`} onClick={() => onRemove(id)}>{PLANT_BY_ID[id]?.name} ×</button>
      ))}</div> : <p className="small muted">Noch leer.</p>}
      {plan.length > 0 && <>
        <div style={{ fontWeight: 600, marginTop: 6 }}>{own.length ? 'Passende Ergänzung' : 'Beetplan-Vorschlag'}</div>
        <div className="list">{plan.map((p) => (
          <div key={p.plant.id} className="row small" style={{ padding: '4px 0' }}>
            <span className="dot" style={{ background: familyColor(p.plant.family) }} />
            <span><strong>{p.plant.name}</strong> · {p.why}</span>
          </div>))}</div>
        <div className="row">
          <button className="btn primary grow" onClick={() => onPlan(plan)}>{own.length ? 'Ergänzung übernehmen' : 'Beetplan übernehmen'}</button>
          {!own.length && <button className="btn secondary" onClick={() => setVariant(variant + 1)}>Anderer Vorschlag</button>}
        </div>
      </>}
      {plan.length === 0 && own.length > 0 && <p className="small muted">{own.length >= maxCrops(obj) ? 'Das Beet ist mit diesen Kulturen gut gefüllt.' : 'Keine weitere Kultur passt gut zu allen, die schon drin sind.'}</p>}
    </div>
    {order.length === 0 && <div className="note info">Für diese Stelle und Zeit passt gerade nichts. Prüfe die Sonneneinstellung oder plane die nächste Saison.</div>}
    <div className="section-title">Einzeln auswählen</div>
    <div className="chips" role="group" aria-label="Art">
      {([['alle', 'Alle'], ['gemuese', 'Gemüse'], ['kraut', 'Kräuter'], ['blume', 'Blumen'], ['obst', 'Obst']] as const).map(([id, l]) =>
        <button key={id} className="chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>{l}</button>)}
    </div>
    <div className="list">
      {order.map((id) => {
        const inBed = own.includes(id);
        const s = byId.get(id);
        const p = PLANT_BY_ID[id];
        return (
          <div key={id} className="list-item" style={inBed ? { opacity: 0.75 } : undefined}>
            <span className="dot" style={{ background: familyColor(p.family), marginTop: 5 }} />
            <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontWeight: 600 }}>{p.name} <span className="small muted">· {FEEDER_LABEL[p.feeder]}</span></div>
              <div className="small muted">{timingText(p)}</div>
              {!inBed && s?.reasons.map((r, i) => <div key={i} className="small" style={{ color: 'var(--green)' }}>✓ {r}</div>)}
              {!inBed && s?.warnings.map((r, i) => <div key={i} className="small" style={{ color: 'var(--red)' }}>! {r}</div>)}
            </div>
            {inBed ? <button className="btn small secondary" onClick={() => onRemove(id)}>Im Beet ✓</button>
              : <button className="btn small outline" onClick={() => onAdd(id)}>Hinzufügen</button>}
          </div>);
      })}
    </div>
    {!showAll && sug.filter((s) => filter === 'alle' || s.plant.kind === filter).length > 12 && <button className="btn secondary" onClick={() => setShowAll(true)}>Alle {sug.filter((s) => filter === 'alle' || s.plant.kind === filter).length} passenden anzeigen</button>}
  </>;
}
