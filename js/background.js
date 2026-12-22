'use strict';
Atlas.background = function (map) {
  // Eigene Ebene unter den Wahlkreisen. Die Übersicht kommt ohne Netzzugriff aus.
  const terrain = map.createPane('overview');
  terrain.style.zIndex = '185';
  terrain.style.pointerEvents = 'none';
  const overview = L.geoJSON(Atlas.overview, {
    pane: 'overview',
    interactive: false,
    style: { color: '#61676e', weight: 0.75, fillColor: '#383e44', fillOpacity: 1 },
    attribution: '<a href="https://www.naturalearthdata.com/">Natural Earth</a> · generalisiert',
  });
  const credit = '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>';
  const dark = L.tileLayer.wms('https://ows.terrestris.de/osm/service', {
    layers: 'OSM-WMS-no-labels',
    format: 'image/png',
    version: '1.1.1',
    tileSize: 256,
    maxNativeZoom: 13,
    maxZoom: 19,
    className: 'ea-muted',
    updateWhenIdle: true,
    attribution:
      credit +
      ', © Natural Earth Data, © GEBCO Bathymetric Compilation Group 2019, <a href="https://terrestris.de/produkte/freier-osm-wms/">© terrestris</a>',
  });
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: credit,
    maxZoom: 19,
    updateWhenIdle: true,
  });
  const picker = document.getElementById('ea-layer'),
    message = document.getElementById('ea-note');
  const layers = { local: overview, dark, osm };
  const eaPreferred = () => (eaChoice.dark() ? 'dark' : eaChoice.tiles() ? 'osm' : 'local');
  let selected = eaPreferred(),
    errored = false;
  function applyBackground() {
    const next = layers[selected];
    for (const item of Object.values(layers)) if (item !== next) map.removeLayer(item);
    picker.value = selected;
    message.textContent = errored
      ? 'Kartenabruf fehlgeschlagen. Lokale Übersicht aktiv.'
      : selected === 'local'
        ? 'Vereinfachte Ländergrenzen · ohne Kartendienst'
        : '';
    map.getContainer().classList.toggle('ea-external', selected !== 'local');
    if (!map.hasLayer(next)) next.addTo(map);
  }
  picker.onchange = () => {
    const pick = picker.value;
    if ((pick === 'dark' && !eaChoice.dark()) || (pick === 'osm' && !eaChoice.tiles())) {
      picker.value = selected;
      eaChoice.show(pick);
      return;
    }
    selected = pick;
    errored = false;
    applyBackground();
  };
  for (const item of [dark, osm]) {
    let failures = 0,
      success = 0;
    item.on('loading', () => {
      failures = success = 0;
    });
    item.on('tileload', () => success++);
    item.on('tileerror', () => failures++);
    item.on('load', () =>
      queueMicrotask(() => {
        if (failures && !success && layers[selected] === item) {
          errored = true;
          selected = 'local';
          applyBackground();
        }
      }),
    );
  }
  function changeBackground(e) {
    if (e.detail.slice(1) !== eaChoice.flags().slice(1)) {
      selected = eaPreferred();
      errored = false;
    }
    if (eaChoice.target() === 'osm' && eaChoice.tiles()) selected = 'osm';
    if (eaChoice.target() === 'dark' && eaChoice.dark()) selected = 'dark';
    applyBackground();
  }

  return { applyBackground, changeBackground };
};
