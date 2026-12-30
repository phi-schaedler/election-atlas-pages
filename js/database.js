'use strict';
// Eine laufende Anfrage darf eine neuere Auswahl nicht überschreiben.
Atlas.fetchPair = async function (pair, ballot, signal, stored) {
  if (!eaChoice.db()) throw Error('Keine Freigabe');
  const url = new URL(Atlas.api);
  url.search = new URLSearchParams({ action: stored.byState ? 'originals' : 'atlas', ballot, pair });
  const response = await fetch(url, { signal, cache: 'no-store', credentials: 'omit' });
  if (!response.ok) throw Error('HTTP ' + response.status);
  const data = await response.json();
  const safeSum = (a) => Object.values(a).reduce((s, n) => s + n, 0);
  function verify(data) {
    if (data.pair !== pair || data.version !== 4 || data.ballot !== ballot)
      throw Error('Version oder Stimmenart passt nicht');
    for (const key of stored.byState ? ['old', 'new'] : ['old', 'new', 'prior']) {
      const ids = Object.keys(stored[key]);
      if (Object.keys(data[key]).length !== ids.length) throw Error('Gebiete unvollständig');
      for (const nr of ids) {
        const b = data[key][nr];
        const year = pair.split('-')[key === 'new' ? 1 : 0];
        const shortage = Atlas.west?.fehlbetrag(year, nr, ballot) || 0;
        if (year === '1949' && data.oldBallot !== 'single') throw Error('1949 hat nur eine Stimme');
        if (
          !b ||
          !Object.keys(b.p).length ||
          ![b.voters, b.eligible, b.valid, b.invalid, ...Object.values(b.p), ...Object.values(b.other)].every(
            (x) => Number.isSafeInteger(x) && x >= 0,
          ) ||
          b.eligible < b.voters ||
          b.valid <= 0 ||
          b.valid + b.invalid + shortage !== b.voters ||
          safeSum(b.p) + safeSum(b.other) !== b.valid
        )
          throw Error('Stimmenprüfung fehlgeschlagen ' + key + ' ' + nr);
      }
    }
  }

  verify(data);
  return data;
};
Atlas.endpoint = function (action, layerID, party = null) {
  if (!Atlas.api.startsWith('https://') || Atlas.api.includes('DEIN-PROJEKT')) {
    throw new Error('Bitte die Supabase-Funktions-URL in js/config.js prüfen.');
  }
  const url = new URL(Atlas.api);
  url.searchParams.set('action', action);
  if (action !== 'elections') url.searchParams.set('layer', layerID);
  if (party !== null) url.searchParams.set('party', party);
  return url.toString();
};
Atlas.getJSON = async function (url, signal) {
  if (!eaChoice.db()) throw new Error('Supabase ist deaktiviert.');
  const response = await fetch(url, {
    credentials: 'omit',
    signal,
    headers: { Accept: 'application/json' },
  });
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error(`Ungültige Serverantwort (HTTP ${response.status}).`);
  }
  if (!response.ok) throw new Error(body.error || `Serverfehler HTTP ${response.status}`);
  return body;
};
