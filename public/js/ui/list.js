// Lista lateral de ocorrências.
import { LIST_RENDER_LIMIT } from '../config.js';
import { getState, setState, subscribe } from '../state.js';
import { el } from '../utils/dom.js';
import { listTitle, placeLabel, relativeTime } from '../utils/format.js';

function renderItem(o, selectedId) {
  return el(
    'li',
    {},
    el(
      'button',
      {
        type: 'button',
        class: `list-item${o.id === selectedId ? ' is-selected' : ''}`,
        dataset: { id: o.id },
      },
      el('i', { class: `dot dot--${o.type}`, 'aria-hidden': 'true' }),
      el(
        'div',
        { class: 'list-item__main' },
        el('span', { class: 'list-item__title', text: listTitle(o) }),
        el('span', { class: 'list-item__sub', text: `${placeLabel(o)} - ${relativeTime(o.occurredAt)}` }),
        o.plate ? el('span', {}, el('span', { class: 'plate', text: o.plate })) : null
      ),
      el('span', {
        class: `badge ${o.recovered ? 'badge--recovered' : 'badge--open'}`,
        text: o.recovered ? 'Recuperado' : 'Aberto',
      })
    )
  );
}

export function initList() {
  const list = document.getElementById('list');

  const render = () => {
    const { occurrences, selectedId, loading } = getState();

    if (!occurrences.length) {
      list.replaceChildren(
        el('li', { class: 'list-empty', text: loading ? 'Carregando…' : 'Nenhuma ocorrência encontrada com esses filtros.' })
      );
      return;
    }

    const visible = occurrences.slice(0, LIST_RENDER_LIMIT);
    const items = visible.map((o) => renderItem(o, selectedId));
    if (occurrences.length > visible.length) {
      items.push(
        el('li', { class: 'list-empty', text: `Mostrando ${visible.length} de ${occurrences.length}. Refine os filtros para ver o restante.` })
      );
    }
    list.replaceChildren(...items);
  };

  list.addEventListener('click', (event) => {
    const item = event.target.closest('[data-id]');
    if (item) setState({ selectedId: item.dataset.id });
  });

  subscribe(['occurrences', 'loading'], render);

  // Só atualiza o destaque, sem reconstruir a lista inteira
  subscribe(['selectedId'], ({ selectedId }) => {
    for (const node of list.querySelectorAll('.list-item')) {
      node.classList.toggle('is-selected', node.dataset.id === selectedId);
    }
    list.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' });
  });

  render();
}
