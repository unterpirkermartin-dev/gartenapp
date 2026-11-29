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
function local(o: GardenObject, u: number, v: number): LatLng {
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
