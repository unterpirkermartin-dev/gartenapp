import { useEffect, useState } from 'react';
import { clearLastAction, exportData, getLastAction, undo, type State } from '../store';

/** Kurze Meldung nach Löschen und Ähnlichem, mit „Rückgängig“ */
export function Snackbar({ state }: { state: State }) {
  const a = getLastAction();
  const [, tick] = useState(0);
  useEffect(() => {
    if (!a) return;
    const left = 8000 - (Date.now() - a.at);
    if (left <= 0) { clearLastAction(); return; }
    const t = setTimeout(() => { clearLastAction(); tick((n) => n + 1); }, left);
    return () => clearTimeout(t);
  }, [a, state]);
  if (!a || Date.now() - a.at > 8000) return null;
  return (
    <div role="status" style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(72px + env(safe-area-inset-bottom))', zIndex: 900, maxWidth: 560, margin: '0 auto',
      background: '#1C2119', color: '#fff', borderRadius: 14, padding: '10px 10px 10px 16px', display: 'flex', alignItems: 'center', gap: 10, boxShadow: '0 4px 14px rgba(0,0,0,0.3)' }}>
      <span className="grow" style={{ fontSize: 14 }}>{a.label}</span>
      <button className="btn small" style={{ background: '#E3EBDD', color: '#1F4D2B' }} onClick={undo}>Rückgängig</button>
    </div>
  );
}

/** Hinweis, wenn die letzte Sicherung zu lange her ist */
export function BackupReminder({ state }: { state: State }) {
  const [msg, setMsg] = useState('');
  if (!state.objects.length) return null;
  const days = state.lastBackup ? Math.floor((Date.now() - state.lastBackup) / 86400000) : null;
  if (days !== null && days < 14) return msg ? <div className="note good">{msg}</div> : null;
  return (
    <div className="note info" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span><strong>{days === null ? 'Noch keine Sicherung' : `Letzte Sicherung vor ${days} Tagen`}.</strong> Deine Gartendaten liegen nur auf diesem Gerät. Eine Sicherungsdatei schützt vor Verlust.</span>
      <button className="btn small primary" style={{ alignSelf: 'flex-start' }} onClick={async () => { const n = await exportData(); setMsg(`Sicherung gespeichert${n ? `, mit ${n} Fotos` : ''}.`); }}>Jetzt sichern</button>
    </div>
  );
}
