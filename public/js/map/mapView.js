// Mapa principal (Leaflet): marcadores, mapa de calor, popup e troca de tema.
import { TYPES, TILES, HEAT_GRADIENT, BRAZIL_BOUNDS } from '../config.js';
import { el } from '../utils/dom.js';
import { formatDateTime, headline, placeLabel } from '../utils/format.js';

const L = window.L;

export function createMapView(containerId, { onSelect, onOpenDetails, onPopupClose }) {
  const map = L.map(containerId, { zoomControl: true, worldCopyJump: false }).fitBounds(BRAZIL_BOUNDS);
  const pointsLayer = L.layerGroup().addTo(map);
  let heatLayer = null;
  let tileLayer = null;
  const markers = new Map(); // id -> marker
  let current = []; // ocorrências renderizadas
  let currentView = 'points';
  let selectedId = null;
  let rendering = false; // evita tratar o "fechar popup" causado por re-renderizações

  function setTheme(theme) {
    if (tileLayer) map.removeLayer(tileLayer);
    const tiles = TILES[theme] || TILES.dark;
    tileLayer = L.tileLayer(tiles.url, {
      ...tiles.options,
      referrerPolicy: 'strict-origin-when-cross-origin'
    }).addTo(map);
    tileLayer.bringToBack();
  }

  function buildPopup(o) {
    const meta = TYPES[o.type];
    return el(
      'div',
      { class: 'popup' },
      el(
        'div',
        { class: 'popup__badges' },
        el('span', { class: `badge badge--${o.type}`, text: meta.label }),
        el('span', { class: `badge ${o.recovered ? 'badge--recovered' : 'badge--open'}`, text: o.recovered ? 'Recuperado' : 'Em aberto' })
      ),
      o.photoUrl ? el('img', { class: 'popup__photo', src: o.photoUrl, alt: `Foto: ${headline(o)}`, loading: 'lazy' }) : null,
      el('div', { class: 'popup__title', text: headline(o) }),
      o.plate ? el('div', {}, el('span', { class: 'plate', text: o.plate })) : null,
      el('div', { class: 'popup__meta', text: placeLabel(o) }),
      el('div', { class: 'popup__meta', text: formatDateTime(o.occurredAt) }),
      o.notes ? el('div', { class: 'popup__notes', text: o.notes.length > 140 ? `${o.notes.slice(0, 140)}…` : o.notes }) : null,
      el('button', { class: 'btn btn--primary btn--block', type: 'button', text: 'Ver detalhes completos', onClick: () => onOpenDetails(o.id) })
    );
  }

  function styleFor(o, isHeat) {
    const selected = o.id === selectedId;
    return {
      radius: isHeat ? (selected ? 8 : 5) : selected ? 11 : 8,
      color: selected ? '#ffffff' : isHeat ? '#ffffff' : '#ffffff',
      weight: selected ? 3 : 2,
      fillColor: TYPES[o.type].color,
      fillOpacity: 1,
    };
  }

  function render(occurrences, view) {
    current = occurrences;
    currentView = view;
    rendering = true;
    pointsLayer.clearLayers();
    rendering = false;
    markers.clear();
    if (heatLayer) {
      map.removeLayer(heatLayer);
      heatLayer = null;
    }

    if (view === 'heat' && occurrences.length) {
      heatLayer = L.heatLayer(
        occurrences.map((o) => [o.lat, o.lng, 1]),
        { radius: 30, blur: 22, maxZoom: 13, minOpacity: 0.35, gradient: HEAT_GRADIENT }
      ).addTo(map);
    }

    for (const o of occurrences) {
      const marker = L.circleMarker([o.lat, o.lng], styleFor(o, view === 'heat'));
      marker.bindPopup(() => buildPopup(o), { closeButton: true, autoPanPadding: [40, 40] });
      marker.on('click', () => onSelect(o.id));
      marker.on('popupclose', () => {
        if (!rendering) onPopupClose(o.id);
      });
      marker.addTo(pointsLayer);
      markers.set(o.id, marker);
    }
  }

  function restyle() {
    for (const o of current) {
      markers.get(o.id)?.setStyle(styleFor(o, currentView === 'heat'));
    }
    if (selectedId) markers.get(selectedId)?.bringToFront();
  }

  return {
    map,
    setTheme,
    render,

    // Destaca uma ocorrência; abre o popup e centraliza se `fly` for verdadeiro
    select(id, { fly = true } = {}) {
      selectedId = id;
      restyle();
      if (!id) return;
      const marker = markers.get(id);
      if (!marker) return;
      if (fly) {
        const zoom = Math.max(map.getZoom(), 13);
        map.flyTo(marker.getLatLng(), zoom, { duration: 0.6 });
        map.once('moveend', () => marker.openPopup());
      } else if (!marker.isPopupOpen()) {
        marker.openPopup();
      }
    },

    closePopup() {
      map.closePopup();
    },

    flyTo(lat, lng, zoom = 15) {
      map.flyTo([lat, lng], zoom, { duration: 0.6 });
    },

    fitToData() {
      if (!current.length) {
        map.fitBounds(BRAZIL_BOUNDS);
        return;
      }
      const bounds = L.latLngBounds(current.map((o) => [o.lat, o.lng]));
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 13 });
    },

    invalidateSize() {
      map.invalidateSize();
    },

    getView() {
      return { center: map.getCenter(), zoom: map.getZoom() };
    },
  };
}
