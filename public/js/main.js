// Ponto de entrada: monta o mapa, liga os módulos de interface e carrega os dados.
import { api } from './api.js';
import { createMapView } from './map/mapView.js';
import { DEFAULT_FILTERS, getState, setState, subscribe } from './state.js';
import { initDetails } from './ui/details.js';
import { initFilters } from './ui/filters.js';
import { initList } from './ui/list.js';
import { openOccurrenceForm } from './ui/occurrenceForm.js';
import { openReportForm } from './ui/reportForm.js';
import { initStats } from './ui/stats.js';
import { initTheme } from './ui/theme.js';
import { showToast } from './ui/toast.js';
import { isMobile } from './utils/misc.js';

// ---------- Mapa ----------
let flyOnSelect = true; // clique no marcador não precisa "voar" até ele

const mapView = createMapView('map', {
  onSelect: (id) => {
    flyOnSelect = false;
    setState({ selectedId: id });
    flyOnSelect = true;
  },
  onOpenDetails: (id) => {
    details.open(id); // marca detailId antes, para o fechamento do popup não limpar a seleção
    mapView.closePopup();
  },
  onPopupClose: (id) => {
    const { selectedId, detailId } = getState();
    if (selectedId === id && detailId !== id) setState({ selectedId: null });
  },
});

// ---------- Dados ----------
let listRequest = null;

async function loadList({ fit = false } = {}) {
  listRequest?.abort();
  listRequest = new AbortController();
  setState({ loading: true });
  try {
    const occurrences = await api.listOccurrences(getState().filters, listRequest.signal);
    setState({ occurrences, loading: false });
    if (fit) mapView.fitToData();
  } catch (err) {
    if (err.name === 'AbortError') return;
    setState({ loading: false });
    showToast(err.message || 'Não foi possível carregar as ocorrências.', { type: 'error' });
  }
}

async function loadMeta() {
  try {
    const [stats, cities] = await Promise.all([api.getStats(), api.getCities()]);
    setState({ stats, cities });
  } catch {
    /* os contadores ficam como estão; o erro principal aparece em loadList */
  }
}

const refreshAll = () => Promise.all([loadList(), loadMeta()]);

// ---------- Interface ----------
const details = initDetails({
  onChanged: refreshAll,
  onReport: (occurrence) =>
    openReportForm(occurrence, {
      onDone: (result) => {
        if (result.hidden) {
          details.close();
          showToast('Este registro foi ocultado para revisão.');
        }
        refreshAll();
      },
    }),
});

initStats();
initList();
initFilters({ onFiltersChange: () => loadList({ fit: true }) });
initTheme(document.getElementById('theme-toggle'), (theme) => mapView.setTheme(theme));

// Redesenha o mapa quando mudam os dados ou o modo (pontos / calor)
subscribe(['occurrences', 'view'], ({ occurrences, view }) => {
  mapView.render(occurrences, view);
  document.getElementById('heat-legend').hidden = view !== 'heat';
});

// Seleção vinda da lista ou do mapa
subscribe(['selectedId'], ({ selectedId }) => {
  mapView.select(selectedId, { fly: flyOnSelect });
  if (selectedId && isMobile()) showList(false);
});

// ---------- Navegação do celular ----------
const navMap = document.getElementById('nav-map');
const navList = document.getElementById('nav-list');

function showList(show) {
  document.body.classList.toggle('show-list', show);
  navMap.classList.toggle('is-active', !show);
  navList.classList.toggle('is-active', show);
  if (!show) setTimeout(() => mapView.invalidateSize(), 60);
}

navMap.addEventListener('click', () => showList(false));
navList.addEventListener('click', () => showList(true));
window.addEventListener('resize', () => {
  if (!isMobile()) document.body.classList.remove('show-list');
  mapView.invalidateSize();
});

// ---------- Novo registro ----------
document.getElementById('open-form').addEventListener('click', () => {
  showList(false);
  openOccurrenceForm({
    view: mapView.getView(),
    theme: document.documentElement.getAttribute('data-theme'),
    onCreated: async (occurrence) => {
      // Garante que o novo ponto apareça mesmo com filtros ativos
      setState({ filters: { ...DEFAULT_FILTERS } });
      await refreshAll();
      setState({ selectedId: occurrence.id });
    },
  });
});

// ---------- Início ----------
async function start() {
  await Promise.all([loadList({ fit: true }), loadMeta()]);

  // Link compartilhado: /?o=<id>
  const sharedId = new URLSearchParams(location.search).get('o');
  if (sharedId) {
    try {
      const occurrence = await api.getOccurrence(sharedId);
      mapView.flyTo(occurrence.lat, occurrence.lng, 15);
      details.open(sharedId);
    } catch {
      showToast('Registro não encontrado ou removido.', { type: 'error' });
    }
  }
}

start();
