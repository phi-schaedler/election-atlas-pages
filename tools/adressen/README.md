# Adressdaten aktualisieren

Der Import läuft getrennt vom Webserver unter Linux. Benötigt werden Python 3, ein C++17-Compiler, libosmium, protozero, Boost-Header, zlib, GNU sort sowie genügend Platz für den Deutschland-Auszug und die Zwischendateien. Für den geprüften Auszug standen rund 10 GB Arbeitsspeicher und 17 GB freier Speicherplatz bereit.

1. Den aktuellen [Deutschland-Auszug](https://download.geofabrik.de/europe/germany.html) herunterladen und in einem Arbeitsordner **außerhalb** des öffentlichen Repositorys als `de.osm.pbf` ablegen. Die Prüfsumme mit der beim Anbieter abgleichen.
2. Im Arbeitsordner die folgenden Kommandos ausführen. Die Variable `SRC` auf den absoluten Pfad zu diesem Skriptordner in einer Arbeitskopie setzen. Das Python-Skript schreibt die nummerierten Dateien in `data/adressen` dieser Kopie. Bestehende Dateien werden dabei ersetzt.

```bash
g++ -std=c++17 -O3 -o extract "$SRC/extract.cpp" -lz -pthread
./extract de.osm.pbf > house.tsv
LC_ALL=C sort --parallel=4 -S 1G -o sorted.tsv house.tsv
python3 "$SRC/pack.py"
```

3. Vor einer Veröffentlichung die Zähler in `bericht.json` und die Stichproben prüfen. Erst dann den Bericht als `data/adressen/stand.json` übernehmen. Datenstand, Quellenhinweise, Dateiversion für das Nachladen und Dokumentation mit aktualisieren. Die Rohdateien und das erzeugte Programm bleiben außerhalb des Webprojekts.
4. Zum Testen aus dem Stammverzeichnis des Webprojekts `python3 -m http.server 8080` starten und die Ansicht `atlas.html?view=place` aufrufen. Erfolgreiche, unbekannte und mehrdeutige Adressen prüfen. Berlin hat ein eigenes amtliches Verzeichnis.

Die Extraktion setzt den üblichen, nach OSM-Typ und ID sortierten Deutschland-Auszug voraus. Die Koordinatengrenzen und die Obergrenze von 950 Millionen Knoten sind für diesen Zweck gewählt. Wenn sie bei einem späteren Import nicht mehr ausreichen, den Index vorab anpassen. Nur die abgeleiteten OSM-Daten unterliegen der in der [Datendokumentation](../../data/adressen/) genannten ODbL.

## Speicherbedarf lokal nachvollziehen

Optional führt `speicher.mjs` einen Messlauf mit den sechs Berliner Dateien aus. Der Test erstellt eine eigene, temporäre PostgreSQL-Datenbank im Arbeitsspeicher mit PostGIS in PGlite. Er benötigt weder Zugangsdaten noch eine Verbindung zum Produktivsystem. Die Größenangaben umfassen den Tabelleninhalt, einen B-Tree über PLZ, Straße und Hausnummer und einen GiST-Index auf den Punkten. Das Ergebnis hängt vom Datenstand, der Speicherbelegung der Seiten und den Datenbankversionen ab.

Für den Test Node.js 24 und die Module `@electric-sql/pglite@0.6.4` und `@electric-sql/pglite-postgis@0.3.4` in einer lokalen Kopie verwenden. Aus dem Stammordner mit `node tools/adressen/speicher.mjs` ausführen. Abhängigkeiten und lokale Zwischenergebnisse gehören nicht in die veröffentlichte Website.
