// Modal "Denunciar registro" (moderação comunitária).
import { api } from '../api.js';
import { REPORT_REASONS } from '../config.js';
import { el } from '../utils/dom.js';
import { headline, placeLabel } from '../utils/format.js';
import { openModal } from './modal.js';
import { showToast } from './toast.js';

export function openReportForm(occurrence, { onDone } = {}) {
  let reason = 'falso';

  const details = el('textarea', {
    class: 'textarea',
    maxlength: '500',
    placeholder: 'Conte o que parece errado neste registro…',
    'aria-label': 'Detalhes da denúncia',
  });
  const counter = el('span', { class: 'char-count', text: '0/500' });
  const error = el('p', { class: 'field__error', hidden: true });
  details.addEventListener('input', () => {
    counter.textContent = `${details.value.length}/500`;
  });

  const options = REPORT_REASONS.map(([value, title, hint]) =>
    el(
      'label',
      { class: 'radio-card' },
      el('input', {
        type: 'radio',
        name: 'reason',
        value,
        checked: value === reason,
        onChange: () => {
          reason = value;
        },
      }),
      el('div', {}, el('strong', { text: title }), el('span', { text: hint }))
    )
  );

  const body = el(
    'div',
    { class: 'stack' },
    el(
      'p',
      { class: 'modal__intro' },
      'Você está denunciando ',
      el('strong', { text: headline(occurrence) }),
      ` em ${placeLabel(occurrence)}. A denúncia é anônima e ajuda a moderação a revisar o registro.`
    ),
    el('p', { class: 'field__label', text: 'Qual é o problema deste registro?' }),
    ...options,
    el('p', { class: 'field__label', text: 'Detalhes (opcional)' }),
    details,
    counter,
    error,
    el('p', { class: 'callout', text: 'Denúncias falsas também atrapalham o mapa. Use apenas quando houver um problema real.' })
  );

  const cancel = el('button', { class: 'btn', type: 'button', text: 'Cancelar' });
  const send = el('button', { class: 'btn btn--danger', type: 'button', text: 'Enviar denúncia' });
  const modal = openModal({ title: 'Denunciar registro', body, footer: [cancel, send], size: 'sm' });

  cancel.addEventListener('click', modal.close);

  send.addEventListener('click', async () => {
    error.hidden = true;
    send.disabled = true;
    try {
      const result = await api.report(occurrence.id, { reason, details: details.value });
      modal.close();
      showToast('Denúncia enviada. Obrigado por ajudar a moderar o mapa.');
      onDone?.(result);
    } catch (err) {
      error.textContent = err.details?.details || err.details?.reason || err.message;
      error.hidden = false;
      send.disabled = false;
    }
  });
}
