import { useRef, useState } from 'react';
import { exportData, importData, resetAll, type State } from '../store';
import { AreasCard } from './Areas';
import { AiSettings, HarvestOverview } from './Extras';
import { BackupReminder } from './Snackbar';

export interface CheckItem { label: string; done: boolean; hint: string }

export function MoreView({ checklist, pct, onArea, state }: { checklist: CheckItem[]; pct: number; onArea: (id: string) => void; state: State }) {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <div className="scroll">
      <h1 style={{ fontSize: 26 }}>Mehr</h1>
      <div className="card">
        <div className="row between"><h2 style={{ fontSize: 18 }}>Einrichtung</h2><span style={{ fontWeight: 700, color: 'var(--green)', fontSize: 20 }}>{pct} %</span></div>
        <div className="progress"><div style={{ width: `${pct}%` }} /></div>
        <div className="list">{checklist.map((c) => (
          <div key={c.label} className="list-item">
            <span className="check" aria-pressed={c.done} aria-hidden="true">{c.done && '✓'}</span>
            <div className="grow"><div style={{ fontWeight: 600, color: c.done ? 'var(--muted)' : undefined }}>{c.label}</div>{!c.done && <div className="small muted">{c.hint}</div>}</div>
          </div>))}</div>
      </div>

      <BackupReminder state={state} />
      <HarvestOverview state={state} />
      <AiSettings />

      <div className="card">
        <h2 style={{ fontSize: 18 }}>Sicherung</h2>
        <p className="small muted">Deine Gartendaten sind nur auf diesem Gerät gespeichert. Speichere regelmäßig eine Sicherung, z. B. in deinen Downloads oder in der Cloud. Damit kannst du die Daten auch auf ein anderes Gerät übertragen. Fotos aus dem Tagebuch sind in der Sicherung enthalten.</p>
        <div className="row wrap">
          <button className="btn primary" onClick={async () => { const n = await exportData(); setMsg(`Sicherung gespeichert${n ? `, mit ${n} Fotos` : ''}.`); }}>Sicherung speichern</button>
          <button className="btn secondary" onClick={() => file.current?.click()}>Sicherung laden</button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            try { await importData(f); setMsg('Sicherung geladen.'); } catch { setMsg('Diese Datei ist keine gültige Sicherung.'); }
            e.target.value = '';
          }} />
        </div>
        {state.lastBackup && <p className="small muted">Letzte Sicherung: {new Date(state.lastBackup).toLocaleDateString('de-AT')}</p>}
        {msg && <div className="note info">{msg}</div>}
      </div>

      {state.garden && <AreasCard garden={state.garden} onEdit={onArea} onAdd={() => onArea('neu')} />}

      <div className="card">
        <h2 style={{ fontSize: 18 }}>Garten</h2>
        <p className="small muted">{state.garden?.address}</p>
        {confirmReset ? <div className="row"><button className="btn danger grow" onClick={resetAll}>Alles löschen</button><button className="btn secondary" onClick={() => setConfirmReset(false)}>Abbrechen</button></div>
          : <button className="btn danger" onClick={() => setConfirmReset(true)}>Garten zurücksetzen</button>}
      </div>

      <div className="card small muted" style={{ lineHeight: 1.5 }}>
        <div><strong style={{ color: 'var(--ink)' }}>Über die App</strong></div>
        <div>Luftbild: basemap.at (je nach Region einige Jahre alt). Karte und Adresssuche: © OpenStreetMap. Kataster: BEV (CC BY 4.0). Gelände: Terrain Tiles (Mapzen, AWS Open Data; Quellen u. a. Land Österreich, EU-DEM, SRTM).</div>
        <div>Pflanzzeiten gelten für tiefere Lagen in Österreich. In höheren oder kühleren Lagen verschieben sie sich um 1–3 Wochen nach hinten.</div>
      </div>
    </div>
  );
}
