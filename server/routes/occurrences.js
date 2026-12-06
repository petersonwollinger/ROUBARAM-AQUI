import { Router } from 'express';
import { query } from '../db/pool.js';
import { LIST_COLUMNS, DETAIL_COLUMNS, serialize } from '../utils/serialize.js';
import { validateOccurrence } from '../utils/validators.js';
import { canEdit, createLimiter, newEditToken, sha256 } from '../middleware/security.js';

const router = Router();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERIODS = { '24h': '1 day', '7d': '7 days', '30d': '30 days', '90d': '90 days', '365d': '365 days' };

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// Valida o :id antes de tocar no banco
router.param('id', (req, res, next, id) => {
  if (!UUID_RE.test(id)) return res.status(404).json({ error: 'Registro não encontrado.' });
  next();
});

// GET /api/occurrences?type=&city=&uf=&period=&status=&q=
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const where = ['hidden = false'];
    const params = [];
    const add = (sql, value) => {
      params.push(value);
      where.push(sql.replace('?', `$${params.length}`));
    };

    const { type, city, period, status, q } = req.query;

    if (['roubo', 'assalto', 'furto'].includes(type)) add('type = ?', type);

    if (city) {
      // formato "Cidade|UF" (como devolvido por /api/cities)
      const [name, uf] = String(city).split('|');
      add('city = ?', name);
      if (uf) add('uf = ?', uf);
    }

    if (PERIODS[period]) add(`occurred_at >= now() - ?::interval`, PERIODS[period]);

    if (status === 'open') where.push('recovered = false');
    if (status === 'recovered') where.push('recovered = true');

    if (q && String(q).trim()) {
      const like = `%${escapeLike(String(q).trim())}%`;
      params.push(like);
      const p = `$${params.length}`;
      where.push(
        `(city ILIKE ${p} OR plate ILIKE ${p} OR brand ILIKE ${p} OR model ILIKE ${p}
          OR concat_ws(' ', brand, model) ILIKE ${p})`
      );
    }

    const { rows } = await query(
      `SELECT ${LIST_COLUMNS} FROM occurrences
        WHERE ${where.join(' AND ')}
        ORDER BY occurred_at DESC
        LIMIT 2000`,
      params
    );
    res.json(rows.map(serialize));
  })
);

// GET /api/occurrences/stats
router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const { rows } = await query(
      `SELECT
         count(*)::int                                  AS total,
         count(*) FILTER (WHERE NOT recovered)::int     AS open,
         count(*) FILTER (WHERE recovered)::int         AS recovered,
         count(*) FILTER (WHERE type = 'roubo')::int    AS roubo,
         count(*) FILTER (WHERE type = 'assalto')::int  AS assalto,
         count(*) FILTER (WHERE type = 'furto')::int    AS furto
       FROM occurrences WHERE hidden = false`
    );
    res.json(rows[0]);
  })
);

// GET /api/occurrences/cities
router.get(
  '/cities',
  asyncHandler(async (_req, res) => {
    const { rows } = await query(
      `SELECT city, uf, count(*)::int AS total
         FROM occurrences WHERE hidden = false
        GROUP BY city, uf
        ORDER BY city, uf`
    );
    res.json(rows.map((r) => ({ city: r.city, uf: r.uf, total: r.total, value: `${r.city}|${r.uf}` })));
  })
);

// GET /api/occurrences/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT ${DETAIL_COLUMNS} FROM occurrences WHERE id = $1 AND hidden = false`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Registro não encontrado.' });
    res.json(serialize(rows[0]));
  })
);

// GET /api/occurrences/:id/photo
router.get(
  '/:id/photo',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      'SELECT photo, photo_mime FROM occurrences WHERE id = $1 AND hidden = false AND photo IS NOT NULL',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).end();
    res.set('Content-Type', rows[0].photo_mime);
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(rows[0].photo);
  })
);

// POST /api/occurrences
router.post(
  '/',
  createLimiter,
  asyncHandler(async (req, res) => {
    const { value: v, errors, ok } = validateOccurrence(req.body);
    if (!ok) return res.status(400).json({ error: 'Dados inválidos.', details: errors });

    const token = newEditToken();
    const { rows } = await query(
      `INSERT INTO occurrences (
         type, lat, lng, occurred_at, address, city, uf,
         has_vehicle, vehicle_type, plate, brand, model, color, year,
         photo, photo_mime, notes, victim_name, contact, author_name, edit_token_hash
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
       RETURNING ${DETAIL_COLUMNS}`,
      [
        v.type, v.lat, v.lng, v.occurredAt, v.address, v.city, v.uf,
        v.hasVehicle, v.vehicleType, v.plate, v.brand, v.model, v.color, v.year,
        v.photo, v.photoMime, v.notes, v.victimName, v.contact, v.authorName, sha256(token),
      ]
    );
    res.status(201).json({ occurrence: serialize(rows[0]), editToken: token });
  })
);

async function loadOwned(req, res) {
  const { rows } = await query(
    'SELECT id, edit_token_hash FROM occurrences WHERE id = $1 AND hidden = false',
    [req.params.id]
  );
  const row = rows[0];
  if (!row) {
    res.status(404).json({ error: 'Registro não encontrado.' });
    return null;
  }
  if (!canEdit(req, row)) {
    res.status(403).json({ error: 'Só quem criou o registro pode alterá-lo.' });
    return null;
  }
  return row;
}

// PATCH /api/occurrences/:id/recovered  { recovered: true|false }
router.patch(
  '/:id/recovered',
  asyncHandler(async (req, res) => {
    const row = await loadOwned(req, res);
    if (!row) return;
    const recovered = Boolean(req.body?.recovered);
    const { rows } = await query(
      `UPDATE occurrences
          SET recovered = $2, recovered_at = CASE WHEN $2 THEN now() ELSE NULL END
        WHERE id = $1
        RETURNING ${DETAIL_COLUMNS}`,
      [row.id, recovered]
    );
    res.json(serialize(rows[0]));
  })
);

// DELETE /api/occurrences/:id
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const row = await loadOwned(req, res);
    if (!row) return;
    await query('DELETE FROM occurrences WHERE id = $1', [row.id]);
    res.status(204).end();
  })
);

export default router;
