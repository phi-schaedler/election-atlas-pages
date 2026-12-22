'use strict';

// Beide Karten verwenden dasselbe Cookie im Projektpfad. Unbekannte Werte geben nichts frei.
const eaChoice = (() => {
  const get = (id) => document.getElementById(id);
  const modal = get('ea-consent'),
    db = get('ea-db'),
    tiles = get('ea-tiles'),
    dark = get('ea-dark');
  const path = new URL('./', location.href).pathname;
  const key = 'ea_services_v2=',
    web = /^https?:$/.test(location.protocol);
  function read() {
    if (!web) return null;
    try {
      const raw = document.cookie
        .split(/;\s*/)
        .find((x) => x.startsWith(key))
        ?.slice(key.length);
      return /^[01]{3}$/.test(raw) ? raw : null;
    } catch {
      return null;
    }
  }
  let choice = read(),
    temporary = false;
  const allowed = () => choice || '000';
  let requested = '';
  modal.addEventListener('cancel', () => {
    requested = '';
  });
  function show(pick = '') {
    requested = pick;
    get('ea-intent').textContent = pick
      ? 'Für diese Karte bitte ' + (pick === 'dark' ? 'terrestris' : 'OpenStreetMap') + ' freigeben.'
      : '';
    dark.checked = allowed()[2] === '1';
    db.checked = allowed()[0] === '1';
    tiles.checked = allowed()[1] === '1';
    modal.querySelector('details').open = false;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  function notify(value) {
    const before = allowed();
    choice = value;
    if (before !== allowed()) window.dispatchEvent(new CustomEvent('ea-choice', { detail: before }));
  }
  function refresh() {
    if (temporary || !web) return;
    const now = read();
    if (now === choice) return;
    const wasOpen = modal.open;
    notify(now);
    if (wasOpen) show();
  }
  let channel;
  if (web && 'BroadcastChannel' in window) {
    try {
      channel = new BroadcastChannel('ea-consent-v2:' + path);
      channel.onmessage = refresh;
    } catch {}
  }
  function save(value) {
    if (web) {
      try {
        document.cookie = 'ea_services_v1=; Max-Age=0; Path=' + path + '; SameSite=Lax';
        document.cookie =
          key +
          value +
          '; Max-Age=2592000; Path=' +
          path +
          '; SameSite=Lax' +
          (location.protocol === 'https:' ? '; Secure' : '');
      } catch {}
    }
    temporary = read() !== value;
    modal.close();
    notify(value);
    requested = '';
    if (!temporary) channel?.postMessage('changed');
  }
  get('ea-no').onclick = () => save('000');
  get('ea-yes').onclick = () => save('111');
  get('ea-save').onclick = () =>
    save((db.checked ? '1' : '0') + (tiles.checked ? '1' : '0') + (dark.checked ? '1' : '0'));
  document.querySelectorAll('[data-ea-open]').forEach(
    (btn) =>
      (btn.onclick = () => {
        btn.closest('dialog')?.close();
        show();
      }),
  );
  if (!web)
    get('ea-memory').textContent =
      'Lokale Vorschau ohne Cookie. Die Auswahl gilt für diese Seite. Die Hauptkarte verwendet in der lokalen Datei immer die mitgelieferten Wahldaten.';
  addEventListener('pageshow', refresh);
  addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  if (web) setInterval(refresh, 30000);
  // Escape verwirft Änderungen. Beim ersten Besuch bleiben dadurch alle Dienste aus.
  if (!choice && !document.getElementById('ea-imprint') && location.hash !== '#quellen') show();
  return {
    show,
    target: () => requested,
    flags: allowed,
    dark: () => allowed()[2] === '1',
    db: () => allowed()[0] === '1',
    tiles: () => allowed()[1] === '1',
  };
})();
