'use strict';
// Eine gemeinsame Skala pro Messgröße verhindert abweichende Farben auf den zwei Kartenhälften.
Atlas.legend = function ({
  $,
  asText,
  mode,
  party,
  ballot,
  ids,
  get,
  vintage,
  top,
  slider,
  voteTitle,
  chooseParty,
  diff,
  names,
  share,
  statistics,
  controls,
  leftControls,
  active,
}) {
  const root = $('legend');
  root.replaceChildren();
  const heading = (text) => root.append(asText('h2', text));
  const note = (text) => root.append(asText('p', text));
  const groups = slider ? ['prior', active()] : [active()];
  const series = (fn) => groups.map((key) => ({ name: names[key], values: ids.map((nr) => fn(key, nr)) }));
  const level = vintage.startsWith('gem-pair')
    ? 'Vergleichsgebiete'
    : vintage.startsWith('gem-')
      ? 'Auszählungsgebiete'
      : vintage === 'states'
        ? 'Bundesländer'
        : 'Wahlkreise';
  let scale = null;
  if (mode === 'winner' || mode === 'lead') {
    const byYear = groups.map((key) => {
      const counts = new Map();
      for (const nr of ids) {
        const name = top(get(key, nr));

        counts.set(name, (counts.get(name) || 0) + 1);
      }
      return counts;
    });
    const parties = [...new Set(byYear.flatMap((m) => [...m.keys()]))].sort(
      (a, b) => (byYear.at(-1).get(b) || 0) - (byYear.at(-1).get(a) || 0),
    );
    if (mode === 'lead') {
      const sets = series((k, nr) => statistics.lead(get(k, nr)));
      scale = Atlas.stats.calculate(
        mode,
        party,
        sets.flatMap((s) => s.values),
      );
      controls(mode, scale);
      heading('Vorsprung · ' + ids.length + ' ' + level);
      note('Je kräftiger die Parteifarbe, desto größer der Abstand zum zweiten Platz.');
      Atlas.histogram(root, scale, sets, 'Pp.');
      const ramps = new Map(
        parties.map((p) => [p, scale.colors.map((_, i) => statistics.shade(p, i, scale.colors.length))]),
      );
      scale.winnerFill = (name, gap) => {
        if (name === 'Gleichstand') return zero;
        return Number.isFinite(gap) ? ramps.get(name)[scale.classify(gap)] : missing;
      };
      scale.ramps = ramps;
    }
    heading('Stärkste Partei · ' + ids.length + ' ' + level);
    if (names[active()] === '1949' && vintage !== 'states')
      note(
        'Drei parteilose Kandidaten gewannen. Ihre Stimmen sind nur als Sammelwert ausgewiesen.' +
          (mode === 'lead' ? ' Grau markiert einen nicht bestimmbaren Vorsprung.' : ''),
      );
    note(
      (slider ? names.prior + ' → ' + names.new + ' · ' : '') +
        'Gebiete mit den meisten ' +
        voteTitle() +
        '. Partei für ihre Anteile auswählen.',
    );
    for (const name of parties) {
      const tie = name === 'Gleichstand';
      const independent = name === 'Parteilos';
      const row = asText(tie || independent ? 'div' : 'button', '', 'entry');
      if (!tie && !independent) row.onclick = () => chooseParty(name);
      if (mode === 'lead' && !tie) {
        const samples = asText('span', '', 'lead-ramp');
        for (const color of scale.ramps.get(name)) {
          const chip = asText('i', '');
          chip.style.backgroundColor = color;
          samples.append(chip);
        }
        row.append(samples);
      } else {
        const chip = asText('i', '');
        chip.style.backgroundColor = tie ? zero : main(name);
        row.append(chip);
      }
      row.append(asText('span', name), asText('b', byYear.map((c) => c.get(name) || 0).join(' → ')));
      root.append(row);
    }
    if (ballot === 'first')
      note('Erststimmen gelten den Kandidierenden. Die Karte summiert sie nach Partei und Gebiet.');
    return scale;
  }
  if (mode === 'delta') {
    const values = ids.map((nr) => diff(nr));
    scale = Atlas.stats.calculate(mode, party, values);
    controls(mode, scale);
    heading((slider ? 'Rechts · ' : '') + party + ' · ' + names.new + ' − ' + names.old);
    note('Veränderung in Prozentpunkten. Rot zeigt Verluste, Grün Gewinne.');
    Atlas.histogram(root, scale, [{ name: 'Differenz', values }], 'Pp.');
    if (slider) {
      const left = ids.map((nr) => share(get('prior', nr)));
      scale.left = Atlas.stats.calculate('share', party, left);
      leftControls('share', scale.left);
      heading('Links · ' + names.old + ' · ' + party);
      Atlas.histogram(root, scale.left, [{ name: names.old, values: left }], '%');
    }
  } else {
    const national = mode === 'national';
    const sets = series((key, nr) => (national ? statistics.deviation(key, nr) : share(get(key, nr))));
    scale = Atlas.stats.calculate(
      mode,
      party,
      sets.flatMap((s) => s.values),
    );
    controls(mode, scale);
    heading(party + ' · ' + voteTitle());
    if (national) {
      note('Bundesergebnis · ' + groups.map((k) => names[k] + ' ' + statistics.reference(k)).join('  /  '));
      note('Rot zeigt Werte unter dem Bundesergebnis, Grün darüber. Δ in Prozentpunkten.');
    } else if (slider) note('Gemeinsame Grenzen für beide Wahljahre.');
    Atlas.histogram(root, scale, sets, national ? 'Pp.' : '%');
  }
  if (!scale.known && (mode === 'share' || (mode === 'delta' && slider)))
    note('Ersatzfarbe für eine Partei ohne Farbcode.');
  if (slider) note('Hellgrau kennzeichnet fehlende Ergebnisse. Ein Vergleich benötigt zwei Einzelwerte.');
  return scale;
};
