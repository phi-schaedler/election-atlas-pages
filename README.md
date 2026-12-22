# Election Atlas – Bundestagswahlen auf der Karte

**Studienprojekt Webmapping 2 · Berliner Hochschule für Technik · Philipp Schädler**  
**Dokumentierter Stand 22.12.2026** · Deutschland · 2009, 2013, 2017, 2021 und 2025 · 299 Wahlkreise pro Wahl

[Hauptkarte](https://phi-schaedler.github.io/election-atlas-pages/) · [Wahlregister](https://phi-schaedler.github.io/election-atlas-pages/register.html) · [Datenquellen](https://phi-schaedler.github.io/election-atlas-pages/index.html#quellen) · [Repository](https://github.com/phi-schaedler/election-atlas-pages)

Election Atlas ist ein interaktiver Wahlatlas und der erste Teil eines erweiterbaren Wahldatenregisters. Er beantwortet drei Fragen. Welche Partei hat in einem Wahlkreis die meisten Stimmen erhalten? Wo ist eine bestimmte Partei besonders stark? Wie hat sich ihr Stimmenanteil zwischen zwei Wahlen verändert, wenn man für beide Jahre dieselben Gebietsgrenzen verwendet?

Die Ergebnisse sind aggregierte Gebietsdaten. Die Karte zeigt weder individuelle Wahlentscheidungen noch Hochrechnungen, Mandatsverteilungen oder eine aktuelle Wahlprognose.

## Was bereits funktioniert

| Bereich | Umgesetzt | Derzeitige Grenze |
| --- | --- | --- |
| Einzelwahlen | Bundestagswahlen 2009, 2013, 2017, 2021 und 2025 mit Erst- und Zweitstimmen | Auflösung bis zum Bundestagswahlkreis |
| Zeitvergleich | 2009 → 2013, 2013 → 2017, 2017 → 2021 und 2021 → 2025, Schieberegler und Differenzkarte | Kein direkter Vergleich 2017 → 2025 |
| Datenbank | PostgreSQL und PostGIS bei Supabase, Zugriff über die Edge Function election-atlas | Kein öffentliches Schreib- oder Importformular |
| Hauptkarte | Eingebetteter Datenstand und optionale Aktualisierung zur Laufzeit | Neue Wahljahre erfordern auch eine Anpassung der Hauptkarte |
| Register | Dynamische Auswahl aus dem veröffentlichten Datenkatalog | Benötigt eine Freigabe für Supabase und eine Verbindung |
| Hintergrund | Dunkler WMS ohne Beschriftung, OSM Standard und lokale Länderkarte | Freie Dienste ohne zugesicherte Verfügbarkeit |
| Datenschutz | Drei getrennte Freigaben, Widerruf, Impressum und Datenschutzhinweise | Betreiber- und Vertragsprüfung vor Freigabe abschließen |

Die Links oben führen zum veröffentlichten Projekt. Dieses Paket dokumentiert die überarbeitete Fassung. Sie erscheint dort erst nach dem Deployment.

## Eine erste Analyse in zwei Minuten

1. Öffne die Hauptkarte. Mit **Alle ablehnen** bleiben die Wahlergebnisse und die dunkle Länderübersicht verfügbar. Mit **Alle erlauben** startet die beschriftungsfreie Karte von terrestris und die Hauptkarte fragt Supabase ab.
2. Wähle **2021**, **Zweitstimmen** und **Stärkste Partei**. Die Legende zählt die Wahlkreise pro stärkster Partei. Diese Zahl ist kein bundesweiter Stimmenanteil.
3. Suche einen Wahlkreis über seinen Namen oder seine Nummer. Ein Klick öffnet das Ergebnisdiagramm. Wähle dort eine Partei, um ihre räumliche Verteilung zu sehen.
4. Öffne **Stimmenanteil** und vergleiche automatische und feste Klassen. Bei kleinen Parteien zeigen Quantile häufig mehr regionale Unterschiede.
5. Wechsle zu **Vergleich**, wähle **2021 → 2025** und verschiebe die Trennlinie mit Maus, Touch oder Pfeiltasten. Die frühere Wahl liegt links. Beide Seiten nutzen dieselbe Skala.
6. Öffne **Gewinn / Verlust**. Prüfe, wo derselbe Parteianteil gestiegen oder gesunken ist. Wechsle anschließend zur Einzelwahl 2021 und beachte den geänderten Gebietsstand.

## Wahl- und Gebietsstände

| Wahl | Datenstand im Projekt | Einzelkarte | Als Vorwahl |
| --- | --- | --- | --- |
| 27.09.2009 | Endgültiges Ergebnis | Grenzen 2009 | Umgerechnet auf 2013 |
| 22.09.2013 | Endgültiges Ergebnis | Grenzen 2013 | Umgerechnet auf 2017 |
| 24.09.2017 | Endgültig, Stand 06.10.2017 | Grenzen 2017 | Umgerechnet auf 2021 |
| 26.09.2021 | Einschließlich Teilwiederholung in Berlin vom 11.02.2024, Stand 23.02.2024 | Grenzen 2021 | Umgerechnet auf 2025 |
| 23.02.2025 | Endgültig, Stand 14.03.2025 | Grenzen 2025 | Noch kein Folgejahr |

Die Hauptkarte enthält fünf Wahljahre. Das Register zeigt 2009 nach Freigabe der geprüften Datensätze bt09 und bt09_g13 in Supabase. Die Berliner Teilwiederholung ist Bestandteil des korrigierten Ergebnisses von 2021.

**Warum die Gebietsstände wichtig sind.** Ein Wahlkreis kann bei gleicher Nummer andere Gemeinden enthalten. Die Einzelansicht verwendet die damalige Abgrenzung. Der Vergleich arbeitet für beide Jahre auf den Grenzen der späteren Wahl. Dafür werden die amtlich umgerechneten Vorwahlwerte aus den Spalten „Vorperiode“ der 2013er Datei für die BTW 2009 und sonst aus `VorpAnzahl` verwendet. Bei einzelnen Wahlvorschlägen enthalten diese Daten nur einen Sammelwert „Übrige“. Eine getrennte Veränderung lässt sich daraus nicht herleiten.

### Wie die Farben entstehen

- **Stärkste Partei** zeigt den höchsten Stimmenwert. Erststimmen gelten den Bewerberinnen und Bewerbern. Gleichstände bilden eine eigene Kategorie. Die Schraffur hilft, ähnliche Parteifarben zu unterscheiden.
- **Stimmenanteil** berechnet 100 × Stimmen für die Partei ÷ gültige Stimmen der gewählten Stimmenart im Wahlkreis. Die Farbrampe basiert auf der hinterlegten Hauptfarbe der Partei. Für fehlende Farbcodes gibt es eine Ersatzfarbe.
- **Automatische Klassen** verwenden bei einem Median unter 8 Prozent bis zu sechs Quantilklassen. Quantile verteilen Gebiete nach Rang. Dieselbe Farbstufe kann bei verschiedenen Parteien unterschiedliche Werte bedeuten. Für absolute Vergleiche die Legende lesen und feste Klassen verwenden.
- **Gewinn / Verlust** berechnet den späteren Anteil minus den umgerechneten früheren Anteil. Ein Anstieg von 12 auf 15 Prozent bedeutet **+3 Prozentpunkte**. Die Differenz ist keine relative Wachstumsrate.
- Fehlende oder zusammengefasste Ergebnisse müssen bei der Interpretation von gemessenen null Stimmen unterschieden werden. Generalisierte Grenzen sind für die Bildschirmdarstellung bestimmt. Die Geometrie Augsburg-Land 2021 wurde im Projekt repariert.

## Technische Architektur

Die Website besteht aus statischen HTML-Dateien mit eingebettetem CSS, JavaScript und Leaflet 1.9.4. GitHub Pages liefert die Dateien aus. Die Datenbank läuft bei Supabase. `registry` ist ein Schema innerhalb dieser PostgreSQL-Datenbank. PostGIS verwaltet die räumlichen Geometrien. Die Edge Function vermittelt zwischen dem Browser und dem Datenbestand. Ein eigener PHP-Server und eine lokale MySQL-Installation sind für diese Fassung nicht erforderlich.

### Hauptkarte und Register haben unterschiedliche Aufgaben

**index.html** zeichnet zuerst die enthaltenen Geometrien und Ergebnisse. Mit Freigabe lädt JavaScript über Fetch aktuelle Zahlen für ein Wahlpaar und eine Stimmenart nach. Die Hauptkarte kontrolliert API-Version 4, Vergleichspaar, Stimmenart, 299 Gebiete je Serie, ganzzahlige nichtnegative Stimmen und Summen. Unter anderem müssen gültige und ungültige Stimmen zusammen die Zahl der Wählenden ergeben. Eine abgebrochene, fehlerhafte oder unvollständige Anfrage lässt die lokale Fassung als Grundlage stehen. Der Status zeigt den aktiven Datenstand.

**register.html** lädt zuerst den Katalog. Die Auswahl von Wahltyp, Jahr, Gebiet, Ebene und Partei hängt vom Ergebnis der vorherigen Abfrage ab. Das Register verarbeitet die zurückgelieferten GeoJSON-Features und zeigt Gebietsabdeckung und Legende. Beim Widerruf von Supabase werden laufende Anfragen abgebrochen, Geometrien und Registerergebnisse entfernt. Die lokale Hauptkarte bleibt zugänglich.

### Öffentliche Lesezugriffe

Basisadresse der [Edge Function mit Wahlkatalog](https://gxhhcxmxnhlkgolvprpk.supabase.co/functions/v1/election-atlas?action=elections). Der Parameter `action` bestimmt die Antwort. Die URL ohne Aktion ist kein Funktionstest.

| Aktion | Parameter | Ergebnis |
| --- | --- | --- |
| `elections` | keine weiteren | Veröffentlichte Wahl- und Gebietskombinationen |
| `parties` | `layer` | Parteien der ausgewählten Kombination |
| `results` | `layer`, `party` | Gebietsumrisse und ausgewählte Ergebnisse als GeoJSON |
| `atlas` | `ballot`, `pair` | Zahlen für historische Wahl, umgerechnete Vorwahl und spätere Wahl |

Der Wert von `layer` kommt aus der Katalog-ID und wird per URLSearchParams kodiert. Beispiel für die [Zweitstimmen 2021 → 2025](https://gxhhcxmxnhlkgolvprpk.supabase.co/functions/v1/election-atlas?action=atlas&ballot=second&pair=2021-2025). Der Direktaufruf eines API-Links stellt eine Verbindung zu Supabase her.

### Datenmodell und Erweiterung

Die Projektimporte trennen Wahlereignisse (`registry.wm_elections`), Gebiete mit Geometrien (`wm_regions`), Datensätze und Freigabe (`wm_sets`), Wahlberechtigte und Wählende (`wm_participation`), gültige und ungültige Stimmen (`wm_totals`), Einzelwerte (`wm_votes`) und Vergleichspaare (`wm_pairs`). Die API beschreibt ihren Speicher als `registry.wm`. Grundlage dieser Beschreibung sind die Projektimporte und der öffentliche Katalog. Ein administrativer Datenbankabzug ist nicht enthalten.

Das private Python-Importsystem für 2009 und 2013 prüft beide Gebietsstände, die 16 Landessummen, die Bundeswerte und die Geometrien. Die Datenbankprobe nutzt einen Rollback. Import und Freigabe erfolgen separat.

Für den nächsten Import, etwa die BTW 2005, sind folgende Arbeitsschritte vorgesehen.

1. Amtliche Ergebnisse, Grenzen und Lizenzangaben sichern. Veröffentlichungsstand, Korrekturen und Gebietskennungen festhalten.
2. Historischen Originalstand und eine gegebenenfalls verfügbare Umrechnung auf 2009 getrennt normalisieren. Parteien, Einzelbewerbungen, Sammelpositionen und fehlende Werte prüfen.
3. Geometrien in PostGIS validieren, für das Web vereinfachen und als GeoJSON in WGS84 ausgeben. Stimmen je Gebiet und Stimmenart gegen amtliche Summen prüfen.
4. Zunächst unveröffentlicht importieren. Abdeckung, Duplikate und Vergleichbarkeit prüfen. Erst dann Datensätze und zulässige Vergleichspaare freigeben.
5. Katalog, Parteienliste und Stichproben im Register kontrollieren. Für die Hauptkarte zusätzlich Jahresauswahl, Paarlogik, Prüfregeln und eingebettete Daten aktualisieren.

Landtags-, Europa- und Kommunalwahlen sowie internationale Datensätze sind Ausbauziele. Andere Wahlsysteme verlangen eigene Regeln für Wahlgänge, Kandidaturen, Stimmenarten und Gebietsanzahl. Eine pauschale Prüfung auf 299 Gebiete wäre dort falsch.

## Hintergrundkarten und Datenschutz

| Auswahl | Quelle | Verhalten |
| --- | --- | --- |
| Dunkel · terrestris | [Freier WMS](https://terrestris.de/produkte/freier-osm-wms/), Ebene `OSM-WMS-no-labels` | Standard nach Freigabe, ohne Ortsnamen. CSS entsättigt und invertiert ausschließlich die Kacheln. |
| OpenStreetMap | [OSM Standard](https://operations.osmfoundation.org/policies/tiles/) | Klassische Karte mit Straßennamen und Orten. Einfach im Feld Hintergrund wechseln. |
| Dunkel · lokal | [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), Admin 0, 1:50 Mio. | Eingebetteter, generalisierter Europaausschnitt. Keine Straßen oder externen Kartenanfragen. |

Die Anwendung hat drei getrennte Freigaben. Der aktive Hintergrund lässt sich während der Sitzung ändern. Gespeichert werden die Freigaben im Cookie `ea_services_v2` für 30 Tage. Bei gleichzeitiger Freigabe beider Kartendienste hat terrestris beim nächsten Seitenaufruf Vorrang. Die Auswahl einer gesperrten Karte öffnet die Einstellungen. Ein vollständiger Kachelausfall führt zur lokalen Übersicht. Es gibt keinen automatischen Wechsel zum anderen Onlineanbieter.

GitHub Pages stellt die Seite in jedem Fall bereit. Die Wahlkreissuche bleibt lokal. Beim Registerabruf kann die Parteiauswahl als Anfrageparameter bei Supabase sichtbar sein. Weitere Angaben stehen in [Datenschutz](./datenschutz.html) und [Impressum](./impressum.html). Die frühere Zwei-Dienste-Auswahl wird nicht als Freigabe für die neue Fassung übernommen.

## Installation und Prüfung

Die vier HTML-Dateien gehören zusammen in dasselbe Verzeichnis. Es gibt keinen Build-Schritt. Für einen lokalen Test im entpackten Ordner genügt Python 3.

```bash
python -m http.server 8000 --bind 127.0.0.1
```

Öffne [localhost](http://127.0.0.1:8000/). Beim direkten Öffnen einer Datei über `file:` gelten andere Browserregeln. Die Hauptkarte arbeitet dort mit den mitgelieferten Daten. Für den regulären Betrieb HTTPS einsetzen.

| Datei | Inhalt |
| --- | --- |
| [index.html](./index.html) | Hauptkarte, Diagramme, Vergleiche, lokale Wahldaten |
| [register.html](./register.html) | Dynamischer Datenkatalog und Wahlkarte |
| [impressum.html](./impressum.html) | Betreiberkontakt und Kennzeichnung als Studienprojekt |
| [datenschutz.html](./datenschutz.html) | Datenschutzhinweise und Widerruf, vor Veröffentlichung Betreiberangaben prüfen |
| README.md | Diese Projektdokumentation |

**Veröffentlichung.** Zuerst die Verantwortlichkeit und Anbieterangaben bestätigen. Dann die vier HTML-Dateien im bestehenden Pages-Verzeichnis gemeinsam aktualisieren. README.md im Repository-Stamm ablegen. Nach dem Deployment in einem neuen Browserprofil testen. Keine Datenbankpasswörter, Service-Role-Schlüssel, privaten Backups oder Rohdaten mit Zugangsdaten veröffentlichen.

**Abnahmetest.** Im Netzwerkmonitor die Protokollierung aktivieren und die Seite frisch öffnen. Vor jeder Freigabe und nach Ablehnung dürfen keine Anfragen an Supabase, terrestris oder OSM erscheinen. Dienste einzeln zulassen. Karte verschieben, den Hintergrund wechseln und erneut widerrufen. Den Status für alle fünf Wahljahre, beide Stimmenarten und alle vier Vergleichspaare prüfen. Im Register die Abdeckung kontrollieren. Impressum und Datenschutz müssen ohne Freigabe erreichbar sein.

## Quellen und Abgabeumfang

- [Ergebnisse 2009](https://www.bundeswahlleiterin.de/bundestagswahlen/2009.html), © Der Bundeswahlleiter, Wiesbaden 2016. [Grenzen 2009](https://www.bundeswahlleiterin.de/bundestagswahlen/2009/wahlkreiseinteilung.html), © Der Bundeswahlleiter, Statistisches Bundesamt, Wiesbaden 2008, Wahlkreiskarte für die Wahl zum 17. Deutschen Bundestag. Grundlage der Geoinformationen © Bundesamt für Kartographie und Geodäsie (www.bkg.bund.de). Generalisierte Teilflächen je Wahlkreis zusammengeführt. Die Lambert/Bessel-Projektion enthält keine eindeutige Datumstransformation nach WGS84. Die Lage eignet sich zur Übersicht, nicht zur Grenzvermessung.

- [Ergebnisse 2013](https://www.bundeswahlleiterin.de/bundestagswahlen/2013/ergebnisse.html), © Der Bundeswahlleiter, Wiesbaden 2016. [Grenzen 2013](https://www.bundeswahlleiterin.de/bundestagswahlen/2013/wahlkreiseinteilung/downloads.html), © Bundeswahlleiter, Statistisches Bundesamt, Wiesbaden 2012, Wahlkreiskarte für die Wahl zum 18. Deutschen Bundestag. Grundlage der Geoinformationen © Geobasis-DE / BKG (2011). Bearbeitung für Election Atlas, Transformation nach WGS84.

- Die Bundeswahlleiterin bzw. der Bundeswahlleiter, Wiesbaden. [Ergebnisse 2017](https://www.bundeswahlleiterin.de/bundestagswahlen/2017/ergebnisse.html), [2021](https://www.bundeswahlleiterin.de/bundestagswahlen/2021/ergebnisse.html), [2025](https://www.bundeswahlleiterin.de/bundestagswahlen/2025/ergebnisse/opendata.html). Aufbereitung, Prozentwerte und kartographische Darstellung im Projekt. [Datenlizenz Deutschland – Namensnennung 2.0](https://www.govdata.de/dl-de/by-2-0).
- Wahlkreiskarten und jeweilige Geobasisnachweise für [2017](https://www.bundeswahlleiterin.de/bundestagswahlen/2017/wahlkreiseinteilung/downloads.html), [2021](https://www.bundeswahlleiterin.de/bundestagswahlen/2021/wahlkreiseinteilung/downloads.html) und [2025](https://www.bundeswahlleiterin.de/bundestagswahlen/2025/wahlkreiseinteilung/downloads.html). Vollständige Quellen im Dialog „Quellen & Hinweise“.
- [Leaflet](https://leafletjs.com/) 1.9.4, BSD-2-Clause, Lizenztext in der Anwendung. [OpenStreetMap](https://www.openstreetmap.org/copyright) und Mitwirkende. WMS © OpenStreetMap contributors, © Natural Earth Data, © GEBCO Bathymetric Compilation Group 2019, © terrestris.
- [Natural Earth Ländergrenzen](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson), Public Domain. Räumlich zugeschnitten, vereinfacht und gerundet.

Dieses Paket enthält den Pages-Teil des Projekts. Für die vollständige Hochschulabgabe zusätzlich die tatsächlich eingesetzte Edge Function, Importskripte, Datenbankstruktur beziehungsweise dokumentierten externen Datenzugang sowie das schriftliche Konzept mit GUI-Abbildungen und Präsentation zusammenstellen. Eine pauschale Lizenz für alle Bestandteile wird hier nicht vergeben.
