// Popula o banco com ocorrências de exemplo (apenas para demonstração).
//   npm run db:seed    -> só insere se a tabela estiver vazia
//   npm run db:reset   -> apaga tudo e insere os exemplos de novo
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';
import { runMigrations } from './migrate.js';

// Gerador pseudoaleatório com semente fixa: os exemplos são sempre os mesmos
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2026);
const pick = (list) => list[Math.floor(rand() * list.length)];
const between = (min, max) => min + rand() * (max - min);

const CITIES = [
  { city: 'São Paulo', uf: 'SP', lat: -23.5505, lng: -46.6333, weight: 14 },
  { city: 'Rio de Janeiro', uf: 'RJ', lat: -22.9068, lng: -43.1729, weight: 10 },
  { city: 'Belo Horizonte', uf: 'MG', lat: -19.9167, lng: -43.9345, weight: 6 },
  { city: 'Curitiba', uf: 'PR', lat: -25.4284, lng: -49.2733, weight: 5 },
  { city: 'Salvador', uf: 'BA', lat: -12.9777, lng: -38.5016, weight: 5 },
  { city: 'Recife', uf: 'PE', lat: -8.0476, lng: -34.877, weight: 6 },
  { city: 'Brasília', uf: 'DF', lat: -15.7939, lng: -47.8828, weight: 5 },
  { city: 'Manaus', uf: 'AM', lat: -3.119, lng: -60.0217, weight: 3 },
  { city: 'Fortaleza', uf: 'CE', lat: -3.7319, lng: -38.5267, weight: 4 },
  { city: 'Porto Alegre', uf: 'RS', lat: -30.0346, lng: -51.2177, weight: 4 },
  { city: 'Santos', uf: 'SP', lat: -23.9608, lng: -46.3336, weight: 2 },
];

const VEHICLES = [
  { vehicleType: 'carro', brand: 'Volkswagen', model: 'Nivus' },
  { vehicleType: 'carro', brand: 'Chevrolet', model: 'Onix' },
  { vehicleType: 'carro', brand: 'Fiat', model: 'Argo' },
  { vehicleType: 'carro', brand: 'Hyundai', model: 'HB20' },
  { vehicleType: 'carro', brand: 'Ford', model: 'Ranger' },
  { vehicleType: 'carro', brand: 'Chevrolet', model: 'Montana' },
  { vehicleType: 'moto', brand: 'Honda', model: 'CG 160' },
  { vehicleType: 'moto', brand: 'Yamaha', model: 'Fazer 250' },
  { vehicleType: 'moto', brand: 'Dafra', model: 'Citycom 300' },
  { vehicleType: 'caminhao', brand: 'Volvo', model: 'FH 460' },
];
const COLORS = ['Branco', 'Preto', 'Prata', 'Cinza', 'Vermelho', 'Azul'];

const NOTES = {
  roubo: [
    'Veículo levado por dois homens armados no semáforo.',
    'Roubo ocorrido na saída do estacionamento.',
    'Abordagem em rua pouco movimentada, à noite.',
    'Levaram o veículo e celular. Já registrei o B.O.',
  ],
  assalto: [
    'Assalto à mão armada ao sair do trabalho.',
    'Abordagem de dois homens em uma moto. Levaram celular e carteira.',
    'Assalto a pedestre próximo ao ponto de ônibus.',
    'Assalto no cruzamento, motorista rendido com a janela aberta.',
  ],
  furto: [
    'Furto de moto estacionada na calçada durante a noite.',
    'Carro furtado em estacionamento sem vigilância.',
    'Furto de bicicleta em frente ao prédio.',
  ],
};

const LETTERS = 'ABCDEFGHJKLMNPRSTUVXZ';
const letter = () => LETTERS[Math.floor(rand() * LETTERS.length)];
const digit = () => Math.floor(rand() * 10);
const plate = () => `${letter()}${letter()}${letter()}${digit()}${letter()}${digit()}${digit()}`;

function buildSamples() {
  const pool = CITIES.flatMap((c) => Array(c.weight).fill(c));
  const types = [
    ...Array(36).fill('roubo'),
    ...Array(17).fill('assalto'),
    ...Array(11).fill('furto'),
  ];

  return types.map((type, index) => {
    const place = pick(pool);
    const hasVehicle = type !== 'assalto';
    const vehicle = hasVehicle ? pick(VEHICLES) : null;
    const hoursAgo = between(6, 24 * 120);
    const occurredAt = new Date(Date.now() - hoursAgo * 3600 * 1000);
    // ~1 em cada 6 veículos recuperado
    const recovered = hasVehicle && index % 6 === 0;

    return {
      type,
      lat: place.lat + between(-0.045, 0.045),
      lng: place.lng + between(-0.045, 0.045),
      occurredAt,
      address: null,
      city: place.city,
      uf: place.uf,
      hasVehicle,
      vehicleType: vehicle?.vehicleType ?? null,
      plate: hasVehicle ? plate() : null,
      brand: vehicle?.brand ?? null,
      model: vehicle?.model ?? null,
      color: hasVehicle ? pick(COLORS) : null,
      year: hasVehicle ? 2012 + Math.floor(rand() * 13) : null,
      notes: pick(NOTES[type]),
      authorName: 'Exemplo',
      recovered,
      recoveredAt: recovered ? new Date(occurredAt.getTime() + 48 * 3600 * 1000) : null,
    };
  });
}

export async function seed({ reset = false } = {}) {
  await runMigrations();

  if (reset) {
    await pool.query('TRUNCATE occurrences, reports RESTART IDENTITY CASCADE');
  } else {
    const { rows } = await pool.query('SELECT count(*)::int AS total FROM occurrences');
    if (rows[0].total > 0) {
      console.log(`[seed] a tabela já tem ${rows[0].total} registros; nada foi inserido (use db:reset para recriar).`);
      return;
    }
  }

  const samples = buildSamples();
  for (const s of samples) {
    await pool.query(
      `INSERT INTO occurrences (
         type, lat, lng, occurred_at, address, city, uf,
         has_vehicle, vehicle_type, plate, brand, model, color, year,
         notes, author_name, recovered, recovered_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
      [
        s.type, s.lat, s.lng, s.occurredAt, s.address, s.city, s.uf,
        s.hasVehicle, s.vehicleType, s.plate, s.brand, s.model, s.color, s.year,
        s.notes, s.authorName, s.recovered, s.recoveredAt,
      ]
    );
  }
  console.log(`[seed] ${samples.length} ocorrências de exemplo inseridas.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seed({ reset: process.argv.includes('--reset') })
    .then(() => pool.end())
    .catch((err) => {
      console.error('[seed] falhou:', err.message);
      process.exit(1);
    });
}
