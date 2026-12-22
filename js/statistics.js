'use strict';
// Eine Skala liefert sowohl die Zuordnung der Flächen als auch die Legende.
Atlas.stats = (() => {
  const methods = {
    auto: [
      'Automatisch',
      'Bei einem Median unter 8 % nutzt der Atlas Quantile, sonst feste Grenzen. Bei Vorsprüngen gelten feste Abstände.',
    ],
    fixed: [
      'Feste Klassen',
      'Dieselben Schwellen gelten bei jedem Wahljahr. Das erleichtert zeitliche Vergleiche.',
    ],
    adaptive: [
      'Quantile',
      'Jede Klasse enthält möglichst gleich viele Gebiete. Schon kleine Wertunterschiede können zu verschiedenen Farben führen.',
    ],
    equal: [
      'Gleiche Intervalle',
      'Der Abstand zwischen Minimum und Maximum wird gleichmäßig geteilt. Ausreißer können viele Gebiete in einer Klasse bündeln.',
    ],
    jenks: [
      'Natural Breaks (Jenks)',
      'Ähnliche Werte werden gruppiert. Die Summe der quadrierten Abweichungen innerhalb der Klassen ist minimal. Für Vergleiche die Grenzen fixieren.',
    ],
    std: [
      'Standardabweichung',
      'Die Grenzen liegen jeweils eine Standardabweichung auseinander, symmetrisch um den Mittelwert der positiven Gebietswerte. Jedes Gebiet hat dasselbe Gewicht.',
    ],
    geom: [
      'Geometrische Intervalle',
      'Zwischen kleinstem und größtem positiven Wert steigen die Grenzen um einen konstanten Faktor. Das differenziert besonders niedrige Werte.',
    ],
    custom: [
      'Benutzerdefiniert',
      'Grenzen aufsteigend eingeben. Ein Grenzwert zählt zur höheren Klasse. Komma oder Punkt sind als Dezimalzeichen möglich.',
    ],
  };
  const signedMethods = {
    dynamic: [
      'Dynamisch',
      'Die Beträge der Abweichungen werden nach Quantilen gruppiert. Beide Seiten der Null verwenden dieselben Grenzen. Nur exakt null ist neutral.',
    ],
    fine: ['Fein', 'Schwellen bei ±0,5, ±1, ±2 und ±5 Prozentpunkten.'],
    medium: ['Mittel', 'Schwellen bei ±1, ±2, ±5 und ±10 Prozentpunkten.'],
    coarse: ['Grob', 'Schwellen bei ±2, ±5, ±10 und ±20 Prozentpunkten.'],
    custom: [
      'Benutzerdefiniert',
      'Positive Schwellen in Prozentpunkten eingeben. Der Atlas spiegelt sie für negative Werte. Die erste Grenze bestimmt den neutralen Bereich. Mit 0 bleibt nur exakt null neutral.',
    ],
  };
  const presets = { fine: [0.5, 1, 2, 5], medium: [1, 2, 5, 10], coarse: [2, 5, 10, 20] };
  const fixed = [
    [],
    [],
    [],
    [5, 20],
    [5, 10, 20],
    [5, 10, 20, 30],
    [5, 10, 15, 20, 30],
    [2, 5, 10, 15, 20, 30],
    [1, 2, 5, 10, 15, 20, 30],
    [1, 2, 5, 10, 15, 20, 30, 40],
  ];
  const leads = [
    [],
    [],
    [],
    [5, 15],
    [2, 5, 15],
    [1, 5, 10, 20],
    [1, 3, 5, 10, 20],
    [1, 3, 5, 10, 15, 20],
    [1, 2, 3, 5, 10, 15, 20],
    [1, 2, 3, 5, 10, 15, 20, 30],
  ];
  const sorted = (a) => a.slice().sort((x, y) => x - y);
  const unique = (a) => [...new Set(a)];
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
  const mid = (a, b) => a + (b - a) / 2;

  function quantile(v, n) {
    if (!v.length) return [];
    return unique(seq(n - 1, (i) => v[Math.floor((i * v.length) / n)])).filter((x) => x > v[0]);
  }
  // Optimale Fisher-Jenks-Partition mittels dynamischer Programmierung.
  // Häufigkeiten gleicher Werte bleiben erhalten. Grenzen liegen in den Lücken.
  function jenks(v, n) {
    const xs = unique(v),
      size = xs.length;
    n = Math.min(n, size);
    if (n < 2) return [];
    const count = [0],
      s = [0],
      sq = [0];
    let j = 0;
    for (const x of xs) {
      const start = j;
      while (v[j] === x) j++;
      const w = j - start;
      count.push(j);
      s.push(s.at(-1) + w * x);
      sq.push(sq.at(-1) + w * x * x);
    }
    const back = [];
    let last = new Float64Array(size + 1).fill(Infinity);
    last[0] = 0;
    for (let k = 1; k <= n; k++) {
      const cost = new Float64Array(size + 1).fill(Infinity),
        split = new Int32Array(size + 1);
      for (let end = k; end <= size; end++) {
        for (let start = k - 1; start < end; start++) {
          const sum = s[end] - s[start];
          const value =
            last[start] + Math.max(0, sq[end] - sq[start] - (sum * sum) / (count[end] - count[start]));
          if (value < cost[end]) {
            cost[end] = value;
            split[end] = start;
          }
        }
      }
      back[k] = split;
      last = cost;
    }
    const cuts = [];
    let end = size;
    for (let k = n; k > 1; k--) {
      end = back[k][end];
      cuts.unshift(mid(xs[end - 1], xs[end]));
    }
    return cuts;
  }
  function thresholds(v, method, n) {
    const low = v[0],
      high = v.at(-1);
    if (v.length < 2 || low === high) return [];
    if (method === 'jenks') return jenks(v, n);
    if (method === 'adaptive') return quantile(v, n);
    if (method === 'geom') return seq(n - 1, (i) => low * (high / low) ** (i / n));
    if (method === 'equal') return seq(n - 1, (i) => low + ((high - low) * i) / n);
    const avg = v.reduce((s, x) => s + x, 0) / v.length;
    const sd = Math.sqrt(v.reduce((s, x) => s + (x - avg) ** 2, 0) / v.length);
    return seq(n - 1, (i) => avg + (i - n / 2) * sd).filter((x) => x > 0 && x < 100);
  }
  const format = (x, d = 3) =>
    Number(x.toFixed(d)).toLocaleString('de-DE', { maximumFractionDigits: d, useGrouping: false });
  function labels(cuts, signed) {
    let places = 3;
    while (
      places < 10 &&
      unique([0, ...cuts].map((x) => format(x, places))).length < unique([0, ...cuts]).length
    )
      places++;
    const t = cuts.map((x) => format(x, places));
    if (!signed)
      return seq(t.length + 1, (i) =>
        t.length === 0
          ? '> 0'
          : i === 1
            ? '> 0 bis < ' + t[0]
            : i > t.length
              ? '≥ ' + t.at(-1)
              : t[i - 2] + ' bis < ' + t[i - 1],
      );
    const pos = [],
      neg = [];
    for (let i = 0; i < t.length; i++) {
      const lower = cuts[i] === 0;
      pos.push(
        (lower ? '> 0' : i === t.length - 1 ? '≥ +' + t[i] : '+' + t[i]) +
          (t[i + 1] ? ' bis < +' + t[i + 1] : ''),
      );
      neg.unshift(
        t[i + 1]
          ? '−' + t[i + 1] + ' < Δ ' + (lower ? '< 0' : '≤ −' + t[i])
          : lower
            ? '< 0'
            : '≤ −' + t[i],
      );
    }
    return [...neg, cuts[0] === 0 ? '0' : '−' + t[0] + ' < Δ < +' + t[0], ...pos];
  }
  // Rot für negative, Grün für positive Werte. Der neutrale Bereich bleibt hell.
  // Die Farbstufen sind vollständig deckend, auch beim Vergleich zweier Jahre.
  function diverging(n) {
    const red = ['#FAD0CE', '#F58B86', '#D43C40', '#900D24'];
    const green = ['#C6ECCB', '#80CF8B', '#2C994C', '#086331'];
    const levels = { 1: [2], 2: [1, 3], 3: [0, 2, 3], 4: [0, 1, 2, 3] }[n];
    const sample = (palette) => levels.map((i) => palette[i]);
    return [...sample(red).reverse(), '#F7F7F5', ...sample(green)];
  }
  const signedMode = (mode) => ['delta', 'national'].includes(mode);
  const defaults = (mode) => ({
    method: signedMode(mode) ? 'dynamic' : 'auto',
    n: signedMode(mode) ? 7 : 6,
    locked: null,
    manual: null,
  });
  const options = {};
  function config(mode) {
    return (options[mode] ??= defaults(mode));
  }
  function calculate(mode, party, values) {
    const signed = signedMode(mode),
      lead = mode === 'lead',
      settings = config(mode);
    const { method, n, locked, manual } = settings;
    const valid = values.filter(Number.isFinite);
    const v = sorted(valid.map(Math.abs).filter((x) => x > 0));
    const median = v.length ? mid(v[Math.floor((v.length - 1) / 2)], v[Math.floor(v.length / 2)]) : 0;
    const actual = method === 'auto' ? (lead || median >= 8 ? 'fixed' : 'adaptive') : method;
    let cuts = locked || manual;
    if (!cuts) {
      if (signed) cuts = presets[method] || [0, ...quantile(v, (n - 1) / 2)];
      else if (actual === 'fixed') cuts = (lead ? leads : fixed)[n];
      else cuts = thresholds(v, actual, n);
    }
    const colors = signed
      ? diverging(cuts.length)
      : ramp(lead ? '#374F72' : main(party), cuts.length + 1);
    const text = labels(cuts, signed);
    const classify = (x) => {
      if (!Number.isFinite(x)) return -2;
      if (!signed) return x === 0 ? -1 : cuts.filter((t) => x >= t).length;
      return cuts.length + Math.sign(x) * cuts.filter((t) => Math.abs(x) >= t).length;
    };
    const paint = (x) => {
      const i = classify(x);
      return i === -2 ? missing : i === -1 ? zero : colors[i];
    };
    const title = (signed ? signedMethods : methods)[actual][0];
    return {
      cuts,
      colors,
      text,
      classify,
      paint,
      signed,
      title,
      mode,
      known: mainColors.has(partyKey(party)),
      locked: !!locked,
    };
  }
  return {
    methods,
    signedMethods,
    config,
    calculate,
    defaults,
    signedMode,
    format,
    jenks,
    presets,
    fixed,
    leads,
  };
})();
