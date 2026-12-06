// Estado global simples com assinatura por chave.

export const DEFAULT_FILTERS = { type: 'all', city: '', period: '', status: '', q: '' };

const state = {
  occurrences: [],
  stats: { total: 0, open: 0, recovered: 0, roubo: 0, assalto: 0, furto: 0 },
  cities: [],
  filters: { ...DEFAULT_FILTERS },
  view: 'points', // 'points' | 'heat'
  selectedId: null, // ocorrência em destaque (popup aberto)
  detailId: null, // ocorrência aberta no painel de detalhes
  loading: false,
};

const subscribers = new Set();

export const getState = () => state;

export function setState(patch) {
  const changed = Object.keys(patch).filter((key) => state[key] !== patch[key]);
  Object.assign(state, patch);
  if (changed.length === 0) return;
  for (const { keys, fn } of subscribers) {
    if (!keys || keys.some((k) => changed.includes(k))) fn(state, changed);
  }
}

// subscribe(['occurrences', 'view'], fn)  ou  subscribe(null, fn) para qualquer mudança
export function subscribe(keys, fn) {
  const entry = { keys, fn };
  subscribers.add(entry);
  return () => subscribers.delete(entry);
}
