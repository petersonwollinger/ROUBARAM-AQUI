
import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { config } from './config.js';
import { pool } from './db/pool.js';
import { runMigrations } from './db/migrate.js';
import { apiLimiter } from './middleware/security.js';
import occurrencesRouter from './routes/occurrences.js';
import reportsRouter from './routes/reports.js';
import adminRouter from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const app = express();

// Configuração do proxy do Render
app.set('trust proxy', 1);

// Segurança
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: [
          "'self'",
          'data:',
          'blob:',
          'https://*.basemaps.cartocdn.com',
          'https://*.tile.openstreetmap.org',
          'https://tile.openstreetmap.org',
        ],
        connectSrc: [
          "'self'",
          'https://nominatim.openstreetmap.org',
        ],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
        upgradeInsecureRequests: config.isProd ? [] : null,
      },
    },
  })
);

app.use(express.json({ limit: '3mb' }));

// ---- API -------------------------------------------------------------

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'database_unavailable' });
  }
});

app.use('/api', apiLimiter);

app.use('/api/occurrences/:id/reports', reportsRouter);
app.use('/api/occurrences', occurrencesRouter);
app.use('/api/admin', adminRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Rota não encontrada.' });
});

// ---- Arquivos estáticos ---------------------------------------------

// Leaflet
app.use(
  '/vendor/leaflet',
  express.static(path.join(rootDir, 'node_modules/leaflet/dist'))
);

app.use(
  '/vendor/leaflet.heat',
  express.static(path.join(rootDir, 'node_modules/leaflet.heat/dist'))
);

// Arquivos da pasta public
app.use(express.static(path.join(rootDir, 'public')));

// Página inicial localizada na raiz do projeto
app.get('/', (_req, res) => {
  res.sendFile(path.join(rootDir, 'index.html'));
});

// ---- Erros -----------------------------------------------------------

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Envio grande demais. Use uma foto menor.',
    });
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({
      error: 'JSON inválido.',
    });
  }

  console.error('[erro]', err);

  res.status(500).json({
    error: 'Erro interno do servidor.',
  });
});

// ---- Inicialização ---------------------------------------------------

async function start() {
  try {
    await runMigrations();
  } catch (err) {
    console.error(
      '\n[db] Não foi possível conectar/preparar o banco:',
      err.message
    );

    process.exit(1);
  }

  const PORT = process.env.PORT || 3000;

  app.listen(PORT, '0.0.0.0', () => {
    console.log('Servidor rodando na porta ' + PORT);
  });
}

start();
