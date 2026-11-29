import { useState } from 'react';
import { KINDS, getAreas, useStore } from './store';
import { Setup } from './components/Setup';
import { MapView } from './components/MapView';
import { ObjectSheet } from './components/ObjectSheet';
import { TasksView } from './components/TasksView';
import { PlantsView } from './components/PlantsView';
import { MoreView, type CheckItem } from './components/MoreView';
import { AreaFlow } from './components/Areas';
import { AutoPlan } from './components/AutoPlan';
import { Snackbar } from './components/Snackbar';
import { planningContext, tasksForMonth } from './logic/garden';

type Tab = 'karte' | 'aufgaben' | 'pflanzen' | 'mehr';

const Icon = ({ d }: { d: string }) => <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const ICONS: Record<Tab, string> = {
  karte: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
  aufgaben: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  pflanzen: 'M12 21V11M12 11c0-4 3-7 8-7 0 5-3 8-8 7zM12 14c0-3-2.5-5.5-7-5.5 0 4 2.5 6.5 7 5.5z',
  mehr: 'M5 12h.01M12 12h.01M19 12h.01'
};

export default function App() {
  const state = useStore();
  const [tab, setTab] = useState<Tab>('karte');
  const [selected, setSelected] = useState<string | null>(null);
  const [openSuggest, setOpenSuggest] = useState(false);
  const [areaEdit, setAreaEdit] = useState<string | null>(null);
  const [autoPlan, setAutoPlan] = useState(false);
  // Ab Oktober wird automatisch die kommende Saison geplant
  const [year, setYear] = useState(() => planningContext().year);

  if (!state.garden) return <Setup />;
  const g = state.garden;
  if (areaEdit) return <AreaFlow garden={g} areaId={areaEdit} onClose={() => setAreaEdit(null)} />;

  const objs = state.objects;
  const checklist: CheckItem[] = [
    { label: 'Standort', done: true, hint: '' },
    { label: 'Gartenflächen', done: getAreas(g).length > 0, hint: 'Unter „Gartenflächen“ eine Fläche einzeichnen.' },
    { label: 'Haus mit Höhe', done: objs.some((o) => o.kind === 'haus'), hint: 'Auf der Karte + tippen, Haus wählen. Wichtig für die Sonnenkarte.' },
    { label: 'Obstbäume mit Art', done: objs.some((o) => KINDS[o.kind].tree && o.species), hint: 'Baum anlegen und die Art wählen, dann kommen Schnitttermine.' },
    { label: 'Beete und Töpfe', done: objs.some((o) => KINDS[o.kind].plantable), hint: 'Beete, Hochbeete und Töpfe auf der Karte platzieren.' },
    { label: 'Hecken und Zäune mit Höhe', done: objs.some((o) => o.kind === 'hecke'), hint: 'Was Schatten wirft, verbessert später die Sonnenkarte.' },
    { label: 'Bepflanzung eingetragen', done: objs.some((o) => Object.values(o.plantings ?? {}).some((l) => l.length)), hint: 'Im Steckbrief eines Beets Pflanzen eintragen oder Vorschläge nutzen.' }
  ];
  const pct = Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);
  const now = new Date();
  const openCount = tasksForMonth(state, now.getMonth() + 1, now.getFullYear()).filter((t) => !state.done[t.id] && t.action !== 'suggest').length;
  const obj = objs.find((o) => o.id === selected);

  const labels: Record<Tab, string> = { karte: 'Karte', aufgaben: 'Aufgaben', pflanzen: 'Pflanzen', mehr: 'Mehr' };
  return (
    <div className="app">
      <div className={tab === 'karte' ? 'screen' : 'hidden'}>
        <MapView state={state} active={tab === 'karte'} selected={selected} onSelect={(id) => { setSelected(id); setOpenSuggest(false); }} year={year} setupPct={pct} onSetup={() => setTab('mehr')} onAutoPlan={() => { setSelected(null); setAutoPlan(true); }} />
        {autoPlan && !obj && <AutoPlan state={state} onClose={() => setAutoPlan(false)} onShow={(id) => { setAutoPlan(false); setSelected(id); }} />}
        {obj && <ObjectSheet key={obj.id + String(openSuggest)} state={state} obj={obj} year={year} setYear={setYear} openSuggest={openSuggest} onClose={() => setSelected(null)} onSelect={(id) => { setSelected(id); setOpenSuggest(false); }} />}
      </div>
      {tab === 'aufgaben' && <div className="screen"><TasksView state={state} onShow={(id, sug) => { setSelected(id); setOpenSuggest(!!sug); setTab('karte'); }} /></div>}
      {tab === 'pflanzen' && <div className="screen"><PlantsView state={state} /></div>}
      {tab === 'mehr' && <div className="screen"><MoreView state={state} checklist={checklist} pct={pct} onArea={setAreaEdit} /></div>}
      <Snackbar state={state} />
      <nav className="tabs" aria-label="Hauptnavigation">
        {(Object.keys(labels) as Tab[]).map((t) => (
          <button key={t} aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>
            <Icon d={ICONS[t]} />{labels[t]}
            {t === 'aufgaben' && openCount > 0 && <span className="badge">{openCount}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}
