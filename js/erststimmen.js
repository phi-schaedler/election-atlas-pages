'use strict';
// Personen gehören zu einer einzelnen Wahl auf ihrem tatsächlichen Gebietsstand.
Atlas.direct = (() => {
  const format = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtVotes = new Intl.NumberFormat('de-DE');
  function valid(w) {
    return (
      w &&
      typeof w.name === 'string' &&
      w.name.trim() &&
      typeof w.party === 'string' &&
      w.party.trim() &&
      Number.isSafeInteger(w.valid) &&
      ((w.party === 'Parteilose' && w.votes === null && w.grouped === true) ||
        (Number.isSafeInteger(w.votes) && w.votes > 0 && w.valid >= w.votes)) &&
      ['direct', 'declined', 'uncovered', 'annulled'].includes(w.status) &&
      (w.later == null || (w.status === 'uncovered' && /^\d{4}-\d{2}-\d{2}$/.test(w.later)))
    );
  }
  // Online hat die Abfrage Vorrang. Lokal sind Name, Wahlvorschlag und Kontrollwert nach Jahr indiziert.
  function lookup(year, nr, row) {
    if (!row || !/^\d{3}$/.test(nr)) return null;
    let w = row.winner;
    if (!w) {
      const record = Atlas.firstPlaces?.[year]?.[Number(nr) - 1];
      if (!record) return null;
      const [name, party, votes, status = 'direct', later = null] = record;
      w = {
        name,
        party,
        votes,
        status,
        later,
        valid: row.valid,
        grouped: party === 'Parteilose' && votes === null,
      };
    }
    if (!valid(w) || w.valid !== row.valid) return null;
    if (w.grouped) return +year === 1949 && ['002', '168', '180'].includes(nr) ? w : null;
    if (w.votes !== row.p[w.party]) return null;
    if (
      Object.entries(row.p).some(([p, v]) => p !== w.party && v >= w.votes) ||
      (!(+year === 1949 && nr === '169') && Object.values(row.other || {}).some((v) => v >= w.votes))
    )
      return null;
    return w;
  }
  function status(w) {
    if (w.status === 'annulled') return 'Wahl 2021 für ungültig erklärt · 2023 wiederholt';
    if (w.status === 'declined') return 'Gewählt · Mandat nicht angenommen';
    if (w.status === 'uncovered') {
      const extra = w.later ? ' Nachgerückt am ' + w.later.split('-').reverse().join('.') + '.' : '';
      return 'Bei der Wahl kein Mandat wegen fehlender Zweitstimmendeckung.' + extra;
    }
    return 'Über den Wahlkreis gewählt';
  }
  const share = (w) => (w.grouped ? '–' : format.format((100 * w.votes) / w.valid) + ' %');
  const label = (w) => w.name + ' · ' + (w.grouped ? 'parteilos' : displayParty(w.party));
  function node(tag, cls, txt) {
    const n = document.createElement(tag);
    n.className = cls;
    n.textContent = txt;
    return n;
  }
  function card(w, year, priorYear = '') {
    if (!valid(w)) return null;
    const box = document.createElement('section');
    box.className = 'wk-person';
    box.style.setProperty('--wk-party', main(w.party));
    box.append(
      node('div', 'wk-heading', (+year === 1949 ? 'Direkt gewählt · ' : 'Meiste Erststimmen · ') + year),
      node('strong', 'wk-name', w.name),
      node(
        'div',
        'wk-result',
        w.grouped
          ? 'Parteilos · Die Ergebnistabelle fasst unabhängige Stimmen zusammen.'
          : displayParty(w.party) + ' · ' + fmtVotes.format(w.votes) + ' Stimmen · ' + share(w),
      ),
      node('div', 'wk-mandate' + (w.status === 'direct' ? '' : ' wk-special'), status(w)),
    );
    if (priorYear)
      box.append(
        node(
          'div',
          'wk-prior',
          priorYear +
            ' wurde auf die Grenzen von ' +
            year +
            ' umgerechnet. Die damalige Person findest du in der Einzelkarte oder unter „Vor Ort“.',
        ),
      );
    return box;
  }
  return { lookup, card, label, share, status, valid };
})();
