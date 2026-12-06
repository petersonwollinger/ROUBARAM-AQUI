// Colunas retornadas nas consultas (a foto em si é servida por rota própria)
export const LIST_COLUMNS = `
  id, type, lat, lng, occurred_at, address, city, uf,
  has_vehicle, vehicle_type, plate, brand, model, color, year,
  notes, author_name, recovered, recovered_at, created_at,
  (photo IS NOT NULL) AS has_photo`;

export const DETAIL_COLUMNS = `${LIST_COLUMNS}, victim_name, contact`;

export function serialize(row) {
  const out = {
    id: row.id,
    type: row.type,
    lat: row.lat,
    lng: row.lng,
    occurredAt: row.occurred_at,
    address: row.address,
    city: row.city,
    uf: row.uf,
    hasVehicle: row.has_vehicle,
    vehicleType: row.vehicle_type,
    plate: row.plate,
    brand: row.brand,
    model: row.model,
    color: row.color,
    year: row.year,
    notes: row.notes,
    authorName: row.author_name,
    recovered: row.recovered,
    recoveredAt: row.recovered_at,
    createdAt: row.created_at,
    photoUrl: row.has_photo ? `/api/occurrences/${row.id}/photo` : null,
  };
  if ('contact' in row) {
    out.contact = row.contact;
    out.victimName = row.victim_name;
  }
  return out;
}
