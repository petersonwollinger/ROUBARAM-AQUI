export const TYPES = ['roubo', 'assalto', 'furto'];
export const VEHICLE_TYPES = ['carro', 'moto', 'caminhao', 'bicicleta', 'outro'];
export const REPORT_REASONS = [
  'falso',
  'dados_incorretos',
  'localizacao_errada',
  'duplicado',
  'ofensivo',
  'spam',
  'outro',
];

const PLATE_RE = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/; // antiga (ABC1234) e Mercosul (ABC1D23)
const PHOTO_RE = /^data:(image\/(?:jpeg|png|webp));base64,/;
export const MAX_PHOTO_BYTES = 1_500_000;

const clean = (v, max) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim().replace(/\s+/g, ' ');
  return s ? s.slice(0, max) : null;
};

const cleanMultiline = (v, max) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s ? s.slice(0, max) : null;
};

export function validateOccurrence(body = {}) {
  const errors = {};
  const value = {};

  value.type = String(body.type || '').toLowerCase();
  if (!TYPES.includes(value.type)) errors.type = 'Tipo de ocorrência inválido.';

  value.lat = Number(body.lat);
  value.lng = Number(body.lng);
  if (!Number.isFinite(value.lat) || !Number.isFinite(value.lng)) {
    errors.location = 'Marque o local da ocorrência no mapa.';
  } else if (value.lat < -34 || value.lat > 6 || value.lng < -75 || value.lng > -32) {
    errors.location = 'O ponto precisa estar dentro do Brasil.';
  }

  const date = new Date(body.occurredAt);
  const now = Date.now();
  if (Number.isNaN(date.getTime())) {
    errors.occurredAt = 'Informe a data e a hora.';
  } else if (date.getTime() > now + 5 * 60 * 1000) {
    errors.occurredAt = 'A data não pode estar no futuro.';
  } else if (date.getTime() < now - 5 * 365 * 24 * 3600 * 1000) {
    errors.occurredAt = 'A data é antiga demais (máximo 5 anos).';
  } else {
    value.occurredAt = date.toISOString();
  }

  value.address = clean(body.address, 300);
  value.city = clean(body.city, 80);
  if (!value.city) errors.city = 'Informe a cidade.';

  value.uf = clean(body.uf, 2)?.toUpperCase() ?? null;
  if (!value.uf || !/^[A-Z]{2}$/.test(value.uf)) errors.uf = 'Informe a UF (2 letras).';

  const wantsVehicle = Boolean(body.hasVehicle) && value.type !== 'assalto';
  value.hasVehicle = wantsVehicle;
  value.vehicleType = value.plate = value.brand = value.model = value.color = null;
  value.year = null;

  if (wantsVehicle) {
    const vt = String(body.vehicleType || '').toLowerCase();
    value.vehicleType = VEHICLE_TYPES.includes(vt) ? vt : 'carro';

    const plate = clean(body.plate, 10)?.toUpperCase().replace(/[^A-Z0-9]/g, '') ?? null;
    if (plate && !PLATE_RE.test(plate)) errors.plate = 'Placa inválida (ex.: ABC1D23).';
    value.plate = plate;

    value.brand = clean(body.brand, 40);
    value.model = clean(body.model, 60);
    value.color = clean(body.color, 30);

    if (body.year !== undefined && body.year !== null && body.year !== '') {
      const year = Number(body.year);
      const max = new Date().getFullYear() + 1;
      if (!Number.isInteger(year) || year < 1950 || year > max) errors.year = 'Ano inválido.';
      else value.year = year;
    }
  }

  value.notes = cleanMultiline(body.notes, 1000);
  value.victimName = clean(body.victimName, 80);
  value.contact = clean(body.contact, 40);
  value.authorName = clean(body.authorName, 60);

  value.photo = null;
  value.photoMime = null;
  if (body.photo) {
    const match = PHOTO_RE.exec(String(body.photo).slice(0, 40));
    if (!match) {
      errors.photo = 'Formato de foto inválido (use JPG, PNG ou WebP).';
    } else {
      const buffer = Buffer.from(String(body.photo).slice(match[0].length), 'base64');
      if (buffer.length === 0 || buffer.length > MAX_PHOTO_BYTES) {
        errors.photo = 'A foto deve ter até 1,5 MB.';
      } else {
        value.photo = buffer;
        value.photoMime = match[1];
      }
    }
  }

  return { value, errors, ok: Object.keys(errors).length === 0 };
}

export function validateReport(body = {}) {
  const errors = {};
  const reason = String(body.reason || '');
  if (!REPORT_REASONS.includes(reason)) errors.reason = 'Escolha o motivo da denúncia.';
  const details = cleanMultiline(body.details, 500);
  if (reason === 'outro' && !details) errors.details = 'Descreva o problema encontrado.';
  return { value: { reason, details }, errors, ok: Object.keys(errors).length === 0 };
}
