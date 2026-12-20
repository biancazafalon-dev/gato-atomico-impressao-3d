(() => {
  const key = 'gato-atomico-tema';
  const root = document.documentElement;
  const buttons = [];
  function apply(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    for (const button of buttons) {
      button.title = dark ? 'Ativar modo claro' : 'Ativar modo escuro';
      button.setAttribute('aria-label', button.title);
      button.querySelector('path').setAttribute('d', dark
        ? 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5'
        : 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z');
    }
  }
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  apply(saved !== 'light');
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) apply(e.newValue !== 'light');
  });
  document.addEventListener('DOMContentLoaded', () => {
    for (const host of document.querySelectorAll('.topbar.wrap, .topbar .toolbar, .auth-card')) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'theme-switch';
      button.innerHTML = '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path/></svg>';
      button.onclick = () => {
        apply(root.dataset.theme !== 'dark');
        try { localStorage.setItem(key, root.dataset.theme); } catch {}
      };
      buttons.push(button);
      host.append(button);
    }
    apply(root.dataset.theme === 'dark');
  });
})();
