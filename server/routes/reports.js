import { Router } from 'express';
import { pool, query } from '../db/pool.js';
import { config } from '../config.js';
import { validateReport } from '../utils/validators.js';
import { hashIp, reportLimiter } from '../middleware/security.js';

const router = Router({ mergeParams: true });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/occurrences/:id/reports  { reason, details }
router.post('/', reportLimiter, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!UUID_RE.test(id)) return res.status(404).json({ error: 'Registro não encontrado.' });

    const { value, errors, ok } = validateReport(req.body);
    if (!ok) return res.status(400).json({ error: 'Dados inválidos.', details: errors });

    const exists = await query('SELECT 1 FROM occurrences WHERE id = $1 AND hidden = false', [id]);
    if (exists.rowCount === 0) return res.status(404).json({ error: 'Registro não encontrado.' });

    const inserted = await query(
      `INSERT INTO reports (occurrence_id, reason, details, reporter_hash)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (occurrence_id, reporter_hash) DO NOTHING`,
      [id, value.reason, value.details, hashIp(req.ip)]
    );
    if (inserted.rowCount === 0) {
      return res.status(409).json({ error: 'Você já denunciou este registro.' });
    }

    // Denúncias de pessoas diferentes passam do limite -> esconde até moderação
    const { rows } = await pool.query(
      `UPDATE occurrences SET hidden = true
        WHERE id = $1
          AND (SELECT count(*) FROM reports WHERE occurrence_id = $1) >= $2
        RETURNING id`,
      [id, config.reportHideThreshold]
    );

    res.status(201).json({ ok: true, hidden: rows.length > 0 });
  } catch (err) {
    next(err);
  }
});

export default router;
