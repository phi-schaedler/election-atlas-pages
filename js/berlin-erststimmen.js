'use strict';
// Die Wahlkreisnummer ist nur zusammen mit dem Wahltermin eindeutig.
// Ein Wahllokal ist Teil eines Wahlkreises und vergibt kein eigenes Mandat.
Atlas.agh = (() => {
  // Je Gebietsebene Anzahl, gültige Erststimmen, Namen und Kontrollsummen der Wahlvorschläge.
  const thChecks = {
    th90wk: [44,1391717,44,[629889,292793,137880,126442,103089,67064,14721,7947,7287,2075,1313,1217]],
    th94wk: [44,1414998,44,[598880,436039,233497,80180,52704,7252,3877,1395,639,535]],
    th99wk: [44,1155491,44,[569887,257860,250015,24306,22583,19930,9574,618,392,326]],
    th04wk: [44,1000208,214,[428151,296325,172060,51664,42295,3283,1097,1059,1010,943,751,557,546,467]],
    th09wk: [44,1050402,273,[333893,290832,199948,79936,57065,47447,37633,2599,1049]],
    th14wk: [44,934457,279,[352051,274936,145634,56189,43026,23555,20833,14157,4076]],
    th19wk: [44,1100040,322,[299438,283589,242221,119185,71682,59047,11091,2901,2354,2067,1477,1340,1084,1034,566,436,397,131]],
    th24wk: [44,1188509,270,[408000,397897,180266,92511,33406,28481,19094,18705,4192,2196,1385,616,449,394,335,310,272]],
  };
  const bwChecks = {
    bw26wk: [70, 5359187, 571, [1837689, 1368015, 1009984, 450169, 265198, 256137, 54559, 52207, 31293, 8529, 5705, 4659, 4068, 3091, 2132, 1912, 1601, 1595, 644]],
  };
  const stChecks = {
    st90wk: [49,1404951,49,[573631,345196,174056,168667,84123,27551,20705,5168,2506,1794,839,303,227,185]],
    st94wk: [49,1142919,49,[401287,368848,234302,78198,43912,5490,3534,2627,2522,1331,540,328]],
    st98wk: [49,1468929,49,[578850,396670,342647,88631,47007,9948,1663,1208,775,579,574,377]],
    st02wk: [49,1157866,49,[442312,247020,243385,151886,37329,23773,7178,1735,1314,795,612,352,175]],
    st06wk: [45,895769,45,[318550,225797,209185,67973,39569,11368,9062,3763,3086,2738,2079,1842,757]],
    st11wk: [45,991186,45,[339869,243589,214373,66126,48356,35883,34940,3923,2546,926,420,235]],
    st16wk: [43,1112249,43,[328782,257208,207722,158834,60778,58827,23096,4903,4487,2651,2412,1341,1208]],
    st21wk: [41,1061519,41,[362334,231871,135421,116504,70714,60495,57527,7564,4518,3909,3216,2932,2666,1056,303,184,160,145]],
    st26wk: [41,1312713,41,[581899,314500,158015,102782,45321,41806,41120,14465,3187,2937,2680,1129,999,778,769,326]],
  };
  const snChecks = {
    sn04wk: [60, 2052877, 60, [854219, 502700, 233593, 166358, 124658, 100765, 19791, 18058, 6762, 5678, 4179, 4128, 2774, 1585, 1496, 1438, 1331, 881, 869, 550, 474, 298, 292]],
    sn09wk: [60, 1786670, 60, [696539, 398899, 218926, 206646, 137623, 100105, 8202, 5549, 4128, 1782, 1672, 1333, 1153, 790, 711, 574, 495, 420, 324, 289, 283, 227]],
    sn14wk: [60, 1630435, 60, [646729, 341798, 215689, 105024, 102614, 83717, 66330, 32389, 25946, 5874, 3008, 418, 316, 252, 141, 113, 77]],
    sn19wk: [60, 2159850, 60, [703006, 613585, 265871, 192489, 166920, 100639, 98353, 12557, 2190, 1508, 1390, 708, 229, 159, 110, 81, 55]],
    sn24wk: [60, 2338810, 60, [805257, 794223, 149124, 148361, 144425, 119033, 113062, 33650, 12693, 6988, 2606, 2152, 1818, 972, 752, 702, 648, 564, 382, 321, 310, 268, 250, 249]],
  };
  const mvChecks = {
    mv02wk: [36, 965636, 36, [388054, 316511, 173330, 51851, 16986, 9543, 3916, 2877, 951, 551, 534, 532]],
    mv06wk: [36, 816088, 36, [252888, 245370, 146772, 70423, 57008, 26991, 4000, 3620, 2653, 2459, 2438, 800, 666]],
    mv11wk: [36, 680684, 241, [240368, 181988, 126960, 56006, 39613, 22054, 10038, 1192, 1141, 292, 276, 270, 254, 232]],
    mv16wk: [36, 803148, 263, [236319, 175850, 175057, 119374, 38613, 26910, 8515, 7890, 5793, 2979, 2456, 1042, 801, 454, 369, 354, 156, 144, 72]],
    mv21wk: [36, 910169, 312, [313224, 163962, 157403, 106189, 59544, 56951, 18324, 16319, 6902, 2491, 1826, 1774, 1126, 821, 708, 558, 336, 325, 323, 293, 279, 230, 186, 75]],
    mv26wk: [36, 1012660, 263, [400099, 378522, 78879, 63207, 40497, 28427, 15451, 2198, 1232, 744, 715, 651, 591, 446, 434, 310, 158, 99]],
    mv94wk: [36, 975055, 36, [385260, 292714, 231353, 31757, 29181, 1075, 763, 708, 705, 601, 512, 426]],
    mv98wk: [36, 1073996, 36, [392774, 346581, 273681, 22954, 20403, 5349, 4560, 1346, 1301, 967, 814, 693, 449, 376, 375, 352, 331, 283, 244, 163]],
  };
  const brandenburgChecks = {
    bb90wk: [44, 1263231, 44, [411472, 388465, 180621, 108145, 89786, 54601, 22220, 2972, 2800, 1313, 395, 227, 214]],
    bb94wk: [44, 1067758, 44, [535908, 222040, 210289, 34679, 29283, 20128, 5808, 3406, 2368, 2134, 1021, 520, 174]],
    bb99wk: [44, 1093904, 44, [417377, 313745, 276340, 33463, 27428, 9911, 5497, 4516, 3418, 2209]],
    bb04wk: [44, 1159506, 44, [372250, 331547, 259982, 55544, 47560, 41102, 16948, 12759, 10238, 5863, 3375, 2338]],
    bb09wk: [44, 1379851, 44, [417701, 406973, 307685, 87268, 81066, 36247, 32493, 3938, 2101, 1951, 452, 403, 350, 283, 234, 171, 160, 150, 129, 96]],
    bb14wk: [44, 983776, 44, [307987, 246682, 202364, 88330, 56725, 49854, 13549, 9634, 6201, 1726, 368, 203, 153]],
    bb19wk: [44, 1262613, 44, [325983, 279745, 220461, 153722, 130035, 91019, 46067, 6615, 2773, 2108, 1084, 927, 526, 350, 320, 292, 217, 203, 166]],
    bb24wk: [44, 1492655, 348, [501062, 470517, 238369, 104721, 77151, 51379, 20395, 8912, 6097, 4538, 3758, 1276, 800, 755, 743, 394, 373, 357, 352, 254, 229, 223]],
  };
  const berlinChecks = {
    be90wk: [120, 2014986, 120, [824375, 649427, 175475, 128563, 93303, 73968, 61334, 4043, 3800, 452, 246]],
    be95wk: [90, 1659906, 90, [633196, 433729, 250853, 215667, 47848, 29880, 16542, 8426, 7340, 4195, 3974, 2972, 1817, 1151, 931, 675, 371, 183, 156]],
    be99wk: [78, 1554382, 78, [662482, 386586, 287558, 139930, 28566, 17905, 7653, 6843, 5726, 2273, 1685, 1680, 1444, 1163, 768, 714, 646, 478, 198, 84]],
    be01wk: [78, 1611768, 78, [547345, 435135, 327528, 143364, 137626, 9885, 5414, 1663, 758, 631, 597, 526, 465, 324, 321, 186]],
    be06wk: [78, 1362292, 78, [466001, 339143, 195501, 176153, 97235, 52086, 9060, 5307, 4627, 3211, 2817, 2514, 1961, 1798, 1764, 1067, 719, 656, 479, 193]],
    be11wk: [78, 1452430, 78, [453768, 371201, 266511, 183452, 73333, 37467, 20842, 13074, 10527, 6680, 4879, 2420, 1860, 1337, 1220, 1213, 646, 608, 277, 220, 210, 189, 155, 96, 74, 71, 61, 39]],
    be16wk: [78, 1631119, 78, [404350, 323354, 257046, 251736, 230331, 90719, 32325, 19825, 6833, 5243, 4425, 971, 941, 774, 604, 378, 277, 239, 229, 141, 137, 111, 68, 62]],
    be21wk: [78, 1809486, 78, [422754, 361636, 355696, 252470, 146091, 119226, 60990, 36305, 29770, 16897, 1671, 1079, 1072, 1039, 979, 852, 698, 120, 74, 28, 21, 18]],
    be23wk: [78, 1514567, 78, [449990, 301851, 290026, 186473, 136426, 58381, 43924, 25120, 11505, 5666, 1184, 973, 643, 629, 614, 566, 382, 111, 36, 30, 22, 15]],
    be23urn: [2257, 839442, 0, [235346, 162942, 154206, 109520, 94445, 30807, 24528, 14364, 7677, 2736, 705, 472, 388, 341, 327, 304, 210, 67, 20, 15, 12, 10]],
    be26wk: [78, 1812884, 670, [435893, 367377, 297100, 289441, 248721, 75704, 40638, 40410, 10236, 4804, 374, 295, 289, 252, 207, 185, 160, 126, 120, 113, 99, 83, 57, 57, 51, 48, 44]],
    be26urn: [2542, 1070384, 0, [267809, 213419, 195125, 158462, 134793, 49055, 21243, 20761, 5546, 2805, 221, 160, 149, 127, 121, 92, 75, 74, 70, 66, 44, 39, 31, 31, 25, 22, 19]],
  };
  const datasets = new Map();
  const sum = (values) => values.reduce((a, b) => a + b, 0);
  function validate(pack, brandenburg = false, mv = false, sn = false, st = false) {
    const checks = st ? stChecks : sn ? snChecks : mv ? mvChecks : brandenburg ? brandenburgChecks : berlinChecks;
    return validateResults(pack, checks);
  }
  function validateResults(pack, checks) {
    if (!pack || Object.keys(pack).length !== Object.keys(checks).length)
      throw Error('Erststimmen unvollständig');
    for (const [key, [count, total, names, expected]] of Object.entries(checks)) {
      const { parties, rows, people } = pack[key];
      if (!Array.isArray(parties) || parties.length !== expected.length ||
          new Set(parties).size !== parties.length || parties.some(p => typeof p !== 'string' || !p.trim()) ||
          Object.keys(rows).length !== count || Object.keys(people).length !== (names ? count : 0))
        throw Error('Wahlvorschläge oder Gebiete fehlen');
      const totals = expected.map(() => 0);
      let persons = 0;
      for (const [id, votes] of Object.entries(rows)) {
        if (!Array.isArray(votes) || votes.length !== parties.length ||
            !votes.every(n => Number.isSafeInteger(n) && n >= 0) || !sum(votes))
          throw Error('Fehler in den Erststimmen');
        votes.forEach((v, i) => { totals[i] += v; });
        if (!names) continue;
        const max = Math.max(...votes);
        const first = parties[votes.indexOf(max)];
        const record = people[id];
        if (!record || !Object.hasOwn(record, first) || votes.filter(v => v === max).length !== 1)
          throw Error('Wahlkreissieg nicht eindeutig');
        for (const [party, [name, status]] of Object.entries(record)) {
          if (typeof name !== 'string' || !name.trim() || !(votes[parties.indexOf(party)] > 0) ||
              !(party === first ? (key === 'be21wk' ? status === 'annulled' : ['direct','declined'].includes(status))
                : status === 'other')) throw Error('Kandidatur passt nicht zum Ergebnis');
          persons++;
        }
      }
      if (persons !== names || sum(totals) !== total || totals.some((v, i) => v !== expected[i]))
        throw Error('Kontrollsummen der Erststimmen weichen ab');
    }
  }
  // Im Wahlkreis sind die gültigen Erststimmen der Nenner. Für die Ortssuche
  // bleibt die Parteitabelle auf Zweitstimmen, die Personenkarte hat ihren eigenen Nenner.
  function result(key) {
    if (datasets.has(key)) return datasets.get(key);
    const year = key.slice(3);
    const mv = key.startsWith('13-');
    const bb = key.startsWith('12-');
    const th = key.startsWith('16-');
    const bw = key === '08-2026';
    const st = key.startsWith('15-');
    const sn = key.startsWith('14-');
    if (sn && year < '2004') {
      const state = Atlas.extra.parlamente[key];
      if (!state.first) throw Error('Kein vollständiges Direktstimmenergebnis');
      const victories = {};
      const records = {};
      for (const [id, { name, first }] of Object.entries(state.archive)) {
        records[id] = {
          ...first, name, year, areaLabel: 'Wahlkreis ' + id + ' · ' + name,
          note: 'Direktstimmen nach Wahlvorschlag.' + Atlas.parliament.accuracy(key),
        };
        const party = Object.keys(first.p).sort((a,b) => first.p[b] - first.p[a])[0];
        victories[party] = (victories[party] || 0) + 1;
      }
      const result = { records, land: { ...state.first, eligible: state.eligible, voters: state.voters,
        name: state.name, year, victories } };
      datasets.set(key, result);
      return result;
    }
    const code = (th ? 'th' : bw ? 'bw' : st ? 'st' : sn ? 'sn' : mv ? 'mv' : bb ? 'bb' : 'be') + year.slice(-2);
    const dataset = th ? Atlas.extra.therst : bw ? Atlas.extra.bwerst : st ? Atlas.extra.sterst : sn ? Atlas.extra.snerst : mv ? Atlas.extra.mverst : bb ? Atlas.extra.bberst : Atlas.extra.beerst;
    const wk = dataset[code + 'wk'];
    const urn = dataset[code + 'urn'];
    const base = Atlas.extra.parlamente[key];
    const official = Atlas.extra.landdetails[code + 'wk'].rows;
    const records = {}, areas = {};
    const land = { name: base.name, eligible: base.eligible, voters: base.voters, valid: 0, p: {},
      victories: {}, year, note: 'Erststimmen aller Wahlkreise einschließlich Briefwahl. Die Sitzverteilung richtet sich nach den Zweitstimmen.' };
    function row(pack, id, allowed = null) {
      const v = pack.rows[id];
      if (!v) throw Error('Wahlgebiet fehlt im Erststimmenergebnis');
      const p = {};
      pack.parties.forEach((party, i) => {
        if (v[i] || (allowed && Object.hasOwn(allowed, party))) p[party] = v[i];
      });
      return { year, p, valid: sum(v) };
    }
    function accumulate(target, r) {
      target.valid += r.valid;
      for (const [p, n] of Object.entries(r.p)) {
        // Einzelbewerbungen gehören nur im jeweiligen Wahlkreis zu einer Person.
        const group = p.startsWith('EB ') ? 'Einzelbewerbungen' : p;
        target.p[group] = (target.p[group] || 0) + n;
      }
    }
    for (const [id, [_, name]] of Object.entries(official)) {
      const r = row(wk, id);
      const nominees = wk.people[id];
      const party = Object.keys(nominees).find(p => nominees[p][1] !== 'other');
      const [person, status] = nominees[party];
      const winner = { name: person, party, status, votes: r.p[party], valid: r.valid };
      if (!Atlas.direct.valid(winner)) throw Error('Angaben zur Person unvollständig');
      land.victories[party] = (land.victories[party] || 0) + 1;
      const names = Object.fromEntries(Object.entries(nominees).map(([p, a]) => [p, a[0]]));
      records[id] = Object.assign(r, { name, names, firstPlace: winner, areaLabel: 'Wahlkreis ' + id + ' · ' + name,
        note: 'Erststimmen einschließlich Briefwahl.' + (th && year < '2004' ? ' Namentlich erfasst ist nur die direkt gewählte Person.' : '') + Atlas.parliament.accuracy(key) });
      accumulate(land, r);
      // Brandenburg und Mecklenburg-Vorpommern haben keine den Berliner Bezirken entsprechende Aggregation.
      if (bb || mv || sn || st || bw || th) continue;
      const district = '110000' + id.slice(0, 2);
      const label = name.replace(/ \d+$/, '');
      const area = areas[district] ??= { name: label, valid: 0, p: {}, year,
        note: 'Summe der Erststimmen aller Wahlkreise im Bezirk einschließlich Briefwahl.' };
      accumulate(area, r);
    }
    if (key === '14-2019') {
      // Bei geteilten Städten gehören die Kandidaturen zu unterschiedlichen Wahlkreisen.
      for (const [id, r] of Object.entries(base.areas)) {
        areas[id] = { ...r.first, name: r.name, year, note: [r.note,
          'Direktstimmen je Wahlvorschlag im Gemeindegebiet. Das Mandat wird im Wahlkreis vergeben.'].filter(Boolean).join(' ') };
      }
    }
    function pollingPlaces(detail) {
      const out = {};
      for (const [id, local] of Object.entries(detail.records)) {
        const parent = records[local.wk];
        if (!parent) throw Error('Wahlkreis des Wahllokals fehlt');
        out[id] = { ...row(urn, id, parent.p), name: local.name, areaLabel: local.areaLabel,
          parent: local.wk, parentName: parent.name, names: parent.names, firstPlace: parent.firstPlace,
          note: 'Diagramm nur für dieses Wahllokal, ohne Briefwahl. Das Direktmandat wird im gesamten Wahlkreis vergeben.' };
      }
      return out;
    }
    const value = { records, areas, land, pollingPlaces };
    datasets.set(key, value);
    return value;
  }
  return { validate, validateTH: pack => validateResults(pack, thChecks), validateBW: pack => validateResults(pack, bwChecks), result };
})();
