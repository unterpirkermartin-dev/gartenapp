import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const BASEMAP = 'https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg';
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const KATASTER_WMS = 'https://data.bev.gv.at/geoserver/BEVdataKAT/wms';

export type LayerId = 'basemap' | 'esri' | 'karte';
export const LAYER_LABEL: Record<LayerId, string> = { basemap: 'Luftbild Österreich', esri: 'Luftbild Esri', karte: 'Straßenkarte' };
const NEXT: Record<LayerId, LayerId> = { basemap: 'esri', esri: 'karte', karte: 'basemap' };

export interface BaseMap { map: L.Map; nextLayer: () => LayerId; setKataster: (on: boolean) => void }

const PREF = 'gartenapp-layer';
const savedLayer = (): LayerId => { try { const v = localStorage.getItem(PREF); if (v === 'basemap' || v === 'esri' || v === 'karte') return v; } catch { /* */ } return 'basemap'; };
export const currentLayer = savedLayer;

export function createBaseMap(el: HTMLElement, center: [number, number], zoom: number, kataster = false): BaseMap {
  const map = L.map(el, { zoomControl: false, maxZoom: 23 }).setView(center, zoom);
  const layers: Record<LayerId, L.TileLayer> = {
    basemap: L.tileLayer(BASEMAP, { maxNativeZoom: 19, maxZoom: 23, attribution: 'Luftbild: <a href="https://basemap.at" target="_blank" rel="noopener">basemap.at</a>' }),
    esri: L.tileLayer(ESRI, { maxNativeZoom: 19, maxZoom: 23, attribution: 'Luftbild: Esri, Maxar, Earthstar Geographics' }),
    karte: L.tileLayer(OSM, { maxNativeZoom: 19, maxZoom: 23, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' })
  };
  const kat = L.tileLayer.wms(KATASTER_WMS, {
    layers: 'DKM_GST', format: 'image/png', transparent: true, maxZoom: 23, opacity: 0.9,
    attribution: 'Kataster: <a href="https://www.bev.gv.at" target="_blank" rel="noopener">BEV</a> (CC BY 4.0)'
  });
  let current = savedLayer();
  layers[current].addTo(map);
  if (kataster) kat.addTo(map);
  L.control.zoom({ position: 'topright' }).addTo(map);
  map.attributionControl.setPrefix(false);
  return {
    map,
    nextLayer: () => {
      map.removeLayer(layers[current]);
      current = NEXT[current];
      layers[current].addTo(map).bringToBack();
      try { localStorage.setItem(PREF, current); } catch { /* */ }
      return current;
    },
    setKataster: (on) => { if (on) kat.addTo(map); else map.removeLayer(kat); }
  };
}
