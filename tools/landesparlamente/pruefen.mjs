// Aus dem Repository starten mit node tools/landesparlamente/pruefen.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
const root = new URL('../../', import.meta.url);
const Atlas = { extra: {} };
async function script(path) {
  const code = await readFile(new URL(path, root), 'utf8');
  runInNewContext(code, { Atlas, atob }, { filename: path });
}
async function load(path) {
  await script('data/' + path + '.js');
}
for (const name of ['wahlkreise', 'landesparlamente']) await script('js/' + name + '.js');
for (const key of ['parlamente', 'landdetails']) await load('atlas/' + key);

const data = Atlas.extra;
Atlas.parliament.validate(data.landdetails);
// Die beiden Gemeindepunkte wechselten 2021 von Tübingen zu Balingen.
// Prüfen, ob ein Punkt in einer der Teilflächen liegt, ohne ein Loch zu treffen.
function covers(geom, x, y) {
  function inside(ring) {
    let hit = false;
    for (let i = 1; i < ring.length; i++) {
      const [ax, ay] = ring[i - 1], [bx, by] = ring[i];
      if ((ay > y) !== (by > y) && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) hit = !hit;
    }
    return hit;
  }
  return geom.coordinates.some(([outer, ...holes]) => inside(outer) && !holes.some(inside));
}

let count = 0;
const historical = await Atlas.parliament.oldDistricts(load);
assert.equal(Object.keys(historical).length, 23);
const modern = (await load('atlas/bezirke'), data.bezirke);
const years = [1990, 1995, 1999, 2001, 2006, 2011, 2016, 2021];
let checkedDistricts = 0;
for (const key of ['08-2021', '08-2026', '11-2026', '11-2023', ...years.map(y => '11-' + y)]) {
  const land = data.parlamente[key];
  const layers = {};
  for (const kind of ['wk', 'urn']) {
    const layer = await Atlas.parliament.layer(key, kind, load, async () => {});
    if (!layer) continue;
    layers[kind] = layer;
    const { geo, records, unit } = layer;
    assert.equal(Object.keys(geo).length, Object.keys(records).length);
    if (key.startsWith('08-')) {
      assert.equal(Atlas.parliament.options(key)[0][0], 'wk');
      assert.equal(Object.keys(records).length, 70);
      for (const [town, x, y, id] of [
        ['Hirrlingen', 8.890761, 48.413744, '63'],
        ['Starzach', 8.811862, 48.433595, '63'],
        ['Tübingen', 9.0576, 48.5216, '62'],
        ['Stuttgart-Mitte', 9.1795, 48.7785, '01'],
      ]) {
        const ids = Object.keys(geo).filter((k) => covers(geo[k], x, y));
        assert.deepEqual(ids, [id], key + ' ' + town);
      }
      if (key === '08-2021') {
        assert.equal(records['01'].valid, 67986);
        assert.equal(records['01'].p.GRÜNE, 30491);
        assert.equal(records['62'].valid, 92090);
        assert.equal(records['63'].valid, 72838);
        assert.doesNotMatch(records['01'].note, /Zweitstimmen/);
      } else {
        assert.equal(records['01'].valid, 73364);
        assert.match(records['01'].note, /Zweitstimmen/);
      }
    }
    const totals = {};
    for (const [id, r] of Object.entries(records)) {
      assert.ok(geo[id].coordinates.length);
      assert.equal(geo[id].type, 'MultiPolygon');
      for (const polygon of geo[id].coordinates)
        for (const ring of polygon) {
          assert.ok(ring.length >= 4);
          assert.deepEqual(ring[0], ring.at(-1));
          assert.ok(ring.every(([x, y]) => x > 5 && x < 16 && y > 47 && y < 56));
        }
      for (const [party, v] of Object.entries(r.p)) totals[party] = (totals[party] || 0) + v;
      count++;
    }
    const sum = Object.values(totals).reduce((a, b) => a + b, 0);
    if (kind === 'wk') {
      assert.equal(sum, land.valid);
      assert.deepEqual(totals, { ...land.p });
      const year = Number(key.slice(3));
      if (key.startsWith('11-') && years.includes(year)) {
        const choices = Atlas.parliament.options(key);
        assert.equal(choices.map(([kind]) => kind).join(','), 'wk,area,land');
        assert.equal(Object.keys(records).length, ({1990: 120, 1995: 90})[year] || 78);
        const old = year < 2001;
        const map = old ? historical : modern;
        assert.equal(Atlas.parliament.oldBerlin(key), old);
        assert.equal(Object.keys(land.areas).length, old ? 23 : 12);
        assert.equal(Object.values(land.seats).reduce((a,b) => a+b, 0), land.total);
        // Historische Nummern wurden nach der Bezirksreform neu vergeben.
        for (const [id, district] of Object.entries(land.areas)) {
          assert.ok(map[id]?.coordinates?.length, key + ' ' + id);
          const parts = Object.entries(records).filter(([wk]) => wk.startsWith(id.slice(-2)));
          assert.ok(parts.length > 0);
          assert.equal(parts.reduce((sum, [,wk]) => sum + wk.valid, 0), district.valid);
          for (const party of Object.keys(land.p)) {
            const votes = parts.reduce((sum, [,wk]) => sum + wk.p[party], 0);
            assert.equal(votes, district.p[party], key + ' ' + id + ' ' + party);
          }
          checkedDistricts++;
        }
        // Alexanderplatz und Rathaus Spandau liegen beidseits der Reform in eindeutigen Bezirken.
        for (const [x,y,before,after] of [[13.413,52.5219,'01','01'],[13.201,52.535,'08','05']]) {
          const ids = Object.keys(geo).filter(id => covers(geo[id], x, y));
          assert.equal(ids.length, 1, key);
          assert.equal(ids[0].slice(0,2), old ? before : after, key);
        }
      }
    } else {
      const brief = key === '11-2026' ? 745233 : 676705;
      assert.equal(sum + brief, land.valid);
      const urns = {};
      for (const r of Object.values(records)) {
        const t = (urns[r.wk] ??= {});
        for (const [p, n] of Object.entries(r.p)) t[p] = (t[p] || 0) + n;
      }
      assert.equal(Object.keys(urns).length, 78);
      for (const [wk, counts] of Object.entries(urns))
        for (const [party, v] of Object.entries(counts)) assert.ok(v <= layers.wk.records[wk].p[party]);
    }
    console.log(key, unit, Object.keys(geo).length, sum);
  }
}
assert.equal(count, 5773);
assert.equal(checkedDistricts, 129);
console.log('5.773 Detailgebiete und 129 historische Berliner Bezirksergebnisse geprüft.');

// Pro Wahlkreis genau eine erstplatzierte Person. Die Briefwahl zählt nur ab Wahlkreisebene.
for (const name of ['erststimmen', 'berlin-erststimmen']) await script('js/' + name + '.js');
await load('atlas/beerst');
Atlas.agh.validate(data.beerst);
const sum = list => list.reduce((a,b) => a+b, 0);
let constituencies = 0, nominees = 0, polling = 0, validFirst = 0, declined = 0;
for (const year of [...years, 2023, 2026]) {
  const key = '11-' + year;
  const { records, areas, land, pollingPlaces } = Atlas.agh.result(key);
  const number = ({1990:120, 1995:90})[year] || 78;
  assert.equal(Object.keys(records).length, number);
  assert.equal(sum(Object.values(land.victories)), number);
  assert.equal(sum(Object.values(land.p)), land.valid);
  assert.equal(Object.keys(areas).length, year < 2001 ? 23 : 12);
  for (const [id, district] of Object.entries(areas)) {
    const list = Object.entries(records).filter(([wk]) => wk.startsWith(id.slice(-2)));
    assert.ok(list.length > 0);
    assert.equal(sum(list.map(([,r]) => r.valid)), district.valid);
  }
  assert.equal(sum(Object.values(areas).map(r => r.valid)), land.valid);
  for (const r of Object.values(records)) {
    const w = r.firstPlace;
    assert.ok(Atlas.direct.valid(w));
    assert.equal(w.name, r.names[w.party]);
    assert.equal(w.valid, sum(Object.values(r.p)));
    assert.equal(w.votes, Math.max(...Object.values(r.p)));
    assert.equal(w.votes, r.p[w.party]);
    assert.equal(w.status === 'annulled', year === 2021);
    if (w.status === 'declined') declined++;
    if (year === 2026) assert.deepEqual(Object.keys(r.p).sort(), Object.keys(r.names).sort());
    else assert.equal(Object.keys(r.names).length, 1);
    constituencies++;
    nominees += Object.keys(r.names).length;
  }
  validFirst += land.valid;
  if (year < 2023) continue;
  const urns = pollingPlaces(await Atlas.parliament.layer(key, 'urn', load, async () => {}));
  assert.equal(Object.keys(urns).length, year === 2026 ? 2542 : 2257);
  const localTotals = {};
  for (const r of Object.values(urns)) {
    assert.equal(r.firstPlace, records[r.parent].firstPlace);
    const t = localTotals[r.parent] ??= {};
    for (const [party, n] of Object.entries(r.p)) t[party] = (t[party] || 0) + n;
    polling++;
  }
  assert.equal(Object.keys(localTotals).length, 78);
  for (const [id, votes] of Object.entries(localTotals))
    for (const [party, n] of Object.entries(votes)) assert.ok(n <= records[id].p[party]);
}
assert.deepEqual([constituencies, nominees, polling, validFirst, declined], [834, 1426, 4799, 16423820, 3]);
const winner = (year, id) => Atlas.agh.result('11-' + year).records[id].firstPlace;
assert.equal(winner(1999, '2203').name, 'Karin Hopfmann');
assert.equal(winner(1999, '2303').name, 'Kerstin Anding');
assert.equal(winner(2023, '0501').name, 'Bettina Meißner');
assert.equal(winner(2026, '0501').name, 'Tommy Tabor');
assert.equal(winner(2026, '0501').votes, 5184);
assert.equal(Atlas.agh.result('11-2026').records['0501'].p.CDU, 5150);
console.log('834 Erstplatzierte, 1.426 Namen und 4.799 Urnenwahlergebnisse geprüft.');

// Brandenburg. Beide Stimmenarten beziehen sich auf dieselbe Geometrie im jeweiligen Jahr.
await load('atlas/bberst');
Atlas.agh.validate(data.bberst, true);
const bbYears = [1990, 1994, 1999, 2004, 2009, 2014, 2019, 2024];
const bbValid = [1263231, 1067758, 1093904, 1159506, 1379851, 983776, 1262613, 1492655];
const bbSecond = [1273906, 1072019, 1102360, 1168909, 1388722, 987321, 1265106, 1501619];
let bbNames = 0, bbWins = 0;
for (const [i, year] of bbYears.entries()) {
  const key = '12-' + year;
  const state = data.parlamente[key];
  const first = Atlas.agh.result(key);
  const { geo, records } = await Atlas.parliament.layer(key, 'wk', load, async () => {});
  assert.equal(Atlas.parliament.options(key)[0][0], 'wk');
  assert.equal(Object.keys(geo).length, 44);
  assert.deepEqual(Object.keys(geo).sort(), Object.keys(records).sort());
  assert.deepEqual(Object.keys(geo).sort(), Object.keys(first.records).sort());
  assert.equal(sum(Object.values(state.seats)), year === 1999 ? 89 : 88);
  assert.equal(sum(Object.values(first.land.victories)), 44);
  assert.equal(first.land.valid, bbValid[i]);
  assert.equal(sum(Object.values(first.land.p)), bbValid[i]);
  assert.equal(sum(Object.values(records).map(r => r.valid)), bbSecond[i]);
  assert.equal(state.valid, bbSecond[i]);
  for (const [party, votes] of Object.entries(state.p))
    assert.equal(sum(Object.values(records).map(r => r.p[party] || 0)), votes, key + ' ' + party);
  for (const [area, r] of Object.entries(first.records)) {
    assert.equal(r.name, records[area].name);
    assert.ok(geo[area].coordinates.length > 0);
    const w = r.firstPlace;
    assert.ok(Atlas.direct.valid(w));
    assert.equal(w.name, r.names[w.party]);
    assert.equal(w.status, 'direct');
    assert.equal(w.votes, Math.max(...Object.values(r.p)));
    assert.equal(w.votes, r.p[w.party]);
    assert.equal(w.valid, sum(Object.values(r.p)));
    if (year === 2024) assert.deepEqual(Object.keys(r.p).sort(), Object.keys(r.names).sort());
    else assert.equal(Object.keys(r.names).length, 1);
    bbNames += Object.keys(r.names).length;
    bbWins++;
  }
  for (const [place, x, y, id] of [
    ['Berlin', 13.405, 52.52, null],
    ['Prignitz', 11.75, 53.075, '01'],
    ['Eberswalde', 13.82, 52.83, year === 1990 ? '14' : year < 2004 ? '15' : '13'],
    ['Königs Wusterhausen', 13.628, 52.30, year === 1990 ? '31' : year < 2004 ? '28' : '27'],
  ]) {
    const ids = Object.keys(geo).filter(k => covers(geo[k], x, y));
    assert.deepEqual(ids, id === null ? [] : [id], key + ' ' + place);
  }
  console.log(key, first.land.valid, state.valid);
}
assert.deepEqual([bbWins, bbNames], [352, 656]);
assert.equal(Atlas.agh.result('12-1990').records['42'].firstPlace.name, 'Marga Beck');
assert.equal(Atlas.agh.result('12-2024').records['01'].firstPlace.votes, 9860);
assert.equal(Atlas.agh.result('12-2024').records['01'].names.CDU, 'Gordon Hoffmann');
console.log('Brandenburg geprüft. 352 Wahlkreise mit je zwei Stimmenarten, 656 namentliche Kandidaturen.');

// Mecklenburg-Vorpommern. Mandate ohne vollständige Stimmenmatrix bleiben getrennt.
await load('atlas/mverst');
Atlas.agh.validate(data.mverst, false, true);
const mvYears = [1994,1998,2002,2006,2011,2016,2021,2026];
const mvFirst = [975055,1073996,965636,816088,680684,803148,910169,1012660];
const mvSecond = [977867,1084611,970031,818061,681375,806419,913863,1015323];
let mvNames = 0;
for (const [i, year] of mvYears.entries()) {
  const k = '13-' + year;
  const {geo, records} = await Atlas.parliament.layer(k,'wk',load, async () => {});
  const first = Atlas.agh.result(k);
  assert.equal(Atlas.parliament.options(k)[0][0], 'wk');
  assert.equal(Object.keys(geo).length,36);
  assert.deepEqual(Object.keys(geo).sort(),Object.keys(records).sort());
  assert.deepEqual(Object.keys(geo).sort(),Object.keys(first.records).sort());
  assert.equal(first.land.valid,mvFirst[i]);
  assert.equal(sum(Object.values(first.land.p)),mvFirst[i]);
  assert.equal(sum(Object.values(first.land.victories)),36);
  assert.equal(sum(Object.values(records).map(r=>r.valid)),mvSecond[i]);
  assert.equal(data.parlamente[k].valid,mvSecond[i]);
  for (const [party,votes] of Object.entries(data.parlamente[k].p))
    assert.equal(sum(Object.values(records).map(r=>r.p[party]||0)),votes);
  for (const [area,r] of Object.entries(first.records)) {
    assert.equal(r.name,records[area].name);
    const w=r.firstPlace;
    assert.ok(Atlas.direct.valid(w));
    assert.equal(w.name,r.names[w.party]);
    assert.equal(w.votes,Math.max(...Object.values(r.p)));
    assert.equal(w.valid,sum(Object.values(r.p)));
    if (year>=2011) assert.deepEqual(Object.keys(r.p).sort(),Object.keys(r.names).sort());
    mvNames+=Object.keys(r.names).length;
  }
  for (const [x,y,id] of [[13.38,54.095,'01'],[11.465,53.891,'10'],[13.405,52.52,null]]) {
    assert.deepEqual(Object.keys(geo).filter(k=>covers(geo[k],x,y)),id ? [id] : [],k);
  }
}
assert.equal(mvNames,1223);
const mv90=await Atlas.parliament.layer('13-1990','wk',load,async()=>{});
assert.equal(data.parlamente['13-1990'].valid,895999);
assert.equal(Object.keys(mv90.geo).length,33);
assert.deepEqual(Object.keys(mv90.records).sort(),Object.keys(mv90.geo).sort());
assert.equal(Object.values(mv90.records).filter(r=>r.winner==='CDU').length,29);
assert.equal(Object.values(mv90.records).filter(r=>r.winner==='SPD').length,4);
for (const r of Object.values(mv90.records)) {
  assert.ok(r.winningShare > 0 && r.winningShare <= 100 && r.firstPlace.name);
  assert.equal(Object.keys(r.p).length,0);
}
assert.equal(mv90.records['14'].winner,'SPD');
assert.equal(mv90.records['14'].winningShare,30.5);
console.log('Mecklenburg-Vorpommern geprüft. 288 Wahlkreisergebnisse mit beiden Stimmen und 33 Direktmandate von 1990.');
// Sachsen. Die drei ältesten Termine kombinieren Archivtabellen mit rekonstruierten Grenzen.
await load('atlas/snerst');
Atlas.agh.validate(data.snerst, false, false, true);
for (const [year,firstTotal,secondTotal] of [
  [1990,2603388,2633422], [1994,1652827,2063782], [1999,2140314,2164072],
  [2004,2052877,2080135], [2009,1786670,1797349], [2014,1630435,1637499],
  [2019,2159850,2166457], [2024,2338810,2347973]
]) {
  const k = '14-' + year;
  const state = data.parlamente[k];
  assert.equal(state.valid, secondTotal);
  let direct, list;
  const complete = year !== 1994;
  if (year < 2004) {
    assert.equal(Atlas.parliament.options(k)[0][0], 'wk');
    const {geo,records,count} = await Atlas.parliament.layer(k,'wk',load,async()=>{});
    const ids = Object.keys(state.archive).sort();
    assert.equal(count,year === 1990 ? 80 : 60);
    assert.deepEqual(Object.keys(geo).sort(),ids);
    assert.deepEqual(Object.keys(records).sort(),ids);
    const first = complete ? Atlas.agh.result(k).records : null;
    if (complete) assert.deepEqual(Object.keys(first).sort(),ids);
    for (const id of ids) {
      const row = state.archive[id];
      assert.equal(records[id].name,row.name);
      assert.deepEqual(records[id].p,row.second.p);
      if (complete) assert.deepEqual(first[id].p,row.first.p);
    }
    const points = year === 1990
      ? [['78',12.13,50.50],['29',14.988,51.153],['32',14.42,51.18],
         ['47',13.6536,51.027],['80',12.37,50.48],['25',14.243,51.437]]
      : [['02',12.13,50.50],['58',14.988,51.153],['52',14.42,51.18],
         ['44',13.738,51.05],['30',12.375,51.34],['12',12.925,50.833],['09',12.49,50.717],
         [year === 1994 ? '16' : '15',12.974,50.77],
         [year === 1994 ? '25' : '28',12.268,51.3],
         [year === 1994 ? '41' : '42',13.646,51.038]];
    for (const [wk,x,y] of points)
      assert.deepEqual(ids.filter(id=>covers(geo[id],x,y)),[wk],k + ' · Wahlkreis ' + wk);
    direct = complete ? Object.values(first) : Object.values(state.archive).flatMap(row => row.first ? [row.first] : []);
    list = Object.values(records);
    if (!complete) {
      // Nur die 49 belegten Wahlkreise, kein hochgerechnetes Landesergebnis.
      assert.equal(state.first, undefined);
      assert.equal(direct.length,49);
      assert.ok(!state.archive['12'].first);
    }
  } else {
    assert.equal(Atlas.parliament.options(k)[0][0], 'wk');
    const {geo,records} = await Atlas.parliament.layer(k,'wk',load,async()=>{});
    const result = Atlas.agh.result(k);
    assert.equal(Object.keys(geo).length,60);
    assert.deepEqual(Object.keys(geo).sort(),Object.keys(records).sort());
    assert.deepEqual(Object.keys(geo).sort(),Object.keys(result.records).sort());
    list = Object.values(records);
    direct = Object.values(result.records);
    for (const row of direct) {
      assert.ok(Atlas.direct.valid(row.firstPlace));
      assert.equal(row.firstPlace.votes,Math.max(...Object.values(row.p)));
    }
    for (const [x,y] of [[13.738,51.05],[12.375,51.340],[12.925,50.833]])
      assert.equal(Object.values(geo).filter(g=>covers(g,x,y)).length,1);
    if (year === 2019) {
      const maps = await Atlas.parliament.saxony2019(load);
      assert.equal(Object.keys(maps).length,419);
      assert.deepEqual(Object.keys(maps).sort(),Object.keys(state.areas).sort());
      assert.ok(covers(maps['14612000'],13.738,51.05));
      assert.match(state.areas['14521080'].note,/Zschorlau/);
      assert.equal(Object.values(state.areas).filter(a=>a.note).length,199);
      for (const [all,parts] of [[state,state.areas],[result.land,result.areas]]) {
        assert.equal(sum(Object.values(parts).map(row=>row.valid)),all.valid);
        for (const [party,votes] of Object.entries(all.p))
          assert.equal(sum(Object.values(parts).map(row=>row.p[party]||0)),votes);
      }
    }
  }
  for (const r of [...direct,...list]) assert.equal(r.valid,sum(Object.values(r.p)));
  assert.equal(sum(direct.map(t=>t.valid)),firstTotal);
  assert.equal(sum(list.map(t=>t.valid)),secondTotal);
  for (const [party,votes] of Object.entries(state.p))
    assert.equal(sum(list.map(row=>row.p[party]||0)),votes);
  if (complete) {
    const land = Atlas.agh.result(k).land;
    assert.equal(land.valid,firstTotal);
    assert.equal(sum(Object.values(land.victories)),direct.length);
    for (const [party,votes] of Object.entries(land.p))
      assert.equal(sum(direct.map(row=>row.p[party]||0)),votes);
  }
}
console.log('Sachsen geprüft. 500 Wahlkreisflächen, 500 Listen- und 489 Direktstimmenergebnisse, 300 Wahlkreissieger und 419 Gemeinden.');

// Die Abgrenzung änderte sich in verschiedenen Jahren. Prüfpunkte in den Ortskernen.
for (const [year, valid, seats] of [
  [1992,4949199,146], [1996,4784129,155], [2001,4530763,128],
  [2006,3960615,139], [2011,4983719,138], [2016,5361250,143],
]) {
  const key = '08-' + year;
  const state = data.parlamente[key];
  const { geo, records } = await Atlas.parliament.layer(key, 'wk', load, async () => {});
  assert.equal(Atlas.parliament.options(key)[0][0], 'wk');
  assert.equal(Object.keys(geo).length, 70);
  assert.equal(Object.keys(records).length, 70);
  assert.equal(state.total, seats);
  assert.equal(state.valid, valid);
  assert.equal(Object.values(records).reduce((s,r) => s+r.valid,0), valid);
  for (const [party,votes] of Object.entries(state.p))
    assert.equal(Object.values(records).reduce((s,r) => s+r.p[party],0), votes, key + ' ' + party);
  assert.match(records['01'].note, /eine Stimme/);
  assert.match(records['01'].note, /rekonstruiert/);
  assert.doesNotMatch(records['01'].note, /Zweitstimmen/);
  if (year === 2001) assert.equal(records['05'].valid,70372);
  for (const [town, x, y, id] of [
    ['Hirrlingen',8.890761,48.413744,'62'], ['Starzach',8.811862,48.433595,'62'],
    ['Ehningen',8.941,48.658,year < 2006 ? '06' : '05'],
    ['Gärtringen',8.901,48.642,year < 2011 ? '06' : '05'],
    ['Erlenbach',9.269,49.172,year >= 2006 && year < 2011 ? '18' : '20'],
    ['Hedelfingen',9.254,48.757,year < 2011 ? '02' : '04'],
    ['Stuttgart-Mitte',9.1795,48.7785,'01']
  ]) assert.deepEqual(Object.keys(geo).filter(k => covers(geo[k],x,y)),[id],key + ' ' + town);
}
console.log('Baden-Württemberg 1992–2016 · 420 Wahlkreisergebnisse und Gebietswechsel geprüft.');

await load('atlas/sterst');
Atlas.agh.validate(data.sterst, false, false, false, true);
for (const [year, n, outlines, direct, list, seats] of [[1990,49,39,1404951,1412512,106],
  [1994,49,44,1142919,1134430,99],
  [1998,49,45,1468929,1495531,116],
  [2002,49,45,1157866,1160985,115],
  [2006,45,45,895769,902254,97],
  [2011,45,45,991186,993502,105],
  [2016,43,43,1112249,1122877,87],
  [2021,41,41,1061519,1063697,97],
  [2026,41,41,1312713,1315282,83]]) {
  const k = '15-' + year;
  const { geo, records } = await Atlas.parliament.layer(k, 'wk', load, async () => {});
  const first = Atlas.agh.result(k);
  assert.equal(first.land.valid, direct);
  assert.equal(data.parlamente[k].valid, list);
  assert.equal(data.parlamente[k].total, seats);
  assert.equal(Object.keys(geo).length, outlines);
  assert.equal(Object.keys(records).length, n);
  const ids = Object.keys(geo).flatMap(id => Atlas.parliament.members(k, id));
  assert.equal(ids.length, n);
  assert.equal(new Set(ids).size, n);
  for (const id of ids) {
    assert.ok(geo[Atlas.parliament.footprint(k, id)]);
    assert.ok(first.records[id].firstPlace.name);
    assert.ok(records[id].valid);
  }
  for (const [party,votes] of Object.entries(data.parlamente[k].p))
    assert.equal(Object.values(records).reduce((s,r) => s+r.p[party],0), votes, k + ' ' + party);
  if (year === 1998) assert.ok(covers(geo['15'],11.05,51.895));
}
console.log('Sachsen-Anhalt 1990–2026 · 411 Wahlkreise und Direktgewählte geprüft');

// Baden-Württemberg führte das Zweistimmensystem 2026 ein.
await load('atlas/bwerst');
Atlas.agh.validateBW(data.bwerst);
{
  const k = '08-2026';
  const direct = Atlas.agh.result(k);
  const second = await Atlas.parliament.layer(k, 'wk', load, async () => {});
  assert.equal(direct.land.valid, 5359187);
  assert.equal(data.parlamente[k].valid, 5375109);
  assert.deepEqual({ ...direct.land.victories }, { CDU: 56, 'GRÜNE': 13, AfD: 1 });
  assert.equal(Object.keys(direct.records).length, 70);
  let names = 0;
  for (const [id,r] of Object.entries(direct.records)) {
    assert.ok(second.geo[id]);
    assert.equal(r.name, second.records[id].name);
    assert.ok(Atlas.direct.valid(r.firstPlace));
    assert.equal(r.firstPlace.votes, Math.max(...Object.values(r.p)));
    assert.deepEqual(Object.keys(r.p).sort(), Object.keys(r.names).sort());
    names += Object.keys(r.names).length;
  }
  assert.equal(names, 571);
  assert.equal(direct.records['02'].firstPlace.name, 'Cem Özdemir');
  assert.equal(direct.records['02'].names.CDU, 'Dr. Klaus Nopper');
  assert.equal(direct.records['04'].p['BÜNDNIS DEUTSCHLAND'], 227);
  assert.equal(direct.records['05'].p.Einzelbewerbungen, 452);
  assert.equal(direct.records['17'].p.PIRATEN, 1191);
  console.log('Baden-Württemberg 2026 · 70 Direktmandate und 571 Kandidaturen geprüft');
}

await load('atlas/therst');
Atlas.agh.validateTH(data.therst);
for (const [year, direct, list, seats, names] of [[1990,1391717,1403354,89,44],
  [1994,1414998,1421748,88,44],
  [1999,1155491,1161181,88,44],
  [2004,1000208,1010578,88,214],
  [2009,1050402,1054297,88,273],
  [2014,934457,941719,91,279],
  [2019,1100040,1108388,90,322],
  [2024,1188509,1207883,88,270]]) {
  const k = '16-' + year;
  const { geo, records } = await Atlas.parliament.layer(k, 'wk', load, async () => {});
  const first = Atlas.agh.result(k);
  assert.equal(Atlas.parliament.options(k)[0][0], 'wk');
  assert.equal(first.land.valid, direct);
  assert.equal(data.parlamente[k].valid, list);
  assert.equal(data.parlamente[k].total, seats);
  assert.equal(Object.keys(geo).length, 44);
  assert.equal(Object.keys(records).length, 44);
  assert.equal(Object.keys(first.records).length, 44);
  assert.equal(Object.values(records).reduce((s,r) => s+r.valid,0), list);
  assert.equal(Object.values(first.records).reduce((s,r) => s+Object.keys(r.names).length,0), names);
  for (const [id,r] of Object.entries(first.records)) {
    assert.ok(geo[id] && records[id].name === r.name);
    assert.ok(Atlas.direct.valid(r.firstPlace));
    assert.equal(r.firstPlace.votes, Math.max(...Object.values(r.p)));
    assert.equal(Object.keys(r.names).length, year < 2004 ? 1 : Object.keys(r.p).length);
  }
  for (const [party,votes] of Object.entries(data.parlamente[k].p))
    assert.equal(Object.values(records).reduce((s,r) => s+r.p[party],0), votes, k + ' ' + party);
  assert.ok(covers(geo['01'],10.137,51.376));
  assert.ok(covers(geo[year === 1990 ? '20' : '32'],11.328,50.981));
  if (year === 2024) assert.equal(first.records['01'].names['Die Linke'], 'Carolin Held');
}
console.log('Thüringen 1990–2024 · 352 Wahlkreisergebnisse und 1.490 namentliche Kandidaturen geprüft');
