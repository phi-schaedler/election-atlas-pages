# Hausnummernsuche im Wal-Atlas

Diese 112 nummerierten Dateien bilden zusammen eine eigenständige, maschinenlesbare Adressdatenbank für die Funktion **Vor Ort**. Die Berliner Hauskoordinaten, PLZ-Näherungspunkte, Gemeindegrenzen und Wahlergebnisse liegen separat.

**Quelle und Lizenz** · © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright). Die aufbereiteten Adressdaten stehen unter [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Der Ausgangsbestand stammt aus dem [Deutschland-Auszug von Geofabrik](https://download.geofabrik.de/europe/germany.html) mit OSM-Zeitstempel 27.12.2026, 21:21:36 UTC. Die laufende Downloadadresse wird aktualisiert. Der hier verwendete Auszug hat 4.911.187.851 Byte.

## Umfang und Genauigkeit

| Verarbeitung | Anzahl |
|---|---:|
| Extrahierte Zeilen mit Straße bzw. Ortslage und Hausnummer | 20.921.130 |
| Als Berlin erkannte Zeilen ausgenommen | 422.099 |
| Ohne brauchbare PLZ und ohne Ortsangabe | 980.054 |
| Ungewöhnliches Nummernformat oder zu lange Angabe | 3.066 |
| Nahe Dubletten zusammengefasst | 301.443 |
| Verbleibende OSM-Adresspunkte | 3.441.878 |
| Verbleibende berechnete Gebäudemittelpunkte | 15.772.590 |
| Insgesamt im Suchindex | 19.214.468 |

Die Zahlen zählen Einträge, keine eindeutigen Haushalte. 556.152 Einträge haben keine verwertbare PLZ, bei 108.951 fehlt der Ortsname. Bei einer erfolglosen Suche kann es helfen, nur Ort oder nur PLZ zur Straße und Hausnummer anzugeben. Das Verzeichnis deckt Deutschland mit regional unterschiedlichen Lücken ab. Weder Namen von Personen noch Bewohnerdaten sind Suchmerkmale.

Die Extraktion übernimmt OSM-Knoten mit Hausnummer und berechnet bei geschlossenen Wegen den Flächenschwerpunkt. Sie nutzt `addr:street` bzw. `addr:place`, `addr:housenumber`, `addr:postcode` und `addr:city`. Relationen, interpolierte Nummernfolgen und offene Wege werden nicht in Einzeladressen umgerechnet. Koordinaten stehen in WGS84 mit fünf Dezimalstellen. Es gibt keine automatische Ersetzung fehlender Hausnummern durch PLZ-Mittelpunkte. Dasselbe Objekt kann in OpenStreetMap als Gebäude und mehrfach als Eingang oder Einrichtung erfasst sein. Bei derselben Adresse gruppiert die Anzeige nahe Punkte innerhalb von rund 100 Metern und bevorzugt den Gebäudemittelpunkt. Bei entfernten Treffern bleibt die Auswahl offen.

## Technische Umsetzung

Die Dateien von `000.js` bis `111.js` enthalten jeweils eine Base64-kodierte gzip-Datei. Der Straßenschlüssel wird kleingeschrieben, auf Buchstaben und Ziffern vereinheitlicht und bei „Straße“ am Ende gekürzt. Ein deterministischer Zahlenwert über diesen Schlüssel verteilt die Einträge auf 112 Dateien. Der Browser vergleicht innerhalb der Datei Straße, Hausnummer, Ortsname bzw. PLZ. Die Adresse wird weder in die Seiten-URL aufgenommen noch an einen externen Suchdienst geschickt. Der Webhost sieht die abgerufene Dateinummer. Beim Einsatz optionaler Kartenkacheln kann der Kartenausschnitt einen Ort erkennen lassen.

Der [Decoder](../../js/adressen.js) dokumentiert das Binärformat. Jede Straße enthält eine Liste von PLZ-Ort-Gruppen. Pro Gruppe sind die Hausnummern und Koordinaten als Differenzen gespeichert. Die kleinsten zwei Bits des Hausnummernwerts stehen für einen Zusatz zur Hausnummer und die Herkunft aus einem Gebäudeumriss. Zeichenketten sind längenpräfixiertes UTF-8. Vorzeichenbehaftete Koordinatendifferenzen nutzen ZigZag-Kodierung. Ein aktueller Browser mit DecompressionStream genügt.

## Prüfen und aktualisieren

Mit [pruefung.sql](pruefung.sql) lassen sich die zehn Wahlkreiszuordnungen für 16 feste Testpunkte im bestehenden Register lesen. Pro Punkt entsprechen die IDs 1 bis 16 den Länderschlüsseln 01 bis 16. Die Anwendung versendet im laufenden Betrieb keine Suchkoordinaten an diese Abfrage. Für eine Aktualisierung stehen [Extraktion und Paketierung](../../tools/adressen/) bereit. Die Datei [stand.json](stand.json) enthält Zähler und pro Dateinummer die Länge in Byte sowie den SHA-256-Wert der verteilten Datei.
