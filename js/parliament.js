'use strict';
// Die Punkte werden auf konzentrische Halbkreise verteilt. Ein Punkt entspricht einem Mandat.
Atlas.openSeats = function (years) {
  const dialog = document.getElementById('parliament'),
    host = document.getElementById('chambers');
  host.replaceChildren();
  dialog.classList.toggle('two', years.length === 2);
  const order = ['PDS', 'Die Linke', 'SPD', 'B90/Gr', 'GRÜNE', 'SSW', 'FDP', 'CDU', 'CSU', 'AfD'];
  function el(parent, tag, text, cls) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    parent.append(node);
    return node;
  }
  function svg(parent, tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    parent.append(node);
    return node;
  }
  for (const year of years) {
    const info = Atlas.seats[year],
      total = info.total;
    const parties = Object.entries(info.seats)
      .map(([p, n]) => [displayParty(p), n])
      .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
    const card = el(host, 'section', null, 'chamber');
    el(card, 'h3', year + (year === '2021' ? ' · nach Teilwiederholung' : ''));
    const picture = svg(card, 'svg', {
      viewBox: '0 0 412 218',
      role: 'img',
      'aria-label': 'Bundestagswahl ' + year + ', ' + total + ' Mandate. Zahlen stehen unter dem Diagramm.',
    });
    const radii = Array.from({ length: 12 }, (_, i) => 83 + i * 10.4);
    const sum = radii.reduce((s, n) => s + n, 0);
    let radiusSum = 0,
      placed = 0;
    const points = [];
    for (const r of radii) {
      radiusSum += r;
      const n = Math.round((total * radiusSum) / sum) - placed;
      for (let i = 0; i < n; i++) points.push({ r, a: (Math.PI * (i + 0.5)) / n });
      placed += n;
    }
    points.sort((a, b) => a.a - b.a || a.r - b.r);
    const key = svg(picture, 'text', {
      x: 206,
      y: 181,
      'text-anchor': 'middle',
      'font-size': 30,
      'font-weight': 760,
      fill: '#142941',
    });
    const label = svg(picture, 'text', {
      x: 206,
      y: 200,
      'text-anchor': 'middle',
      'font-size': 12,
      fill: '#445770',
    });
    const groups = [];
    function highlight(idx = -1) {
      const focus = parties[idx];
      key.textContent = focus ? focus[1] : total;
      label.textContent = focus ? focus[0] : 'Sitze';
      groups.forEach((g, i) => g.setAttribute('opacity', idx === -1 || i === idx ? 1 : 0.15));
    }
    const list = el(card, 'div', null, 'seat-list');
    let offset = 0;
    parties.forEach(([p, n], i) => {
      const g = svg(picture, 'g', { fill: main(p) });
      groups.push(g);
      const title = svg(g, 'title', {});
      title.textContent = p + ' · ' + n + ' Sitze';
      for (let j = 0; j < n; j++) {
        const pt = points[offset++];
        svg(g, 'circle', {
          cx: (206 - Math.cos(pt.a) * pt.r).toFixed(2),
          cy: (207 - Math.sin(pt.a) * pt.r).toFixed(2),
          r: Math.min(3.82, 2310 / total),
        });
      }
      const row = el(list, 'button', null, 'seat-party');
      row.type = 'button';
      el(row, 'i').style.backgroundColor = main(p);
      el(row, 'span', p);
      el(row, 'strong', String(n));
      row.setAttribute('aria-label', p + ', ' + n + ' Sitze');
      const on = () => highlight(i),
        off = () => highlight();
      row.onfocus = on;
      row.onblur = off;
      row.onmouseenter = on;
      row.onmouseleave = off;
      row.onclick = on;
      g.onmouseenter = on;
      g.onmouseleave = off;
    });
    highlight();
    if (+year < 1990)
      el(
        card,
        'p',
        'Sitze einschließlich der Berliner Abgeordneten mit eingeschränktem Stimmrecht.',
        'majority',
      );
    else el(card, 'p', 'Absolute Mehrheit ab ' + (Math.floor(total / 2) + 1) + ' Sitzen', 'majority');
    const link = el(card, 'a', 'Bundeswahlleitung · Ergebnis ' + year + ' ↗');
    link.href = info.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  dialog.showModal();
};
