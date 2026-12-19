# Wetter – private Wetterseite

Persönliche, möglichst simple Wetterseite für Niklas (Hombruch, Dortmund). Wird über GitHub Pages ausgeliefert
(`https://zapzarapap.github.io/wetter/`), meist am Handy genutzt. Kommunikation und Texte auf der Seite: Deutsch.

## Stack und Regeln
- Reines HTML, CSS und JavaScript. **Kein Framework, kein npm, kein Build-Schritt.** GitHub Pages liefert direkt aus `main` (`/ (root)`).
- Alle Pfade **relativ** (`style.css`, nicht `/style.css`), weil die Seite unter `/wetter/` liegt.
- Kein API-Key im Code (Repo ist öffentlich). Open-Meteo braucht keinen.
- Dateien: `index.html`, `style.css`, `app.js`, `radarmap.js` (Radar-Karte), `sw.js` (Service Worker), `manifest.webmanifest`, `icons/`, `vendor/leaflet/` (Leaflet 1.9.4, BSD-2, unverändert hineinkopiert, kein npm im Projekt).

## Datenquellen
- Vorhersage: Open-Meteo `https://api.open-meteo.com/v1/forecast`, `timezone=auto`, km/h, mm.
  - `current`: Temperatur, gefühlte Temperatur, Luftfeuchte, Wettercode, Wind (`wind_speed_10m`), Böen, `is_day`
  - `hourly` (gestern 00:00 bis 14 Tage voraus, nötig für die Tageszeiten-Ansicht und Sonnenstunden; angezeigt werden 48 h ab jetzt): Temperatur, Regenwahrscheinlichkeit, Niederschlag, Wettercode, Wind, Böen, `is_day`, `uv_index`, `cloud_cover`, `sunshine_duration`
  - `daily` (`forecast_days=14`): Wettercode, min/max, Niederschlagssumme und -wahrscheinlichkeit, Böen, Sonnenauf-/-untergang, UV-Max, `wind_speed_10m_max` (nur Ersatz)
- Ortssuche: Open-Meteo Geocoding. Ortsname mit Stadtteil beim Standort: Nominatim (OpenStreetMap), Attribution steht im Footer.
- Zeiten der API sind lokale Zeiten des Ortes ohne Offset. `app.js` rechnet intern in "Ortszeit als UTC-Millisekunden" (`tMs`, `localNowMs`).
- **Zeitbezug (Open-Meteo-Doku, geprüft 19.12. im Quelltext der Doku-Seite):** `precipitation`, `precipitation_probability`, `wind_gusts_10m`, `uv_index`,
  `sunshine_duration` und der Niederschlagsteil von `weather_code` gelten für die **vorhergehende** Stunde ("Regen-Code um 14:00 = Regen 13–14 Uhr").
  Temperatur, Wind und Bewölkung sind Momentanwerte. Eine Stunde "H" (H bis H+1) nimmt
  diese Werte deshalb vom Eintrag H+1 (`hourAt()`), die 8-h-Kacheln ebenso. Bis v11 war das um eine Stunde verschoben.
- `past_days=1`: die Stundendaten beginnen gestern 0 Uhr, damit der heutige Nachtblock 22–6 vollständig ist.

## Entscheidungen (mit Niklas abgestimmt)
- Inhalte von oben nach unten: Suchleiste (mit Fadenkreuz-Button für "Standort neu laden"), Ortsname + Stand (mit Kreispfeil, antippen lädt neu; bei altem Stand mit "gestern"/Datum), Aktuell
  (siehe unten), Stündlich (48 h, horizontal scrollbar, siehe unten), Tage (7, umschaltbar auf 14; ab Tag 8 als "Trend" markiert), Radar-Karte (ganz unten, nur Deutschland und Umgebung).
- Wind wird überall als **Durchschnitt–Böen** in km/h angezeigt (z. B. 24–35). Tageswerte: Durchschnitt aller Stunden des Tages, Böen = Tagesmaximum.
- Aktuell-Karte: bewusst **kompakt** (erste Überarbeitung mit 2-Spalten-Raster war Niklas "viel zu groß", "keine Excel-Tabelle"): links große Temperatur + Status ("Bedeckt · Gefühlt 9°"),
  rechts das Icon, darunter eine einzige Zeile mit vier zentrierten Werten, jeweils Icon über dem Wert (ohne Text): Wind (Ø–Böen), UV (Wort wie "mäßig" erst ab UV 1), Sonnenaufgang, Sonnenuntergang. Hoch/Tief nicht gewünscht. Luftfeuchte und "Regen heute" sind
  vorerst raus (`rainTodayHtml()` bleibt im Code, ungenutzt).
- Jeder Tag in der Vorhersage ist per Tippen aufklappbar: **drei Blöcke à 8 Stunden, nur mit Uhrzeit, ohne Namen** (Niklas' Wunsch): 22–6, 6–14, 14–22 Uhr
  (eine Reihe, 3 Kacheln). Der Nachtblock 22–6 ist die Nacht, die in diesen Morgen hineinläuft (Vortag 22 Uhr bis 6 Uhr). Zuvor probiert und verworfen:
  Blöcke mit Namen (4/6/8 Stück, ungleich lange und 3-/4-Stunden-Raster). Zeiten stehen in der Konstante `SEGS` in `app.js`. Pro Kachel: Icon, Ø-Temperatur,
  Regenmenge (Summe, Tropfen in der Farbe der Stufe) bzw. "möglich", Wind. Farbbalken oben nach Regenmenge (Summe über 8 h: <0,1 trocken bzw. "möglich" bei Chance >= 50 %, <2 hell, <6 mittel, sonst dunkel, Gewitter lila).
- Sonnenstunden pro Tag (gelb, unter dem Wetter-Icon in der Tageszeile, auf 0,5 h gerundet) bedeuten für Niklas **"Sonne ohne Wolken davor"**: Sonne über oder hinter
  Wolken oder Dunst zählt nicht. Erste Version mit Open-Meteo `daily=sunshine_duration` allein (Strahlung > 120 W/m², WMO) zeigte an einem grauen Tag 8 h – zu hoch,
  weil auch dünne Wolken noch genug direkte Strahlung durchlassen. Jetzt pro Stunde `min(sunshine_duration/3600, wolkenfreier Anteil)`, Anteil aus `cloud_cover`
  (<= 15 % = 1, >= 85 % = 0, dazwischen linear), summiert über den Tag (`daySunHours()`, Schwellen `SUN_CLOUD_MIN/MAX`). Beide stündlichen Variablen sind optional
  (bei HTTP 400 wird ohne sie neu abgefragt, dann fehlt die Anzeige). Modellwert, ab Tag 8 nur Trend; ist das Bewölkungsmodell selbst falsch (z. B. Hochnebel), hilft das nicht.
- Unwetterwarnungen (DWD über Bright Sky `https://api.brightsky.dev/alerts?lat=&lon=`, Niklas wollte sie "clean, nur wenn eine da ist"): schmale Streifen unter dem Ortsnamen, nur ab
  Stufe `moderate` (markantes Wetter; `minor`/gelb bleibt weg), nur aktive oder in den nächsten 24 h beginnende, max. 3, gleiche Ereignisse zusammengefasst, Tippen klappt die Beschreibung auf.
  Optional und nicht blockierend (`loadAlerts()`), bei Fehler oder ohne Warnung ist nichts zu sehen. Nur Deutschland. **Nicht gegen die echte API geprüft** (Feldnamen `severity`, `event_de`,
  `onset`, `expires`, `description_de`, `instruction_de` und CORS aus eigenem Wissen).
- **Regenwahrscheinlichkeit nicht mehr als Zahl in den Listen (v12, Niklas 19.12.: "verstehe bis heute nicht, was die Prozentzahlen sagen").** Stündlich, Tage und 8-h-Kacheln zeigen
  stattdessen die **Menge** in mm mit Farbstufen (`--rain-*`); ist die Menge < 0,1 mm, aber die Chance >= 50 % (`DROPS_PP`) oder ein Niesel-Code gemeldet, steht blass "möglich".
  Die Zahl steht nur noch in der Detailzeile von Stündlich, ab 20 % (`PP_MIN`), auf 10 % gerundet und mit Satz erklärt ("In etwa 6 von 10 Wettermodell-Rechnungen fällt in dieser Stunde Regen").
  Hintergrund: Open-Meteo-Wert = Anteil von ca. 30 Läufen eines groben Ensemble-Modells (~27 km) mit >= 0,1 mm in der Stunde, die mm kommen aus dem feinen Hauptmodell
  (ICON-D2) – zwei verschiedene Modelle, deshalb passten "30 %" und "0,0 mm" oft nicht zusammen. Tageswert = Maximum über die Stunden, keine "Chance, dass es heute regnet".
- **Stündlich (v12):** links feste Zeilennamen mit Einheit (Tag der ersten sichtbaren Spalte, °C, Regen mm, Wind km/h), rechts 48 Spalten: Uhrzeit (nur Zahl, "Jetzt", beim Tageswechsel
  der Tagesname mit Trennlinie), Icon, Temperatur auf einer Kurve (SVG über alle Spalten, `TEMP_BOX` in app.js = `--hr-temp` in style.css), Regenbalken (Höhe = Menge, Wurzel-Skala bis 8 mm/h;
  Stufen pro Stunde 0,1–3 / 3–8 / > 8 mm, `HOUR_MID_MM`/`HOUR_HEAVY_MM`; blass = möglich; Strich = trocken) mit **immer einem Wert darunter** (Niklas 19.12.: "Regen mm ohne Wert finde ich schlecht";
  Menge, "<0,1" bei möglich, "0" trocken; Platzhalter in ruhigerer Farbe; die Abstufung viel/wenig über die Balken gefällt ihm), Wind Ø–Böen. Nachtstunden leicht dunkler.
  "Jetzt" nimmt Temperatur und Wetterlage aus `current` (wie die Aktuell-Karte). Antippen (oder Pfeiltasten) wählt eine Stunde, darunter steht sie in ganzen Sätzen (`renderHourDetail()`).
  Böen ab 50 km/h gelb, ab 75 orange (überall: Aktuell, Stündlich, Tage, Kacheln).
- **Regenleiste (2 h in 15-Minuten-Blöcken, Radar-Werte am Ort über Bright Sky `/radar`) entfernt (v13, Niklas 19.12.: "Stündliche Prognose ist super, die kann den Regen-Block
  ersetzen").** Damit entfallen auch `minutely_15`, `loadRadar()`/`radarMm()`, `rainBlocks()`/`rainSummary()`. Stündlich ist reines Modell (Open-Meteo, für DE ICON-D2 2 km);
  Radar gibt es nur noch als Karte. Alte Umsetzung bei Bedarf in der Git-Historie (v12).
- Tage: dezente Spaltenköpfe (Wetter, Tief – Hoch, Regen, Wind km/h); Regen als Tagessumme mit Farbtropfen bzw. "möglich".
- **Radar-Karte (27.10., Niklas: "so genau wie möglich", nur kostenlos):**
  - *Karte* (`radarmap.js`): Leaflet, Kartenbild Esri "Gray Canvas" Light (tags) / Dark (nachts), Ortsnamen als Esri-"Reference"-Schicht in eigener Pane ÜBER dem Radar (Orientierung bei kleinem Ausschnitt).
    **CARTO (vorher) scheidet aus: verlangt seit 2025/26 einen API-Key** ("API KEY REQUIRED"-Wasserzeichen); Esri-Tiles laufen ohne Key (geprüft von Dritten 10/2026, Esri-Legacy-Dienst, Terms sichern keyless-Nutzung formal nicht zu).
    Start-Zoom 10,5 (Niklas 27.10. abends: erst 8 war zu weit, 12,5 zu nah, "2 Stufen weiter raus"), minZoom 7, maxZoom 15, kein Hinweistext (Niklas: kann weg). Radar als WMS-Schicht `dwd:Niederschlagsradar` von `https://maps.dwd.de/geoserver/dwd/wms` (WMS 1.1.1, `exceptions=se_blank`, Parameter `time`).
    Zeitbereich aus GetCapabilities (virtueller Dienst `.../dwd/Niederschlagsradar/wms`, `Extent`/`Dimension` `time`), sonst selbst geschätzt. 16 Zeitbilder im 10-Minuten-Takt (30 min zurück bis 2 h voraus; **Zeiten müssen genau auf dem Raster des DWD liegen, sonst leeres Bild** – Quelle: Fremdprojekt, das den Dienst live getestet hat; Raster wird aus der Periode der Capabilities abgeleitet, im Ersatzfall auf volle Zehnerminuten abgerundet),
    pro Bild eine eigene Schicht mit 512-px-Kacheln (`tileSize: 512, zoomOffset: -1`, ca. 4x weniger Anfragen), zuerst nur das sichtbare Bild, die übrigen danach je 2 gleichzeitig nacheinander (`fill()`, erst kommende, dann vergangene; nach Verschieben/Zoomen wieder nur das sichtbare Bild, `onMoved()`). Abspielen schaltet nur die Sichtbarkeit um und überspringt noch nicht geladene Bilder; Label zeigt "lädt …" bzw. "nicht verfügbar" (Diagnose: Tile-Fehler pro Bild). Vorher (19 Schichten à 256 px, alle auf einmal) lud es am Handy 10-15 s. Karte wird erst gebaut, wenn sie nahe am Bildschirm ist (`IntersectionObserver`). Am Handy bewegen/zoomen zwei Finger
    (ein Finger scrollt die Seite), am Desktop Mausrad erst nach Klick. Panes: Karte (200) < Radar (250) < Ortsnamen (350). Kartenrand: `clip-path` + Maske (iOS ignoriert `border-radius` bei transformierten Kindern sonst). **Weiche Radarflächen** (Niklas wollte "Ecken abrunden, mehr wie Regenwolken", gemeint sind die kantigen 1-km-Pixel): CSS-`blur` auf der Radar-Pane, Stärke ca. 0,3 Pixel-Größe von 1 km, begrenzt 0,6 bis 7 px, wird bei jedem Zoom neu gesetzt (`softenRadar()`), läuft auf der GPU; zusätzlich WMS-Zusatzparameter `interpolations=Bilinear` (GeoServer, unbekannt ob der DWD ihn auswertet, schadet nicht). **Farben**: Die Radarfarben sind der feste DWD-Stil (15 Klassen von 0,1 bis 150+ mm/h, eigene SLD-Styles lehnt der Dienst laut Fremdprojekt ab); Umfärben ginge nur per Pixelverarbeitung im Browser (braucht CORS, ungeklärt, kostet Rechenzeit) oder CSS-Filter (nur grobe Farbverschiebung, keine feste Palette) – bewusst nicht gemacht. Stattdessen aufklappbare, selbst gebaute Legende (Niklas: DWD-Bild zu hässlich): senkrechter, abgerundeter Farbverlauf mit den 15 DWD-Klassen daneben ("0,1–0,2 mm/h" … "ab 150 mm/h"), Farben vom DWD-Legendenbild abgelesen (Näherungswerte, in `radarmap.js` `init()`). Attribution: Esri, OSM und "Radar: Deutscher Wetterdienst" in Karte und Footer. WetterOnline-Karte bewusst NICHT nachgebaut/gescrapt (fremdes Produkt, Repo ist öffentlich).
  - **Nicht gegen die echten Dienste geprüft** (Entwicklungsumgebung erreicht sie nicht): Zeitformat und Verfügbarkeit des WMS, ob die Ebene `EPSG:3857` und `time` so akzeptiert.
    Bei Auffälligkeiten zuerst die Konsole des Browsers lesen (Meldungen beginnen mit "Radar").
- Stündlich hat eine **eigene** Scrollleiste (`#hbar`, per JavaScript, zieh- und antippbar, runde Pille); die native ist ausgeblendet,
  weil sich systemeigene Scrollleisten je nach Browser nicht abrunden lassen.
- Standort: beim Öffnen Geolocation; schlägt sie fehl, still der zuletzt genutzte Ort (localStorage); gibt es keinen, **Hombruch (Dortmund)**. Der Hinweis "Standortfreigabe fehlt" erscheint nur nach Tippen auf den Fadenkreuz-Button.
- Hintergrund passt sich an Wettercode und Tageszeit an (kein separater Dark Mode, nachts dunkel). Farben in `THEMES` in `app.js`.
- Aktualisierung beim Öffnen und alle 15 Minuten, solange die Seite offen ist. PWA: installierbar, letzte Daten werden sofort
  mit "Stand HH:MM" gezeigt (localStorage), Service Worker cached nur die App-Dateien (Netzwerk zuerst mit `no-cache`, Cache erst bei Offline, Fehlerantwort oder nach 8 s; Cache-Schlüssel ohne Query; Install holt mit `cache:'reload'`; bei neuem SW lädt die Seite einmal neu – sonst liefen alte und neue Dateien gemischt, der Cache-Name folgt automatisch der Version, weil `app.js` `sw.js?v=VERSION` registriert). **Versionsnummer:** bei jeder Änderung `VERSION` in `app.js`, `<meta name="app-version">` und die `?v=` an `style.css`/`radarmap.js`/`app.js` in `index.html` gemeinsam hochzählen; sichtbar im Footer ("v13"). Gespeicherte Vorhersagen älter als 3 Tage werden beim Start nicht mehr gezeigt. `checkVersion()` holt `index.html` mit `no-store`, bei Abweichung werden Caches und Service Worker verworfen und einmal neu geladen (Anlass 27.10.: Handy zeigte alten Stand, Desktop neuen, "selber Code, andere Anzeige" – Niklas dachte erst an Geräteunterschiede).
- Mobile-first, getestet bis 320 px Breite. Keine festen Pixelbreiten für Inhalte, `min-width: 0` in Grid/Flex, Spalte auf 560 px begrenzt.
- Alte Wetterseite von Niklas bleibt online, bis diese hier besser ist.

## Testen
- Die Entwicklungsumgebung von Claude erreicht Open-Meteo nicht. Getestet wurde mit headless Chromium (Playwright) und
  simulierten API-Antworten (320 px, 390 px, Desktop; Themes; Fehlerfälle; Offline; v12 zusätzlich Antippen/Pfeiltasten in Stündlich, Warnung bleibt offen, schnelle Suche mit Enter).
  Die Open-Meteo-Doku ist über GitHub (`open-meteo/open-meteo-website`, `src/routes/en/docs/+page.svelte`) lesbar, auch wenn open-meteo.com gesperrt ist.

## Ideen für später (nicht beauftragt)
- Hintergrund der Radar-Wahl (Recherche 27.10., nur aus Dokus und Projekten Dritter):
  - Open-Meteo `minutely_15` (15-Minuten-Werte) liefert für Mitteleuropa laut Open-Meteo nativ DWD ICON-D2 (2 km, kein reines Interpolat); bis v12 für die Regenleiste genutzt.
  - **DWD-WMS** `https://maps.dwd.de/geoserver/dwd/wms`, Layer `dwd:Niederschlagsradar` (= RV-Produkt, 1 km, 5 min, -2 h bis +2 h, 49 Bilder, Vorhersage im selben Layer über Zeitparameter),
    ohne Key, Lizenz GeoNutzV / CC BY 4.0, Quellenangabe "Quelle: Deutscher Wetterdienst". Kartenbilder (Leaflet-WMS-Overlay) brauchen kein CORS. Offen: genaues Zeitformat (GetCapabilities),
    ob `GetFeatureInfo` (Wert am Punkt) per Browser-`fetch` erlaubt ist (CORS).
  - **Bright Sky `/radar`**: gleiche DWD-RV-Daten als Zahlenwerte für einen Punkt (`lat`, `lon`, `distance`, `format=plain`, 0,01 mm pro 5 min, bis +120 min). CORS ungeprüft. War bis v12 Quelle der Regenleiste; könnte die ersten 2 Stunden von Stündlich genauer machen.
  - **RainViewer** ungeeignet: seit 1.1.2026 keine Vorhersage mehr, nur 2 h Rückblick in 10-Minuten-Schritten, max. Zoom 7, 100 Anfragen/min je IP.
  - Dienste mit Key (OpenWeatherMap, Pirate Weather, Tomorrow.io u. a.) scheiden aus, weil das Repo öffentlich ist.
- Schwellenwerte der Regenfarben nach Gefühl nachjustieren.
