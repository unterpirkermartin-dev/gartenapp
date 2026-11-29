import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { createBaseMap, currentLayer, LAYER_LABEL, type LayerId } from '../mapbase';
import { KINDS, addObject, canUndo, getAreas, getState, saveAreas, undo, plantingsOf, rotateObject, updateObject, type ObjKind, type State } from '../store';
import { snapToWall, bearing, centroid, dist, local, offset, polygonArea, scalePts, toLocal, polyExtent, polyStrips, rectCorners, rectStrips, rotatePts, translate } from '../geo';
import { PLANT_BY_ID, familyColor } from '../data/plants';
import { STATUS_COLOR, activeIn, objectStatus, refMonth } from '../logic/garden';
import { gridImage, sunColor, sunGrid, toXY, type SunGrid } from '../logic/sun';
import { MONTH_NAMES } from '../data/monthly';
import { horizonSummary, loadHorizon } from '../logic/horizon';

interface Props { state: State; active: boolean; selected: string | null; onSelect: (id: string | null) => void; year: number; setupPct: number; onSetup: () => void; onAutoPlan: () => void }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ORDER: ObjKind[] = ['beet', 'hochbeet', 'topf', 'balkonkiste', 'baum', 'strauch', 'glashaus', 'haus', 'huette', 'hecke', 'kompost'];

export function MapView({ state, active, selected, onSelect, year, setupPct, onSetup, onAutoPlan }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const group = useRef<L.LayerGroup | null>(null);
  const base = useRef<ReturnType<typeof createBaseMap> | null>(null);
  const [kat, setKat] = useState(false);
  const [areaMenu, setAreaMenu] = useState(false);
  const [sunMode, setSunMode] = useState(false);
  const [sunMonth, setSunMonth] = useState(6);
  const [sunBusy, setSunBusy] = useState(false);
  const [horizonMsg, setHorizonMsg] = useState('');
  const sunLayer = useRef<L.LayerGroup | null>(null);
  const grids = useRef<SunGrid[]>([]);
  const sunModeRef = useRef(false); sunModeRef.current = sunMode;
  const areaList = state.garden ? getAreas(state.garden) : [];
  const flyTo = (b: [number, number][]) => { mapRef.current?.flyToBounds(L.latLngBounds(b), { padding: [24, 24], maxZoom: 21 }); setAreaMenu(false); };
  const [zoom, setZoom] = useState(state.garden?.zoom ?? 19);
  const [adding, setAdding] = useState<ObjKind | null>(null);
  const [palette, setPalette] = useState(false);
  const [layerName, setLayerName] = useState<LayerId>(currentLayer());
  const [drawMode, setDrawMode] = useState(true); // Ecken antippen statt Standardgröße
  const [drawPts, setDrawPts] = useState<[number, number][]>([]);
  const drawing = !!adding && drawMode && !KINDS[adding].round && !KINDS[adding].tap;
  const drawingRef = useRef(false); drawingRef.current = drawing;
  const addingRef = useRef<ObjKind | null>(null);
  addingRef.current = adding;
  const finishDraw = () => {
    if (!adding || drawPts.length < 3) return;
    const o = addObject(adding, centroid(drawPts), { poly: drawPts, ...polyExtent(drawPts) });
    setDrawPts([]); setAdding(null); onSelect(o.id);
  };
  const cancelAdd = () => { setAdding(null); setDrawPts([]); };
  const selectRef = useRef(onSelect); selectRef.current = onSelect;

  useEffect(() => {
    const g = state.garden; if (!el.current || !g) return;
    base.current = createBaseMap(el.current, [g.lat, g.lng], g.zoom);
    const map = base.current.map;
    const all = getAreas(g).flatMap((a) => a.boundary);
    if (all.length >= 3) map.fitBounds(L.latLngBounds(all), { padding: [24, 24], maxZoom: 21 });
    mapRef.current = map;
    group.current = L.layerGroup().addTo(map);
    map.createPane('sun').style.zIndex = '350';
    sunLayer.current = L.layerGroup().addTo(map);
    map.on('zoomend', () => setZoom(map.getZoom()));
    map.on('click', (e: L.LeafletMouseEvent) => {
      const k = addingRef.current;
      if (sunModeRef.current) {
        // Sonnenstunden an der angetippten Stelle anzeigen
        for (const gr of grids.current) {
          const [x, y] = toXY(gr.origin, [e.latlng.lat, e.latlng.lng]);
          const i = Math.floor((x - gr.x0) / gr.cell), j = Math.floor((y - gr.y0) / gr.cell);
          if (i >= 0 && j >= 0 && i < gr.nx && j < gr.ny && gr.mask[j * gr.nx + i]) {
            const h = gr.hours[j * gr.nx + i];
            L.popup({ closeButton: false }).setLatLng(e.latlng).setContent(`<strong>${(Math.round(h * 10) / 10).toLocaleString('de-AT')} Std.</strong> Sonne`).openOn(map);
            return;
          }
        }
        return;
      }
      if (k && drawingRef.current) setDrawPts((p) => [...p, [e.latlng.lat, e.latlng.lng]]);
      else if (k) {
        const o = addObject(k, [e.latlng.lat, e.latlng.lng]);
        if (k === 'balkonkiste') {
          // An die nächste Wand von Haus, Hütte, Glashaus oder Hecke anlegen
          const snap = snapToWall(getState().objects, [e.latlng.lat, e.latlng.lng], o.w);
          if (snap) updateObject(o.id, { center: snap.center, angle: snap.angle });
        }
        setAdding(null); selectRef.current(o.id);
      }
      else selectRef.current(null);
    });
    setZoom(map.getZoom());
    return () => { map.remove(); };
  }, []); // eslint-disable-line

  // Geländehorizont (Berge, Hänge) einmalig je Fläche laden
  useEffect(() => {
    if (!sunMode || !state.garden) return;
    const areas = getAreas(state.garden);
    const missing = areas.filter((a) => a.boundary.length >= 3 && !a.horizon);
    if (!missing.length) { setHorizonMsg(areas.find((a) => a.horizon) ? horizonSummary(areas.find((a) => a.horizon)!.horizon!) : ''); return; }
    let cancelled = false;
    setHorizonMsg('Lade Berge und Gelände rund um den Garten …');
    (async () => {
      try {
        const loaded = new Map<string, Awaited<ReturnType<typeof loadHorizon>>>();
        for (const a of missing) loaded.set(a.id, await loadHorizon(centroid(a.boundary), (m) => !cancelled && setHorizonMsg(missing.length > 1 ? `${a.name}: ${m}` : m)));
        if (cancelled) return;
        saveAreas(getAreas(getState().garden!).map((a) => (loaded.has(a.id) ? { ...a, horizon: loaded.get(a.id) } : a)));
      } catch { if (!cancelled) setHorizonMsg('Gelände konnte nicht geladen werden (keine Verbindung?). Die Karte rechnet vorerst ohne Berge. Schalte die Sonnenkarte später noch einmal ein.'); }
    })();
    return () => { cancelled = true; };
  }, [sunMode, state.garden]);

  // Sonnenkarte berechnen
  useEffect(() => {
    const layer = sunLayer.current; if (!layer) return;
    layer.clearLayers(); grids.current = []; mapRef.current?.closePopup();
    if (!sunMode || !state.garden) return;
    setSunBusy(true);
    const t = setTimeout(() => {
      for (const a of getAreas(state.garden!)) {
        if (a.boundary.length < 3) continue;
        const gr = sunGrid(a.boundary, state.objects, sunMonth, a.horizon);
        grids.current.push(gr);
        const img = gridImage(gr);
        L.imageOverlay(img.url, img.bounds, { pane: 'sun', interactive: false, className: 'sun-img' }).addTo(layer);
      }
      setSunBusy(false);
    }, 30);
    return () => clearTimeout(t);
  }, [sunMode, sunMonth, state.objects, state.garden]);

  useEffect(() => { if (active) setTimeout(() => mapRef.current?.invalidateSize(), 50); }, [active]);

  // Ausgewähltes Objekt ins Bild holen
  useEffect(() => {
    const map = mapRef.current; const o = state.objects.find((x) => x.id === selected);
    if (map && o) {
      const size = map.getSize(), pt = map.latLngToContainerPoint(o.center);
      map.panBy([pt.x - size.x / 2, pt.y - size.y * 0.22], { animate: true });
    }
  }, [selected]); // eslint-disable-line

  useEffect(() => {
    const g = group.current; if (!g) return;
    g.clearLayers();
    const garden = state.garden;
    const areas = garden ? getAreas(garden) : [];
    for (const a of areas) {
      if (a.boundary.length < 3) continue;
      L.polygon(a.boundary, { color: '#fff', weight: 2, dashArray: '8 6', fill: false, interactive: false }).addTo(g);
      if (areas.length > 1 && zoom >= 17) L.tooltip({ permanent: true, direction: 'top', className: 'lbl', interactive: false })
        .setLatLng(a.boundary.reduce((m, p) => (p[0] > m[0] ? p : m))).setContent(esc(a.name)).addTo(g);
    }

    const showNames = zoom >= 19;
    const detail = zoom >= 21;
    const mpp = (156543.03 * Math.cos(((garden?.lat ?? 48) * Math.PI) / 180)) / 2 ** zoom; // Meter pro Bildpunkt
    const sorted = [...state.objects].sort((a, b) => ORDER.indexOf(b.kind) - ORDER.indexOf(a.kind));
    for (const o of sorted) {
      const k = KINDS[o.kind];
      const st = k.plantable || k.tree ? objectStatus(state, o) : null;
      const isSel = o.id === selected;
      const style: L.PathOptions = {
        color: isSel ? '#FFFFFF' : st ? STATUS_COLOR[st] : 'rgba(255,255,255,0.7)',
        weight: isSel ? 4 : st ? 3 : 1.5,
        fillColor: k.fill, fillOpacity: k.tree ? 0.45 : 0.6,
        dashArray: st === 'leer' ? '6 4' : undefined
      };
      const shape = k.round ? L.circle(o.center, { ...style, radius: o.w / 2 }) : L.polygon(o.poly ?? rectCorners(o), style);
      shape.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (drawingRef.current) setDrawPts((p) => [...p, [e.latlng.lat, e.latlng.lng]]);
        else if (!addingRef.current) selectRef.current(o.id);
      });
      shape.addTo(g);

      const list = activeIn(plantingsOf(o, year), refMonth(year)); // was im Bezugsmonat im Beet steht
      let stripsDrawn = false;
      const bigEnough = Math.max(o.w, o.l) / mpp > 60; // Pflanzen erst zeigen, wenn das Beet groß genug am Bildschirm ist
      if (bigEnough && k.plantable && !k.round && list.length) {
        const shares = list.map((p) => p.share);
        const strips = o.poly ? polyStrips(o.poly, shares) : rectStrips(o, shares);
        strips.forEach((poly, i) => {
          const p = PLANT_BY_ID[list[i].plant];
          const s = L.polygon(poly, { color: 'rgba(255,255,255,0.8)', weight: 1, fillColor: familyColor(p?.family ?? ''), fillOpacity: 0.75 });
          s.on('click', (e) => { L.DomEvent.stopPropagation(e); selectRef.current(o.id); });
          if (p) s.bindTooltip(esc(list[i].variety ? `${p.name} ‘${list[i].variety}’` : p.name), { permanent: true, direction: 'center', className: 'lbl lbl-plant' });
          s.addTo(g);
        });
        stripsDrawn = true;
      }
      if (showNames && !stripsDrawn && !isSel) {
        const extra = detail && list.length ? `: ${list.map((p) => PLANT_BY_ID[p.plant]?.name).join(', ')}` : '';
        L.tooltip({ permanent: true, direction: 'center', className: 'lbl', interactive: false })
          .setLatLng(o.center).setContent(esc(o.name + extra)).addTo(g);
      }
      if (isSel) {
        // Vorschau: gestrichelter Umriss zeigt während des Ziehens die neue Lage
        let ghost: L.Polygon | L.Circle | null = null;
        const ghostStyle: L.PathOptions = { color: '#FFFFFF', weight: 3, dashArray: '6 5', fillColor: k.fill, fillOpacity: 0.55, interactive: false };
        const showGhost = (pts: [number, number][] | null, label?: string, circleAt?: [number, number]) => {
          if (!ghost) {
            ghost = circleAt ? L.circle(circleAt, { ...ghostStyle, radius: o.w / 2 }) : L.polygon(pts ?? [], ghostStyle);
            ghost.addTo(g);
            shape.setStyle({ fillOpacity: 0.2, opacity: 0.4 });
          }
          if (circleAt) (ghost as L.Circle).setLatLng(circleAt); else if (pts) (ghost as L.Polygon).setLatLngs(pts);
          if (label) { if (!ghost.getTooltip()) ghost.bindTooltip(label, { permanent: true, direction: 'right', offset: [26, 0], className: 'lbl lbl-plant' }); else ghost.setTooltipContent(label); }
        };
        const outline = (c: [number, number], angleAdd = 0): [number, number][] =>
          o.poly ? rotatePts(translate(o.poly, o.center, c), c, angleAdd) : rectCorners({ ...o, center: c, angle: o.angle + angleAdd });

        const h = L.marker(o.center, { draggable: true, icon: L.divIcon({ className: 'handle', html: '✥', iconSize: [36, 36] }), keyboard: false, title: 'Verschieben' }).addTo(g);
        h.on('drag', () => {
          const ll = h.getLatLng(); const to: [number, number] = [ll.lat, ll.lng];
          if (k.round) showGhost(null, undefined, to); else showGhost(outline(to));
        });
        h.on('dragend', () => {
          const ll = h.getLatLng(); const to: [number, number] = [ll.lat, ll.lng];
          updateObject(o.id, { center: to, poly: o.poly ? translate(o.poly, o.center, to) : undefined });
        });
        if (!k.round) {
          // Drehgriff oberhalb des Objekts
          const r = Math.max(o.w, o.l) / 2 + Math.max(1, mpp * 55);
          const rot = L.marker(offset(o.center, 0, r), { draggable: true, icon: L.divIcon({ className: 'handle rotate', html: '⟳', iconSize: [36, 36] }), keyboard: false, title: 'Drehen' }).addTo(g);
          const degOf = () => { const ll = rot.getLatLng(); return Math.round(bearing(o.center, [ll.lat, ll.lng])); };
          rot.on('drag', () => { const d = degOf(); showGhost(outline(o.center, d), `${d > 0 ? '+' : ''}${d}°`); });
          rot.on('dragend', () => rotateObject(o, degOf(), rotatePts));
        }
        // Größe ändern
        const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('de-AT');
        const resizeIcon = (html: string) => L.divIcon({ className: 'handle resize', html, iconSize: [36, 36] });
        if (k.round) {
          const rh = L.marker(offset(o.center, o.w / 2, 0), { draggable: true, icon: resizeIcon('↔'), keyboard: false, title: 'Größe ändern' }).addTo(g);
          const diam = () => { const ll = rh.getLatLng(); return Math.max(0.1, 2 * dist(o.center, [ll.lat, ll.lng])); };
          rh.on('drag', () => { const d = diam(); showGhost(null, `Ø ${fmt(d)} m`, o.center); (ghost as L.Circle | null)?.setRadius(d / 2); });
          rh.on('dragend', () => { const d = diam(); updateObject(o.id, { w: d, l: d }); });
        } else if (!o.poly) {
          // Rechteck: Länge und Breite getrennt, die gegenüberliegende Kante bleibt stehen
          const pad = mpp * 26; // Griffe etwas außerhalb der Kante, damit sie nicht den Verschiebe-Griff verdecken
          const sizeFrom = (axis: 'l' | 'w', ll: L.LatLng) => {
            const [u, v] = toLocal(o, [ll.lat, ll.lng]);
            const val = Math.max(0.2, (axis === 'l' ? v + o.l / 2 : u + o.w / 2) - pad);
            const shift = (val - o[axis]) / 2;
            const center = axis === 'l' ? local(o, 0, shift) : local(o, shift, 0);
            return { [axis]: val, center } as { l?: number; w?: number; center: [number, number] };
          };
          (['l', 'w'] as const).forEach((axis) => {
            const pos = axis === 'l' ? local(o, 0, o.l / 2 + pad) : local(o, o.w / 2 + pad, 0);
            const m = L.marker(pos, { draggable: true, icon: resizeIcon(axis === 'l' ? '↕' : '↔'), keyboard: false, title: axis === 'l' ? 'Länge ändern' : 'Breite ändern' }).addTo(g);
            m.on('drag', () => {
              const nx = { ...o, ...sizeFrom(axis, m.getLatLng()) };
              showGhost(rectCorners(nx), `${fmt(nx.w)} × ${fmt(nx.l)} m`);
            });
            m.on('dragend', () => updateObject(o.id, sizeFrom(axis, m.getLatLng())));
          });
        } else {
          // Freie Form: gleichmäßig vergrößern oder verkleinern
          const r0 = Math.max(o.w, o.l) / 2 + Math.max(0.5, mpp * 25);
          const sh = L.marker(offset(o.center, r0, 0), { draggable: true, icon: resizeIcon('⤢'), keyboard: false, title: 'Größe ändern' }).addTo(g);
          const scaled = () => { const ll = sh.getLatLng(); return scalePts(o.poly!, o.center, Math.max(0.05, dist(o.center, [ll.lat, ll.lng]) / r0)); };
          sh.on('drag', () => { const pts = scaled(); showGhost(pts, `ca. ${fmt(polygonArea(pts))} m²`); });
          sh.on('dragend', () => { const poly = scaled(); updateObject(o.id, { poly, ...polyExtent(poly) }); });
        }
        o.poly?.forEach((pt, i) => {
          const v = L.marker(pt, { draggable: true, icon: L.divIcon({ className: 'vertex', iconSize: [16, 16] }), keyboard: false, title: 'Ecke verschieben' }).addTo(g);
          const moved = (): [number, number][] => { const ll = v.getLatLng(); return o.poly!.map((q, j): [number, number] => (j === i ? [ll.lat, ll.lng] : q)); };
          v.on('drag', () => showGhost(moved()));
          v.on('dragend', () => { const poly = moved(); updateObject(o.id, { poly, center: centroid(poly), ...polyExtent(poly) }); });
        });
      }
    }
    if (drawPts.length) {
      (drawPts.length >= 3 ? L.polygon(drawPts, { color: '#fff', weight: 3, dashArray: '6 5', fillColor: adding ? KINDS[adding].fill : '#fff', fillOpacity: 0.5, interactive: false })
        : L.polyline(drawPts, { color: '#fff', weight: 3, dashArray: '6 5', interactive: false })).addTo(g);
      drawPts.forEach((pt) => L.marker(pt, { icon: L.divIcon({ className: 'vertex', iconSize: [16, 16] }), interactive: false }).addTo(g));
    }
  }, [state, zoom, selected, year, drawPts, adding]);

  return (
    <div className="map-wrap">
      <div ref={el} className="map" />
      {!selected && <div className="map-top">
        {adding ? <span className="pill dark">{drawing ? `${KINDS[adding].label}: Ecken antippen (${drawPts.length} gesetzt)` : `Tippe auf die Karte, um ${KINDS[adding].label} zu platzieren`}</span>
          : setupPct < 100 && <button className="pill" onClick={onSetup}>Einrichtung {setupPct} %</button>}
        {adding ? <button className="pill" onClick={cancelAdd}>Abbrechen</button>
          : <>
            <button className="pill" onClick={() => base.current && setLayerName(base.current.nextLayer())}>{LAYER_LABEL[layerName]} ⇄</button>
            {state.objects.some((o) => KINDS[o.kind].plantable) && <button className="pill" onClick={onAutoPlan}>🌱 Alles bepflanzen</button>}
            {canUndo() && <button className="pill" aria-label="Letzte Änderung rückgängig" onClick={undo}>↶</button>}
            <button className="pill" aria-pressed={sunMode} style={sunMode ? { background: '#F2C14E' } : undefined} onClick={() => setSunMode(!sunMode)}>☀ Sonne {sunMode ? 'aus' : ''}</button>
            {areaList.length > 1 && <button className="pill" aria-expanded={areaMenu} onClick={() => setAreaMenu(!areaMenu)}>Flächen ▾</button>}
            <button className="pill" aria-pressed={kat} onClick={() => { base.current?.setKataster(!kat); setKat(!kat); }}>Grenzen {kat ? 'aus' : 'ein'}</button>
          </>}
        {!adding && zoom < 20 && state.objects.some((o) => plantingsOf(o, year).length) && <span className="pill dark small">Hineinzoomen zeigt die Pflanzen</span>}
      </div>}
      {drawing && <div className="setup-bar" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 600 }}>
        <p className="small muted">Tippe die Ecken nacheinander an, wie bei der Gartenfläche. Ecken lassen sich danach noch verschieben.</p>
        <div className="row">
          <button className="btn secondary" disabled={!drawPts.length} onClick={() => setDrawPts((p) => p.slice(0, -1))}>Rückgängig</button>
          <button className="btn primary grow" disabled={drawPts.length < 3} onClick={finishDraw}>Fertig</button>
        </div>
      </div>}
      {areaMenu && <div className="card" style={{ position: 'absolute', top: 64, left: 12, zIndex: 650, padding: 6, boxShadow: '0 2px 10px rgba(0,0,0,0.25)' }}>
        {areaList.map((a) => <button key={a.id} className="linkbtn" style={{ padding: '10px 12px', color: 'var(--ink)' }} onClick={() => flyTo(a.boundary)}>{a.name}</button>)}
        <button className="linkbtn" style={{ padding: '10px 12px' }} onClick={() => flyTo(areaList.flatMap((a) => a.boundary))}>Alle Flächen zeigen</button>
      </div>}
      {sunMode && !selected && <div className="setup-bar" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 600 }}>
        <div className="row between"><strong>Sonnenstunden am 15. {MONTH_NAMES[sunMonth - 1]}</strong>{sunBusy && <span className="small muted">Berechne …</span>}</div>
        <div className="chips" role="group" aria-label="Monat">
          {[3, 4, 5, 6, 7, 8, 9, 10].map((m) => <button key={m} className="chip" aria-pressed={m === sunMonth} onClick={() => setSunMonth(m)}>{MONTH_NAMES[m - 1].slice(0, 3)}</button>)}
        </div>
        <div className="row" style={{ gap: 6 }} aria-label="Farbskala">
          <span className="small">0</span>
          <div className="grow" style={{ height: 12, borderRadius: 6, background: `linear-gradient(90deg, ${[0, 2, 4, 6, 9, 13].map((h) => `rgb(${sunColor(h).join(',')})`).join(',')})` }} />
          <span className="small">13 Std.</span>
        </div>
        {horizonMsg && <p className="small" style={{ fontWeight: 600 }}>⛰ {horizonMsg}</p>}
        <p className="small muted">Unter 3 Std. schattig, 3–6 Std. Halbschatten, über 6 Std. sonnig. Tippe auf eine Stelle für den genauen Wert. Berechnet aus Sonnenstand, Bergen und Hängen in der Umgebung (Höhenmodell, nah ca. 25 m genau), Haus, Hecken und Bäumen (Laub je nach Monat), ohne Bewölkung.</p>
      </div>}
      {!selected && !adding && !sunMode && <>
        <div className="legend" aria-label="Legende">
          <div className="row" style={{ gap: 6 }}><span className="dot" style={{ background: STATUS_COLOR.ok }} />Alles erledigt</div>
          <div className="row" style={{ gap: 6 }}><span className="dot" style={{ background: STATUS_COLOR.todo }} />Aufgabe offen</div>
          <div className="row" style={{ gap: 6 }}><span className="dot" style={{ background: '#fff', border: `2px dashed #A9A595` }} />Leer</div>
        </div>
        <button className="fab" aria-label="Hinzufügen" onClick={() => setPalette(true)}>+</button>
      </>}
      {palette && <div className="sheet">
        <div className="grabber" />
        <div className="sheet-head"><h3 className="grow">Was möchtest du hinzufügen?</h3><button className="iconbtn" aria-label="Schließen" onClick={() => setPalette(false)}>×</button></div>
        <div className="sheet-body">
          <div className="chips" role="group" aria-label="Art des Einzeichnens">
            <button className="chip" aria-pressed={drawMode} onClick={() => setDrawMode(true)}>Form einzeichnen</button>
            <button className="chip" aria-pressed={!drawMode} onClick={() => setDrawMode(false)}>Standardgröße platzieren</button>
          </div>
          <div className="palette">
            {ORDER.map((k) => (
              <button key={k} onClick={() => { setAdding(k); setPalette(false); onSelect(null); }}>
                <span className={`swatch ${KINDS[k].round ? 'round' : ''}`} style={{ background: KINDS[k].fill }} />{KINDS[k].label}
              </button>
            ))}
          </div>
          <p className="small muted">{drawMode ? 'Beete, Haus, Hecke und Co. zeichnest du Ecke für Ecke ein. Töpfe, Balkonkisten und Bäume setzt du mit einem Tipp. Eine Balkonkiste legt sich automatisch an die nächste Wand.' : 'Danach tippst du auf die Stelle in der Karte. Maße, Drehung und Höhe stellst du im Steckbrief ein.'}</p>
        </div>
      </div>}
    </div>
  );
}
