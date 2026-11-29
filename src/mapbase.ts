import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const ORTHO = 'https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg';
const OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export interface BaseMap { map: L.Map; toggleLayer: () => 'luftbild' | 'karte' }

export function createBaseMap(el: HTMLElement, center: [number, number], zoom: number): BaseMap {
  const map = L.map(el, { zoomControl: false, maxZoom: 23, attributionControl: true }).setView(center, zoom);
  const ortho = L.tileLayer(ORTHO, { maxNativeZoom: 19, maxZoom: 23, attribution: 'Luftbild: <a href="https://basemap.at" target="_blank" rel="noopener">basemap.at</a>' });
  const osm = L.tileLayer(OSM, { maxNativeZoom: 19, maxZoom: 23, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' });
  ortho.addTo(map);
  L.control.zoom({ position: 'topright' }).addTo(map);
  map.attributionControl.setPrefix(false);
  let current: 'luftbild' | 'karte' = 'luftbild';
  return {
    map,
    toggleLayer: () => {
      if (current === 'luftbild') { map.removeLayer(ortho); osm.addTo(map); current = 'karte'; }
      else { map.removeLayer(osm); ortho.addTo(map); current = 'luftbild'; }
      return current;
    }
  };
}
