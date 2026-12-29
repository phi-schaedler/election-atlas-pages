'use strict';
// Einzel- und Vergleichsbalken mit absoluten Stimmen und Prozenten.
Atlas.chart = function (
  nr,
  {
    $,
    asText,
    keyFor,
    get,
    vintage,
    isCompare,
    title,
    voteTitle,
    names,
    number,
    percent,
    share,
    party,
    mode,
    roster,
    chooseParty,
    signed,
  },
) {
  const row = keyFor(nr),
    b = get(vintage, nr),
    prior = isCompare() ? get('prior', nr) : null;
  $('chart').hidden = false;
  $('kicker').textContent =
    title() +
    ' · ' +
    voteTitle() +
    (row.label ? ' · ' + row.label : (nr.length === 2 ? ' · Land ' : ' · WK ') + nr);
  $('districtName').textContent = row.name;
  $('stats').textContent = prior
    ? 'Anteil ' + names.old + ' → ' + names.new + ' · Differenz in Prozentpunkten'
    : number(b.valid) +
      ' gültig' +
      (row.label && (vintage.endsWith('-urn') || b.voters > b.eligible)
        ? ''
        : ' · Beteiligung ' + percent((100 * b.voters) / b.eligible));
  const el = $('bars');
  el.replaceChildren();
  const listedParties = [...new Set([...Object.keys(b.p), ...Object.keys(prior?.p || {})])];
  listedParties.sort((p, q) => (b.p[q] ?? -1) - (b.p[p] ?? -1) || (prior?.p[q] ?? 0) - (prior?.p[p] ?? 0));
  const others = [...new Set([...Object.keys(b.other), ...Object.keys(prior?.other || {})])];
  if (prior && names.old === '1990' && !['winner', 'lead'].includes(mode))
    el.append(
      asText(
        'p',
        'GRÜNE 1990 umfasst hier GRÜNE und B90/Gr zusammen. Die Einzelkarte weist beide getrennt aus.',
      ),
    );
  const max = Math.max(...listedParties.flatMap((p) => [share(b, p) || 0, share(prior, p) || 0]), 1);
  function bar(p, other) {
    const val = (row) => row?.[other ? 'other' : 'p'][p] ?? null;
    const rate = (row) => (val(row) == null ? null : (val(row) * 100) / row.valid);
    const now = rate(b),
      old = rate(prior);
    const allowed = !other && roster.includes(p);
    const line = asText(
      allowed ? 'button' : 'div',
      '',
      'bar' + (p === party && !['winner', 'lead'].includes(mode) ? ' active' : ''),
    );
    if (allowed) {
      line.onclick = () => chooseParty(p);
      line.title = p + ' auf der Karte anzeigen';
    }
    line.append(asText('b', p), asText('span', prior ? percent(old) + ' → ' + percent(now) : percent(now)));
    const track = (v, opacity) => {
      if (v == null) return;
      const t = asText('div', '', 'track'),
        i = asText('i', '');
      i.style.backgroundColor = other ? '#7489A0' : main(p);
      i.style.width = Math.min(100, (v * 100) / max) + '%';
      i.style.opacity = opacity;
      t.append(i);
      line.append(t);
    };
    if (prior) track(old, 0.5);
    track(now, 1);
    const votes = (r) => (val(r) == null ? '–' : number(val(r)));
    line.append(asText('small', prior ? votes(prior) + ' → ' + votes(b) : votes(b) + ' Stimmen'));
    if (prior)
      line.append(
        asText('small', now == null || old == null || other ? 'kein Vergleich' : signed(now - old)),
      );
    el.append(line);
  }
  listedParties.forEach((p) => bar(p, false));
  if (others.length) {
    el.append(
      asText(
        'p',
        prior ? 'Weitere Wahlvorschläge · getrennte Angaben' : 'Weitere Wahlvorschläge und Sammelwerte',
      ),
    );
    others.forEach((p) => bar(p, true));
  }
  if (prior)
    el.append(
      asText(
        'p',
        'Helle Balken zeigen ' +
          names.old +
          ', kräftige ' +
          names.new +
          '. Ein Strich bedeutet, dass kein Einzelwert vorliegt. „Übrige“ ist ein Sammelwert.',
      ),
    );
};
