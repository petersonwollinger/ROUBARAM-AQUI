// Constantes compartilhadas pelo front-end.

export const TYPES = {
  roubo: { label: 'Roubo', formLabel: 'Roubo de veículo', color: '#f43f5e' },
  assalto: { label: 'Assalto', formLabel: 'Assalto / Abordagem', color: '#f97316' },
  furto: { label: 'Furto', formLabel: 'Furto', color: '#eab308' },
};

export const VEHICLE_TYPES = [
  ['carro', 'Carro'],
  ['moto', 'Moto'],
  ['caminhao', 'Caminhão'],
  ['bicicleta', 'Bicicleta'],
  ['outro', 'Outro'],
];

export const VEHICLE_LABELS = Object.fromEntries(VEHICLE_TYPES);

export const REPORT_REASONS = [
  ['falso', 'Registro falso', 'A ocorrência parece inventada ou não aconteceu.'],
  ['dados_incorretos', 'Dados incorretos', 'Placa, veículo, data ou descrição estão errados.'],
  ['localizacao_errada', 'Localização errada', 'O ponto no mapa não corresponde ao local informado.'],
  ['duplicado', 'Registro duplicado', 'A mesma ocorrência já foi publicada no mapa.'],
  ['ofensivo', 'Conteúdo ofensivo', 'Há xingamentos, acusações ou conteúdo inadequado.'],
  ['spam', 'Spam ou propaganda', 'O registro é usado para divulgar algo ou gerar confusão.'],
  ['outro', 'Outro motivo', 'Descreva abaixo o problema encontrado.'],
];

// Enquadramento inicial: Brasil inteiro
export const BRAZIL_BOUNDS = [
  [-33.8, -73.9],
  [5.3, -34.8],
];

export const TILES = {
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    options: {
      subdomains: 'abcd',
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    },
  },
  light: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
  },
};

export const HEAT_GRADIENT = {
  0.2: '#2563eb',
  0.4: '#22c55e',
  0.6: '#facc15',
  0.8: '#f97316',
  1.0: '#dc2626',
};

export const LIST_RENDER_LIMIT = 300;
