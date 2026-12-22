'use strict';
// Ein Vergleichspaar verbindet historische, spätere und umgerechnete Ergebnisse.
Atlas.series = function (pair) {
  const [a, b] = pair.split('-');
  const record = {
    old: Atlas.results[a],
    new: Atlas.results[b],
    prior: Atlas.prior[pair],
    historicGeo: Atlas.boundaries[a],
    recentGeo: Atlas.boundaries[b],
  };
  if (Object.values(record).some((v) => !v || Object.keys(v).length !== 299))
    throw Error('Lokale Dateien unvollständig: ' + pair);
  return record;
};
Atlas.addOptions = function (id, items) {
  document.getElementById(id).replaceChildren(
    ...items.map((value) => {
      const button = document.createElement('button');
      button.dataset.val = value;
      button.textContent = value.replace('-', ' → ');
      return button;
    }),
  );
};
