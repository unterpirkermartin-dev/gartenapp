// Geländehorizont: wie hoch Berge und Hänge in jeder Himmelsrichtung über den Garten ragen.
// Höhendaten: Copernicus DEM GLO-90 über die Open-Meteo Elevation API (max. 100 Punkte pro Anfrage).
import type { LatLng } from '../store';

export interface Horizon { center: LatLng; deg: number[]; at: string } // deg[i] = Horizontwinkel bei Azimut i*5°

const STEP = 5;
const DIST = [150, 300, 500, 750, 1000, 1400, 1900, 2500, 3300, 4300, 5600, 7200, 9500, 13000];
const R = 6371000;

function dest([lat, lng]: LatLng, az: number, d: number): LatLng {
  const a = (az * Math.PI) / 180, dr = d / R, la = (lat * Math.PI) / 180, lo = (lng * Math.PI) / 180;
  const la2 = Math.asin(Math.sin(la) * Math.cos(dr) + Math.cos(la) * Math.sin(dr) * Math.cos(a));
  const lo2 = lo + Math.atan2(Math.sin(a) * Math.sin(dr) * Math.cos(la), Math.cos(dr) - Math.sin(la) * Math.sin(la2));
  return [(la2 * 180) / Math.PI, (lo2 * 180) / Math.PI];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Der kostenlose Dienst erlaubt nur ca. 500 Punkte pro Minute: bei Überschreitung warten und weitermachen */
async function elevations(pts: LatLng[], onProgress?: (msg: string) => void): Promise<number[]> {
  const out: number[] = [];
  const parts = Math.ceil(pts.length / 100);
  for (let i = 0; i < pts.length; i += 100) {
    const chunk = pts.slice(i, i + 100);
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${chunk.map((p) => p[0].toFixed(5)).join(',')}&longitude=${chunk.map((p) => p[1].toFixed(5)).join(',')}`;
    for (let attempt = 0; ; attempt++) {
      onProgress?.(`Lade Gelände rund um den Garten … Teil ${i / 100 + 1} von ${parts}`);
      const res = await fetch(url);
      if (res.ok) { out.push(...(await res.json()).elevation); break; }
      if (res.status === 429 && attempt < 4) {
        for (let s = 62; s > 0; s -= 1) { onProgress?.(`Lade Gelände … Teil ${i / 100 + 1} von ${parts}, kurze Pause wegen Abruflimit (${s} s)`); await sleep(1000); }
        continue;
      }
      throw new Error(`Höhendaten nicht verfügbar (${res.status})`);
    }
  }
  return out;
}

export async function loadHorizon(center: LatLng, onProgress?: (msg: string) => void): Promise<Horizon> {
  const n = 360 / STEP;
  const pts: LatLng[] = [center];
  for (let i = 0; i < n; i++) for (const d of DIST) pts.push(dest(center, i * STEP, d));
  const el = await elevations(pts, onProgress);
  const h0 = el[0] + 1.5; // Augenhöhe über dem Beet ungefähr
  const deg: number[] = [];
  for (let i = 0; i < n; i++) {
    let max = 0;
    DIST.forEach((d, j) => {
      const h = el[1 + i * DIST.length + j] - (d * d) / (2 * R) * 0.87; // Erdkrümmung mit Refraktion
      max = Math.max(max, (Math.atan2(h - h0, d) * 180) / Math.PI);
    });
    deg.push(Math.round(max * 10) / 10);
  }
  return { center, deg, at: new Date().toISOString().slice(0, 10) };
}

/** Horizontwinkel für einen Azimut (Grad ab Norden), linear interpoliert */
export function horizonAt(h: Horizon | undefined, az: number): number {
  if (!h) return 0;
  const n = h.deg.length, x = (((az % 360) + 360) % 360) / STEP, i = Math.floor(x) % n, t = x - Math.floor(x);
  return h.deg[i] * (1 - t) + h.deg[(i + 1) % n] * t;
}

const DIRS = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
export function horizonSummary(h: Horizon): string {
  let mi = 0; h.deg.forEach((d, i) => { if (d > h.deg[mi]) mi = i; });
  const dir = DIRS[Math.round((mi * STEP) / 45) % 8];
  const south = Math.max(...h.deg.filter((_, i) => i * STEP >= 120 && i * STEP <= 240));
  return `Höchster Horizont ${h.deg[mi].toLocaleString('de-AT')}° im ${dir}, Richtung Süden bis ${south.toLocaleString('de-AT')}°`;
}
