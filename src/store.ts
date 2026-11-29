import { useSyncExternalStore } from 'react';
import { PLANTS, type Sun } from './data/plants';
import type { Horizon } from './logic/horizon';

export type LatLng = [number, number];
export type ObjKind = 'beet' | 'hochbeet' | 'topf' | 'balkonkiste' | 'glashaus' | 'baum' | 'strauch' | 'haus' | 'huette' | 'hecke' | 'kompost';

export interface Planting {
  id: string; plant: string; share: number;
  variety?: string;         // Sorte
  from?: number; to?: number; // Zeitraum im Jahr (Monat 1–12), sonst aus den Pflanzendaten
  until?: number;           // mehrjährig: letztes Jahr im Beet
  origin?: number;          // nur zur Laufzeit: aus diesem Jahr übernommen (mehrjährig)
}
export interface LogEntry { date: string; text: string; photo?: string }
export interface Harvest { date: string; plant: string; amount: number; unit: string }
export interface Seed { id: string; plant: string; variety: string; amount: string; until?: number }

export interface GardenObject {
  id: string;
  kind: ObjKind;
  name: string;
  center: LatLng;
  w: number;      // Breite in m (Rechteck) oder Durchmesser (rund)
  l: number;      // Länge in m (Rechteck)
  angle: number;  // Drehung in Grad
  poly?: LatLng[]; // frei gezeichnete Form (ersetzt Rechteck)
  height?: number;
  mount?: number;  // Anbringhöhe über dem Boden (Balkonkiste)
  sun?: Sun;
  sunManual?: boolean; // true = von Hand gewählt, sonst gilt der Wert der Sonnenkarte
  plantings?: Record<string, Planting[]>; // Jahr -> Bepflanzung
  species?: string;
  variety?: string;
  plantedYear?: number;
  form?: string;
  log?: LogEntry[];
  harvests?: Harvest[];
}

export interface Area { id: string; name: string; boundary: LatLng[]; horizon?: Horizon }
export interface Garden { lat: number; lng: number; zoom: number; address: string; boundary: LatLng[]; areas?: Area[] }

/** Gartenflächen (ältere Daten hatten nur eine Grenze) */
export function getAreas(g: Garden): Area[] {
  if (g.areas) return g.areas;
  return g.boundary.length ? [{ id: 'haupt', name: 'Hauptgarten', boundary: g.boundary }] : [];
}
export function saveAreas(areas: Area[]) {
  setState((s) => (s.garden ? { ...s, garden: { ...s.garden, areas, boundary: areas[0]?.boundary ?? [] } } : s));
}

export interface State {
  v: 1;
  garden?: Garden;
  objects: GardenObject[];
  done: Record<string, number>;
  prefs: { likes: string[]; dislikes: string[] };
  seeds?: Seed[];
  lastBackup?: number;
}

export interface KindInfo { label: string; round: boolean; w: number; l: number; fill: string; plantable: boolean; height?: number; tree?: boolean; container?: boolean; tap?: boolean; mount?: number }

export const KINDS: Record<ObjKind, KindInfo> = {
  beet: { label: 'Beet', round: false, w: 1.2, l: 4, fill: '#7B5A3C', plantable: true },
  hochbeet: { label: 'Hochbeet', round: false, w: 0.8, l: 2, fill: '#9C6E42', plantable: true },
  topf: { label: 'Topf', round: true, w: 0.4, l: 0.4, fill: '#C0743F', plantable: true, container: true },
  balkonkiste: { label: 'Balkonkiste', round: false, w: 0.2, l: 0.8, fill: '#B5653A', plantable: true, container: true, tap: true, mount: 1 },
  glashaus: { label: 'Glashaus', round: false, w: 2, l: 3, fill: '#9CC7D6', plantable: true, height: 2.2 },
  baum: { label: 'Obstbaum', round: true, w: 4, l: 4, fill: '#3F6A33', plantable: false, height: 4, tree: true },
  strauch: { label: 'Beerenstrauch', round: true, w: 1.2, l: 1.2, fill: '#5E8C3A', plantable: false, height: 1.5, tree: true },
  haus: { label: 'Haus', round: false, w: 8, l: 10, fill: '#A89F92', plantable: false, height: 7 },
  huette: { label: 'Hütte / Schuppen', round: false, w: 2.5, l: 3, fill: '#8C6F55', plantable: false, height: 2.5 },
  hecke: { label: 'Hecke / Zaun', round: false, w: 0.8, l: 8, fill: '#2F5A2A', plantable: false, height: 2 },
  kompost: { label: 'Kompost', round: false, w: 1, l: 1, fill: '#5B4636', plantable: false }
};

const PERENNIAL = new Set(PLANTS.filter((p) => p.perennial).map((p) => p.id));
const KEY = 'gartenapp-v1';
const empty = (): State => ({ v: 1, objects: [], done: {}, prefs: { likes: [], dislikes: [] } });

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...empty(), ...JSON.parse(raw) };
  } catch { /* ignorieren */ }
  return empty();
}

let state: State = load();
const listeners = new Set<() => void>();

export function getState() { return state; }
// Verlauf für „Rückgängig“
const history: State[] = [];
let lastAction: { label: string; at: number } | null = null;
export const canUndo = () => history.length > 0;
export const getLastAction = () => lastAction;
export function clearLastAction() { lastAction = null; listeners.forEach((l) => l()); }
export function undo() {
  const prev = history.pop(); if (!prev) return;
  state = prev; lastAction = null;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* */ }
  listeners.forEach((l) => l());
}
export function setState(fn: (s: State) => State, opts: { history?: boolean; label?: string } = {}) {
  const prev = state;
  state = fn(state);
  if (state === prev) return;
  if (opts.history !== false) { history.push(prev); if (history.length > 40) history.shift(); }
  if (opts.label) lastAction = { label: opts.label, at: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* Speicher voll oder gesperrt */ }
  listeners.forEach((l) => l());
}
export function useStore(): State {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export function updateObject(id: string, patch: Partial<GardenObject>) {
  setState((s) => ({ ...s, objects: s.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)) }));
}
/** Objekt um deg Grad drehen (Rechteck: Winkel, freie Form: Punkte) */
export function rotateObject(o: GardenObject, deg: number, rotate: (pts: LatLng[], c: LatLng, d: number) => LatLng[]) {
  if (o.poly) updateObject(o.id, { poly: rotate(o.poly, o.center, deg) });
  else updateObject(o.id, { angle: Math.round((((o.angle + deg) % 180) + 180) % 180) });
}
/** Objekt kopieren und daneben ablegen */
export function duplicateObject(o: GardenObject, to: LatLng, withPlantings: boolean): GardenObject {
  const k = KINDS[o.kind];
  const n = state.objects.filter((x) => x.kind === o.kind).length + 1;
  const name = /^.+ \d+$/.test(o.name) && o.name.startsWith(k.label) ? `${k.label} ${n}` : `${o.name} (Kopie)`;
  const d: [number, number] = [to[0] - o.center[0], to[1] - o.center[1]];
  const copy: GardenObject = {
    ...o, id: uid(), name, center: to, log: [],
    poly: o.poly?.map((p) => [p[0] + d[0], p[1] + d[1]] as LatLng),
    plantings: withPlantings && o.plantings ? JSON.parse(JSON.stringify(o.plantings)) : undefined
  };
  if (copy.plantings) for (const y of Object.keys(copy.plantings)) copy.plantings[y] = copy.plantings[y].map((p) => ({ ...p, id: uid() }));
  setState((s) => ({ ...s, objects: [...s.objects, copy] }));
  return copy;
}
export function removeObject(id: string) {
  const o = state.objects.find((x) => x.id === id);
  setState((s) => ({ ...s, objects: s.objects.filter((o) => o.id !== id) }), { label: `${o?.name ?? 'Objekt'} gelöscht` });
}
export function addObject(kind: ObjKind, center: LatLng, shape?: { poly: LatLng[]; w: number; l: number }): GardenObject {
  const k = KINDS[kind];
  const n = state.objects.filter((o) => o.kind === kind).length + 1;
  const obj: GardenObject = { id: uid(), kind, name: `${k.label} ${n}`, center, w: shape?.w ?? k.w, l: shape?.l ?? k.l, angle: 0, poly: shape?.poly, height: k.height, mount: k.mount, sun: k.plantable ? 'voll' : undefined };
  setState((s) => ({ ...s, objects: [...s.objects, obj] }));
  return obj;
}
export function toggleDone(taskId: string) {
  setState((s) => {
    const done = { ...s.done };
    if (done[taskId]) delete done[taskId]; else done[taskId] = Date.now();
    return { ...s, done };
  });
}
export function setPlantings(objId: string, year: number, list: Planting[]) {
  setState((s) => ({
    ...s,
    objects: s.objects.map((o) => (o.id === objId ? { ...o, plantings: { ...(o.plantings ?? {}), [year]: list.filter((p) => p.origin === undefined) } } : o))
  }));
}
/** Eingetragene Pflanzen eines Jahres (ohne übernommene Mehrjährige) */
export const ownPlantingsOf = (o: GardenObject, year: number): Planting[] => o.plantings?.[year] ?? [];
/** Pflanzen eines Jahres inklusive mehrjähriger Pflanzen aus früheren Jahren */
export function plantingsOf(o: GardenObject, year: number): Planting[] {
  const own = ownPlantingsOf(o, year);
  const carried: Planting[] = [];
  for (const y of Object.keys(o.plantings ?? {}).map(Number).filter((y) => y < year).sort((a, b) => b - a)) {
    for (const p of o.plantings![y]) {
      if (!PERENNIAL.has(p.plant) || (p.until !== undefined && p.until < year)) continue;
      if (own.some((q) => q.plant === p.plant) || carried.some((q) => q.plant === p.plant)) continue;
      carried.push({ ...p, origin: y });
    }
  }
  return [...own, ...carried];
}
/** Mehrjährige Pflanze ab einem Jahr beenden */
export function endPerennial(objId: string, origin: number, plantingId: string, lastYear: number) {
  setState((s) => ({ ...s, objects: s.objects.map((o) => o.id !== objId ? o : {
    ...o, plantings: { ...o.plantings, [origin]: (o.plantings?.[origin] ?? []).map((p) => (p.id === plantingId ? { ...p, until: lastYear } : p)) }
  }) }));
}

export async function exportData() {
  const { allPhotos } = await import('./photos');
  let photos: Record<string, string> = {};
  try { photos = await allPhotos(); } catch { /* ohne Fotos weiter */ }
  const now = Date.now();
  const blob = new Blob([JSON.stringify({ ...state, lastBackup: now, photos })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `gartenapp-sicherung-${new Date(now).toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  setState((s) => ({ ...s, lastBackup: now }), { history: false });
  return Object.keys(photos).length;
}
export async function importData(file: File) {
  const data = JSON.parse(await file.text());
  if (!data || data.v !== 1 || !Array.isArray(data.objects)) throw new Error('Keine gültige Sicherung');
  const { photos, ...rest } = data;
  if (photos && typeof photos === 'object') { const { restorePhotos } = await import('./photos'); await restorePhotos(photos); }
  setState(() => ({ ...empty(), ...rest }), { label: 'Sicherung geladen' });
}
export function resetAll() { setState(() => empty(), { label: 'Garten zurückgesetzt' }); }
