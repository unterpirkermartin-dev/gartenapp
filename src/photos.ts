// Fotos liegen in IndexedDB (der normale Speicher ist für Bilder zu klein)
import { useEffect, useState } from 'react';
import { uid } from './store';

const DB = 'gartenapp-fotos', STORE = 'fotos';
function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function savePhoto(blob: Blob): Promise<string> {
  const id = uid(), d = await db();
  await new Promise((res, rej) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(blob, id); t.oncomplete = res; t.onerror = () => rej(t.error); });
  return id;
}
export async function loadPhoto(id: string): Promise<Blob | undefined> {
  const d = await db();
  return new Promise((res) => { const r = d.transaction(STORE).objectStore(STORE).get(id); r.onsuccess = () => res(r.result); r.onerror = () => res(undefined); });
}
export async function deletePhoto(id: string) {
  const d = await db();
  d.transaction(STORE, 'readwrite').objectStore(STORE).delete(id);
}
/** Bild verkleinern (längste Seite max), als JPEG */
export async function shrink(file: Blob, max = 1568, quality = 0.85): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const f = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/jpeg', quality));
}
export const toBase64 = (b: Blob): Promise<string> => new Promise((res) => {
  const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(b);
});
export function usePhotoURL(id?: string): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let u: string | null = null, live = true;
    loadPhoto(id).then((b) => { if (b && live) { u = URL.createObjectURL(b); setUrl(u); } });
    return () => { live = false; if (u) URL.revokeObjectURL(u); };
  }, [id]);
  return url;
}

/** Alle Fotos als data-URLs (für die Sicherung) */
export async function allPhotos(): Promise<Record<string, string>> {
  const d = await db();
  const entries: [string, Blob][] = await new Promise((res) => {
    const out: [string, Blob][] = [];
    const r = d.transaction(STORE).objectStore(STORE).openCursor();
    r.onsuccess = () => { const c = r.result; if (c) { out.push([String(c.key), c.value as Blob]); c.continue(); } else res(out); };
    r.onerror = () => res(out);
  });
  const result: Record<string, string> = {};
  for (const [k, b] of entries) result[k] = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsDataURL(b); });
  return result;
}
/** Fotos aus einer Sicherung zurückschreiben */
export async function restorePhotos(photos: Record<string, string>) {
  const d = await db();
  for (const [id, url] of Object.entries(photos)) {
    const blob = await (await fetch(url)).blob();
    await new Promise((res) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(blob, id); t.oncomplete = res; t.onerror = res; });
  }
}
