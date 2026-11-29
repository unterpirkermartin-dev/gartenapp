import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { createBaseMap, currentLayer, LAYER_LABEL, type LayerId } from '../mapbase';
import { KINDS, addObject, getAreas, plantingsOf, updateObject, type ObjKind, type State } from '../store';
import { rectCorners, rectStrips } from '../geo';
import { PLANT_BY_ID, familyColor } from '../data/plants';
import { STATUS_COLOR, objectStatus } from '../logic/garden';

interface Props { state: State; active: boolean; selected: string | null; onSelect: (id: string | null) => void; year: number; setupPct: number; onSetup: () => void }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ORDER: ObjKind[] = ['beet', 'hochbeet', 'topf', 'baum', 'strauch', 'glashaus', 'haus', 'hecke', 'kompost'];

export function MapView({ state, active, selected, onSelect, year, setupPct, onSetup }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const group = useRef<L.LayerGroup | null>(null);
  const base = useRef<ReturnType<typeof createBaseMap> | null>(null);
  const [kat, setKat] = useState(false);
  const [areaMenu, setAreaMenu] = useState(false);
  const areaList = state.garden ? getAreas(state.garden) : [];
  const flyTo = (b: [number, number][]) => { mapRef.current?.flyToBounds(L.latLngBounds(b), { padding: [24, 24], maxZoom: 21 }); setAreaMenu(false); };
  const [zoom, setZoom] = useState(state.garden?.zoom ?? 19);
  const [adding, setAdding] = useState<ObjKind | null>(null);
  const [palette, setPalette] = useState(false);
  const [layerName, setLayerName] = useState<LayerId>(currentLayer());
  const addingRef = useRef<ObjKind | null>(null);
  addingRef.current = adding;
  const selectRef = useRef(onSelect); selectRef.current = onSelect;

  useEffect(() => {
    const g = state.garden; if (!el.current || !g) return;
    base.current = createBaseMap(el.current, [g.lat, g.lng], g.zoom);
    const map = base.current.map;
    const all = getAreas(g).flatMap((a) => a.boundary);
    if (all.length >= 3) map.fitBounds(L.latLngBounds(all), { padding: [24, 24], maxZoom: 21 });
    mapRef.current = map;
    group.current = L.layerGroup().addTo(map);
    map.on('zoomend', () => setZoom(map.getZoom()));
    map.on('click', (e: L.LeafletMouseEvent) => {
      const k = addingRef.current;
      if (k) { const o = addObject(k, [e.latlng.lat, e.latlng.lng]); setAdding(null); selectRef.current(o.id); }
      else selectRef.current(null);
    });
    setZoom(map.getZoom());
    return () => { map.remove(); };
  }, []); // eslint-disable-line

  useEffect(() => { if (active) setTimeout(() => mapRef.current?.invalidateSize(), 50); }, [active]);

  // Ausgewähltes Objekt ins Bild holen
  useEffect(() => {
    const map = mapRef.current; const o = state.objects.find((x) => x.id === selected);
    if (map && o && !map.getBounds().pad(-0.2).contains(o.center)) map.panTo(o.center);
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
      const shape = k.round ? L.circle(o.center, { ...style, radius: o.w / 2 }) : L.polygon(rectCorners(o), style);
      shape.on('click', (e) => { L.DomEvent.stopPropagation(e); if (!addingRef.current) selectRef.current(o.id); });
      shape.addTo(g);

      const list = plantingsOf(o, year);
      let stripsDrawn = false;
      if (detail && k.plantable && !k.round && list.length) {
        const strips = rectStrips(o, list.map((p) => p.share));
        strips.forEach((poly, i) => {
          const p = PLANT_BY_ID[list[i].plant];
          const s = L.polygon(poly, { color: 'rgba(255,255,255,0.8)', weight: 1, fillColor: familyColor(p?.family ?? ''), fillOpacity: 0.75 });
          s.on('click', (e) => { L.DomEvent.stopPropagation(e); selectRef.current(o.id); });
          if (p) s.bindTooltip(p.name, { permanent: true, direction: 'center', className: 'lbl lbl-plant' });
          s.addTo(g);
        });
        stripsDrawn = true;
      }
      if (showNames && !stripsDrawn) {
        const extra = detail && list.length ? `: ${list.map((p) => PLANT_BY_ID[p.plant]?.name).join(', ')}` : '';
        L.tooltip({ permanent: true, direction: 'center', className: 'lbl', interactive: false })
          .setLatLng(o.center).setContent(esc(o.name + extra)).addTo(g);
      }
      if (isSel) {
        const h = L.marker(o.center, { draggable: true, icon: L.divIcon({ className: 'handle', html: '✥', iconSize: [36, 36] }), keyboard: false, title: 'Verschieben' }).addTo(g);
        h.on('dragend', () => { const ll = h.getLatLng(); updateObject(o.id, { center: [ll.lat, ll.lng] }); });
      }
    }
  }, [state, zoom, selected, year]);

  return (
    <div className="map-wrap">
      <div ref={el} className="map" />
      <div className="map-top">
        {adding ? <span className="pill dark">Tippe auf die Karte, um {KINDS[adding].label} zu platzieren</span>
          : setupPct < 100 && <button className="pill" onClick={onSetup}>Einrichtung {setupPct} %</button>}
        {adding ? <button className="pill" onClick={() => setAdding(null)}>Abbrechen</button>
          : <>
            <button className="pill" onClick={() => base.current && setLayerName(base.current.nextLayer())}>{LAYER_LABEL[layerName]} ⇄</button>
            {areaList.length > 1 && <button className="pill" aria-expanded={areaMenu} onClick={() => setAreaMenu(!areaMenu)}>Flächen ▾</button>}
            <button className="pill" aria-pressed={kat} onClick={() => { base.current?.setKataster(!kat); setKat(!kat); }}>Grenzen {kat ? 'aus' : 'ein'}</button>
          </>}
        {!adding && zoom < 21 && state.objects.some((o) => plantingsOf(o, year).length) && <span className="pill dark small">Hineinzoomen zeigt die Pflanzen</span>}
      </div>
      {areaMenu && <div className="card" style={{ position: 'absolute', top: 64, left: 12, zIndex: 650, padding: 6, boxShadow: '0 2px 10px rgba(0,0,0,0.25)' }}>
        {areaList.map((a) => <button key={a.id} className="linkbtn" style={{ padding: '10px 12px', color: 'var(--ink)' }} onClick={() => flyTo(a.boundary)}>{a.name}</button>)}
        <button className="linkbtn" style={{ padding: '10px 12px' }} onClick={() => flyTo(areaList.flatMap((a) => a.boundary))}>Alle Flächen zeigen</button>
      </div>}
      {!selected && !adding && <>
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
          <div className="palette">
            {ORDER.map((k) => (
              <button key={k} onClick={() => { setAdding(k); setPalette(false); onSelect(null); }}>
                <span className={`swatch ${KINDS[k].round ? 'round' : ''}`} style={{ background: KINDS[k].fill }} />{KINDS[k].label}
              </button>
            ))}
          </div>
          <p className="small muted">Danach tippst du auf die Stelle in der Karte. Maße, Drehung und Höhe stellst du im Steckbrief ein.</p>
        </div>
      </div>}
    </div>
  );
}
