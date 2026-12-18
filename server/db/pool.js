import pg from 'pg';
import { config } from '../config.js';

// DATE/TIMESTAMP chegam como string ISO; mantemos o padrão do driver para timestamptz.
export const pool = new pg.Pool({
    connectionString: config.databaseUrl,
    ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined,
    max: 10,
});

pool.on('error', (err) => {
    console.error('[db] erro inesperado no pool:', err.message);
});

export const query = (text, params) => pool.query(text, params);
