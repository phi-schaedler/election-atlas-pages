"""Wal-Atlas. Build independent OpenStreetMap address buckets from a C-sorted extract."""

from pathlib import Path
from collections import defaultdict, Counter
from itertools import groupby
from concurrent.futures import ProcessPoolExecutor
from unicodedata import normalize
from operator import itemgetter
import re, json, gzip, base64, hashlib

ROOT = Path(__file__).resolve().parents[2] / "data/adressen"
FILE = Path("sorted.tsv")
N = 112
WORKERS = 6


# Straße, Strasse und Str. sollen dieselbe Datei liefern. Im Browser wird
# anschließend immer auch der vollständige Name abgeglichen.
def key(s):
    s = normalize("NFD", s.lower().replace("ß", "ss"))
    s = re.sub("[^a-z0-9]", "", s)
    s = s.replace("ae", "a").replace("oe", "o").replace("ue", "u")
    return re.sub("strasse$", "str", s)


def bucket(s):
    h = 0
    for ch in key(s):
        h = (31 * h + ord(ch)) & 4294967295
    return h % N


def var(b, v):
    while v >= 128:
        b.append((v & 127) | 128)
        v >>= 7
    b.append(v)


def string(b, s):
    var(b, len(s))
    b.extend(s)


def zig(i):
    return 2 * i if i >= 0 else -2 * i - 1


def part(ids):
    start, end = ids
    result = [bytearray() for _ in range(N)]
    counts = Counter()
    num = re.compile(rb"^([0-9]{1,5})(.*)$")

    def lines(f):
        pos = start
        while pos < end:
            row = f.readline()
            if not row:
                raise RuntimeError("Unexpected EOF")
            pos += len(row)
            yield row.rstrip(b"\n").split(b"\t")

    with FILE.open("rb") as f:
        f.seek(start)
        for street, rows in groupby(lines(f), itemgetter(0)):
            groups = defaultdict(list)
            for _, number, plz, city, lon, lat, node in rows:
                counts["input"] += 1
                city = city.strip()
                if city.lower() in (b"berlin", b"stadt berlin") or (
                    not city and b"10115" <= plz <= b"14199" and len(plz) == 5
                ):
                    counts["berlin"] += 1
                    continue
                zipnum = int(plz) if len(plz) == 5 and plz.isdigit() else 0
                if not zipnum and not city:
                    counts["missing"] += 1
                    continue
                m = num.match(number.strip().lower().replace(b" ", b""))
                if not m or len(number) > 26 or len(street) > 220 or len(city) > 150:
                    counts["unusual"] += 1
                    continue
                n = int(m[1])
                x = (int(lon) + 5) // 10
                y = (int(lat) + 5) // 10
                groups[zipnum, city].append((n, m[2], node == b"0", x, y))
            if not groups:
                continue
            b = result[bucket(street.decode())]
            string(b, street)
            var(b, len(groups))
            counts["names"] += 1
            counts["groups"] += len(groups)
            for (zipnum, city), pts in sorted(groups.items()):
                var(b, zipnum)
                string(b, city)
                points = []
                for pt in sorted(pts):
                    # Only collapse nearby duplicates with identical street, city, zip and number.
                    if (
                        points
                        and pt[:2] == points[-1][:2]
                        and abs(pt[3] - points[-1][3]) <= 13
                        and abs(pt[4] - points[-1][4]) <= 8
                    ):
                        counts["merged"] += 1
                    else:
                        points.append(pt)
                var(b, len(points))
                last = px = py = 0
                for n, suffix, area, x, y in points:
                    var(b, (n - last) * 4 + 2 * area + bool(suffix))
                    if suffix:
                        string(b, suffix)
                    var(b, zig(x - px))
                    var(b, zig(y - py))
                    last, px, py = n, x, y
                    counts["buildings" if area else "points"] += 1
                    if not zipnum:
                        counts["nozip"] += 1
                    if not city:
                        counts["nocity"] += 1
    print(start, counts, flush=True)
    return counts, result


def write(args):
    i, data = args
    packed = gzip.compress(data, compresslevel=7, mtime=0)
    # No user-provided strings in script syntax. One complete street per bucket.
    content = (
        b"// (c) OpenStreetMap contributors | ODbL 1.0 | https://www.openstreetmap.org/copyright\nAtlas.dePacks["
        + str(i).encode()
        + b"]='"
        + base64.b64encode(packed)
        + b"';\n"
    )
    f = ROOT / f"{i:03}.js"
    f.write_bytes(content)
    return len(content), hashlib.sha256(content).hexdigest()


if __name__ == "__main__":
    ROOT.mkdir(parents=True, exist_ok=True)
    bounds = [0]
    with FILE.open("rb") as f:
        size = FILE.stat().st_size
        for i in range(1, WORKERS):
            f.seek(i * size // WORKERS)
            f.readline()
            k = f.readline().split(b"\t")[0]
            while True:
                pos = f.tell()
                if f.readline().split(b"\t")[0] != k:
                    break
            bounds.append(pos)
    bounds.append(size)
    result = [bytearray() for _ in range(N)]
    counts = Counter()
    with ProcessPoolExecutor(WORKERS) as pool:
        for report, streams in pool.map(part, zip(bounds, bounds[1:])):
            counts.update(report)
            for i, data in enumerate(streams):
                result[i].extend(data)
        sizes = list(pool.map(write, enumerate(result)))
    counts["total"] = counts["points"] + counts["buildings"]
    counts["bytes"] = sum(t[0] for t in sizes)
    print(counts, min(sizes), max(sizes))
    Path("bericht.json").write_text(json.dumps({"counts": counts, "files": sizes}, indent=2))
