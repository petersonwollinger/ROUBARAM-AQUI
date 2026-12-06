import { el } from '../utils/dom.js';

export function showToast(message, { type = 'info', duration = 3500 } = {}) {
  const root = document.getElementById('toast-root');
  const toast = el('div', { class: `toast${type === 'error' ? ' toast--error' : ''}`, role: 'status', text: message });
  root.append(toast);
  setTimeout(() => toast.remove(), duration);
}
