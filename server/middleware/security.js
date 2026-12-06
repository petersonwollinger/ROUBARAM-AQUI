import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

export const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

export const hashIp = (ip) => sha256(`${config.hashSalt}:${ip}`);

export const newEditToken = () => crypto.randomBytes(24).toString('hex');

const limiterOptions = (windowMinutes, max, message) => ({
  windowMs: windowMinutes * 60 * 1000,
  limit: max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: message },
});

export const createLimiter = rateLimit(
  limiterOptions(60, 10, 'Muitos registros em pouco tempo. Tente novamente mais tarde.')
);

export const reportLimiter = rateLimit(
  limiterOptions(60, 20, 'Muitas denúncias em pouco tempo. Tente novamente mais tarde.')
);

export const apiLimiter = rateLimit(
  limiterOptions(1, 240, 'Muitas requisições. Aguarde um instante.')
);

export function isAdmin(req) {
  const provided = req.get('x-admin-token') || '';
  if (!config.adminToken || provided.length !== config.adminToken.length) return false;
  return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(config.adminToken));
}

// Dono do registro = quem guarda o token devolvido na criação (ou admin)
export function canEdit(req, row) {
  if (isAdmin(req)) return true;
  const token = req.get('x-edit-token');
  if (!token || !row.edit_token_hash) return false;
  const a = Buffer.from(sha256(token));
  const b = Buffer.from(row.edit_token_hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
