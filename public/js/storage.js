// Tudo que fica salvo no navegador: tema e "chaves de dono" dos registros criados aqui.

const THEME_KEY = 'roubaro:theme';
const TOKENS_KEY = 'roubaro:tokens';

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* modo privado / armazenamento cheio: ignora */
  }
}

export const getTheme = () => (read(THEME_KEY) === 'light' ? 'light' : 'dark');
export const saveTheme = (theme) => write(THEME_KEY, theme);

function readTokens() {
  try {
    return JSON.parse(read(TOKENS_KEY) || '{}');
  } catch {
    return {};
  }
}

// O servidor devolve um token ao criar a ocorrência; só quem o tem pode excluir/alterar.
export function saveEditToken(id, token) {
  const tokens = readTokens();
  tokens[id] = token;
  write(TOKENS_KEY, JSON.stringify(tokens));
}

export const getEditToken = (id) => readTokens()[id] || null;

export function forgetEditToken(id) {
  const tokens = readTokens();
  delete tokens[id];
  write(TOKENS_KEY, JSON.stringify(tokens));
}
