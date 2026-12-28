'use strict';
// Öffentliche Angaben. Der Browser erhält keine Datenbankzugangsdaten.
const Atlas = {
  // Erst nach Import und Deployment von atlas-ergebnisse aktivieren.
  europaLive: false,
  api: 'https://gxhhcxmxnhlkgolvprpk.supabase.co/functions/v1/election-atlas',
  dates: {
    1990: '02.12.1990 · Grenzen rekonstruiert von ZEIT ONLINE',
    1994: '16.10.1994 · Grenzen rekonstruiert von ZEIT ONLINE',
    1998: '27.09.1998 · endgültiges Ergebnis auf den Grenzen von 1998',
    2002: '22.09.2002 · endgültiges Ergebnis auf den Grenzen von 2002',
    2009: '27.09.2009 · endgültiges Ergebnis auf den Grenzen von 2009',
    2013: '22.09.2013 · endgültiges Ergebnis auf den Grenzen von 2013',
    2017: '24.09.2017 · endgültiges Ergebnis auf den Grenzen von 2017',
    2021: '26.09.2021 · einschließlich Teilwiederholung in Berlin am 11.02.2024',
    2025: '23.02.2025 · endgültiges Ergebnis auf den Grenzen von 2025',
    2005: '18.09.2005 · einschließlich Nachwahl in Dresden I am 02.10.2005',
  },
  expected: {
    1990: 328,
    1994: 328,
    1998: 328,
    2002: 299,
    2005: 299,
    2009: 299,
    2013: 299,
    2017: 299,
    2021: 299,
    2025: 299,
  },
  statePairs: new Set(['1990-1994', '1994-1998', '1998-2002']),
  results: {},
  prior: {},
  boundaries: {},
};
Atlas.years = Object.keys(Atlas.dates).sort();
Atlas.pairs = Atlas.years.slice(1).map((end, i) => Atlas.years[i] + '-' + end);
