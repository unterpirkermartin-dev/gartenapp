import * as SunCalc from 'suncalc';
import { KINDS, getAreas, type GardenObject, type LatLng, type State } from '../store';
import type { Sun } from '../data/plants';
import { centroid, dist, rectCorners } from '../geo';
import { horizonAt, type Horizon } from './horizon';

// Rechnen in Metern (x = Ost, y = Nord) relativ zu einem Ursprung
type XY = [number, number];
const M_LAT = 111320;
const mLng = (lat: number) => 111320 * Math.cos((lat * Math.PI) / 180);
export const toXY = (o: LatLng, p: LatLng): XY => [(p[1] - o[1]) * mLng(o[0]), (p[0] - o[0]) * M_LAT];
export const toLL = (o: LatLng, [x, y]: XY): LatLng => [o[0] + y / M_LAT, o[1] + x / mLng(o[0])];

interface Caster { pts: XY[]; hLow: number; hHigh: number; opacity: (month: number) => number }

/** Laub: von Mai bis Oktober voll, im April und November halb, im Winter fast durchlässig */
const leafOpacity = (m: number) => (m >= 5 && m <= 10 ? 1 : m === 4 || m === 11 ? 0.6 : 0.3);

export function buildCasters(objects: GardenObject[], origin: LatLng, exclude?: string, z = 0): Caster[] {
  const out: Caster[] = [];
  for (const o of objects) {
    if (o.id === exclude || !o.height || o.height <= z) continue; // niedriger als die Kiste: kein Schatten
    const k = KINDS[o.kind];
    if (k.round) {
      const c = toXY(origin, o.center), r = o.w / 2;
      const pts: XY[] = Array.from({ length: 12 }, (_, i) => [c[0] + r * Math.cos((i * Math.PI) / 6), c[1] + r * Math.sin((i * Math.PI) / 6)]);
      out.push({ pts, hLow: Math.max(0, (k.tree ? o.height * 0.3 : 0) - z), hHigh: o.height - z, opacity: k.tree ? leafOpacity : () => 1 });
    } else {
      const pts = (o.poly ?? rectCorners(o)).map((p) => toXY(origin, p));
      out.push({ pts, hLow: 0, hHigh: o.height - z, opacity: o.kind === 'glashaus' ? () => 0.3 : () => 1 });
    }
  }
  return out;
}

// Konvexe Hülle (Monotone Chain)
function hull(p: XY[]): XY[] {
  const pts = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: XY[] = [], upper: XY[] = [];
  for (const q of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (let i = pts.length - 1; i >= 0; i--) { const q = pts[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
const inConvex = (h: XY[], x: number, y: number) => {
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length];
    if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false;
  }
  return true;
};
export function inPolygon(poly: XY[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Sonnenstunden an jedem Punkt für einen typischen Tag (15.) des Monats */
export function sunHours(points: XY[], casters: Caster[], origin: LatLng, month: number, horizon?: Horizon, year = new Date().getFullYear()): Float32Array {
  const res = new Float32Array(points.length);
  const day = new Date(year, month - 1, 15, 12);
  const times = SunCalc.getTimes(day, origin[0], origin[1]);
  const stepMin = 20, stepH = stepMin / 60;
  const rise = times.sunrise?.getTime() ?? day.getTime() - 6 * 3600000, set = times.sunset?.getTime() ?? day.getTime() + 6 * 3600000;
  for (let t = rise + (stepMin / 2) * 60000; t < set; t += stepMin * 60000) {
    const pos = SunCalc.getPosition(new Date(t), origin[0], origin[1]);
    // suncalc 2.x: Winkel in Grad, Azimut ab Norden im Uhrzeigersinn
    if (pos.altitude < Math.max(3, horizonAt(horizon, pos.azimuth))) continue; // hinter Bergen oder knapp über dem Horizont
    const bearing = (pos.azimuth * Math.PI) / 180;
    const dir: XY = [-Math.sin(bearing), -Math.cos(bearing)]; // Schatten fällt von der Sonne weg
    const k = 1 / Math.tan((pos.altitude * Math.PI) / 180);
    const shadows = casters.map((c) => {
      const lo = c.hLow * k, hi = c.hHigh * k;
      const pts = c.pts.flatMap((p): XY[] => [[p[0] + dir[0] * lo, p[1] + dir[1] * lo], [p[0] + dir[0] * hi, p[1] + dir[1] * hi]]);
      if (c.hLow === 0) pts.push(...c.pts);
      const h = hull(pts);
      const xs = h.map((p) => p[0]), ys = h.map((p) => p[1]);
      return { h, op: c.opacity(month), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    });
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      let light = 1;
      for (const s of shadows) {
        if (x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) continue;
        if (inConvex(s.h, x, y)) { light *= 1 - s.op; if (light <= 0) break; }
      }
      res[i] += light * stepH;
    }
  }
  return res;
}

export interface SunGrid { origin: LatLng; x0: number; y0: number; cell: number; nx: number; ny: number; hours: Float32Array; mask: Uint8Array }

/** Raster über eine Gartenfläche (max. ca. 25.000 Zellen) */
export function sunGrid(boundary: LatLng[], objects: GardenObject[], month: number, horizon?: Horizon): SunGrid {
  const origin = boundary[0];
  const poly = boundary.map((p) => toXY(origin, p));
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const cell = Math.max(0.5, Math.sqrt((w * h) / 25000));
  const nx = Math.max(1, Math.ceil(w / cell)), ny = Math.max(1, Math.ceil(h / cell));
  const pts: XY[] = [], idx: number[] = [], mask = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + 0.5) * cell, y = y0 + (j + 0.5) * cell;
    if (inPolygon(poly, x, y)) { mask[j * nx + i] = 1; pts.push([x, y]); idx.push(j * nx + i); }
  }
  const casters = buildCasters(objects, origin);
  const res = sunHours(pts, casters, origin, month, horizon);
  const hours = new Float32Array(nx * ny);
  idx.forEach((k, n) => { hours[k] = res[n]; });
  return { origin, x0, y0, cell, nx, ny, hours, mask };
}

/** Durchschnittliche Sonnenstunden eines Beets in der Hauptsaison (Mai–August) */
export function bedSunHours(obj: GardenObject, objects: GardenObject[], horizon?: Horizon, months = [5, 6, 7, 8]): number {
  const origin = obj.center;
  const outline = (obj.poly ?? rectCorners(obj)).map((p) => toXY(origin, p));
  const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
  const pts: XY[] = [];
  if (KINDS[obj.kind].round) pts.push([0, 0]);
  else for (let x = Math.min(...xs) + 0.25; x < Math.max(...xs); x += 0.5) for (let y = Math.min(...ys) + 0.25; y < Math.max(...ys); y += 0.5) if (inPolygon(outline, x, y)) pts.push([x, y]);
  if (!pts.length) pts.push([0, 0]);
  const casters = buildCasters(objects, origin, obj.id, obj.mount ?? 0);
  let sum = 0;
  for (const m of months) sum += sunHours(pts, casters, origin, m, horizon).reduce((a, b) => a + b, 0) / pts.length;
  return sum / months.length;
}

export const sunCategory = (h: number) => (h >= 6 ? 'voll' : h >= 3 ? 'halb' : 'schatten') as 'voll' | 'halb' | 'schatten';

// Farbskala: wenig Sonne blau, viel Sonne gelb-orange
const STOPS: [number, [number, number, number]][] = [[0, [43, 58, 103]], [2, [74, 111, 165]], [4, [120, 170, 160]], [6, [240, 210, 100]], [9, [242, 150, 50]], [13, [225, 80, 40]]];
export function sunColor(h: number): [number, number, number] {
  for (let i = 1; i < STOPS.length; i++) {
    const [h1, c1] = STOPS[i - 1], [h2, c2] = STOPS[i];
    if (h <= h2) { const t = Math.max(0, (h - h1) / (h2 - h1)); return [0, 1, 2].map((k) => Math.round(c1[k] + t * (c2[k] - c1[k]))) as [number, number, number]; }
  }
  return STOPS[STOPS.length - 1][1];
}

/** Raster als Bild (data URL) für die Karte */
export function gridImage(g: SunGrid): { url: string; bounds: [LatLng, LatLng] } {
  const c = document.createElement('canvas');
  c.width = g.nx; c.height = g.ny;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(g.nx, g.ny);
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const k = j * g.nx + i, row = g.ny - 1 - j; // Bild beginnt oben (Norden)
    const o = (row * g.nx + i) * 4;
    if (!g.mask[k]) { img.data[o + 3] = 0; continue; }
    const [r, gg, b] = sunColor(g.hours[k]);
    img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = 175;
  }
  ctx.putImageData(img, 0, 0);
  const sw = toLL(g.origin, [g.x0, g.y0]), ne = toLL(g.origin, [g.x0 + g.nx * g.cell, g.y0 + g.ny * g.cell]);
  return { url: c.toDataURL(), bounds: [sw, ne] };
}

/** Horizont der nächstgelegenen Gartenfläche */
export function horizonFor(state: State, obj: GardenObject): Horizon | undefined {
  const areas = state.garden ? getAreas(state.garden).filter((a) => a.horizon) : [];
  return areas.sort((a, b) => dist(centroid(a.boundary), obj.center) - dist(centroid(b.boundary), obj.center))[0]?.horizon;
}

// Zwischenspeicher, damit nicht bei jedem Zeichnen neu gerechnet wird
let cacheKey: unknown = null;
const cache = new Map<string, number | null>();
/** Berechnete Sonnenstunden (Mai–August) eines Beets, oder null ohne Schattenwerfer und Horizont */
export function computedSunHours(state: State, obj: GardenObject): number | null {
  if (cacheKey !== state.objects || cache.size > 500) { cache.clear(); cacheKey = state.objects; }
  const key = obj.id + (state.garden ? getAreas(state.garden).map((a) => a.horizon?.at ?? '').join() : '');
  if (cache.has(key)) return cache.get(key)!;
  const horizon = horizonFor(state, obj);
  const hasCasters = state.objects.some((o) => o.height && o.id !== obj.id);
  const v = hasCasters || horizon ? bedSunHours(obj, state.objects, horizon) : null;
  cache.set(key, v);
  return v;
}
/** Sonne, die für Vorschläge gilt: von Hand gewählt, sonst laut Sonnenkarte */
export function effectiveSun(state: State, obj: GardenObject): { sun: Sun; auto: boolean; hours: number | null } {
  const hours = computedSunHours(state, obj);
  if (obj.sunManual || hours === null) return { sun: obj.sun ?? 'voll', auto: false, hours };
  return { sun: sunCategory(hours), auto: true, hours };
}
