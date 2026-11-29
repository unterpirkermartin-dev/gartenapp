import { toggleDone, type State } from '../store';
import { tasksForMonth, type Task } from '../logic/garden';
import { MONTH_NAMES } from '../data/monthly';
import { BackupReminder } from './Snackbar';
import { SeedlingPlan, YearPlan } from './Planner';
import { useState } from 'react';
import { dayName, useWeather, weatherHints, weatherLabel } from '../logic/weather';

function WeatherCard({ state }: { state: State }) {
  const g = state.garden;
  const { weather, error } = useWeather(g?.lat, g?.lng);
  if (!weather) return error ? <div className="note info">{error}</div> : null;
  const today = new Date().toISOString().slice(0, 10);
  const next = weather.days.filter((d) => d.date >= today).slice(0, 7);
  const hints = weatherHints(weather, state);
  return (
    <div className="card">
      <div className="row between"><h2 style={{ fontSize: 18 }}>Wetter</h2><span className="small muted">Open-Meteo</span></div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${next.length}, minmax(0, 1fr))`, gap: 4, textAlign: 'center' }}>
        {next.map((d, i) => { const l = weatherLabel(d.code); return (
          <div key={d.date} className="small" title={l.text}>
            <div style={{ fontWeight: 600 }}>{dayName(d.date, i)}</div>
            <div style={{ fontSize: 20 }} aria-label={l.text}>{l.icon}</div>
            <div style={{ fontWeight: 600 }}>{Math.round(d.tmax)}°</div>
            <div className="muted" style={{ color: d.tmin <= 0 ? '#2D5DA8' : undefined }}>{Math.round(d.tmin)}°</div>
            {d.rain >= 1 && <div className="muted">{Math.round(d.rain)} mm</div>}
          </div>); })}
      </div>
      {hints.map((h, i) => <div key={i} className={`note ${h.level === 'warn' ? 'bad' : h.level === 'good' ? 'good' : 'info'}`}><strong>{h.title}</strong><br />{h.detail}</div>)}
    </div>
  );
}

interface Props { state: State; onShow: (objectId: string, suggest?: boolean) => void }
const GROUPS: { id: Task['group']; label: string }[] = [{ id: 'baum', label: 'Obstbäume und Sträucher' }, { id: 'beet', label: 'Beete und Töpfe' }, { id: 'allgemein', label: 'Allgemein' }];

function Month({ state, month, year, title, onShow }: Props & { month: number; year: number; title: string }) {
  const tasks = tasksForMonth(state, month, year);
  const open = tasks.filter((t) => !state.done[t.id]).length;
  return (
    <div className="card">
      <div className="row between"><h2 style={{ fontSize: 20 }}>{title}</h2><span className={`tag ${open ? 'todo' : 'good'}`}>{open ? `${open} offen` : 'alles erledigt'}</span></div>
      {GROUPS.map((g) => {
        const list = tasks.filter((t) => t.group === g.id).sort((a, b) => Number(!!state.done[a.id]) - Number(!!state.done[b.id]));
        if (!list.length) return null;
        return <div key={g.id}>
          <div className="section-title">{g.label}</div>
          <div className="list">
            {list.map((t) => { const done = !!state.done[t.id]; return (
              <div key={t.id} className="list-item">
                {t.action === 'suggest' ? <span className="check" aria-hidden="true" style={{ borderStyle: 'dashed' }} />
                  : <button className="check" aria-pressed={done} aria-label={done ? 'Als offen markieren' : 'Als erledigt markieren'} onClick={() => toggleDone(t.id)}>{done && '✓'}</button>}
                <div className="grow">
                  <div className={done ? 'done-text' : ''} style={{ fontWeight: 600 }}>{t.title}</div>
                  {!done && <div className="small muted" style={{ lineHeight: 1.45 }}>{t.detail}</div>}
                  {t.objectId && !done && <button className="linkbtn" onClick={() => onShow(t.objectId!, t.action === 'suggest')}>{t.action === 'suggest' ? 'Vorschläge ansehen' : 'Auf der Karte zeigen'}</button>}
                </div>
              </div>); })}
          </div>
        </div>;
      })}
    </div>
  );
}

export function TasksView({ state, onShow }: Props) {
  const now = new Date();
  const m = now.getMonth() + 1, y = now.getFullYear();
  const nm = (m % 12) + 1, ny = m === 12 ? y + 1 : y;
  const [mode, setMode] = useState<'liste' | 'jahr' | 'anzucht'>('liste');
  const modes: [typeof mode, string][] = [['liste', 'Aufgaben'], ['jahr', 'Jahresplan'], ['anzucht', 'Anzucht']];
  const head = <>
    <h1 style={{ fontSize: 26 }}>Planen</h1>
    <div className="chips" role="tablist">{modes.map(([id, l]) => <button key={id} role="tab" className="chip" aria-selected={mode === id} aria-pressed={mode === id} onClick={() => setMode(id)}>{l}</button>)}</div>
  </>;
  if (mode === 'jahr') return <div className="scroll">{head}<YearPlan state={state} onShow={(id) => onShow(id)} /></div>;
  if (mode === 'anzucht') return <div className="scroll">{head}<SeedlingPlan state={state} onShow={(id) => onShow(id)} /></div>;
  return (
    <div className="scroll">
      {head}
      <BackupReminder state={state} />
      <WeatherCard state={state} />
      {state.objects.length === 0 && <div className="note info">Lege auf der Karte Beete und Obstbäume an, dann erscheinen hier die passenden Arbeiten.</div>}
      <Month state={state} onShow={onShow} month={m} year={y} title={`${MONTH_NAMES[m - 1]} ${y}`} />
      <Month state={state} onShow={onShow} month={nm} year={ny} title={`Vorschau: ${MONTH_NAMES[nm - 1]}`} />
    </div>
  );
}
