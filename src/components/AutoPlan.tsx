import { useState } from 'react';
import { setState, uid, type State } from '../store';
import { familyColor } from '../data/plants';
import { planGarden, planningContext } from '../logic/garden';

/** Vorschau und Übernahme: alle Beete, Töpfe und Kisten automatisch bepflanzen */
export function AutoPlan({ state, onClose, onShow }: { state: State; onClose: () => void; onShow: (id: string) => void }) {
  const ctx = planningContext();
  const [includePlanted, setIncludePlanted] = useState(false);
  const [seed, setSeed] = useState(0);
  const [done, setDone] = useState<number | null>(null);
  const plan = planGarden(state, ctx, includePlanted, seed);

  function apply() {
    setState((s) => ({
      ...s,
      objects: s.objects.map((o) => {
        const e = plan.find((p) => p.obj.id === o.id);
        if (!e) return o;
        const list = o.plantings?.[ctx.year] ?? [];
        const add = e.items.filter((i) => !list.some((p) => p.plant === i.plant.id)).map((i) => ({ id: uid(), plant: i.plant.id, share: i.share }));
        return { ...o, plantings: { ...(o.plantings ?? {}), [ctx.year]: [...list, ...add] } };
      })
    }));
    setDone(plan.length);
  }

  return (
    <div className="sheet tall">
      <div className="grabber" />
      <div className="sheet-head">
        <div className="grow"><h3 style={{ fontSize: 18 }}>Garten automatisch bepflanzen</h3><p className="small muted">Saison {ctx.year}</p></div>
        <button className="iconbtn" aria-label="Schließen" onClick={onClose}>×</button>
      </div>
      <div className="sheet-body">
        {done !== null ? <>
          <div className="note good">Übernommen: {done} {done === 1 ? 'Stelle ist' : 'Beete, Töpfe und Kisten sind'} für {ctx.year} bepflanzt. Die Aufgaben für Aussaat und Pflanzung erscheinen in der Aufgabenliste zum passenden Monat.</div>
          <button className="btn primary" onClick={onClose}>Fertig</button>
        </> : <>
          <p className="small muted">Für jede Stelle sucht die App die passendsten Pflanzen: nach Sonne laut Sonnenkarte, Fruchtfolge, Nachbarbeeten, Mischkultur und deinen Vorlieben. Damit nicht überall dasselbe wächst, berücksichtigt jedes Beet, was in den anderen schon geplant ist.</p>
          <div className="chips" role="group" aria-label="Umfang">
            <button className="chip" aria-pressed={!includePlanted} onClick={() => setIncludePlanted(false)}>Nur leere</button>
            <button className="chip" aria-pressed={includePlanted} onClick={() => setIncludePlanted(true)}>Auch bepflanzte ergänzen</button>
          </div>
          {plan.length === 0 ? <div className="note info">Es gibt nichts zu bepflanzen: Alle Beete sind schon gefüllt, oder für diese Stellen passt gerade nichts.</div> :
            <div className="card" style={{ padding: '4px 14px' }}><div className="list">
              {plan.map((e) => (
                <div key={e.obj.id} className="list-item" style={{ flexDirection: 'column', gap: 6 }}>
                  <button className="linkbtn" style={{ color: 'var(--ink)', padding: 0 }} onClick={() => onShow(e.obj.id)}>{e.obj.name}</button>
                  <div className="chips">{e.items.map((i) => (
                    <span key={i.plant.id} className="tag" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span className="dot" style={{ background: familyColor(i.plant.family), width: 10, height: 10 }} />{i.plant.name}
                    </span>))}</div>
                </div>))}
            </div></div>}
          {plan.length > 0 && <div className="row">
            <button className="btn primary grow" onClick={apply}>Übernehmen</button>
            <button className="btn secondary" onClick={() => setSeed(seed + 1)}>Anderer Vorschlag</button>
          </div>}
          <p className="small muted">Einzelne Beete kannst du danach im Steckbrief jederzeit ändern.</p>
        </>}
      </div>
    </div>
  );
}
