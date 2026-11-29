// Geländehorizont: wie hoch Berge und Hänge in jeder Himmelsrichtung über den Garten ragen.
// Höhendaten: Terrain Tiles (Mapzen, AWS Open Data) als PNG-Kacheln im Terrarium-Format, ohne Abruflimit.
import type { LatLng } from '../store';

export interface Horizon { center: LatLng; deg: number[]; at: string } // deg[i] = Horizontwinkel bei Azimut i*5°

const STEP = 5;
const NEAR = [100, 150, 200, 300, 400, 500, 650, 800, 1000, 1250, 1500, 1800, 2200, 2600, 3000, 3500, 4000, 4700, 5500]; // Zoom 12 (ca. 26 m)
const FAR = [6500, 7500, 8500, 10000, 11500, 13000, 15000, 17500, 20000]; // Zoom 10 (ca. 100 m)
const R = 6371000;
const TILE_URL = (z: number, x: number, y: number) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

function dest([lat, lng]: LatLng, az: number, d: number): LatLng {
  const a = (az * Math.PI) / 180, dr = d / R, la = (lat * Math.PI) / 180, lo = (lng * Math.PI) / 180;
  const la2 = Math.asin(Math.sin(la) * Math.cos(dr) + Math.cos(la) * Math.sin(dr) * Math.cos(a));
  const lo2 = lo + Math.atan2(Math.sin(a) * Math.sin(dr) * Math.cos(la), Math.cos(dr) - Math.sin(la) * Math.sin(la2));
  return [(la2 * 180) / Math.PI, (lo2 * 180) / Math.PI];
}

/** Kachel-Pixelkoordinaten (Web-Mercator) */
function pixel([lat, lng]: LatLng, z: number): [number, number] {
  const n = 2 ** z * 256, s = Math.sin((lat * Math.PI) / 180);
  return [((lng + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
}

async function loadTile(z: number, x: number, y: number): Promise<Uint8ClampedArray> {
  const res = await fetch(TILE_URL(z, x, y));
  if (!res.ok) throw new Error(`Höhenkachel nicht verfügbar (${res.status})`);
  const bmp = await createImageBitmap(await res.blob());
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  return ctx.getImageData(0, 0, 256, 256).data;
}

class Elevation {
  tiles = new Map<string, Uint8ClampedArray>();
  async prepare(pts: { p: LatLng; z: number }[], onProgress?: (msg: string) => void) {
    const need = new Set<string>();
    for (const { p, z } of pts) { const [px, py] = pixel(p, z); need.add(`${z}/${Math.floor(px / 256)}/${Math.floor(py / 256)}`); }
    const keys = [...need]; let done = 0;
    for (let i = 0; i < keys.length; i += 6) {
      await Promise.all(keys.slice(i, i + 6).map(async (k) => {
        const [z, x, y] = k.split('/').map(Number);
        this.tiles.set(k, await loadTile(z, x, y));
        done++; onProgress?.(`Lade Gelände rund um den Garten … ${Math.round((done / keys.length) * 100)} %`);
      }));
    }
  }
  at(p: LatLng, z: number): number {
    const [px, py] = pixel(p, z);
    const tx = Math.floor(px / 256), ty = Math.floor(py / 256);
    const d = this.tiles.get(`${z}/${tx}/${ty}`);
    if (!d) return NaN;
    const i = (Math.min(255, Math.floor(py - ty * 256)) * 256 + Math.min(255, Math.floor(px - tx * 256))) * 4;
    return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768;
  }
}

export async function loadHorizon(center: LatLng, onProgress?: (msg: string) => void): Promise<Horizon> {
  const n = 360 / STEP;
  const samples: { p: LatLng; z: number; d: number; i: number }[] = [];
  for (let i = 0; i < n; i++) {
    for (const d of NEAR) samples.push({ p: dest(center, i * STEP, d), z: 12, d, i });
    for (const d of FAR) samples.push({ p: dest(center, i * STEP, d), z: 10, d, i });
  }
  const el = new Elevation();
  await el.prepare([{ p: center, z: 12 }, ...samples], onProgress);
  const h0 = el.at(center, 12) + 1.5; // Augenhöhe über dem Beet ungefähr
  const deg = new Array(n).fill(0);
  for (const s of samples) {
    const h = el.at(s.p, s.z);
    if (isNaN(h)) continue;
    const eff = h - ((s.d * s.d) / (2 * R)) * 0.87; // Erdkrümmung mit Refraktion
    deg[s.i] = Math.max(deg[s.i], (Math.atan2(eff - h0, s.d) * 180) / Math.PI);
  }
  return { center, deg: deg.map((d) => Math.round(d * 10) / 10), at: new Date().toISOString().slice(0, 10) };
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
