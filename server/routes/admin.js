import { Router } from 'express';
import { query } from '../db/pool.js';
import { isAdmin } from '../middleware/security.js';

const router = Router();

// Rotas de moderação: exigem o header X-Admin-Token (variável ADMIN_TOKEN)
router.use((req, res, next) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Não autorizado.' });
  next();
});

// GET /api/admin/reported  -> registros com denúncias, mais denunciados primeiro
router.get('/reported', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT o.id, o.type, o.city, o.uf, o.plate, o.model, o.notes, o.hidden,
              count(r.id)::int AS reports,
              array_agg(DISTINCT r.reason) AS reasons
         FROM occurrences o
         JOIN reports r ON r.occurrence_id = o.id
        GROUP BY o.id
        ORDER BY reports DESC, o.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/occurrences/:id/restore  -> volta a exibir e limpa as denúncias
router.post('/occurrences/:id/restore', async (req, res, next) => {
  try {
    await query('DELETE FROM reports WHERE occurrence_id = $1', [req.params.id]);
    const { rowCount } = await query('UPDATE occurrences SET hidden = false WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Registro não encontrado.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
