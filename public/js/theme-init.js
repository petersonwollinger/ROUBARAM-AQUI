// Executa antes do CSS para evitar o "flash" de tema errado.
(function () {
  try {
    var saved = localStorage.getItem('roubaro:theme');
    var theme = saved === 'light' || saved === 'dark' ? saved : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#ffffff' : '#0a0f1f');
  } catch (e) {
    /* localStorage indisponível: mantém o tema padrão */
  }
})();
