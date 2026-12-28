'use strict';
// Orte und Adressen werden im Browser abgeglichen. Der Suchtext bleibt lokal.
Atlas.placeSearch = function ({ fields, q, hits, places, plain, el, button, locate, load }) {
  let seq = 0,
    timer,
    addresses,
    zipcodes;
  const cancel = () => {
    ++seq;
    clearTimeout(timer);
    hits.replaceChildren();
  };
  const word = (s) =>
    plain(s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue'))
      .replace(/(strasse|str)\b/g, 'str')
      .replace(/\s/g, '');
  const normal = (s) => word(s).replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
  const form = fields.querySelector('form');
  const helper = el(
    'small',
    'Ort oder PLZ eingeben. Für eine Adresse Straße, Hausnummer und Ort angeben und „Suchen“ drücken.',
    'wal-hint',
  );
  form.before(helper);
  const source = el('small', 'Adressen · ', 'de-source');
  const osmLink = el('a', '© OpenStreetMap-Mitwirkende');
  osmLink.href = 'https://www.openstreetmap.org/copyright';
  const license = el('a', 'ODbL 1.0');
  license.href = 'https://opendatacommons.org/licenses/odbl/1-0/';
  source.append(osmLink, ' · ', license, ' · Berlin amtlich');
  fields.querySelector('.examples').after(source);
  q.setAttribute('aria-controls', 'hits');
  hits.setAttribute('aria-live', 'polite');
  const pack = (path, n) =>
    Promise.all(Array.from({ length: n }, (_, i) => load('atlas/' + path + '-' + i)));
  async function streets() {
    if (addresses) return addresses;
    await pack('berlin-adressen', 6);
    addresses = Atlas.streetPacks.flat().map(([street, area, zip, district, packed]) => ({
      street,
      area,
      zip,
      district,
      packed,
      key: word(street),
      alt: normal(street),
      part: word(area),
    }));
    return addresses;
  }
  async function postal() {
    if (zipcodes) return zipcodes;
    await pack('plz', 3);
    zipcodes = Atlas.postalPacks
      .flat()
      .sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1], 'de'));
    return zipcodes;
  }
  // Delta-Kodierung der Hauspunkte pro Straßenabschnitt in WGS84.
  function points(group) {
    const raw = atob(group.packed),
      out = [];
    let i = 0,
      num = 0,
      x = 0,
      y = 0;
    function next() {
      let val = 0,
        shift = 0;
      for (;;) {
        if (i >= raw.length || shift > 28) throw Error('Hauspunkt unvollständig');
        const b = raw.charCodeAt(i++);
        val += (b & 127) << shift;
        if (b < 128) return val % 2 ? -(val + 1) / 2 : val / 2;
        shift += 7;
      }
    }
    while (i < raw.length) {
      num += next();
      x += next();
      y += next();
      const suffix = num % 32;
      out.push([
        String(Math.floor(num / 32)) + (suffix ? String.fromCharCode(96 + suffix) : ''),
        x / 1e5,
        y / 1e5,
      ]);
    }
    return out;
  }
  function choose(item) {
    cancel();
    q.value = item.title;
    locate(item.x, item.y, item.title, item.ags, item.note);
  }
  function towns(term) {
    return places
      .filter((p) => p[1] === term || p[4].includes(term))
      .map(([title, ags, x, y, key]) => ({
        title,
        ags,
        x,
        y,
        sub: Atlas.states[ags.slice(0, 2)].name + ' · Gemeinde / Bezirk · ' + ags,
        rank: key === term || term === ags ? 0 : key.startsWith(term) ? 2 : 5,
      }));
  }
  function showRows(
    rows,
    submit,
    failed = false,
    empty = 'Kein Treffer. Prüfe PLZ und Schreibweise oder wähle den Punkt auf der Karte.',
  ) {
    hits.replaceChildren();
    rows.sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title, 'de'));
    if (
      submit &&
      ((rows.length === 1 && rows[0].rank <= 2) || (rows[0]?.rank === 0 && rows[1]?.rank !== 0))
    ) {
      choose(rows[0]);
      return;
    }
    if (submit && rows.length > 1 && rows[0].rank === 1) {
      hits.append(el('p', 'Mehrere Treffer. Wähle einen Punkt, um die Karte zu aktualisieren.'));
    }
    for (const item of rows.slice(0, 45)) {
      const b = button(item.title, () => choose(item));
      b.append(el('small', item.sub));
      hits.append(b);
    }
    if (failed)
      hits.append(
        el('p', 'Adressdatei nicht verfügbar. Bitte erneut suchen oder den Punkt auf der Karte setzen.'),
      );
    else if (!rows.length) hits.append(el('p', empty));
    else if (rows.length > 45)
      hits.append(el('p', 'Weitere Treffer vorhanden. Bitte die Suche eingrenzen.'));
  }
  async function find(submit = false) {
    cancel();
    const id = seq,
      raw = q.value.trim(),
      term = plain(raw);
    if (!term) {
      if (submit) hits.append(el('p', 'Gib einen Ort, eine PLZ oder eine Adresse ein.'));
      return;
    }
    const coords = raw.match(/^\s*(\d{2}\.\d+)\s*[,; ]\s*(\d{1,2}\.\d+)\s*$/);
    if (coords && +coords[1] >= 47 && +coords[1] < 56 && +coords[2] >= 5 && +coords[2] < 16) {
      const item = { title: raw, x: +coords[2], y: +coords[1], note: 'Eigener Kartenpunkt' };
      if (submit) choose(item);
      else hits.append(button('Kartenpunkt · ' + raw, () => choose(item)));
      return;
    }
    const zip = term.match(/\b(\d{5})\b/)?.[1];
    let words = term.replace(/\b\d{5}\b/g, '').trim();
    const onlyZip = /^\d{3,5}$/.test(term);
    const rows = onlyZip ? [] : towns(term);
    const request = Atlas.addresses.parse(raw, places);
    // Erst die bewusste Suche auslösen. Bei fehlender Hausnummer niemals
    // unbemerkt auf einen Postleitzahl- oder Gemeindemittelpunkt ausweichen.
    const berlin =
      request &&
      (plain(request.town) === 'berlin' ||
        (!request.town && (!request.zip || (+request.zip >= 10115 && +request.zip <= 14199))));
    if (request && !berlin && !rows.some((row) => row.rank === 0)) {
      if (!submit) {
        hits.append(button('Adresse suchen · ' + raw, () => find(true)));
        return;
      }
      hits.append(el('p', 'Adressdatei wird geladen …'));
      try {
        const matches = await Atlas.addresses.lookup(request, load);
        if (id === seq)
          showRows(
            matches,
            true,
            false,
            'Kein passender Adresseintrag. Prüfe die Schreibweise, versuche es mit der PLZ statt dem Ort oder wähle den Punkt in der Karte. Die Karte bleibt bis dahin unverändert.',
          );
      } catch (e) {
        if (id === seq) {
          if (e.message === 'browser')
            showRows(
              [],
              false,
              false,
              'Bitte verwende einen aktuellen Browser oder wähle den Punkt in der Karte.',
            );
          else showRows([], false, true);
        }
      }
      return;
    }
    const streetText = words.replace(/\bberlin\b/g, '').trim();
    const house = streetText.match(/^(.*?[^0-9])\s*(\d{1,4}\s*[a-z]?)$/);
    const street = berlin ? request.street : house ? house[1].trim() : streetText;
    const num = berlin ? request.num : house ? house[2].replace(/\s/g, '') : '';
    const streetQuery = word(street);
    const tryStreet =
      !rows.some((row) => row.rank === 0) &&
      !onlyZip &&
      (!zip || zip.startsWith('1')) &&
      streetQuery.length >= 3 &&
      !/^\d+$/.test(street);
    if (onlyZip || zip || tryStreet) hits.append(el('p', 'Suche läuft …'));
    let failed = false;
    try {
      if (onlyZip || (zip && !request)) {
        const places = await postal();
        if (id !== seq) return;
        for (const [code, place, x, y] of places) {
          if (!code.startsWith(zip || term) || (!onlyZip && !plain(place).includes(words))) continue;
          rows.push({
            title: code + ' ' + place,
            sub: 'Postleitzahl · Näherungspunkt',
            x,
            y,
            rank: 0,
            note: 'PLZ ' + code + ' · Näherungspunkt',
          });
          if (rows.length >= 70) break;
        }
      }
      if (tryStreet) {
        const groups = await streets();
        if (id !== seq) return;
        const alt = normal(street);
        for (const g of groups) {
          if (zip && zip !== g.zip) continue;
          const exact = g.key === streetQuery || g.alt === alt;
          if (
            !exact &&
            !g.key.startsWith(streetQuery) &&
            !g.alt.startsWith(alt) &&
            !g.key.includes(streetQuery)
          )
            continue;
          if (num && !exact) continue;
          const pts = points(g),
            mid = pts[Math.floor(pts.length / 2)];
          const choosePts = num ? pts.filter((pt) => pt[0] === num) : [mid];
          for (const [no, x, y] of choosePts) {
            const title = g.street + (num ? ' ' + no : '') + ', ' + g.zip + ' Berlin';
            const sub = g.area + ' · ' + (num ? 'Hauspunkt' : 'Abschnitt bei Nr. ' + no);
            rows.push({
              title,
              sub,
              x,
              y,
              ags: '11' + String(g.district).padStart(6, '0'),
              note: sub,
              rank: exact ? 1 : g.key.startsWith(streetQuery) ? 3 : 6,
            });
          }
        }
      }
    } catch {
      failed = true;
    }
    if (id !== seq) return;
    const missingTown = !!(request && request.num && !request.town && !request.zip);
    if (missingTown) {
      showRows(
        rows,
        false,
        failed,
        'Für eine deutschlandweite Suche bitte Ort oder PLZ ergänzen, etwa „Markt 1, Leipzig“.',
      );
      if (rows.length)
        hits.prepend(el('p', 'Treffer in Berlin. Für andere Orte bitte PLZ oder Ort ergänzen.'));
    } else showRows(rows, submit, failed);
  }
  q.oninput = () => {
    cancel();
    timer = setTimeout(() => find(), 120);
  };
  q.onkeydown = (e) => {
    if (e.key === 'Escape') cancel();
    if (e.key === 'ArrowDown' && hits.querySelector('button')) {
      e.preventDefault();
      hits.querySelector('button').focus();
    }
  };
  hits.onkeydown = (e) => {
    if (e.key === 'Escape') {
      cancel();
      q.focus();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next =
        e.key === 'ArrowDown' ? e.target.nextElementSibling : e.target.previousElementSibling || q;
      next?.focus();
    }
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    find(true);
  };
  for (const sample of ['Potsdam', '10115', 'Domkloster 4, Köln']) {
    fields.querySelector('.examples').append(
      button(
        sample,
        () => {
          q.value = sample;
          find(true);
        },
        'plain',
      ),
    );
  }
  return cancel;
};
