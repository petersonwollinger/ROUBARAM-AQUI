// Camada de acesso à API REST do servidor.

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details || {};
  }
}

async function request(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const init = { method, signal, headers: { ...headers } };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Sem conexão com o servidor.', 0);
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error || 'Erro inesperado.', response.status, data.details);
  }
  return data;
}

function toQuery(filters) {
  const params = new URLSearchParams();
  if (filters.type && filters.type !== 'all') params.set('type', filters.type);
  if (filters.city) params.set('city', filters.city);
  if (filters.period) params.set('period', filters.period);
  if (filters.status) params.set('status', filters.status);
  if (filters.q && filters.q.trim()) params.set('q', filters.q.trim());
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  listOccurrences: (filters, signal) => request(`/occurrences${toQuery(filters)}`, { signal }),
  getOccurrence: (id) => request(`/occurrences/${id}`),
  getStats: () => request('/occurrences/stats'),
  getCities: () => request('/occurrences/cities'),
  createOccurrence: (payload) => request('/occurrences', { method: 'POST', body: payload }),
  setRecovered: (id, token, recovered) =>
    request(`/occurrences/${id}/recovered`, {
      method: 'PATCH',
      body: { recovered },
      headers: { 'X-Edit-Token': token },
    }),
  deleteOccurrence: (id, token) =>
    request(`/occurrences/${id}`, { method: 'DELETE', headers: { 'X-Edit-Token': token } }),
  report: (id, payload) => request(`/occurrences/${id}/reports`, { method: 'POST', body: payload }),
};
