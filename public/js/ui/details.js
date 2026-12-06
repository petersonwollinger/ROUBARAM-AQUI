// Painel lateral com os detalhes completos de uma ocorrência.
import { api, ApiError } from '../api.js';
import { VEHICLE_LABELS, TYPES } from '../config.js';
import { getState, setState } from '../state.js';
import { forgetEditToken, getEditToken } from '../storage.js';
import { el, svg } from '../utils/dom.js';
import { formatDateTime, headline, placeLabel, relativeTime } from '../utils/format.js';
import { openModal } from './modal.js';
import { showToast } from './toast.js';

const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const FLAG_ICON =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M5 3h2v18H5zM8 4h11l-2.5 4L19 12H8z"/></svg>';

const pair = (label, value) =>
  value ? [el('dt', { text: label }), el('dd', {}, value instanceof Node ? value : String(value))] : [];

function pairBlock(label, value) {
  if (!value) return null;
  return el('div', {}, el('dt', { text: label }), el('dd', {}, value instanceof Node ? value : String(value)));
}

export function initDetails({ onChanged, onReport, onClosed }) {
  const panel = document.getElementById('detail-panel');
  const mapArea = panel.parentElement;

  function close() {
    panel.hidden = true;
    mapArea.classList.remove('detail-open');
    if (getState().detailId) setState({ detailId: null });
    onClosed?.();
  }

  function openPhoto(o) {
    openModal({
      title: `Foto: ${headline(o)}`,
      size: 'lightbox',
      body: el('img', { src: o.photoUrl, alt: `Foto: ${headline(o)}` }),
    });
  }

  async function share(o) {
    const url = `${location.origin}/?o=${o.id}`;
    const lines = [
      `${TYPES[o.type].label}${o.hasVehicle && headline(o) ? ` - ${headline(o)}` : ''} em ${placeLabel(o)}`,
      o.plate ? `Placa: ${o.plate}` : null,
      `Ocorrido em ${formatDateTime(o.occurredAt)}`,
    ].filter(Boolean);
    const text = lines.join('\n');

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Roubaro Aqui', text, url });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      showToast('Informativo copiado para a área de transferência.');
    } catch {
      showToast('Não foi possível compartilhar neste navegador.', { type: 'error' });
    }
  }

  async function toggleRecovered(o) {
    try {
      const updated = await api.setRecovered(o.id, getEditToken(o.id), !o.recovered);
      showToast(updated.recovered ? 'Marcado como recuperado.' : 'Marcado como em aberto.');
      render(updated);
      onChanged();
    } catch (err) {
      showToast(err.message, { type: 'error' });
    }
  }

  async function remove(o) {
    if (!window.confirm('Excluir este registro? Essa ação não pode ser desfeita.')) return;
    try {
      await api.deleteOccurrence(o.id, getEditToken(o.id));
      forgetEditToken(o.id);
      close();
      showToast('Registro excluído.');
      onChanged();
    } catch (err) {
      showToast(err.message, { type: 'error' });
    }
  }

  function render(o) {
    const owner = Boolean(getEditToken(o.id));

    const vehicle = o.hasVehicle
      ? el(
          'section',
          { class: 'detail-section' },
          el('h3', { text: 'Veículo' }),
          el(
            'dl',
            { class: 'detail-grid' },
            pairBlock('Tipo', VEHICLE_LABELS[o.vehicleType]),
            pairBlock('Marca / Modelo', [o.brand, o.model].filter(Boolean).join(' ')),
            pairBlock('Cor', o.color),
            pairBlock('Ano', o.year),
            o.plate ? pairBlock('Placa', el('span', { class: 'plate', text: o.plate })) : null
          )
        )
      : null;

    const contact =
      o.contact || o.victimName
        ? el(
            'section',
            { class: 'detail-section' },
            el('h3', { text: 'Contato' }),
            o.victimName ? el('p', { text: o.victimName }) : null,
            o.contact ? el('p', {}, el('a', { href: `tel:${o.contact.replace(/[^\d+]/g, '')}`, text: o.contact })) : null
          )
        : null;

    const scroll = el(
      'div',
      { class: 'detail-panel__scroll' },
      el(
        'div',
        { class: 'detail-head' },
        el(
          'div',
          { class: 'detail-head__badges' },
          el('span', { class: `badge badge--${o.type}`, text: TYPES[o.type].label }),
          el('span', { class: `badge ${o.recovered ? 'badge--recovered' : 'badge--open'}`, text: o.recovered ? 'Recuperado' : 'Em aberto' })
        ),
        el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Fechar detalhes', onClick: close }, svg(CLOSE_ICON))
      ),
      el(
        'div',
        {},
        el('h2', { class: 'detail-title', text: headline(o) }),
        el('p', { class: 'detail-sub', text: `${placeLabel(o)} - ${relativeTime(o.occurredAt)}` })
      ),
      o.photoUrl
        ? el(
            'div',
            { class: 'detail-photo' },
            el('img', { src: o.photoUrl, alt: `Foto: ${headline(o)}` }),
            el('button', { type: 'button', text: 'Ampliar', onClick: () => openPhoto(o) })
          )
        : null,
      el(
        'dl',
        { class: 'detail-grid' },
        pairBlock('Data', formatDateTime(o.occurredAt)),
        pairBlock('Local', o.address || placeLabel(o)),
        pairBlock('Coordenadas', `${o.lat.toFixed(5)}, ${o.lng.toFixed(5)}`),
        pairBlock('Registrado por', o.authorName || 'Anônimo')
      ),
      vehicle,
      o.notes ? el('section', { class: 'detail-section' }, el('h3', { text: 'Observações' }), el('p', { text: o.notes })) : null,
      contact,
      el(
        'div',
        { class: 'detail-actions' },
        el('button', { class: 'btn btn--primary btn--block', type: 'button', text: 'Compartilhar', onClick: () => share(o) }),
        owner
          ? el(
              'div',
              { class: 'detail-actions__row' },
              el('button', { class: 'btn', type: 'button', text: o.recovered ? 'Marcar como em aberto' : 'Marcar como recuperado', onClick: () => toggleRecovered(o) }),
              el('button', { class: 'btn btn--danger', type: 'button', text: 'Excluir', onClick: () => remove(o) })
            )
          : null,
        el('button', { class: 'btn btn--ghost btn--block', type: 'button', onClick: () => onReport(o) }, svg(FLAG_ICON), 'Denunciar registro')
      )
    );

    panel.replaceChildren(scroll);
  }

  async function open(id) {
    setState({ detailId: id, selectedId: id });
    panel.hidden = false;
    mapArea.classList.add('detail-open');
    panel.replaceChildren(el('div', { class: 'detail-panel__scroll' }, el('p', { class: 'detail-sub', text: 'Carregando…' })));

    try {
      const o = await api.getOccurrence(id);
      if (getState().detailId !== id) return; // o usuário já abriu outro registro
      render(o);
    } catch (err) {
      close();
      showToast(err instanceof ApiError && err.status === 404 ? 'Registro não encontrado.' : err.message, { type: 'error' });
    }
  }

  return { open, close };
}
