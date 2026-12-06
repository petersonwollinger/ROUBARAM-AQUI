import { subscribe } from '../state.js';

const set = (id, value) => {
  document.getElementById(id).textContent = value;
};

export function initStats() {
  subscribe(['stats'], ({ stats }) => {
    set('stat-total', stats.total);
    set('stat-open', stats.open);
    set('stat-recovered', stats.recovered);
    set('pill-roubo', stats.roubo);
    set('pill-assalto', stats.assalto);
    set('pill-furto', stats.furto);
  });
}
