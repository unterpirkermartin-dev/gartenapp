import { useState } from 'react';
import { setState, uid, type Seed, type State } from '../store';
import { PLANTS, PLANT_BY_ID, familyColor } from '../data/plants';
import { askClaude, getApiKey, setApiKey } from '../logic/ai';

/** KI-Schlüssel verwalten */
export function AiSettings() {
  const [key, setKey] = useState(getApiKey());
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const has = !!getApiKey();
  return (
    <div className="card">
      <h2 style={{ fontSize: 18 }}>KI-Funktionen</h2>
      <p className="small muted" style={{ lineHeight: 1.5 }}>Foto-Diagnose und Schnittassistent nutzen die KI Claude von Anthropic mit deinem eigenen Schlüssel. Du zahlst direkt bei Anthropic nach Verbrauch, meist wenige Cent pro Foto. Den Schlüssel erstellst du in der Anthropic Console (console.anthropic.com) unter „API Keys“, dort lädst du auch Guthaben auf. Der Schlüssel bleibt nur auf diesem Gerät gespeichert.</p>
      <div className="field">
        <label className="label" htmlFor="apikey">API-Schlüssel</label>
        <input id="apikey" className="input" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-…" />
      </div>
      <div className="row wrap">
        <button className="btn primary" disabled={!key.trim() || key.trim() === getApiKey()} onClick={() => { setApiKey(key); setMsg('Gespeichert.'); }}>Speichern</button>
        {has && <button className="btn secondary" disabled={busy} onClick={async () => {
          setBusy(true); setMsg('');
          try { await askClaude('Antworte nur mit: OK', [{ role: 'user', content: 'Test' }], 5); setMsg('Verbindung klappt.'); }
          catch (e) { setMsg((e as Error).message); }
          setBusy(false);
        }}>{busy ? 'Teste …' : 'Verbindung testen'}</button>}
        {has && <button className="btn danger" onClick={() => { setApiKey(''); setKey(''); setMsg('Schlüssel entfernt.'); }}>Entfernen</button>}
      </div>
      {msg && <div className="note info">{msg}</div>}
    </div>
  );
}

/** Ernteübersicht über alle Beete und Bäume */
export function HarvestOverview({ state }: { state: State }) {
  const years = [...new Set(state.objects.flatMap((o) => (o.harvests ?? []).map((h) => h.date.slice(0, 4))))].sort().reverse();
  const [year, setYear] = useState(years[0] ?? String(new Date().getFullYear()));
  if (!years.length) return null;
  const totals = new Map<string, { amount: number; unit: string }>();
  for (const o of state.objects) for (const h of o.harvests ?? []) if (h.date.startsWith(year)) {
    const k = `${h.plant}|${h.unit}`; totals.set(k, { amount: (totals.get(k)?.amount ?? 0) + h.amount, unit: h.unit });
  }
  return (
    <div className="card">
      <h2 style={{ fontSize: 18 }}>Ernte</h2>
      <div className="chips">{years.map((y) => <button key={y} className="chip" aria-pressed={y === year} onClick={() => setYear(y)}>{y}</button>)}</div>
      <div className="list">{[...totals].sort((a, b) => b[1].amount - a[1].amount).map(([k, v]) => (
        <div key={k} className="row between small" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}><span>{k.split('|')[0]}</span><strong>{(Math.round(v.amount * 10) / 10).toLocaleString('de-AT')} {v.unit}</strong></div>))}</div>
    </div>
  );
}

/** Saatgutvorrat */
export function SeedStock({ state }: { state: State }) {
  const seeds = state.seeds ?? [];
  const [plant, setPlant] = useState('');
  const [variety, setVariety] = useState('');
  const [amount, setAmount] = useState('');
  const [until, setUntil] = useState('');
  const y = new Date().getFullYear();
  const save = (list: Seed[]) => setState((s) => ({ ...s, seeds: list }));
  const match = PLANTS.find((p) => p.name.toLowerCase() === plant.trim().toLowerCase());
  return <>
    <div className="card">
      <h2 style={{ fontSize: 18 }}>Saatgut hinzufügen</h2>
      <input className="input" aria-label="Pflanze" list="seed-plants" value={plant} onChange={(e) => setPlant(e.target.value)} placeholder="Pflanze, z. B. Karotte" />
      <datalist id="seed-plants">{PLANTS.map((p) => <option key={p.id} value={p.name} />)}</datalist>
      <div className="row">
        <input className="input grow" aria-label="Sorte" value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="Sorte (optional)" />
        <input className="input" style={{ width: 120 }} aria-label="Haltbar bis Jahr" inputMode="numeric" value={until} onChange={(e) => setUntil(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Haltbar bis" />
      </div>
      <input className="input" aria-label="Menge" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Menge, z. B. halbes Päckchen" />
      <button className="btn primary" disabled={!plant.trim()} onClick={() => {
        save([{ id: uid(), plant: match?.id ?? plant.trim(), variety: variety.trim(), amount: amount.trim(), until: until ? +until : undefined }, ...seeds]);
        setPlant(''); setVariety(''); setAmount(''); setUntil('');
      }}>Hinzufügen</button>
      <p className="small muted">Pflanzen, für die du Saatgut hast, werden bei den Vorschlägen bevorzugt.</p>
    </div>
    {seeds.length === 0 ? <div className="note info">Noch kein Saatgut eingetragen.</div> :
      <div className="card" style={{ padding: '4px 14px' }}><div className="list">
        {seeds.map((s) => { const p = PLANT_BY_ID[s.plant]; const old = s.until !== undefined && s.until < y; return (
          <div key={s.id} className="list-item" style={{ alignItems: 'center' }}>
            <span className="dot" style={{ background: p ? familyColor(p.family) : '#A9A595' }} />
            <div className="grow"><div style={{ fontWeight: 600 }}>{p?.name ?? s.plant}{s.variety ? ` · ${s.variety}` : ''}</div>
              <div className="small muted">{[s.amount, s.until ? `haltbar bis ${s.until}` : ''].filter(Boolean).join(' · ')}</div></div>
            {old && <span className="tag bad">abgelaufen</span>}
            <button className="iconbtn" aria-label="Entfernen" onClick={() => save(seeds.filter((x) => x.id !== s.id))}>×</button>
          </div>); })}
      </div></div>}
  </>;
}
