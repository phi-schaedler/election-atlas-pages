"""Ergebnistabelle 1 aus Bericht B VII 2-1, Seiten 4–22, mit Poppler auslesen."""
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

# Bezeichnungen im Bericht und im länderübergreifenden Parteienregister.
RENAME = {
    'DIE LINKE': 'Die Linke',
    'Gesundheitsforschung': 'Gesundh.forschung',
    'MENSCHLICHE WELT': 'MENSCHL. WELT',
    'Einzelbewerber/-innen': 'Wgr./Einzelbew.',
}
META = ['Wahlberechtigte', 'Wähler/-innen', 'Ungültige Stimmen', 'Gültige Stimmen']


def table(pdf):
    """Pro Seite gibt es zwei Tabellenpaare. Nur die Spalte Anzahl 2021 lesen."""
    command = ['pdftotext', '-f', '4', '-l', '22', '-bbox', str(pdf), '-']
    xml = ET.fromstring(subprocess.check_output(command))
    districts = {}
    for page in xml.findall('.//{*}page'):
        words = [(float(w.get('xMin')), float(w.get('yMin')), w.text) for w in page]

        def at(y, left, right, sep=' '):
            return sep.join(t for x, h, t in sorted(words) if abs(h-y) < 2.5 and left <= x < right)

        for x, y, word in words:
            if word != 'Wahlkreis':
                continue
            offset = 0 if x < 340 else 211
            header = at(y, 120 + offset, 329 + offset)
            number, name = re.fullmatch(r'Wahlkreis (\d\d) (.+)', header).groups()
            if number in districts:
                raise ValueError(f'Wahlkreis {number} mehrfach vorhanden')
            y_list = sorted(h for a, h, t in words if a < 55 and y+4 < h < y+320)
            row = {}
            for h in y_list:
                label = at(h, 35, 122)
                if label == 'davon für':
                    continue
                value = at(h, 127 + offset, 170 + offset, '')
                if label.startswith('Sonstige'):
                    break
                if label in row or not (value.isdecimal() or value in ('x', '–')):
                    raise ValueError(f'{header}, {label}: {value!r}')
                row[RENAME.get(label, label)] = int(value) if value.isdecimal() else 0
            eligible, voters, invalid, valid = [row.pop(k) for k in META]
            if not (eligible >= voters == invalid + valid and valid == sum(row.values())):
                raise ValueError(f'Kontrollsumme für {header} falsch')
            districts[number] = (name, eligible, voters, invalid, valid, row)
    if set(districts) != {f'{i:02}' for i in range(1, 71)}:
        raise ValueError('Wahlkreise fehlen')
    return dict(sorted(districts.items()))


def build(pdf, land):
    districts = table(pdf)
    totals = [sum(r[i] for r in districts.values()) for i in range(1, 5)]
    if totals != [land['eligible'], land['voters'], land['voters'] - land['valid'], land['valid']]:
        raise ValueError('Abweichung bei den Landessummen')
    parties = list(land['p'])
    for p in parties:
        if sum(r[-1][p] for r in districts.values()) != land['p'][p]:
            raise ValueError(f'Landessumme für {p} stimmt nicht')
    if any(set(r[-1]) != set(parties) for r in districts.values()):
        raise ValueError('Unerwartete Parteien im Wahlkreis')
    rows = {k: ['', r[0], *(r[-1][p] for p in parties)] for k, r in districts.items()}
    return {'parties': parties, 'rows': rows}



def package(key):
    root = Path(__file__).resolve().parents[2] / 'data' / 'atlas'
    script = (root / (key + '.js')).read_text(encoding='utf-8')
    return json.loads(script.split('=', 1)[1].strip().rstrip(';'))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Aufruf mit der amtlichen PDF-Datei 423221001.pdf als einzigem Argument')
    result = build(Path(sys.argv[1]), package('parlamente')['08-2021'])
    if result != package('landdetails')['bw21wk']:
        sys.exit('Abweichung zwischen Wahlatlas und Tabelle 1')
    print('Alle 70 Wahlkreisergebnisse stimmen mit der amtlichen Tabelle überein.')
