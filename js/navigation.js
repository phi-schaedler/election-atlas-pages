'use strict';
// Die drei Hauptbereiche bleiben auf allen Seiten an derselben Stelle.
(() => {
  const menu = document.getElementById('wal-menu');
  const current = new URLSearchParams(location.search);
  const routes = {
    bt: './karte.html',
    eu: './atlas.html?view=eu',
    region: './atlas.html?view=region',
    pair: './karte.html?vergleich=1',
    compare: './atlas.html?view=compare',
    place: './atlas.html?view=place',
  };
  const page = document.body.dataset.wal;
  function setView(view) {
    const group = view === 'place' ? 'place' : ['pair', 'compare'].includes(view) ? 'compare' : 'data';
    document.querySelectorAll('[data-section]').forEach((a) => {
      if (a.dataset.section === group) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const data = document.querySelector('#wahltyp'),
      match = document.querySelector('#vergleichstyp');
    if (!data || !match) return;
    data.parentElement.hidden = group !== 'data';
    match.parentElement.hidden = group !== 'compare';
    if (group === 'data') data.dataset.initial = data.value = view;
    if (group === 'compare') match.dataset.initial = match.value = view;
    document.body.classList.toggle('wal-compare', group === 'compare');
    document.body.classList.toggle('wal-single', group === 'data');
    if (page === 'bt') {
      document.title =
        (group === 'compare' ? 'Vergleichsrechner · Bundestag' : 'Bundestagswahl') + ' · Wal-Atlas';
      document.querySelector('.heading h1').textContent =
        group === 'compare' ? 'Vergleichsrechner' : 'Wahldaten';
    }
  }
  window.walView = setView;
  if (page === 'more')
    setView(
      ['eu', 'region', 'place', 'compare'].includes(current.get('view')) ? current.get('view') : 'eu',
    );
  else if (page === 'bt') setView(current.get('vergleich') === '1' ? 'pair' : 'bt');
  else if (page === 'register') setView('register');
  document.querySelectorAll('.wal-select select').forEach((el) => {
    // Auch nach Wiederherstellung aus dem Browsercache die vorige Ansicht zeigen.
    el.onchange = () => {
      const url = routes[el.value];
      if (url) {
        el.value = el.dataset.initial;
        location.assign(url);
      }
    };
    el.dataset.initial = el.value;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target) || e.target.closest('button,a')) menu.open = false;
  });
})();
