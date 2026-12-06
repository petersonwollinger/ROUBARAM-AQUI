import { el, svg } from '../utils/dom.js';

const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/**
 * Abre um modal acessível.
 * @param {{title:string, body:Node, footer?:Node, size?:'sm'|'lg'|'lightbox', onClose?:Function}} options
 */
export function openModal({ title, body, footer, size = 'lg', onClose }) {
  const root = document.getElementById('modal-root');
  const previouslyFocused = document.activeElement;
  const titleId = `modal-title-${Date.now()}`;

  const closeBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Fechar' }, svg(CLOSE_ICON));

  const dialog = el(
    'div',
    {
      class: `modal${size === 'sm' ? ' modal--sm' : ''}${size === 'lightbox' ? ' modal--lightbox' : ''}`,
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': size === 'lightbox' ? null : titleId,
      'aria-label': size === 'lightbox' ? title : null,
    },
    size === 'lightbox'
      ? null
      : el('div', { class: 'modal__head' }, el('h2', { id: titleId, text: title }), closeBtn),
    el('div', { class: size === 'lightbox' ? '' : 'modal__body' }, body),
    footer ? el('div', { class: 'modal__foot' }, footer) : null
  );

  const backdrop = el('div', { class: 'modal-backdrop' }, dialog);
  root.append(backdrop);

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
    previouslyFocused?.focus?.();
    onClose?.();
  }

  function onKey(event) {
    if (event.key === 'Escape') close();
  }

  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop) close();
  });
  document.addEventListener('keydown', onKey);

  // Foco inicial no primeiro campo (ou no botão de fechar)
  setTimeout(() => {
    const first = dialog.querySelector('input:not([type=hidden]), textarea, select, button');
    (first || closeBtn).focus({ preventScroll: true });
  }, 0);

  return { close, dialog };
}
