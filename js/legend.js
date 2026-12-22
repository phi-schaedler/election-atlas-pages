'use strict';
// Darstellung und verwendete Skala entstehen zusammen.
Atlas.legend = function ({
  $,
  asText,
  mode,
  party,
  ballot,
  ids,
  get,
  year,
  vintage,
  top,
  slider,
  voteTitle,
  chooseParty,
  diff,
  names,
  share,
  isCompare,
}) {
  let winners = {},
    scale;
  function entry(color, text, n, choose = null, hatch = false) {
    const el = asText(choose ? 'button' : 'div', '', 'entry');
    const box = asText('i', '', hatch ? 'stripe' : '');
    box.style.backgroundColor = color;
    el.append(box, asText('span', text));
    if (n !== null) el.append(asText('b', String(n)));
    if (choose) el.onclick = choose;
    $('legend').append(el);
  }

  const root = $('legend');
  root.replaceChildren();
  const desc = (heading, note) => root.append(asText('h2', heading), asText('p', note));
  if (mode === 'winner') {
    const level = vintage === 'states' ? 'Bundesländer' : 'Wahlkreise';
    const count = (k) => {
      const m = new Map();
      for (const nr of ids) {
        const winner = top(get(k, nr));
        if (k === vintage) winners[nr] = winner;
        m.set(winner, (m.get(winner) || 0) + 1);
      }
      return m;
    };
    const recent = count(vintage),
      earlier = slider ? count('prior') : null;
    desc(
      'Stärkste Partei · ' + ids.length + ' ' + level,
      slider
        ? 'Anzahl der Gebiete mit den meisten ' + voteTitle() + ' · ' + names.old + ' → ' + names.new
        : 'Anzahl der Gebiete mit den meisten ' + voteTitle() + '. Partei anklicken für ihre Anteile.',
    );
    const parties = Array.from(new Set([...recent.keys(), ...(earlier?.keys() || [])]));
    for (const name of parties.sort((a, b) => (recent.get(b) || 0) - (recent.get(a) || 0))) {
      const n = recent.get(name) || 0;
      entry(
        main(name),
        name,
        slider ? (earlier.get(name) || 0) + ' → ' + n : n,
        name === 'Gleichstand' ? null : () => chooseParty(name),
      );
    }
    if (ballot === 'first')
      root.append(
        asText(
          'p',
          'Die Erststimme gilt der kandidierenden Person. Die Karte zeigt keine Sitzverteilung.',
        ),
      );
    return { winners, scale };
  }
  let missingN = 0;
  if (mode === 'delta') {
    const values = ids.map((n) => diff(n)),
      abs = values
        .filter(Number.isFinite)
        .map(Math.abs)
        .sort((a, b) => a - b);
    missingN = ids.length - abs.length;
    // Symmetrische Klassen aus den Terzilen des Betrags. Das erzeugt auch
    // für Parteien mit überwiegend negativer Veränderung räumliche Kontraste.
    const distinct = [...new Set(abs.filter((v) => v > 0))];
    const step = distinct[Math.floor(distinct.length / 3)] || 0.01;
    const high =
      distinct[Math.floor((distinct.length * 2) / 3)] > step
        ? distinct[Math.floor((distinct.length * 2) / 3)]
        : step * 2;
    const t = labelNumber.format(step),
      u = labelNumber.format(high);
    const palette = ['#9B3A0F', '#DF803C', '#F9CF9B', '#F9F9F3', '#A4DEDA', '#239A96', '#005952'];
    scale = {
      paint: (n) =>
        !Number.isFinite(n)
          ? missing
          : palette[
              n === 0 ? 3 : n <= -high ? 0 : n <= -step ? 1 : n < 0 ? 2 : n < step ? 4 : n < high ? 5 : 6
            ],
    };
    desc(
      (slider ? 'Rechts · ' : '') + party + ' · ' + names.new + ' minus ' + names.old,
      'Veränderung in Prozentpunkten. Die Skala passt sich der Partei an.',
    );
    [
      '≤ −' + u,
      '> −' + u + ' bis −' + t,
      '> −' + t + ' bis < 0',
      '0',
      '> 0 bis < +' + t,
      '+' + t + ' bis < +' + u,
      '≥ +' + u,
    ].forEach((txt, i) => entry(palette[i], txt, null));
  } else {
    const values = ids.map((n) => share(get(vintage, n))),
      old = slider ? ids.map((n) => share(get('prior', n))) : [];
    const all = slider ? [...old, ...values] : values;
    missingN = ids.filter((_, i) => values[i] == null || (slider && old[i] == null)).length;
    scale = makeScale(party, all, $('scale').value);
    desc(
      party + ' · ' + voteTitle(),
      (scale.adaptive ? 'Quantile' : 'Feste Klassen') +
        (slider ? ' für beide Jahre.' : ' in Prozent.') +
        (!scale.known ? ' Ersatzfarbe ohne Farbcode.' : ''),
    );
    const cuts = scale.cuts.map((v) => labelNumber.format(v));
    scale.colors.forEach((c, i) =>
      entry(
        c,
        (i === 0 ? '> 0' : cuts[i - 1]) +
          (i < cuts.length ? ' bis < ' + cuts[i] : '') +
          ' %' +
          (i > 0 && i === cuts.length ? ' und mehr' : ''),
        null,
      ),
    );
    if (all.includes(0)) entry(zero, '0 %', null);
  }
  if (missingN) entry(missing, isCompare() ? 'Kein Vergleichswert' : 'Kein Ergebnis', missingN);
  if (mode === 'delta' && slider) {
    const values = ids.map((n) => share(get('prior', n)));
    scale.left = makeScale(party, values, $('scale').value);
    desc('Links · ' + names.old, 'Stimmenanteil in Prozent');
    const cuts = scale.left.cuts.map((v) => labelNumber.format(v));
    scale.left.colors.forEach((c, i) =>
      entry(
        c,
        !cuts.length
          ? '> 0 %'
          : (i === 0 ? '> 0' : cuts[i - 1]) +
              (i < cuts.length ? ' bis < ' + cuts[i] : ' und mehr') +
              ' %',
        null,
      ),
    );
    if (values.includes(0)) entry(zero, '0 %', null);
  }
  if (slider && missingN)
    root.append(
      asText('p', 'Grau kennzeichnet fehlende Werte. Eine Differenz setzt zwei gültige Anteile voraus.'),
    );

  return { winners, scale };
};
