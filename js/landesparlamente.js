'use strict';
// Wahlkreise und Urnenwahlbezirke. Die Ortsauswahl wird nur im Browser aufgelöst.
Atlas.parliament = (() => {
  // Die Wahlkreistabellen der 1990er gehören bereits zum Paket parlamente.
  // Einige amtliche Karten enthalten nur einen gemeinsamen Umriss für mehrere Wahlkreise.
  const stGroups = {"15-1990":{"12-16":["12","13","14","15","16"],"25-26":["25","26"],"30-35":["30","31","32","33","34","35"]},"15-1994":{"10-14":["10","11","12","13","14"],"28-29":["28","29"]},"15-1998":{"10-14":["10","11","12","13","14"]},"15-2002":{"10-14":["10","11","12","13","14"]}};
  const stCounts = {"st90wk":39,"st94wk":44,"st98wk":45,"st02wk":45,"st06wk":45,"st11wk":45,"st16wk":43,"st21wk":41,"st26wk":41};
  const members = (k, id) => stGroups[k]?.[id] || [id];
  const footprint = (k, id) => Object.keys(stGroups[k] || {}).find(g => members(k, g).includes(id)) || id;
  const archiveCounts = { sn90wk: 80, sn94wk: 60, sn99wk: 60 };
  const files = {
    th90wk: ["land-th90wk-3b8e51e446"],
    th94wk: ["land-th94wk-5e4401d1a1"],
    th99wk: ["land-th99wk-017a8f5103"],
    th04wk: ["land-th04wk-729dc82db9"],
    th09wk: ["land-th09wk-30902fb99f"],
    th14wk: ["land-th14wk-49eb87bb30"],
    th19wk: ["land-th19wk-dd7e86704c"],
    th24wk: ["land-th24wk-80d7f8d498"],
    st90wk: ["land-st90wk-7381d8463f"],
    st94wk: ["land-st94wk-80f36545d6"],
    st98wk: ["land-st98wk-22d8d057af"],
    st02wk: ["land-st02wk-bc781cbb8f"],
    st06wk: ["land-st06wk-04e332f4bf"],
    st11wk: ["land-st11wk-a1ce95809c"],
    st16wk: ["land-st16wk-c7c850d91c"],
    st21wk: ["land-st21wk-a1999d1c1d"],
    st26wk: ["land-st26wk-d3191c8994"],
    sn90wk: ["land-sn90wk-b18ea281b5"],
    sn94wk: ["land-sn94wk-08c251aa1a"],
    sn99wk: ["land-sn99wk-34433f48a6"],
    sn04wk: ["land-sn04wk-cbe489c761"],
    sn09wk: ["land-sn09wk-04a0b920ed"],
    sn14wk: ["land-sn14wk-0270e7d7d0"],
    sn19gem: ["land-sn19gem-9a1fde3333"],
    sn19wk: ["land-sn19wk-e1ecdfa4fd"],
    sn24wk: ["land-sn24wk-d5baf12bb1"],
    mv02wk: ['land-mv02wk-320bb4ffec'],
    mv11wk: ['land-mv11wk-08777d3212'],
    mv16wk: ['land-mv16wk-a6e30144ee'],
    mv21wk: ['land-mv21wk-70e7a31a80'],
    mv26wk: ['land-mv26wk-e977128da8'],
    mv90wk: ['land-mv90wk-4f2a613317'],
    mv94wk: ['land-mv94wk-1df9cb20ed'],
    bb90wk: ['land-bb90wk-7551f79df1'],
    bb94wk: ['land-bb94wk-e2d7085486'],
    bb99wk: ['land-bb99wk-4a41817d00'],
    bb09wk: ['land-bb09wk-4bcfde8fcb'],
    bb14wk: ['land-bb14wk-89b98ad8e2'],
    bb19wk: ['land-bb19wk-3d1904e1e7'],
    bb24wk: ['land-bb24wk-ecda38866a'],
    be90wk: ['land-be90wk-0fff7fc123'],
    be95wk: ['land-be95wk-7f69c6f57b'],
    be99wk: ['land-be99wk-b97d330f77'],
    be99bz: ['land-be99bz-51237438f6'],
    be01wk: ['land-be01wk-6d9d45d1ef'],
    be06wk: ['land-be06wk-9259aa296c'],
    be11wk: ['land-be11wk-a5a4e9d2f1'],
    be16wk: ['land-be16wk-eb1b24c50b'],
    be23wk: ['land-be23wk-2c5648a3c1'],
    be23urn: ['land-be23urn-b81a71bd9f', 'land-be23urn-859f617c63'],
    be26wk: ['land-be26wk-9167442812'],
    be26urn: ['land-be26urn-6fd4380031', 'land-be26urn-17792b6f31'],
    bw01wk: ["land-bw01wk-392c33f098"],
    bw06wk: ["land-bw06wk-cdf3803c54"],
    bw11wk: ["land-bw11wk-cd8f89745c"],
    bw16wk: ["land-bw16wk-821d358123"],
    bw26wk: ['land-bw26wk-e8076bc6ef', 'land-bw26wk-2775bc15cb', 'land-bw26wk-354a1e103e'],
  };
  // Anzahl der Gebiete, gültige Stimmen und Kontrollsummen in der Reihenfolge der Parteien.
  const checks = {
    th90wk: [44,1403354,[637055,3639,10865,11712,4705,45979,130035,136464,3096,90829,319376,9599]],
    th94wk: [44,1421748,[605608,420236,235556,45651,64041,15060,3223,18298,6284,3115,4676]],
    th99wk: [44,1161181,[592474,214801,247906,21617,1905,36386,8766,6099,13001,2751,3574,1918,9983]],
    th04wk: [44,1010578,[434088,263717,146297,45649,2135,8509,19797,36483,26302,1842,15695,2317,4400,3347]],
    th09wk: [44,1054297,[329302,288915,195363,64912,4488,80600,40811,45451,4455]],
    th14wk: [44,941719,[315104,265428,116889,23359,53407,99545,1670,15864,1177,34049,5538,9689]],
    th19wk: [44,1108388,[241049,343780,90987,259382,57474,6044,55493,4044,12524,724,11936,2700,2362,856,5916,2945,4833,5339]],
    th24wk: [44,1207883,[157689,396711,285097,73126,38275,13591,12112,2389,3721,1327,5309,190664,5709,15385,6778]],
    st90wk: [49,1412512,[550815,367254,190800,169319,74696,24144,15628,8992,4589,2193,1924,1560,598]],
    st94wk: [49,1134430,[390077,386020,225243,57739,40560,15478,6756,6041,3051,1781,1063,621]],
    st98wk: [49,1495531,[536501,329282,293475,192352,63250,48542,11434,10239,6355,4101]],
    st02wk: [49,1160985,[433521,236484,231732,154145,52589,22696,9733,7761,4251,2617,1710,1539,1153,1054]],
    st06wk: [45,902254,[326721,217295,192754,60209,32117,26905,14499,7325,4323,4125,4060,3363,3356,2562,991,957,692]],
    st11wk: [45,993502,[323019,235011,213611,70922,45826,38173,28193,15724,13828,3722,2321,1653,1499]],
    st16wk: [43,1122877,[334139,272496,183290,119368,58209,54565,24269,21230,16611,11653,9874,5917,4763,4184,2309]],
    st21wk: [41,1063697,[394810,221487,116927,89475,68277,63145,33291,15623,15279,8583,7768,6238,5109,3951,3815,2888,1649,1613,1405,1062,827,475]],
    st26wk: [41,1315282,[575971,226605,122296,117494,112558,69355,33986,15391,14354,7479,7296,4340,3487,2773,1897]],
    sn04wk: [60, 2080135, [855203, 490488, 204438, 190909, 122605, 106771, 34068, 19377, 13880, 11299, 11201, 11133, 8763]],
    sn09wk: [60, 1797349, [722983, 370359, 187261, 178867, 114963, 100834, 36932, 34651, 24287, 7571, 4401, 4093, 3346, 3036, 2230, 1535]],
    sn14wk: [60, 1637499, [645414, 309581, 202396, 159611, 93857, 81051, 61840, 26434, 18611, 18157, 11588, 3340, 3149, 2470]],
    sn19wk: [60, 2166457, [695560, 595671, 224354, 187015, 167289, 97438, 72897, 33618, 33476, 12947, 11652, 7806, 6632, 6000, 4305, 3948, 2268, 1951, 1630]],
    sn24wk: [60, 2347973, [749114, 719279, 277568, 172021, 119980, 104891, 53027, 52100, 23606, 20995, 19752, 6772, 6718, 6474, 4486, 4370, 3283, 1955, 1582]],
    mv02wk: [36, 970031, [394118, 304125, 159065, 45676, 25402, 16483, 7718, 6517, 2930, 2442, 2129, 1585, 1312, 529]],
    mv06wk: [36, 818061, [247312, 235350, 137253, 78440, 59845, 27642, 9463, 5602, 4281, 3547, 3131, 1957, 1882, 951, 774, 631]],
    mv11wk: [36, 681375, [242251, 156969, 125528, 59004, 40642, 18943, 12727, 10538, 7782, 1669, 1493, 1133, 868, 651, 598, 579]],
    mv16wk: [36, 806419, [246395, 167852, 153115, 106256, 38836, 24521, 24322, 9674, 6799, 6603, 5051, 4740, 3935, 3753, 2423, 1315, 829]],
    mv21wk: [36, 913863, [361769, 152775, 121583, 90881, 57554, 52963, 15221, 15212, 10075, 7063, 7023, 3883, 3706, 3348, 2331, 2030, 1631, 1105, 936, 827, 727, 563, 436, 221]],
    mv26wk: [36, 1015323, [388050, 360396, 66381, 57577, 49628, 49129, 11121, 10419, 4797, 3827, 2768, 2551, 1983, 1906, 1251, 967, 936, 821, 815]],
    mv94wk: [36, 977867, [368206, 288431, 221814, 37498, 36035, 9974, 4764, 3938, 2248, 1607, 1429, 1131, 792]],
    mv98wk: [36, 1084611, [371885, 327948, 264299, 31194, 29240, 17062, 15619, 11531, 5809, 4225, 2649, 1974, 1176]],
    bb90wk: [44, 1273906, [487134, 374572, 170804, 84501, 81725, 36238, 14631, 12552, 4362, 2721, 1823, 1666, 1177]],
    bb94wk: [44, 1072019, [580422, 200700, 200628, 31033, 23541, 12140, 10405, 4240, 3199, 2425, 1932, 1354]],
    bb99wk: [44, 1102360, [433521, 292634, 257309, 58247, 21410, 20472, 8137, 7008, 3622]],
    bb04wk: [44, 1168909, [372942, 326801, 227062, 71041, 42091, 38890, 30843, 11875, 11006, 10470, 9993, 5990, 4114, 3707, 2084]],
    bb09wk: [44, 1388722, [458840, 377112, 274825, 100123, 78550, 35544, 23296, 15903, 7905, 6896, 4452, 3132, 2144]],
    bb14wk: [44, 987321, [315202, 226835, 183178, 120077, 60767, 26317, 21605, 14595, 14376, 2345, 2024]],
    bb19wk: [44, 1265106, [331238, 297484, 196988, 136364, 135558, 63851, 51660, 32959, 8712, 7237, 3055]],
    bb24wk: [44, 1501619, [463800, 438904, 202421, 181716, 62057, 44706, 38573, 30041, 13584, 12475, 6633, 3878, 1810, 1021]],
    be90wk: [120, 2019198, [815382, 614075, 184820, 143080, 100839, 87891, 62041, 5160, 4539, 1371]],
    be95wk: [90, 1669186, [625005, 393245, 244196, 219990, 45462, 42391, 28356, 15025, 13100, 9483, 7716, 6527, 6172, 4965, 4309, 1944, 1185, 82, 33]],
    be99wk: [78, 1563576, [637311, 349731, 276869, 155322, 41814, 34280, 17559, 16732, 13038, 7583, 3390, 3084, 2980, 1745, 1409, 531, 198]],
    be01wk: [78, 1623338, [481772, 385692, 366292, 160953, 148066, 22093, 21836, 15110, 13396, 3304, 1889, 1382, 1182, 371]],
    be06wk: [78, 1377355, [424054, 294026, 185185, 180865, 104584, 52884, 40504, 35229, 11922, 11707, 10066, 4601, 3797, 3476, 2578, 2375, 2335, 1846, 1748, 1390, 986, 632, 565]],
    be11wk: [78, 1461185, [413332, 341158, 257063, 171050, 130105, 31241, 26943, 21654, 17838, 14073, 12861, 8012, 3618, 2332, 1940, 1690, 1676, 1421, 1272, 834, 671, 401]],
    be16wk: [78, 1635169, [352430, 287997, 255701, 248324, 231492, 109500, 31924, 30620, 28332, 18159, 9459, 7854, 7288, 6658, 3473, 2046, 1286, 856, 839, 636, 295]],
    be21wk: [78, 1821664, [390329, 343871, 328587, 256063, 145712, 130201, 40128, 32800, 23055, 20205, 18853, 15297, 12654, 8910, 8059, 7899, 7440, 4887, 4261, 3880, 3587, 2486, 2446, 2359, 2349, 1713, 1263, 970, 575, 492, 174, 95, 55, 9]],
    be23wk: [
      78,
      1516860,
      [
        428228, 279017, 278964, 185119, 137871, 70416, 36273, 21570, 14047, 8342, 6447, 6326, 6275, 5145,
        4103, 3923, 3902, 3768, 2993, 2659, 2517, 1790, 1674, 1591, 1137, 801, 786, 475, 409, 163, 69, 44, 16,
      ],
    ],
    be23urn: [
      2257,
      840155,
      [
        224258, 151128, 147341, 107534, 95117, 36704, 20641, 12355, 7550, 5665, 3574, 4498, 3251, 3031, 2068,
        1815, 1898, 2013, 1590, 1546, 1381, 950, 889, 1043, 599, 535, 489, 265, 266, 94, 38, 24, 5,
      ],
    ],
    be26wk: [
      78,
      1825672,
      [
        468391, 342746, 296718, 260896, 221116, 86350, 46384, 38678, 37950, 13349, 5700, 2560, 2051, 1518,
        663, 521, 81,
      ],
    ],
    be26urn: [
      2542,
      1080439,
      [
        287020, 181330, 217905, 137036, 118465, 57537, 23548, 22370, 19847, 7926, 3101, 1448, 1228, 842, 428,
        369, 39,
      ],
    ],
    bw92wk: [70, 4949199, [1960016,1454477,539014,467781,291199,93604,44416,28719,27272,23255,1577,794,644,595,183,15653]],
    bw96wk: [70, 4784129, [1974619,1199123,580801,458478,437228,69775,23250,12171,10512,6184,1863,1794,1146,571,551,440,416,310,4897]],
    bw01wk: [70, 4530763, [2029806,1508358,367580,350383,198534,32451,20528,8988,7649,1164,667,582,445,437,178,142,2871]],
    bw06wk: [70, 3960615, [1748766,996207,462889,421994,121753,100081,29219,26759,21761,8279,7410,5915,866,767,742,556,433,182,144,5892]],
    bw11wk: [70, 4983719, [1943912,1206182,1152594,262784,139700,103618,56723,48227,42539,10420,4652,3463,2490,1862,1285,384,307,105,104,2368]],
    bw16wk: [70, 5361250, [1623107,1447462,809564,679727,445498,156240,54713,38517,23609,21775,17488,17475,17048,4647,877,718,602,480,214,166,144,49,1130]],
    bw21wk: [
      70,
      4859651,
      [
        1586192, 1168975, 535489, 508429, 473485, 173317, 146259, 59463, 48497, 42685, 41128,
        37819, 22782, 4081, 2878, 1005, 976, 975, 468, 178, 107, 4463,
      ],
    ],
    bw26wk: [
      70,
      5375109,
      [
        1623208, 1595929, 1010574, 298297, 236975, 235598, 102716, 76439, 49827, 45842, 22765, 15126, 12533,
        11323, 9339, 9017, 7315, 3649, 3526, 2764, 2347,
      ],
    ],
  };
  const datasets = {
    '16-1990': { wk: 'th90wk' },
    '16-1994': { wk: 'th94wk' },
    '16-1999': { wk: 'th99wk' },
    '16-2004': { wk: 'th04wk' },
    '16-2009': { wk: 'th09wk' },
    '16-2014': { wk: 'th14wk' },
    '16-2019': { wk: 'th19wk' },
    '16-2024': { wk: 'th24wk' },
    '15-1990': { wk: 'st90wk' },
    '15-1994': { wk: 'st94wk' },
    '15-1998': { wk: 'st98wk' },
    '15-2002': { wk: 'st02wk' },
    '15-2006': { wk: 'st06wk' },
    '15-2011': { wk: 'st11wk' },
    '15-2016': { wk: 'st16wk' },
    '15-2021': { wk: 'st21wk' },
    '15-2026': { wk: 'st26wk' },
    '14-1990': { wk: 'sn90wk' },
    '14-1994': { wk: 'sn94wk' },
    '14-1999': { wk: 'sn99wk' },
    '14-2004': { wk: 'sn04wk' },
    '14-2009': { wk: 'sn09wk' },
    '14-2014': { wk: 'sn14wk' },
    '14-2019': { wk: 'sn19wk' },
    '14-2024': { wk: 'sn24wk' },
    '13-1990': { wk: 'mv90wk' },
    '13-1994': { wk: 'mv94wk' },
    '13-1998': { wk: 'mv98wk' },
    '13-2002': { wk: 'mv02wk' },
    '13-2006': { wk: 'mv06wk' },
    '13-2011': { wk: 'mv11wk' },
    '13-2016': { wk: 'mv16wk' },
    '13-2021': { wk: 'mv21wk' },
    '13-2026': { wk: 'mv26wk' },
    '12-1990': { wk: 'bb90wk' },
    '12-1994': { wk: 'bb94wk' },
    '12-1999': { wk: 'bb99wk' },
    '12-2004': { wk: 'bb04wk' },
    '12-2009': { wk: 'bb09wk' },
    '12-2014': { wk: 'bb14wk' },
    '12-2019': { wk: 'bb19wk' },
    '12-2024': { wk: 'bb24wk' },
    '11-1990': { wk: 'be90wk' },
    '11-1995': { wk: 'be95wk' },
    '11-1999': { wk: 'be99wk' },
    '11-2001': { wk: 'be01wk' },
    '11-2006': { wk: 'be06wk' },
    '11-2011': { wk: 'be11wk' },
    '11-2016': { wk: 'be16wk' },
    '11-2021': { wk: 'be21wk' },
    '08-1992': { wk: 'bw92wk' },
    '08-1996': { wk: 'bw96wk' },
    '08-2001': { wk: 'bw01wk' },
    '08-2006': { wk: 'bw06wk' },
    '08-2011': { wk: 'bw11wk' },
    '08-2016': { wk: 'bw16wk' },
    '08-2021': { wk: 'bw21wk' },
    '08-2026': { wk: 'bw26wk' },
    '11-2026': { urn: 'be26urn', wk: 'be26wk' },
    '11-2023': { urn: 'be23urn', wk: 'be23wk' },
  };
  const names = { urn: 'Urnenwahlbezirke', wk: 'Wahlkreise', land: 'Landesergebnis' };
  const labels = {
    '14-2019': 'Gemeinden',
    ...Object.fromEntries(Object.keys(datasets).filter((k) => k.startsWith('11-')).map((k) => [k, 'Bezirke'])),
    '12-2024': 'Gemeinden und Ämter',
    '14-2024': 'Gemeinden',
    '13-2021': 'Kreise und kreisfreie Städte',
    '13-2026': 'Kreise und kreisfreie Städte',
    '15-2021': 'Kreise und kreisfreie Städte',
    '15-2026': 'Kreise und kreisfreie Städte',
  };
  function options(k) {
    const pairs = [];
    if (datasets[k]?.urn) pairs.push(['urn', 'Urnenwahlbezirke · ohne Briefwahl']);
    if (k === '13-1990') pairs.push(['wk', 'Wahlkreise · Direktmandate']);
    else if (k.startsWith('16-') && k < '16-2024') pairs.push(['wk', 'Wahlkreise · rekonstruiert']);
    else if (k.startsWith('08-') && k < '08-2021') pairs.push(['wk', 'Wahlkreise · rekonstruiert']);
    else if (archiveCounts[datasets[k]?.wk]) pairs.push(['wk', 'Wahlkreise · rekonstruiert']);
    else if (datasets[k]?.wk) pairs.push(['wk', 'Wahlkreise · mit Briefwahl']);
    if (labels[k]) pairs.push(['area', labels[k] + (k.startsWith('11-') ? ' · mit Briefwahl' : '')]);
    pairs.push(['land', names.land]);
    return pairs;
  }
  function validate(pack) {
    if (!pack || Object.keys(pack).length !== Object.keys(checks).length)
      throw Error('Wahldaten unvollständig');
    for (const [key, [count, total, expected]] of Object.entries(checks)) {
      const { parties, rows } = pack[key];
      if (
        !Array.isArray(parties) ||
        parties.length !== expected.length ||
        new Set(parties).size !== parties.length ||
        !parties.every((p) => typeof p === 'string' && p.length > 0) ||
        Object.keys(rows).length !== count
      )
        throw Error('Gebiete oder Parteien fehlen');
      const sums = parties.map(() => 0);
      for (const [id, row] of Object.entries(rows)) {
        if (!Array.isArray(row) || row.length !== parties.length + 2 || typeof row[1] !== 'string')
          throw Error('Zeile unvollständig');
        if (key.endsWith('urn')) {
          const parent = pack[key.slice(0, 4) + 'wk'].rows[row[0]];
          if (!parent || row[0].slice(0, 2) !== id.slice(0, 2)) throw Error('Zuordnung zum Wahlkreis fehlt');
        } else if (!row[1]) throw Error('Wahlkreisname fehlt');
        const counts = row.slice(2);
        if (!counts.every((n) => Number.isSafeInteger(n) && n >= 0) || !counts.some((n) => n > 0))
          throw Error('Ungültige Stimmenanzahl');
        counts.forEach((v, i) => {
          sums[i] += v;
        });
      }
      if (sums.some((v, i) => v !== expected[i]) || sums.reduce((a, b) => a + b, 0) !== total)
        throw Error('Stimmensummen weichen ab');
    }
  }
  const boundary = {},
    pending = new Map(),
    ready = new Map();
  function add(key, chunk) {
    if (!Object.hasOwn(files, key)) throw Error('Unbekannter Gebietsstand');
    const shapes = (boundary[key] ??= {});
    for (const [id, bytes] of Object.entries(chunk)) shapes[id] = Atlas.wk.decode(bytes, 7);
  }
  function geometry(key, load) {
    if (!pending.has(key))
      pending.set(
        key,
        Promise.all(files[key].map((file) => load('atlas/' + file)))
          .then(() => {
            const shapes = boundary[key];
            const count = stCounts[key] || archiveCounts[key] || (key === 'sn19gem' ? 419 : key === 'be99bz' ? 23 : key === 'mv90wk' ? 33 : checks[key][0]);
            if (Object.keys(shapes).length !== count) throw Error('Grenzen fehlen');
            return shapes;
          })
          .catch((e) => {
            pending.delete(key);
            throw e;
          }),
      );
    return pending.get(key);
  }
  // Unter „Vor Ort“ dieselben Dateien für alle Punkte anfordern.
  function preload(load) {
    return Promise.allSettled(Object.keys(files).map((key) => geometry(key, load)));
  }
  async function layer(k, level, load, extra) {
    const key = datasets[k]?.[level];
    if (!key) return;
    if (ready.has(key)) return ready.get(key);
    if (archiveCounts[key]) {
      const [geo] = await Promise.all([geometry(key, load), extra('parlamente')]);
      const { archive } = Atlas.extra.parlamente[k];
      const count = archiveCounts[key];
      if (Object.keys(archive).length !== count) throw Error('Wahlkreistabelle unvollständig');
      const records = {};
      // Jahr und zweistellige Wahlkreisnummer zusammen bilden den Schlüssel.
      for (let i = 1; i <= count; i++) {
        const id = String(i).padStart(2, '0');
        const row = archive[id];
        if (!geo[id] || !row?.second) throw Error('Wahlkreis ' + id + ' fehlt für ' + k);
        records[id] = {
          ...row.second, name: row.name, year: k.slice(3),
          areaLabel: 'Wahlkreis ' + id + ' · ' + row.name + (row.first ? '' : ' · nur Liste'),
          note: 'Listenstimmen.' + accuracy(k),
        };
      }
      const result = { geo, records, unit: names.wk, count };
      ready.set(key, result);
      return result;
    }
    // Nach Abgleich der Gemeindelisten und beider Grenzdateien ist der Zuschnitt identisch.
    // Grenzen nur einmal laden, die Stimmen bleiben nach Wahljahr getrennt.
    // Die Berliner Wiederholungswahl 2023 nutzt den Gebietsstand der Hauptwahl 2021.
    // 1990 sind nur Sieger und gerundete Anteile belegt. Keine fiktiven Stimmzahlen.
    if (key === 'mv90wk') {
      const [geo] = await Promise.all([geometry(key, load), extra('parlamente')]);
      const records = {};
      for (const [id, [name, person, party, share]] of Object.entries(Atlas.extra.parlamente[k].directOnly)) {
        if (!geo[id]) throw Error('Grenzen für 1990 fehlen');
        records[id] = { name, areaLabel: 'Wahlkreis ' + id + ' · ' + name, year: '1990',
          firstPlace: { name: person, party, status: 'direct' }, names: { [party]: person },
          winningShare: share, winner: party, p: {}, list: [party],
          note: 'Nur der gerundete Erststimmenanteil der gewählten Person ist verfügbar.' +
            (id === '14' ? ' Wolfgang Schulz kandidierte auf dem Wahlvorschlag der SPD.' : '') + accuracy(k) };
      }
      const result = { geo, records, unit: names.wk, count: 33 };
      ready.set(key, result);
      return result;
    }
    // Annäherungen für frühere Wahlen, siehe accuracy und Quellenverzeichnis.
    const boundaryKey = { mv98wk: 'mv94wk', mv06wk: 'mv11wk', bb04wk: 'bb09wk', bw92wk: 'bw01wk', bw96wk: 'bw01wk', bw21wk: 'bw26wk', be21wk: 'be23wk' }[key] || key;
    const [geo] = await Promise.all([geometry(boundaryKey, load), extra('landdetails')]);
    const pack = Atlas.extra.landdetails;
    const { parties, rows } = pack[key];
    const records = {};
    for (const [id, [wk, label, ...counts]] of Object.entries(rows)) {
      if (!Object.hasOwn(geo, footprint(k, id))) throw Error('Gebietsnummer fehlt auf der Karte');
      const urn = level === 'urn';
      const parent = urn ? pack[key.slice(0, 4) + 'wk'].rows[wk][1] : '';
      const name = urn ? parent.replace(/ [0-9]+$/, '') + ' · ' + id.slice(0, 2) + 'W' + id.slice(2) : label;
      records[id] = {
        name,
        valid: counts.reduce((a, b) => a + b, 0),
        p: Object.fromEntries(parties.map((p, i) => [p, counts[i]])),
        note: urn
          ? 'Nur Zweitstimmen im Wahllokal. Die Briefwahl ist im Ergebnis des Wahlkreises ' +
            parent +
            ' enthalten.'
          : k.startsWith('08-') && k <= '08-2021'
            ? k.slice(3) + ' hatte jede Person eine Stimme. Die Briefwahl ist enthalten.' + accuracy(k)
            : (k.startsWith('16-') ? 'Landesstimmen' : 'Zweitstimmen') + ' einschließlich Briefwahl.' + accuracy(k),
        areaLabel: urn ? name : 'Wahlkreis ' + id + ' · ' + name,
        wk,
      };
    }
    const result = { geo, records, unit: names[level], count: checks[key][0] };
    ready.set(key, result);
    return result;
  }
  // Der Gebietsstand vor 2001 umfasst 23 Bezirke. Die heutigen IDs sind anders belegt.
  const oldBerlin = (k) => ['11-1990', '11-1995', '11-1999'].includes(k);
  const oldDistricts = (load) => geometry('be99bz', load);
  const saxony2019 = load => geometry('sn19gem', load);
  function accuracy(k) {
    if (k === '16-1990') return ' Historische Karte schematisch rekonstruiert. Keine adressgenaue Zuordnung.';
    if (k.startsWith('16-') && k < '16-2024')
      return ' Grenzen aus der amtlichen Wahlkarte rekonstruiert. Die Lage ist in Grenznähe nur angenähert.';
    if (stGroups[k]) return ' Graue Sammelflächen anklicken, um einzelne Wahlkreise auszuwählen.' +
      (k === '15-1994' || k === '15-1998' ? ' Grenzen teilweise rekonstruiert.' : '');
    if (k.startsWith('08-') && k < '08-2021')
      return ' Wahlkreisgrenzen rekonstruiert. Die Zuordnung in Grenznähe ist eine Näherung.';
    if (k === '14-1990')
      return ' Grenzen rekonstruiert. Geteilte Städte sind schematisch dargestellt, keine adressgenaue Zuordnung.';
    if (k === '14-1994' || k === '14-1999')
      return ' Grenzen aus historischen Ortslisten rekonstruiert. Zuordnung bei Eingemeindungen und in Städten unsicher.';
    if (k.startsWith('14-') && k >= '14-2004')
      return ' Grenzen aus der amtlichen Wahlkarte vereinfacht. Zuordnung am Rand angenähert.';
    if (k.startsWith('13-')) {
      if (k === '13-1990') return ' Grenzen rekonstruiert, geteilte Städte und Kreise schematisch. Keine adressgenaue Zuordnung.';
      if (k < '13-2011') return ' Grenzen auf Grundlage der Wahlkarte 2011 angenähert. Historische Zuordnung am Wohnort unsicher.';
      return ' Vereinfachte Grenzen des Wahlatlas. Zuordnung am Rand angenähert.';
    }
    if (k.startsWith('12-')) {
      if (k === '12-1990') return ' Historische Grenzen rekonstruiert. Stadtteilungen schematisch, keine genaue Adresszuordnung.';
      if (k < '12-2004') return ' Grenzen aus Gemeinden und Wahlkarten rekonstruiert. Zuordnung im Stadtgebiet und an Grenzen unsicher.';
      return ' Grenzen aus Gemeinden und Stadtteilen rekonstruiert. Zuordnung am Rand angenähert.';
    }
    if (!k.startsWith('11-')) return '';
    if (k === '11-1990' || k === '11-1995')
      return ' Grenzen aus historischen Karten angenähert. Zuordnung am Rand unsicher.';
    if (k <= '11-2011') return ' Historische Kartengrenzen, Zuordnung am Rand näherungsweise.';
    return '';
  }
  return { add, validate, options, layer, preload, oldBerlin, oldDistricts, saxony2019, accuracy, members, footprint };
})();
