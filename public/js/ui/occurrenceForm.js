// Modal "Registrar ocorrência": tipo, local no mapa, data, veículo, foto e contato.
import { api, ApiError } from '../api.js';
import { TILES, TYPES, VEHICLE_TYPES } from '../config.js';
import { reverseGeocode, searchAddress, getCurrentPosition } from '../services/geocoding.js';
import { fileToCompressedDataUrl } from '../services/image.js';
import { saveEditToken } from '../storage.js';
import { el } from '../utils/dom.js';
import { toDatetimeLocal } from '../utils/format.js';
import { openModal } from './modal.js';
import { showToast } from './toast.js';

const PLATE_RE = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

export function openOccurrenceForm({ view, theme, onCreated }) {
  const L = window.L;
  const draft = { type: 'roubo', lat: null, lng: null, photo: null };
  const touched = { address: false, city: false, uf: false }; // campos editados à mão
  const errorEls = {};
  let geocodeToken = 0;

  // ---------- helpers de campo ----------
  const errorSlot = (key) => (errorEls[key] = el('span', { class: 'field__error', hidden: true }));

  const field = (label, control, errorKey) =>
    el('label', { class: 'field' }, el('span', { class: 'field__label', text: label }), control, errorKey ? errorSlot(errorKey) : null);

  const input = (attrs = {}) => el('input', { class: 'input', ...attrs });

  function setError(key, message) {
    const slot = errorEls[key];
    if (!slot) return;
    slot.textContent = message || '';
    slot.hidden = !message;
    // Só destaca o campo quando o erro pertence a um <label> (campo + mensagem)
    if (slot.parentElement?.tagName === 'LABEL') {
      slot.parentElement.querySelector('.input, .select')?.classList.toggle('is-invalid', Boolean(message));
    }
  }

  const clearErrors = () => Object.keys(errorEls).forEach((key) => setError(key, ''));

  // ---------- 1. Tipo ----------
  const typeChips = el(
    'div',
    { class: 'chips', role: 'group', 'aria-label': 'O que aconteceu?' },
    ...Object.entries(TYPES).map(([key, meta]) =>
      el('button', { type: 'button', class: `chip${key === draft.type ? ' is-active' : ''}`, dataset: { type: key }, text: meta.formLabel })
    )
  );

  // ---------- 2. Local ----------
  const mapBox = el('div', { class: 'form-map' });
  const mapHint = el('p', { class: 'form-hint', text: 'Clique no mapa para marcar o ponto exato.' });

  const addressSearchInput = input({ type: 'search', placeholder: 'Rua, bairro ou cidade…', 'aria-label': 'Buscar endereço' });
  const addressSearchBtn = el('button', { class: 'btn', type: 'button', text: 'Buscar' });
  const addressSearchRow = el('div', { class: 'address-search', hidden: true }, addressSearchInput, addressSearchBtn);

  const geoBtn = el('button', { class: 'btn', type: 'button', text: 'Usar minha localização' });
  const searchToggleBtn = el('button', { class: 'btn', type: 'button', text: 'Buscar endereço' });

  // ---------- 3. Quando e onde ----------
  const dateInput = input({ type: 'datetime-local', value: toDatetimeLocal(), max: toDatetimeLocal() });
  const addressInput = input({ type: 'text', maxlength: '300', placeholder: 'Rua, número, bairro…' });
  const cityInput = input({ type: 'text', maxlength: '80', placeholder: 'Cidade' });
  const ufInput = input({ type: 'text', maxlength: '2', placeholder: 'UF', autocapitalize: 'characters' });

  addressInput.addEventListener('input', () => (touched.address = true));
  cityInput.addEventListener('input', () => (touched.city = true));
  ufInput.addEventListener('input', () => {
    touched.uf = true;
    ufInput.value = ufInput.value.toUpperCase().replace(/[^A-Z]/g, '');
  });

  // ---------- 4. Veículo ----------
  const hasVehicle = el('input', { type: 'checkbox', checked: true });
  const vehicleType = el('select', { class: 'select' }, ...VEHICLE_TYPES.map(([value, label]) => el('option', { value, text: label })));
  const plateInput = input({ type: 'text', maxlength: '7', placeholder: 'ABC1D23', autocapitalize: 'characters' });
  const brandInput = input({ type: 'text', maxlength: '40', placeholder: 'Ex.: Volkswagen' });
  const modelInput = input({ type: 'text', maxlength: '60', placeholder: 'Ex.: Gol' });
  const colorInput = input({ type: 'text', maxlength: '30', placeholder: 'Ex.: Branco' });
  const yearInput = input({ type: 'number', min: '1950', max: String(new Date().getFullYear() + 1), placeholder: 'Ex.: 2019', inputmode: 'numeric' });

  plateInput.addEventListener('input', () => {
    plateInput.value = plateInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  });

  const vehicleFields = el(
    'div',
    { class: 'form-grid' },
    field('Tipo', vehicleType),
    field('Placa', plateInput, 'plate'),
    field('Marca', brandInput),
    field('Modelo', modelInput),
    field('Cor', colorInput),
    field('Ano', yearInput, 'year')
  );

  const vehicleSet = el(
    'fieldset',
    { class: 'fieldset' },
    el('legend', { text: 'Veículo' }),
    el('label', { class: 'checkbox' }, hasVehicle, 'Houve veículo envolvido (roubo/furto)'),
    vehicleFields
  );

  // ---------- 5. Foto ----------
  const photoFile = el('input', { type: 'file', accept: 'image/*', class: 'input' });
  const photoPreview = el('div', { class: 'photo-preview', hidden: true });
  const photoSet = el(
    'fieldset',
    { class: 'fieldset' },
    el('legend', { text: 'Foto do veículo' }),
    el('p', { class: 'form-hint', text: 'Anexe uma foto do veículo (opcional). Ela aparece nos detalhes e no informativo compartilhável.' }),
    photoFile,
    photoPreview,
    errorSlot('photo')
  );

  function showPhoto(dataUrl) {
    draft.photo = dataUrl;
    photoPreview.replaceChildren(
      el('img', { src: dataUrl, alt: 'Pré-visualização da foto' }),
      el('button', {
        class: 'btn',
        type: 'button',
        text: 'Remover foto',
        onClick: () => {
          draft.photo = null;
          photoFile.value = '';
          photoPreview.hidden = true;
          photoFile.hidden = false;
        },
      })
    );
    photoPreview.hidden = false;
    photoFile.hidden = true;
  }

  photoFile.addEventListener('change', async () => {
    const [file] = photoFile.files;
    if (!file) return;
    setError('photo', '');
    try {
      showPhoto(await fileToCompressedDataUrl(file));
    } catch (err) {
      photoFile.value = '';
      setError('photo', err.message);
    }
  });

  // ---------- 6. Detalhes e contato ----------
  const notes = el('textarea', { class: 'textarea', maxlength: '1000', placeholder: 'Conte o que aconteceu (opcional)…' });
  const victimInput = input({ type: 'text', maxlength: '80' });
  const contactInput = input({ type: 'tel', maxlength: '40', placeholder: 'Telefone ou WhatsApp' });
  const authorInput = input({ type: 'text', maxlength: '60' });

  // ---------- Montagem ----------
  const body = el(
    'form',
    { class: 'stack', novalidate: true, onSubmit: (event) => event.preventDefault() },
    el('fieldset', { class: 'fieldset' }, el('legend', { text: 'O que aconteceu?' }), typeChips),
    el(
      'fieldset',
      { class: 'fieldset' },
      el('legend', { text: 'Local da ocorrência' }),
      mapBox,
      mapHint,
      errorSlot('location'),
      el('div', { class: 'form-map-actions' }, geoBtn, searchToggleBtn),
      addressSearchRow
    ),
    el(
      'fieldset',
      { class: 'fieldset' },
      el('legend', { text: 'Quando e onde' }),
      field('Data e hora *', dateInput, 'occurredAt'),
      field('Endereço / referência', addressInput),
      el(
        'div',
        { class: 'form-grid form-grid--city' },
        field('Cidade *', cityInput, 'city'),
        field('UF *', ufInput, 'uf')
      )
    ),
    vehicleSet,
    photoSet,
    el(
      'fieldset',
      { class: 'fieldset' },
      el('legend', { text: 'Detalhes e contato' }),
      field('Observações', notes),
      el('div', { class: 'form-grid' }, field('Vítima', victimInput), field('Contato', contactInput)),
      field('Seu nome ou apelido', authorInput),
      el('p', { class: 'form-hint', text: 'Atenção: vítima e contato ficam visíveis para todos que abrirem o registro. Preencha só o que se sentir à vontade para divulgar.' })
    ),
    el('p', { class: 'form-note', text: 'Registre apenas informações verdadeiras. Registros com denúncias são ocultados até a moderação.' })
  );

  const cancelBtn = el('button', { class: 'btn', type: 'button', text: 'Cancelar' });
  const publishBtn = el('button', { class: 'btn btn--primary', type: 'button', text: 'Publicar ocorrência' });

  let formMap = null;
  const modal = openModal({
    title: 'Registrar ocorrência',
    body,
    footer: [cancelBtn, publishBtn],
    onClose: () => formMap?.remove(),
  });

  // ---------- Mini-mapa (depois de o modal estar no DOM) ----------
  const tiles = TILES[theme] || TILES.dark;
  formMap = L.map(mapBox, { zoomControl: true }).setView(view.center, Math.max(view.zoom, 5));
  L.tileLayer(tiles.url, {
    ...tiles.options,
    referrerPolicy: 'strict-origin-when-cross-origin'
  }).addTo(formMap);
  setTimeout(() => formMap.invalidateSize(), 80);

  let pin = null;
  const pinStyle = () => ({ radius: 9, color: '#ffffff', weight: 3, fillColor: TYPES[draft.type].color, fillOpacity: 1 });

  function fillAddress(geo, { force = false } = {}) {
    if (geo.address && (force || !touched.address)) addressInput.value = geo.address;
    if (geo.city && (force || !touched.city)) cityInput.value = geo.city;
    if (geo.uf && (force || !touched.uf)) ufInput.value = geo.uf;
  }

  async function setPoint(lat, lng, { reverse = true } = {}) {
    draft.lat = lat;
    draft.lng = lng;
    setError('location', '');
    if (pin) pin.setLatLng([lat, lng]);
    else pin = L.circleMarker([lat, lng], pinStyle()).addTo(formMap);
    mapHint.textContent = `Ponto marcado: ${lat.toFixed(5)}, ${lng.toFixed(5)}. Clique de novo para ajustar.`;

    if (!reverse) return;
    const mine = ++geocodeToken;
    try {
      const geo = await reverseGeocode(lat, lng);
      if (mine === geocodeToken) fillAddress(geo);
    } catch {
      /* sem internet/limite do serviço: o usuário preenche à mão */
    }
  }

  formMap.on('click', (event) => setPoint(event.latlng.lat, event.latlng.lng));

  geoBtn.addEventListener('click', async () => {
    geoBtn.disabled = true;
    try {
      const { lat, lng } = await getCurrentPosition();
      formMap.setView([lat, lng], 16);
      await setPoint(lat, lng);
    } catch (err) {
      showToast(err.message, { type: 'error' });
    } finally {
      geoBtn.disabled = false;
    }
  });

  searchToggleBtn.addEventListener('click', () => {
    addressSearchRow.hidden = !addressSearchRow.hidden;
    if (!addressSearchRow.hidden) addressSearchInput.focus();
  });

  async function runAddressSearch() {
    const text = addressSearchInput.value.trim();
    if (!text) return;
    addressSearchBtn.disabled = true;
    try {
      const hit = await searchAddress(text);
      if (!hit) {
        showToast('Endereço não encontrado. Tente ser mais específico.', { type: 'error' });
        return;
      }
      formMap.setView([hit.lat, hit.lng], 16);
      await setPoint(hit.lat, hit.lng, { reverse: false });
      fillAddress(hit, { force: true });
    } catch (err) {
      showToast(err.message, { type: 'error' });
    } finally {
      addressSearchBtn.disabled = false;
    }
  }
  addressSearchBtn.addEventListener('click', runAddressSearch);
  addressSearchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      runAddressSearch();
    }
  });

  // ---------- Regras de exibição ----------
  function syncVehicle() {
    const allowed = draft.type !== 'assalto';
    vehicleSet.hidden = !allowed;
    photoSet.hidden = !(allowed && hasVehicle.checked);
    vehicleFields.hidden = !hasVehicle.checked;
  }

  typeChips.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-type]');
    if (!chip) return;
    draft.type = chip.dataset.type;
    for (const c of typeChips.querySelectorAll('[data-type]')) c.classList.toggle('is-active', c === chip);
    pin?.setStyle(pinStyle());
    syncVehicle();
  });
  hasVehicle.addEventListener('change', syncVehicle);
  syncVehicle();

  // ---------- Envio ----------
  const withVehicle = () => draft.type !== 'assalto' && hasVehicle.checked;

  function validate() {
    const errors = {};
    if (draft.lat === null) errors.location = 'Marque o local da ocorrência no mapa.';
    if (!dateInput.value) errors.occurredAt = 'Informe a data e a hora.';
    else if (new Date(dateInput.value).getTime() > Date.now() + 5 * 60 * 1000) errors.occurredAt = 'A data não pode estar no futuro.';
    if (!cityInput.value.trim()) errors.city = 'Informe a cidade.';
    if (!/^[A-Za-z]{2}$/.test(ufInput.value.trim())) errors.uf = 'UF com 2 letras.';
    if (withVehicle() && plateInput.value && !PLATE_RE.test(plateInput.value)) errors.plate = 'Placa inválida (ex.: ABC1D23).';
    return errors;
  }

  function showErrors(errors) {
    for (const [key, message] of Object.entries(errors)) setError(key, message);
    const first = Object.keys(errors).find((key) => errorEls[key]);
    if (first) errorEls[first].scrollIntoView({ block: 'center', behavior: 'smooth' });
    else showToast(Object.values(errors)[0], { type: 'error' }); // erro sem campo próprio
  }

  async function submit() {
    clearErrors();
    const errors = validate();
    if (Object.keys(errors).length) {
      showErrors(errors);
      return;
    }

    const vehicle = withVehicle();
    const payload = {
      type: draft.type,
      lat: draft.lat,
      lng: draft.lng,
      occurredAt: new Date(dateInput.value).toISOString(),
      address: addressInput.value,
      city: cityInput.value,
      uf: ufInput.value,
      hasVehicle: vehicle,
      vehicleType: vehicle ? vehicleType.value : null,
      plate: vehicle ? plateInput.value : null,
      brand: vehicle ? brandInput.value : null,
      model: vehicle ? modelInput.value : null,
      color: vehicle ? colorInput.value : null,
      year: vehicle && yearInput.value ? Number(yearInput.value) : null,
      photo: vehicle ? draft.photo : null,
      notes: notes.value,
      victimName: victimInput.value,
      contact: contactInput.value,
      authorName: authorInput.value,
    };

    publishBtn.disabled = true;
    publishBtn.textContent = 'Publicando…';
    try {
      const result = await api.createOccurrence(payload);
      saveEditToken(result.occurrence.id, result.editToken);
      modal.close();
      showToast('Ocorrência publicada no mapa.');
      onCreated(result.occurrence);
    } catch (err) {
      publishBtn.disabled = false;
      publishBtn.textContent = 'Publicar ocorrência';
      if (err instanceof ApiError && Object.keys(err.details).length) {
        showErrors(err.details);
      } else {
        showToast(err.message, { type: 'error' });
      }
    }
  }

  cancelBtn.addEventListener('click', modal.close);
  publishBtn.addEventListener('click', submit);
}
