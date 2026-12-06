// Geocodificação via Nominatim (OpenStreetMap) e localização do navegador.
// Uso leve e sob demanda, conforme a política de uso do Nominatim.

const NOMINATIM = 'https://nominatim.openstreetmap.org';

function parseUf(address) {
  const iso = address?.['ISO3166-2-lvl4'] || '';
  return iso.startsWith('BR-') ? iso.slice(3) : '';
}

function parseCity(address) {
  return (
    address?.city ||
    address?.town ||
    address?.village ||
    address?.municipality ||
    address?.county ||
    ''
  );
}

export async function reverseGeocode(lat, lng) {
  const url =
    `${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&accept-language=pt-BR` +
    `&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Falha ao consultar o endereço.');
  const data = await res.json();
  return {
    address: data.display_name || '',
    city: parseCity(data.address),
    uf: parseUf(data.address),
  };
}

export async function searchAddress(text) {
  const url =
    `${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=1&countrycodes=br&accept-language=pt-BR` +
    `&q=${encodeURIComponent(text)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Falha ao buscar o endereço.');
  const [hit] = await res.json();
  if (!hit) return null;
  return {
    lat: Number(hit.lat),
    lng: Number(hit.lon),
    address: hit.display_name || '',
    city: parseCity(hit.address),
    uf: parseUf(hit.address),
  };
}

export function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Seu navegador não suporta localização.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => reject(new Error('Não foi possível obter sua localização. Verifique a permissão do navegador.')),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}
