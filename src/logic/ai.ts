// KI-Anbindung mit eigenem Anthropic-Schlüssel, direkt aus dem Browser (Schlüssel bleibt auf dem Gerät)
const KEY = 'gartenapp-ki-schluessel';
export const MODEL = 'claude-sonnet-5-5';

export const getApiKey = () => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } };
export const setApiKey = (k: string) => { try { if (k) localStorage.setItem(KEY, k.trim()); else localStorage.removeItem(KEY); } catch { /* */ } };

export type Block = { type: 'text'; text: string } | { type: 'image'; source: { type: 'base64'; media_type: 'image/jpeg'; data: string } };
export interface Msg { role: 'user' | 'assistant'; content: string | Block[] }

export async function askClaude(system: string, messages: Msg[], maxTokens = 1500): Promise<string> {
  const key = getApiKey();
  if (!key) throw new Error('Kein KI-Schlüssel hinterlegt. Trage ihn unter „Mehr → KI-Funktionen“ ein.');
  let res: Response;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system, messages })
    });
  } catch { throw new Error('Keine Verbindung zur KI. Prüfe die Internetverbindung.'); }
  if (!res.ok) {
    let msg = '';
    try { msg = (await res.json())?.error?.message ?? ''; } catch { /* */ }
    if (res.status === 401) throw new Error('Der KI-Schlüssel ist ungültig. Bitte unter „Mehr → KI-Funktionen“ prüfen.');
    if (res.status === 400 && /credit|balance/i.test(msg)) throw new Error('Das Guthaben beim KI-Anbieter ist aufgebraucht. Bitte in der Anthropic Console aufladen.');
    if (res.status === 429) throw new Error('Zu viele Anfragen in kurzer Zeit. Bitte in einer Minute noch einmal versuchen.');
    throw new Error(`KI-Fehler (${res.status})${msg ? ': ' + msg : ''}`);
  }
  const data = await res.json();
  return (data.content ?? []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n').trim();
}

/** Erstes JSON-Objekt aus einer Antwort lesen */
export function parseJson<T>(text: string): T | null {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(text.slice(a, b + 1)) as T; } catch { return null; }
}

export const DIAGNOSE_SYSTEM = `Du bist ein erfahrener Gärtnermeister und Pflanzendoktor für Hobbygärten in Österreich. Antworte auf Deutsch, kurz, freundlich und konkret, ohne Fachchinesisch.
Analysiere Foto und Angaben auf Nährstoffmangel, Krankheiten, Schädlinge oder Pflegefehler.
- Ist die Ursache unsicher, stelle zuerst höchstens 3 gezielte, nummerierte Rückfragen (zum Beispiel: welche Blätter betroffen sind, alte oder junge, Gießen, Düngung, seit wann) und warte auf die Antwort.
- Bist du ausreichend sicher, antworte mit: **Wahrscheinliche Ursache** (mit Einschätzung: sicher, wahrscheinlich oder möglich), **Andere Möglichkeiten**, **Was jetzt tun** (zuerst biologische Maßnahmen und Hausmittel, chemische Mittel nur als letzte Möglichkeit und nur für den Haus- und Kleingarten zugelassene), **Vorbeugen**.
- Erfinde nichts. Reicht das Foto nicht, sag das und beschreibe, welches Foto helfen würde.
- Bei Verdacht auf Quarantäneschädlinge oder meldepflichtige Krankheiten (zum Beispiel Feuerbrand, Japankäfer) auf die Landwirtschaftskammer oder das Pflanzenschutzamt verweisen.`;

export const SCHNITT_SYSTEM = `Du bist ein erfahrener Obstbaumpfleger in Österreich. Du bekommst ein Foto eines Obstbaums oder Beerenstrauchs und Angaben dazu.
Antworte AUSSCHLIESSLICH mit einem JSON-Objekt in genau dieser Form, ohne Text davor oder danach:
{"bildqualitaet":"gut|eingeschränkt|unbrauchbar","zusammenfassung":"2-3 Sätze zum Zustand und zum Ziel des Schnitts","marken":[{"nr":1,"x":0.42,"y":0.31,"art":"Wasserschoss|Konkurrenztrieb|nach innen wachsend|kreuzend|Totholz|zu dicht|abgetragen|sonstiges","aktion":"was genau tun, z. B. an der Basis entfernen","grund":"kurze Begründung"}],"hinweise":["allgemeine Tipps, z. B. Zeitpunkt, Werkzeug, wie viel höchstens entfernen"]}
Regeln:
- x und y sind die ungefähre Lage der Schnittstelle im Bild als Anteil von Breite und Höhe (0,0 = links oben, 1,1 = rechts unten).
- Höchstens 8 Marken, nur Äste, die im Bild gut erkennbar sind, wichtigste zuerst. Lieber weniger und sicher.
- Berücksichtige Baumart, Alter, Wuchsform und den aktuellen Monat: Steinobst (Kirsche, Weichsel, Marille, Zwetschke, Pfirsich) nicht im Winter schneiden, Walnuss nur im Spätsommer. Wenn jetzt der falsche Zeitpunkt ist, sag das in den Hinweisen und schlage trotzdem vor, was später zu tun ist.
- Nie mehr als etwa ein Viertel der Krone in einem Jahr entfernen.
- Ist das Bild unbrauchbar (zu dunkel, Baum nicht ganz drauf, belaubt), gib leere marken zurück und erkläre in hinweise, wie ein besseres Foto aussieht.`;

export const SCAN_SYSTEM = (catalog: string) => `Du bist ein erfahrener Gärtner und Pflanzenkenner in Österreich. Du bekommst ein Foto eines Gartenbeets. Erkenne, welche Pflanzen darin wachsen: Gemüse, Kräuter, Blumen, Obst, auch selbst ausgesäte Pflanzen und Beikräuter ("Unkraut").
Antworte AUSSCHLIESSLICH mit einem JSON-Objekt in genau dieser Form, ohne Text davor oder danach:
{"bildqualitaet":"gut|eingeschränkt|unbrauchbar","pflanzen":[{"name":"deutscher Name","id":"passende ID aus dem Katalog oder leer","sicherheit":"sicher|wahrscheinlich|unsicher","art":"kultur|beikraut","anteil":0.3,"hinweis":"kurz: woran erkannt, oder was tun (z. B. essbar, nützlich für Insekten, besser jäten, weil wuchert)"}],"zusammenfassung":"1-2 Sätze"}
Regeln:
- "id" nur aus diesem Katalog (id=Name) verwenden, sonst leer lassen: ${catalog}
- "anteil" = geschätzter Flächenanteil im Beet (0 bis 1), zusammen höchstens 1.
- Höchstens 12 Pflanzen, die deutlichsten zuerst. Lieber "unsicher" angeben als raten. Junge Keimlinge, die man nicht sicher unterscheiden kann, als "unsicher" kennzeichnen.
- Bei giftigen Doppelgängern (z. B. Bärlauch und Maiglöckchen, Wilde Möhre und Schierling) im Hinweis ausdrücklich warnen.`;
