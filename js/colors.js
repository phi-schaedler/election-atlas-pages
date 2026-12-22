'use strict';
// Color Code Main gemäß Projektliste. PDS und Die Linke teilen den Farbton #8C46A5.
const mainColors = new Map([
  ['SPD', '#E3000F'],
  ['CDU', '#000000'],
  ['CSU', '#0570C9'],
  ['B90/GR', '#007A6D'],
  ['GRÜNE', '#1AA037'],
  ['DIE LINKE', '#8C46A5'],

  ['FDP', '#FFEF00'],
  ['AFD', '#0489DB'],
  ['DIE PARTEI', '#B92837'],
  ['PIRATEN', '#FE7400'],
  ['FREIE WÄHLER', '#063E8F'],
  ['ÖDP', '#EE7100'],
  ['NPD', '#EB0019'],
  ['BP', '#0080FF'],
  ['REP', '#004385'],
  ['SSW', '#00277E'],
  ['DKP', '#E30018'],
  ['LKR', '#FE8100'],
  ['MLPD', '#ED0008'],
  ['TIERSCHUTZPARTEI', '#002B6C'],
  ['V-PARTEI³', '#93B90E'],
  ['PRO DEUTSCHLAND', '#25457D'],
  ['BÜSO', '#004B91'],
]);
const fallback = '#5D527D';
const missing = '#BFCBD8';
const zero = '#FFFFFF';
const fixedCuts = [5, 10, 15, 20, 30];
const labelNumber = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 4 });
// Rohbezeichnungen und API-Schlüssel bleiben erhalten. Nur die Anzeige wird vereinheitlicht.
const isLeft = (value) => /^(?:pds|die linke\.?|pds → die linke)$/i.test(String(value).trim());
function displayParty(value) {
  if (isLeft(value)) return value === 'PDS' ? 'PDS' : value === 'PDS → Die Linke' ? value : 'Die Linke';
  if (value === 'F.D.P.') return 'FDP';
  if (value === 'B90/Gr.') return 'B90/Gr';
  return value;
}
function partyKey(party) {
  if (party === 'F.D.P.') return 'FDP';
  if (party === 'Tierschutz') return 'TIERSCHUTZPARTEI';
  if (isLeft(party)) return 'DIE LINKE';
  if (party === 'HEIMAT (2021: NPD)') return 'NPD';
  if (party === 'Wir Bürger (2021: LKR)') return 'LKR';
  if (party === 'Die Tierschutzpartei') return 'TIERSCHUTZPARTEI';
  return String(party).trim().normalize('NFC').replace(/\s+/g, ' ').toLocaleUpperCase('de-DE');
}

// Helle Töne entstehen durch Weißbeimischung. Bei sehr hellem Gelb
// wird die höchste Klasse zusätzlich abgedunkelt, damit sie lesbar bleibt.
function ramp(main, count) {
  const rgb = main
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16));
  const bright = rgb[0] * 0.213 + rgb[1] * 0.715 + rgb[2] * 0.072 > 185;
  const anchor = bright && count >= 4 ? count - 2 : count - 1;
  return Array.from({ length: count }, (_, i) => {
    const amount = anchor === 0 ? 1 : 0.18 + (0.82 * i) / anchor;
    const channels = rgb.map((v) => (i > anchor ? v * 0.72 : 255 + (v - 255) * amount));
    return (
      '#' +
      channels
        .map((v) => Math.round(v).toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()
    );
  });
}

function makeScale(party, shares, method) {
  const code = partyKey(party);
  const main = mainColors.get(code) || fallback;
  const values = shares.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  const median = values.length
    ? (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2
    : 0;
  const adaptive = method === 'adaptive' || (method === 'auto' && median < 8);
  let cuts = fixedCuts;
  if (adaptive) {
    // Gleiche Ergebnisse bleiben zusammen. Keine doppelten Grenzen bei Gleichständen.
    const distinct = [...new Set(values)];
    cuts = distinct.slice(1);
    if (distinct.length > 6) {
      const proposed = [1, 2, 3, 4, 5].map((k) => values[Math.floor((k * values.length) / 6)]);
      cuts = [...new Set(proposed)].filter((v) => v > values[0]);
      if (cuts.length < 2)
        cuts = [1, 2, 3, 4, 5].map((k) => distinct[Math.floor((k * distinct.length) / 6)]);
    }
  }
  const colors = ramp(main, cuts.length + 1);
  function paint(value) {
    if (!Number.isFinite(value)) return missing;
    if (value === 0) return zero;
    return colors[cuts.filter((c) => value >= c).length];
  }
  return { colors, cuts, paint, adaptive, known: mainColors.has(code), values };
}

const main = (p) => mainColors.get(partyKey(p)) || fallback;
