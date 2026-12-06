import { TYPES } from '../config.js';

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86400;

export function relativeTime(iso) {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < MINUTE) return 'agora há pouco';
  if (seconds < HOUR) return `há ${Math.floor(seconds / MINUTE)} min`;
  if (seconds < DAY) return `há ${Math.floor(seconds / HOUR)} h`;
  if (seconds < 30 * DAY) {
    const d = Math.floor(seconds / DAY);
    return `há ${d} ${d === 1 ? 'dia' : 'dias'}`;
  }
  if (seconds < 365 * DAY) {
    const m = Math.floor(seconds / (30 * DAY));
    return `há ${m} ${m === 1 ? 'mês' : 'meses'}`;
  }
  const y = Math.floor(seconds / (365 * DAY));
  return `há ${y} ${y === 1 ? 'ano' : 'anos'}`;
}

export function formatDateTime(iso) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

// Valor para <input type="datetime-local"> no fuso do usuário
export function toDatetimeLocal(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function vehicleName(o) {
  return [o.brand, o.model].filter(Boolean).join(' ');
}

// "Roubo - Volkswagen Gol" / "Assalto"
export function listTitle(o) {
  const name = o.hasVehicle ? vehicleName(o) : '';
  return name ? `${TYPES[o.type].label} - ${name}` : TYPES[o.type].label;
}

// Título curto usado nos detalhes e no popup
export function headline(o) {
  const name = o.hasVehicle ? vehicleName(o) : '';
  return name || TYPES[o.type].formLabel;
}

export function placeLabel(o) {
  return `${o.city}/${o.uf}`;
}
