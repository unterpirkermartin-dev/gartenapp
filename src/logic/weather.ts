// Wettervorhersage (Open-Meteo, ohne Schlüssel) und daraus abgeleitete Gartenhinweise
import { useEffect, useState } from 'react';
import { KINDS, plantingsOf, type State } from '../store';
import { PLANT_BY_ID } from '../data/plants';

export interface Day { date: string; tmin: number; tmax: number; rain: number; rainProb: number; code: number; gust: number }
export interface Weather { at: number; lat: number; lng: number; days: Day[] } // days: 3 vergangene + 7 kommende

const KEY = 'gartenapp-wetter';
const MAX_AGE = 2 * 3600 * 1000;

async function fetchWeather(lat: number, lng: number): Promise<Weather> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,weather_code,wind_gusts_10m_max&past_days=3&forecast_days=7&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Wetter nicht verfügbar (${res.status})`);
  const d = (await res.json()).daily;
  const days: Day[] = d.time.map((t: string, i: number) => ({
    date: t, tmin: d.temperature_2m_min[i], tmax: d.temperature_2m_max[i], rain: d.precipitation_sum[i] ?? 0,
    rainProb: d.precipitation_probability_max[i] ?? 0, code: d.weather_code[i], gust: d.wind_gusts_10m_max[i] ?? 0
  }));
  return { at: Date.now(), lat, lng, days };
}

/** Wetter laden, 2 Stunden zwischenspeichern */
export function useWeather(lat?: number, lng?: number): { weather: Weather | null; error: string } {
  const [weather, setWeather] = useState<Weather | null>(() => {
    try { const w = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Weather | null; return w; } catch { return null; }
  });
  const [error, setError] = useState('');
  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    const fresh = weather && Date.now() - weather.at < MAX_AGE && Math.abs(weather.lat - lat) < 0.01 && Math.abs(weather.lng - lng) < 0.01;
    if (fresh) return;
    fetchWeather(lat, lng).then((w) => {
      setWeather(w); setError('');
      try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* */ }
    }).catch(() => setError('Wetter derzeit nicht abrufbar.'));
  }, [lat, lng]); // eslint-disable-line
  return { weather, error };
}

export function weatherLabel(code: number): { icon: string; text: string } {
  if (code === 0) return { icon: '☀️', text: 'sonnig' };
  if (code <= 2) return { icon: '🌤️', text: 'heiter' };
  if (code === 3) return { icon: '☁️', text: 'bewölkt' };
  if (code <= 48) return { icon: '🌫️', text: 'Nebel' };
  if (code <= 57) return { icon: '🌦️', text: 'Nieselregen' };
  if (code <= 67) return { icon: '🌧️', text: 'Regen' };
  if (code <= 77) return { icon: '🌨️', text: 'Schnee' };
  if (code <= 82) return { icon: '🌧️', text: 'Regenschauer' };
  if (code <= 86) return { icon: '🌨️', text: 'Schneeschauer' };
  return { icon: '⛈️', text: 'Gewitter' };
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const dayName = (date: string, i: number) => (i === 0 ? 'Heute' : i === 1 ? 'Morgen' : WD[new Date(date + 'T12:00').getDay()]);

export interface Hint { level: 'warn' | 'info' | 'good'; title: string; detail: string }

/** Hinweise aus Wetter, Jahreszeit und dem, was im Garten steht */
export function weatherHints(w: Weather, state: State, now = new Date()): Hint[] {
  const m = now.getMonth() + 1, y = now.getFullYear();
  const today = now.toISOString().slice(0, 10);
  const idx = Math.max(0, w.days.findIndex((d) => d.date >= today));
  const past = w.days.slice(Math.max(0, idx - 3), idx), next = w.days.slice(idx);
  const name = (i: number) => dayName(next[i].date, i);
  const out: Hint[] = [];
  const plantable = state.objects.filter((o) => KINDS[o.kind].plantable);
  const growing = plantable.flatMap((o) => plantingsOf(o, y).map((p) => PLANT_BY_ID[p.plant])).filter(Boolean);
  const tender = growing.filter((p) => (p.plant ?? []).some((x) => x >= 5) && !p.perennial && ['Nachtschattengewächse', 'Kürbisgewächse', 'Lippenblütler'].includes(p.family));
  const trees = state.objects.filter((o) => KINDS[o.kind].tree);
  const containers = state.objects.filter((o) => KINDS[o.kind].container);

  // Frost
  const frost = next.slice(0, 4).map((d, i) => ({ d, i })).filter(({ d }) => d.tmin <= 0.5);
  if (frost.length) {
    const worst = frost.reduce((a, b) => (b.d.tmin < a.d.tmin ? b : a));
    const when = `${name(worst.i)} bis ${Math.round(worst.d.tmin)} °C`;
    if (m >= 4 && m <= 6 && tender.length) out.push({ level: 'warn', title: `Frost: ${when}`, detail: `Empfindliche Pflanzen (${[...new Set(tender.map((p) => p.name))].slice(0, 4).join(', ')}) abends mit Vlies abdecken oder ins Haus holen.` });
    else if (m >= 3 && m <= 5 && trees.length) out.push({ level: 'warn', title: `Spätfrost: ${when}`, detail: 'Blühende Obstbäume, vor allem Marille und Pfirsich, nachts mit Vlies schützen. Jungpflanzen abdecken.' });
    else if (m >= 9 && m <= 10) out.push({ level: 'warn', title: `Erster Frost: ${when}`, detail: 'Tomaten, Paprika, Kürbisse und Bohnen vorher abernten. Kübelpflanzen einräumen.' });
    if (worst.d.tmin <= -5 && containers.length && (m >= 11 || m <= 3)) out.push({ level: 'warn', title: `Starker Frost: ${when}`, detail: 'Töpfe und Balkonkisten mit Vlies umwickeln oder an eine geschützte Hauswand stellen.' });
  }
  // Gießen (April bis September)
  if (m >= 4 && m <= 9 && plantable.length) {
    const rainSoon = next.slice(0, 2).reduce((a, d) => a + d.rain, 0);
    const rainPast = past.reduce((a, d) => a + d.rain, 0);
    const hot = next.slice(0, 2).some((d) => d.tmax >= 25);
    if (rainSoon >= 5) out.push({ level: 'good', title: 'Heute nicht gießen', detail: `Bis morgen sind etwa ${Math.round(rainSoon)} mm Regen angesagt.${containers.length ? ' Töpfe unter Dächern trotzdem prüfen.' : ''}` });
    else if (rainPast < 3 && (hot || rainSoon < 1)) out.push({ level: 'info', title: 'Gießen', detail: `In den letzten drei Tagen kaum Regen${hot ? ' und es wird warm' : ''}. Früh morgens durchdringend gießen${containers.length ? ', Töpfe und Balkonkisten zuerst' : ''}.` });
  }
  // Hitze und Sturm
  const heat = next.slice(0, 3).findIndex((d) => d.tmax >= 30);
  if (heat >= 0 && m >= 5 && m <= 9) out.push({ level: 'warn', title: `Hitze: ${name(heat)} bis ${Math.round(next[heat].tmax)} °C`, detail: 'Morgens gießen, Salat und Jungpflanzen schattieren, Boden mulchen.' });
  const storm = next.slice(0, 3).findIndex((d) => d.gust >= 60);
  if (storm >= 0) out.push({ level: 'warn', title: `Sturm: ${name(storm)} Böen bis ${Math.round(next[storm].gust)} km/h`, detail: 'Vlies, Netze und Rankhilfen sichern, hohe Pflanzen anbinden.' });
  // Gute Tage für den Winterschnitt
  if (m >= 1 && m <= 3 && trees.length) {
    const good = next.slice(0, 7).map((d, i) => ({ d, i })).filter(({ d }) => d.tmin > -5 && d.rain < 1 && d.code < 60);
    if (good.length) out.push({ level: 'good', title: 'Gute Tage für den Obstbaumschnitt', detail: `${good.map(({ i }) => name(i)).join(', ')}: trocken und nicht zu kalt (über −5 °C).` });
  }
  return out;
}
