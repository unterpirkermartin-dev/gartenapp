import { PLANTS, PLANT_BY_ID, type Plant } from '../data/plants';
import { TREE_BY_ID } from '../data/trees';
import { MONTHLY, MONTH_NAMES, monthRange } from '../data/monthly';
import { KINDS, plantingsOf, type GardenObject, type Planting, type State } from '../store';
import { gapBetween, polygonArea } from '../geo';
import { effectiveSun } from './sun';

// ---------- Zeiträume ----------
export interface Period { from: number; to: number }
/** Wann steht die Pflanze im Beet? Eigene Angabe oder aus Saat-, Pflanz- und Erntezeiten */
export function periodOf(pl: Planting): Period {
  const p = PLANT_BY_ID[pl.plant];
  if (!p || p.perennial) return { from: pl.from ?? 1, to: pl.to ?? 12 };
  const starts = [...(p.sow ?? []), ...(p.plant ?? [])];
  const from = pl.from ?? (starts.length ? Math.min(...starts) : 1);
  const after = p.harvest.filter((m) => m >= from);
  const to = pl.to ?? (after.length ? Math.max(...after) : 12);
  return { from, to: Math.max(from, to) };
}
export const overlaps = (a: Period, b: Period) => a.from <= b.to && b.from <= a.to;
/** Pflanzen, die in einem Monat im Beet stehen */
export const activeIn = (list: Planting[], month: number) => list.filter((p) => { const r = periodOf(p); return month >= r.from && month <= r.to; });
/** Bezugsmonat für die Kartenansicht: im laufenden Jahr der aktuelle Monat, sonst der Hochsommer */
export const refMonth = (year: number, now = new Date()) => (year === now.getFullYear() ? now.getMonth() + 1 : 7);

// ---------- Mengen ----------
/** Fläche eines Objekts in m² */
export function objArea(o: GardenObject): number {
  if (o.poly) return polygonArea(o.poly);
  if (KINDS[o.kind].round) return Math.PI * (o.w / 2) ** 2;
  return o.w * o.l;
}
/** Ungefähre Anzahl Pflanzen und Samen für eine Pflanzung (aus Fläche, Anteil und Pflanzabstand) */
export function amountFor(o: GardenObject, pl: Planting, all: Planting[]): { plants: number; seeds: number; direct: boolean } | null {
  const p = PLANT_BY_ID[pl.plant];
  if (!p) return null;
  const per = periodOf(pl);
  const same = all.filter((q) => overlaps(periodOf(q), per));
  const total = same.reduce((a, q) => a + q.share, 0) || 1;
  const area = objArea(o) * (pl.share / total);
  const each = (p.spacing[0] * p.spacing[1]) / 10000;
  const plants = Math.max(1, Math.round(area / each));
  const direct = !!p.sow?.length && !p.pre?.length; // direkt ins Beet gesät
  return { plants, seeds: Math.ceil(plants * (direct ? 1.5 : 1.3)), direct };
}

// ---------- Mischkultur ----------
export type Rel = 'good' | 'bad' | null;
export function relation(a: string, b: string): Rel {
  if (a === b) return null;
  const pa = PLANT_BY_ID[a], pb = PLANT_BY_ID[b];
  if (!pa || !pb) return null;
  if (pa.bad.includes(b) || pb.bad.includes(a)) return 'bad';
  if (pa.good.includes(b) || pb.good.includes(a)) return 'good';
  return null;
}

export function neighbours(state: State, obj: GardenObject, maxGap = 1.5): GardenObject[] {
  return state.objects.filter((o) => o.id !== obj.id && KINDS[o.kind].plantable && gapBetween(o, obj) < maxGap);
}

export interface Conflict { a: string; b: string; rel: Rel; where: string }
/** Beziehungen innerhalb eines Beets und zu Nachbarbeeten */
export function checkBed(state: State, obj: GardenObject, year: number): Conflict[] {
  const ownP = plantingsOf(obj, year);
  const out: Conflict[] = [];
  for (let i = 0; i < ownP.length; i++)
    for (let j = i + 1; j < ownP.length; j++) {
      if (!overlaps(periodOf(ownP[i]), periodOf(ownP[j]))) continue; // nacheinander im Beet: keine Nachbarn
      const rel = relation(ownP[i].plant, ownP[j].plant);
      if (rel) out.push({ a: ownP[i].plant, b: ownP[j].plant, rel, where: 'im Beet' });
    }
  for (const n of neighbours(state, obj)) {
    for (const p of ownP) for (const q of plantingsOf(n, year)) {
      if (!overlaps(periodOf(p), periodOf(q))) continue;
      const rel = relation(p.plant, q.plant);
      if (rel) out.push({ a: p.plant, b: q.plant, rel, where: n.name });
    }
  }
  return out;
}

// ---------- Vorschläge für leere Beete ----------
export interface Suggestion { plant: Plant; score: number; reasons: string[]; warnings: string[]; timing: string }

const inWindow = (months: number[] | undefined, win: number[]) => !!months?.some((m) => win.includes(m));
const startMonths = (p: Plant) => [...(p.pre ?? []), ...(p.sow ?? []), ...(p.plant ?? [])];

export function planningContext(now = new Date()) {
  const m = now.getMonth() + 1;
  const y = now.getFullYear();
  // Oktober bis Jänner: für die kommende Saison planen
  if (m >= 10) return { year: y + 1, window: [2, 3, 4, 5], label: `für die Saison ${y + 1}` };
  if (m <= 1) return { year: y, window: [2, 3, 4, 5], label: `für die Saison ${y}` };
  const win = [m, m + 1, m + 2].map((x) => ((x - 1) % 12) + 1);
  return { year: y, window: win, label: `ab ${MONTH_NAMES[m - 1]}` };
}

export function timingText(p: Plant): string {
  const parts: string[] = [];
  if (p.pre?.length) parts.push(`Vorziehen ${monthRange(p.pre)}`);
  if (p.sow?.length) parts.push(`Säen ${monthRange(p.sow)}`);
  if (p.plant?.length) parts.push(`${p.perennial || p.id === 'knoblauch' ? 'Pflanzen' : 'Auspflanzen'} ${monthRange(p.plant)}`);
  parts.push(`Ernte ${monthRange(p.harvest)}`);
  return parts.join(' · ');
}

export function suggestFor(state: State, obj: GardenObject, ctx = planningContext(), after?: number): Suggestion[] {
  const { year } = ctx;
  // Nachkultur: nur Pflanzen, die ab dem freien Monat gesät oder gepflanzt werden können
  const window = after ? [after, after + 1].filter((m) => m <= 12) : ctx.window;
  const sun = effectiveSun(state, obj).sun;
  const isPot = !!KINDS[obj.kind].container;
  const prev = plantingsOf(obj, year - 1).map((p) => PLANT_BY_ID[p.plant]).filter(Boolean);
  const prev2 = plantingsOf(obj, year - 2).map((p) => PLANT_BY_ID[p.plant]).filter(Boolean);
  const ownAll = plantingsOf(obj, year);
  // Für die Nachbarschaft zählen nur Pflanzen, die gleichzeitig im Beet stehen
  const own = ownAll.filter((q) => !after || periodOf(q).to >= after).map((p) => p.plant);
  const nb = neighbours(state, obj).flatMap((n) => plantingsOf(n, year).map((p) => ({ plant: p.plant, bed: n.name })));
  const prevStark = prev.some((p) => p.feeder === 'stark');
  // Was steht in diesem Jahr schon in anderen Beeten? Für mehr Abwechslung leicht abwerten
  const elsewhere = new Map<string, string>();
  for (const o of state.objects) if (o.id !== obj.id) for (const p of plantingsOf(o, year)) if (!elsewhere.has(p.plant)) elsewhere.set(p.plant, o.name);
  const out: Suggestion[] = [];

  for (const p of PLANTS) {
    if (ownAll.some((q) => q.plant === p.id && (!after || periodOf(q).to >= after))) continue;
    if (after && p.perennial) continue;
    if (state.prefs.dislikes.includes(p.id)) continue;
    if (isPot && !p.pot) continue;
    if (!p.sun.includes(sun)) continue;
    if (!inWindow(startMonths(p), window)) continue;
    if (p.perennial && obj.kind === 'beet' && p.kind !== 'kraut') { /* Dauerkulturen nur mit Hinweis */ }
    let score = 0;
    const reasons: string[] = [];
    const warnings: string[] = [];

    const sameFam = prev.find((q) => q.family === p.family);
    if (sameFam) { score -= 4; warnings.push(`Letztes Jahr stand hier ${sameFam.name} aus derselben Familie (${p.family}).`); }
    else if (prev2.some((q) => q.family === p.family)) { score -= 1; warnings.push(`Vor zwei Jahren stand hier schon ein ${p.family.replace(/e$/, '')}.`); }
    if (prevStark && p.feeder !== 'stark') { score += 1.5; reasons.push(`Gut nach Starkzehrern im Vorjahr (${p.feeder === 'schwach' ? 'Schwachzehrer' : 'Mittelzehrer'}).`); }
    if (prevStark && p.feeder === 'stark') { score -= 1; warnings.push('Im Vorjahr standen hier schon Starkzehrer, vorher gut mit Kompost düngen.'); }
    if (p.family === 'Hülsenfrüchtler' && prevStark) { score += 1; reasons.push('Bohnen und Erbsen reichern den Boden mit Stickstoff an.'); }

    for (const o of own) {
      const rel = relation(p.id, o);
      if (rel === 'good') { score += 1.5; reasons.push(`Verträgt sich gut mit ${PLANT_BY_ID[o].name} im Beet.`); }
      if (rel === 'bad') { score -= 4; warnings.push(`Verträgt sich nicht mit ${PLANT_BY_ID[o].name} im Beet.`); }
    }
    let nbGood = 0;
    for (const n of nb) {
      const rel = relation(p.id, n.plant);
      if (rel === 'good' && nbGood < 2) { nbGood++; score += 0.75; reasons.push(`Guter Nachbar für ${PLANT_BY_ID[n.plant].name} (${n.bed}).`); }
      if (rel === 'bad') { score -= 1.5; warnings.push(`${PLANT_BY_ID[n.plant].name} im Nachbarbeet (${n.bed}) passt nicht dazu.`); }
    }
    if (elsewhere.has(p.id)) { score -= 1.5; warnings.push(`Steht dieses Jahr schon in ${elsewhere.get(p.id)}.`); }
    if (state.seeds?.some((s) => s.plant === p.id && (s.until === undefined || s.until >= year))) { score += 1; reasons.push('Saatgut ist vorhanden.'); }
    if (state.prefs.likes.includes(p.id)) { score += 2; reasons.push('Steht auf deiner Liste „Mag ich“.'); }
    if (p.kind === 'gemuese') score += 0.5;
    if (sun === 'voll' && p.sun[0] === 'voll') score += 0.25;
    if (sun !== 'voll' && p.sun.includes(sun)) reasons.push('Kommt mit weniger Sonne zurecht.');
    if (p.perennial) { score -= 0.5; warnings.push('Mehrjährig: bleibt dauerhaft an dieser Stelle.'); }
    out.push({ plant: p, score, reasons, warnings, timing: timingText(p) });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Wie viele Kulturen sinnvoll in ein Beet passen */
export const maxCrops = (obj: GardenObject) => (obj.kind === 'topf' ? 2 : obj.l * obj.w < 2 ? 3 : 4);

export interface PlanItem { plant: Plant; share: number; why: string }

/** Beetplan: baut auf dem auf, was schon im Beet steht. Leeres Beet: Hauptkultur plus Partner aus anderen Familien. */
export function bedPlan(state: State, obj: GardenObject, ctx = planningContext(), variant = 0): PlanItem[] {
  const existing = plantingsOf(obj, ctx.year).map((p) => PLANT_BY_ID[p.plant]).filter(Boolean);
  const maxItems = maxCrops(obj);
  if (existing.length >= maxItems) return [];
  const sug = suggestFor(state, obj, ctx).filter((s) => s.score > -1 && !s.plant.perennial);
  const chosen: Plant[] = [...existing];
  const out: PlanItem[] = [];
  if (!chosen.length) {
    const mains = sug.filter((s) => s.plant.kind === 'gemuese').slice(0, 8);
    const main = mains[variant % Math.max(1, mains.length)];
    if (!main) return [];
    chosen.push(main.plant);
    out.push({ plant: main.plant, share: 2, why: 'Hauptkultur, passt am besten an diese Stelle' });
  }
  for (const s of sug) {
    if (chosen.length >= maxItems) break;
    const p = s.plant;
    if (s.score < 0) continue;
    if (chosen.some((c) => c.id === p.id || c.family === p.family)) continue;
    if (chosen.some((c) => relation(c.id, p.id) === 'bad')) continue;
    const friends = chosen.filter((c) => relation(c.id, p.id) === 'good');
    if (!friends.length) continue;
    if (p.kind !== 'gemuese' && chosen.some((c) => c.kind !== 'gemuese')) continue; // höchstens ein Kraut bzw. eine Blume
    chosen.push(p);
    out.push({ plant: p, share: p.kind === 'gemuese' ? 1.5 : 0.5, why: `passt zu ${friends.map((f) => f.name).join(', ')}` });
  }
  return out;
}

/** Ganzen Garten bepflanzen: Beet für Beet, jeweils mit Rücksicht auf das, was schon verplant ist */
export interface GardenPlanEntry { obj: GardenObject; items: PlanItem[] }
export function planGarden(state: State, ctx = planningContext(), includePlanted = false, seed = 0): GardenPlanEntry[] {
  const objects = state.objects.map((o) => ({ ...o, plantings: { ...(o.plantings ?? {}) } }));
  const targets = objects
    .filter((o) => KINDS[o.kind].plantable && (includePlanted || plantingsOf(o, ctx.year).length === 0))
    .sort((a, b) => b.w * b.l - a.w * a.l); // große Beete zuerst
  const out: GardenPlanEntry[] = [];
  targets.forEach((t, i) => {
    const sim = { ...state, objects };
    const items = bedPlan(sim, t, ctx, seed ? seed + i : 0);
    if (!items.length) return;
    const list = plantingsOf(t, ctx.year);
    t.plantings[ctx.year] = [...list, ...items.map((it, j) => ({ id: `plan${i}_${j}`, plant: it.plant.id, share: it.share }))];
    out.push({ obj: state.objects.find((o) => o.id === t.id)!, items });
  });
  return out;
}

// ---------- Aufgaben ----------
export interface Task { id: string; title: string; detail: string; objectId?: string; group: 'baum' | 'beet' | 'allgemein'; action?: 'suggest' }

export function tasksForMonth(state: State, month: number, year: number): Task[] {
  const out: Task[] = [];
  for (const o of state.objects) {
    if (KINDS[o.kind].tree && o.species) {
      const sp = TREE_BY_ID[o.species];
      sp?.tasks.forEach((t, i) => {
        if (t.months.includes(month)) out.push({ id: `${o.id}:t${i}:${year}`, title: `${o.name}: ${t.title}`, detail: t.detail, objectId: o.id, group: 'baum' });
      });
    }
    if (KINDS[o.kind].plantable) {
      const list = plantingsOf(o, year);
      if (list.length === 0) {
        if (month >= 3 && month <= 8) out.push({ id: `${o.id}:leer:${year}-${month}`, title: `${o.name} ist leer`, detail: 'Schau dir die Vorschläge an, was jetzt hier wachsen kann.', objectId: o.id, group: 'beet', action: 'suggest' });
        if ((month === 10 || month === 11) && !KINDS[o.kind].container && o.kind !== 'glashaus') out.push({ id: `${o.id}:mulch:${year}`, title: `${o.name} mulchen`, detail: 'Leeren Boden über den Winter mit Laub, Stroh oder Kompost abdecken.', objectId: o.id, group: 'beet' });
      }
      for (const pl of list) {
        const p = PLANT_BY_ID[pl.plant];
        if (!p) continue;
        const per = periodOf(pl);
        const vname = pl.variety ? `${p.name} ‘${pl.variety}’` : p.name;
        // Saat und Pflanzung nur rund um den Beginn des Zeitraums, Ernte nur innerhalb
        const nearStart = month >= per.from - (pl.from ? 0 : 2) && month <= per.from + 1;
        if (pl.origin !== undefined) { if (p.harvest.includes(month)) out.push({ id: `${o.id}:${pl.id}:harvest:${year}-${month}`, title: `${vname} ernten`, detail: `Erntezeit in ${o.name}.`, objectId: o.id, group: 'beet' }); continue; }
        if (p.pre?.includes(month) && month <= per.from) out.push({ id: `${o.id}:${pl.id}:pre:${year}`, title: `${vname} vorziehen`, detail: `Auf der Fensterbank anziehen für ${o.name}.`, objectId: o.id, group: 'beet' });
        if (p.pre?.length && !p.perennial) {
          const preStart = Math.min(...p.pre.filter((m) => m <= per.from).concat(p.pre[0]));
          if (month === preStart + 1 && month < per.from) out.push({ id: `${o.id}:${pl.id}:pik:${year}`, title: `${vname} pikieren`, detail: `Sobald die ersten echten Blätter da sind, einzeln in Töpfe setzen (für ${o.name}).`, objectId: o.id, group: 'beet' });
          if (month === per.from && p.plant?.includes(month)) out.push({ id: `${o.id}:${pl.id}:abh:${year}`, title: `${vname} abhärten`, detail: 'Eine Woche vor dem Auspflanzen tagsüber ins Freie stellen, zuerst im Schatten, nachts wieder herein.', objectId: o.id, group: 'beet' });
        }
        if (p.sow?.includes(month) && nearStart) out.push({ id: `${o.id}:${pl.id}:sow:${year}`, title: `${vname} säen`, detail: `In ${o.name}. Abstand ${p.spacing[0]} × ${p.spacing[1]} cm.`, objectId: o.id, group: 'beet' });
        if (p.plant?.includes(month) && !p.perennial && nearStart) out.push({ id: `${o.id}:${pl.id}:plant:${year}`, title: `${vname} auspflanzen`, detail: `In ${o.name}. Abstand ${p.spacing[0]} × ${p.spacing[1]} cm.`, objectId: o.id, group: 'beet' });
        if (p.harvest.includes(month) && month >= per.from && month <= per.to) out.push({ id: `${o.id}:${pl.id}:harvest:${year}-${month}`, title: `${vname} ernten`, detail: `Erntezeit in ${o.name}.`, objectId: o.id, group: 'beet' });
      }
    }
  }
  MONTHLY[month]?.forEach((t, i) => out.push({ id: `g:${i}:${year}-${month}`, title: t.title, detail: t.detail, group: 'allgemein' }));
  return out;
}

export type Status = 'ok' | 'todo' | 'leer';
export function objectStatus(state: State, o: GardenObject, now = new Date()): Status {
  const m = now.getMonth() + 1, y = now.getFullYear();
  const open = tasksForMonth(state, m, y).some((t) => t.objectId === o.id && !state.done[t.id] && t.action !== 'suggest');
  if (open) return 'todo';
  if (KINDS[o.kind].plantable && plantingsOf(o, y).length === 0 && plantingsOf(o, planningContext(now).year).length === 0) return 'leer';
  return 'ok';
}

export const STATUS_COLOR: Record<Status, string> = { ok: '#3E9B4F', todo: '#E8890C', leer: '#D9D2C0' };
