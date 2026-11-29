import type { GardenObject, LatLng } from './store';

const M_LAT = 111320;
const mLng = (lat: number) => 111320 * Math.cos((lat * Math.PI) / 180);

/** Punkt um dx (Ost) / dy (Nord) Meter verschieben */
export function offset([lat, lng]: LatLng, dx: number, dy: number): LatLng {
  return [lat + dy / M_LAT, lng + dx / mLng(lat)];
}
/** Abstand zweier Punkte in Metern */
export function dist(a: LatLng, b: LatLng): number {
  const dy = (a[0] - b[0]) * M_LAT;
  const dx = (a[1] - b[1]) * mLng(a[0]);
  return Math.hypot(dx, dy);
}
/** lokale Koordinate (u entlang Breite, v entlang Länge) im gedrehten Rechteck -> LatLng */
export function local(o: GardenObject, u: number, v: number): LatLng {
  const a = (o.angle * Math.PI) / 180;
  const dx = u * Math.cos(a) + v * Math.sin(a);
  const dy = -u * Math.sin(a) + v * Math.cos(a);
  return offset(o.center, dx, dy);
}
export function rectCorners(o: GardenObject): LatLng[] {
  const hw = o.w / 2, hl = o.l / 2;
  return [local(o, -hw, hl), local(o, hw, hl), local(o, hw, -hl), local(o, -hw, -hl)];
}
/** Rechteck in Streifen entlang der Länge teilen (Anteile) */
export function rectStrips(o: GardenObject, shares: number[]): LatLng[][] {
  const total = shares.reduce((a, b) => a + b, 0) || 1;
  const hw = o.w / 2;
  let v = o.l / 2;
  return shares.map((s) => {
    const len = (s / total) * o.l;
    const poly = [local(o, -hw, v), local(o, hw, v), local(o, hw, v - len), local(o, -hw, v - len)];
    v -= len;
    return poly;
  });
}
/** Ungefährer Abstand zwischen den Rändern zweier Objekte */
export function gapBetween(a: GardenObject, b: GardenObject): number {
  const ra = Math.max(a.w, a.l) / 2, rb = Math.max(b.w, b.l) / 2;
  const rA = Math.min(a.w, a.l) / 2, rB = Math.min(b.w, b.l) / 2;
  // Mittelwert aus innerem und äußerem Radius als Näherung
  return dist(a.center, b.center) - (ra + rA) / 2 - (rb + rB) / 2;
}
export function polygonArea(pts: LatLng[]): number {
  if (pts.length < 3) return 0;
  const o = pts[0];
  const xy = pts.map((p) => [(p[1] - o[1]) * mLng(o[0]), (p[0] - o[0]) * M_LAT]);
  let s = 0;
  for (let i = 0; i < xy.length; i++) { const [x1, y1] = xy[i]; const [x2, y2] = xy[(i + 1) % xy.length]; s += x1 * y2 - x2 * y1; }
  return Math.abs(s) / 2;
}

// ---------- Frei gezeichnete Formen ----------
type XY = [number, number];
const toXY = (o: LatLng, p: LatLng): XY => [(p[1] - o[1]) * mLng(o[0]), (p[0] - o[0]) * M_LAT];
const toLL = (o: LatLng, [x, y]: XY): LatLng => [o[0] + y / M_LAT, o[1] + x / mLng(o[0])];

export function centroid(pts: LatLng[]): LatLng {
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
}
export function translate(pts: LatLng[], from: LatLng, to: LatLng): LatLng[] {
  return pts.map((p) => [p[0] + to[0] - from[0], p[1] + to[1] - from[1]]);
}
/** Richtung der längsten Kante (Einheitsvektor) */
function mainAxis(xy: XY[]): XY {
  let best: XY = [0, 1], len = 0;
  xy.forEach((a, i) => { const b = xy[(i + 1) % xy.length]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > len) { len = d; best = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; } });
  return best;
}
/** Ausdehnung entlang der Hauptachse (Länge) und quer dazu (Breite) in Metern */
export function polyExtent(pts: LatLng[]): { w: number; l: number } {
  const o = pts[0], xy = pts.map((p) => toXY(o, p)), [ax, ay] = mainAxis(xy);
  const u = xy.map(([x, y]) => x * ax + y * ay), v = xy.map(([x, y]) => -x * ay + y * ax);
  return { l: Math.max(...u) - Math.min(...u), w: Math.max(...v) - Math.min(...v) };
}
/** Polygon an einer Geraden abschneiden: behält Punkte mit u >= c (sign=1) bzw. u <= c (sign=-1) */
function clip(poly: XY[], ax: XY, c: number, sign: number): XY[] {
  const f = (p: XY) => sign * (p[0] * ax[0] + p[1] * ax[1] - c);
  const out: XY[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
  });
  return out;
}
/** Freie Form entlang der längsten Kante in Streifen teilen */
export function polyStrips(pts: LatLng[], shares: number[]): LatLng[][] {
  const o = pts[0], xy = pts.map((p) => toXY(o, p)), ax = mainAxis(xy);
  const u = xy.map(([x, y]) => x * ax[0] + y * ax[1]);
  const min = Math.min(...u), span = Math.max(...u) - min, total = shares.reduce((a, b) => a + b, 0) || 1;
  let start = min;
  return shares.map((s) => {
    const end = start + (s / total) * span;
    const part = clip(clip(xy, ax, start, 1), ax, end, -1);
    start = end;
    return part.map((p) => toLL(o, p));
  });
}

/** Punkte um ein Zentrum drehen (Grad, im Uhrzeigersinn) */
export function rotatePts(pts: LatLng[], c: LatLng, deg: number): LatLng[] {
  const a = (-deg * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  return pts.map((p) => { const [x, y] = toXY(c, p); return toLL(c, [x * cos - y * sin, x * sin + y * cos]); });
}
/** Winkel (Grad, im Uhrzeigersinn ab Norden) von c nach p */
export function bearing(c: LatLng, p: LatLng): number {
  const [x, y] = toXY(c, p);
  return (Math.atan2(x, y) * 180) / Math.PI;
}

/** Punkt in lokale Rechteck-Koordinaten (u quer, v entlang der Länge) umrechnen */
export function toLocal(o: GardenObject, p: LatLng): [number, number] {
  const a = (o.angle * Math.PI) / 180, [x, y] = toXY(o.center, p);
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
}
/** Punkte vom Zentrum aus skalieren */
export function scalePts(pts: LatLng[], c: LatLng, f: number): LatLng[] {
  return pts.map((p) => { const [x, y] = toXY(c, p); return toLL(c, [x * f, y * f]); });
}
/** Einheitsvektor (Ost, Nord) quer zur längsten Kante einer freien Form */
export function polyPerp(pts: LatLng[]): [number, number] {
  const o = pts[0], [ax, ay] = mainAxis(pts.map((p) => toXY(o, p)));
  return [-ay, ax];
}

const WALL_KINDS = ['haus', 'huette', 'glashaus', 'hecke'];
/** Balkonkiste an die nächste Wand (bis 2,5 m entfernt) anlegen: Lage außen an der Wand und passende Drehung */
export function snapToWall(objects: GardenObject[], p: LatLng, depth: number): { center: LatLng; angle: number } | null {
  let best: { d: number; center: LatLng; angle: number } | null = null;
  for (const o of objects) {
    if (!WALL_KINDS.includes(o.kind)) continue;
    const pts = (o.poly ?? rectCorners(o)).map((q) => toXY(p, q));
    const c: XY = [pts.reduce((a, q) => a + q[0], 0) / pts.length, pts.reduce((a, q) => a + q[1], 0) / pts.length];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length], ex = b[0] - a[0], ey = b[1] - a[1], len = Math.hypot(ex, ey);
      if (len < 0.1) return;
      const t = Math.max(0, Math.min(1, (-a[0] * ex - a[1] * ey) / (len * len)));
      const q: XY = [a[0] + t * ex, a[1] + t * ey], d = Math.hypot(q[0], q[1]);
      if (d > 2.5 || (best && d >= best.d)) return;
      let nx = -ey / len, ny = ex / len;
      if (nx * (q[0] - c[0]) + ny * (q[1] - c[1]) < 0) { nx = -nx; ny = -ny; } // nach außen
      const off = depth / 2 + 0.02;
      const angle = ((((Math.atan2(ex, ey) * 180) / Math.PI) % 180) + 180) % 180;
      best = { d, center: toLL(p, [q[0] + nx * off, q[1] + ny * off]), angle: Math.round(angle) };
    });
  }
  return best ? { center: (best as { center: LatLng }).center, angle: (best as { angle: number }).angle } : null;
}
