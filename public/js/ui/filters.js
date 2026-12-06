// Painel de filtros: tipo, cidade, período, status, busca e modo de visualização.
import { DEFAULT_FILTERS, getState, setState, subscribe } from '../state.js';
import { debounce } from '../utils/misc.js';
import { el } from '../utils/dom.js';

export function initFilters({ onFiltersChange }) {
  const q = document.getElementById('filter-q');
  const city = document.getElementById('filter-city');
  const period = document.getElementById('filter-period');
  const status = document.getElementById('filter-status');
  const typeChips = document.getElementById('filter-type');
  const viewToggle = document.getElementById('view-toggle');

  const update = (patch) => {
    setState({ filters: { ...getState().filters, ...patch } });
    onFiltersChange();
  };

  q.addEventListener('input', debounce(() => update({ q: q.value }), 350));
  city.addEventListener('change', () => update({ city: city.value }));
  period.addEventListener('change', () => update({ period: period.value }));
  status.addEventListener('change', () => update({ status: status.value }));

  typeChips.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-type]');
    if (chip) update({ type: chip.dataset.type });
  });

  viewToggle.addEventListener('click', (event) => {
    const button = event.target.closest('[data-view]');
    if (button) setState({ view: button.dataset.view });
  });

  document.getElementById('clear-filters').addEventListener('click', () => {
    setState({ filters: { ...DEFAULT_FILTERS } });
    onFiltersChange();
  });

  // Reflete o estado nos controles (ex.: ao limpar filtros)
  subscribe(['filters'], ({ filters }) => {
    if (q.value !== filters.q) q.value = filters.q;
    city.value = filters.city;
    period.value = filters.period;
    status.value = filters.status;
    for (const chip of typeChips.querySelectorAll('[data-type]')) {
      chip.classList.toggle('is-active', chip.dataset.type === filters.type);
    }
  });

  subscribe(['view'], ({ view }) => {
    for (const button of viewToggle.querySelectorAll('[data-view]')) {
      button.setAttribute('aria-selected', String(button.dataset.view === view));
    }
  });

  // Lista de cidades vinda do banco
  subscribe(['cities'], ({ cities, filters }) => {
    const selected = filters.city;
    city.replaceChildren(
      el('option', { value: '', text: 'Todas as cidades' }),
      ...cities.map((c) => el('option', { value: c.value, text: `${c.city}/${c.uf}` }))
    );
    city.value = selected;
  });

  subscribe(['occurrences'], ({ occurrences }) => {
    document.getElementById('results-count').textContent = occurrences.length;
  });
}
