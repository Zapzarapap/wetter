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
  - `minutely_15` (`forecast_minutely_15=10`, ein Wert mehr als Blöcke wegen des Zeitbezugs): Niederschlag, Wettercode
  - `daily` (`forecast_days=14`): Wettercode, min/max, Niederschlagssumme und -wahrscheinlichkeit, Böen, Sonnenauf-/-untergang, UV-Max, `wind_speed_10m_max` (nur Ersatz)
- Ortssuche: Open-Meteo Geocoding. Ortsname mit Stadtteil beim Standort: Nominatim (OpenStreetMap), Attribution steht im Footer.
- Zeiten der API sind lokale Zeiten des Ortes ohne Offset. `app.js` rechnet intern in "Ortszeit als UTC-Millisekunden" (`tMs`, `localNowMs`).
- **Zeitbezug (Open-Meteo-Doku, geprüft 19.12. im Quelltext der Doku-Seite):** `precipitation`, `precipitation_probability`, `wind_gusts_10m`, `uv_index`,
  `sunshine_duration` und der Niederschlagsteil von `weather_code` gelten für die **vorhergehende** Stunde ("Regen-Code um 14:00 = Regen 13–14 Uhr"),
  `minutely_15.precipitation` für die vorhergehenden 15 Minuten. Temperatur, Wind und Bewölkung sind Momentanwerte. Eine Stunde "H" (H bis H+1) nimmt
  diese Werte deshalb vom Eintrag H+1 (`hourAt()`), ein 15-Minuten-Block vom nächsten Zeitstempel (`rainBlocks()`), die 8-h-Kacheln ebenso. Bis v11 war das um eine Stunde verschoben.
- `past_days=1`: die Stundendaten beginnen gestern 0 Uhr, damit der heutige Nachtblock 22–6 vollständig ist.

## Entscheidungen (mit Niklas abgestimmt)
- Inhalte von oben nach unten: Suchleiste (mit Fadenkreuz-Button für "Standort neu laden"), Ortsname + Stand (mit Kreispfeil, antippen lädt neu; bei altem Stand mit "gestern"/Datum), Aktuell
  (siehe unten), Stündlich (48 h, horizontal scrollbar, siehe unten),
  Regenleiste (2 h in 15-Minuten-Blöcken), Tage (7, umschaltbar auf 14; ab Tag 8 als "Trend" markiert), Radar-Karte (ganz unten, nur Deutschland und Umgebung).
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
  stattdessen die **Menge** in mm mit den Farben der Regenleiste; ist die Menge < 0,1 mm, aber die Chance >= 50 % (`DROPS_PP`) oder ein Niesel-Code gemeldet, steht blass "möglich".
  Die Zahl steht nur noch in der Detailzeile von Stündlich, ab 20 % (`PP_MIN`), auf 10 % gerundet und mit Satz erklärt ("In etwa 6 von 10 Wettermodell-Rechnungen fällt in dieser Stunde Regen").
  Hintergrund: Open-Meteo-Wert = Anteil von ca. 30 Läufen eines groben Ensemble-Modells (~27 km) mit >= 0,1 mm in der Stunde, die mm kommen aus dem feinen Hauptmodell
  (ICON-D2) – zwei verschiedene Modelle, deshalb passten "30 %" und "0,0 mm" oft nicht zusammen. Tageswert = Maximum über die Stunden, keine "Chance, dass es heute regnet".
- **Stündlich (v12):** links feste Zeilennamen mit Einheit (Tag der ersten sichtbaren Spalte, °C, Regen mm, Wind km/h), rechts 48 Spalten: Uhrzeit (nur Zahl, "Jetzt", beim Tageswechsel
  der Tagesname mit Trennlinie), Icon, Temperatur auf einer Kurve (SVG über alle Spalten, `TEMP_BOX` in app.js = `--hr-temp` in style.css), Regenbalken (Höhe = Menge, Wurzel-Skala bis 8 mm/h;
  Stufen pro Stunde 0,1–3 / 3–8 / > 8 mm wie die Regenleiste hochgerechnet, `HOUR_MID_MM`/`HOUR_HEAVY_MM`; blass = möglich; Strich = trocken), Wind Ø–Böen. Nachtstunden leicht dunkler.
  "Jetzt" nimmt Temperatur und Wetterlage aus `current` (wie die Aktuell-Karte). Antippen (oder Pfeiltasten) wählt eine Stunde, darunter steht sie in ganzen Sätzen (`renderHourDetail()`).
  Böen ab 50 km/h gelb, ab 75 orange (überall: Aktuell, Stündlich, Tage, Kacheln).
- Tage: dezente Spaltenköpfe (Sonne, Tief – Hoch, Regen, Wind km/h); Regen als Tagessumme mit Farbtropfen bzw. "möglich".
- **Radar (27.10., Niklas: "so genau wie möglich", nur kostenlos):**
  - *Regenleiste* (`loadRadar()`, `radarMm()` in `app.js`): in Deutschland und Umgebung (`inRadarArea`) kommen die 15-Minuten-Blöcke aus Bright Sky `/radar` (DWD RV, 1 km, 5 min, bis +2 h;
    `lat`, `lon`, `distance=3000`, `format=plain`, `date`/`last_date` explizit gesetzt; Wert 0,01 mm pro 5 min). Pro Bild Wert genau am Punkt (gewichtete Mischung der vier Nachbar-Pixel nach `latlon_position`, 1 km ist die Grenze der Daten; vorher 3 x 3 km, Niklas: zu grob), pro Block Summe aus drei 5-Minuten-Bildern.
    Klassen wie gehabt (<0,1 trocken, ...), neu: Radar-Summe 0,02 bis 0,1 mm = "Tropfen" (`RADAR_DROPS_MM`); Gewitter (lila) weiter nur über den Modell-Wettercode. Überschrift der Karte zeigt
    "Radar", "Modell" oder "Radar + Modell". Radar wird alle 5 min neu geholt; bei Fehler, zu wenigen oder veralteten Bildern (> 20 min) gilt automatisch wieder Open-Meteo.
  - *Karte* (`radarmap.js`): Leaflet, Kartenbild Esri "Gray Canvas" Light (tags) / Dark (nachts), Ortsnamen als Esri-"Reference"-Schicht in eigener Pane ÜBER dem Radar (Orientierung bei kleinem Ausschnitt).
    **CARTO (vorher) scheidet aus: verlangt seit 2025/26 einen API-Key** ("API KEY REQUIRED"-Wasserzeichen); Esri-Tiles laufen ohne Key (geprüft von Dritten 10/2026, Esri-Legacy-Dienst, Terms sichern keyless-Nutzung formal nicht zu).
    Start-Zoom 10,5 (Niklas 27.10. abends: erst 8 war zu weit, 12,5 zu nah, "2 Stufen weiter raus"), minZoom 7, maxZoom 15, kein Hinweistext (Niklas: kann weg). Radar als WMS-Schicht `dwd:Niederschlagsradar` von `https://maps.dwd.de/geoserver/dwd/wms` (WMS 1.1.1, `exceptions=se_blank`, Parameter `time`).
    Zeitbereich aus GetCapabilities (virtueller Dienst `.../dwd/Niederschlagsradar/wms`, `Extent`/`Dimension` `time`), sonst selbst geschätzt. 16 Zeitbilder im 10-Minuten-Takt (30 min zurück bis 2 h voraus; **Zeiten müssen genau auf dem Raster des DWD liegen, sonst leeres Bild** – Quelle: Fremdprojekt, das den Dienst live getestet hat; Raster wird aus der Periode der Capabilities abgeleitet, im Ersatzfall auf volle Zehnerminuten abgerundet),
    pro Bild eine eigene Schicht mit 512-px-Kacheln (`tileSize: 512, zoomOffset: -1`, ca. 4x weniger Anfragen), zuerst nur das sichtbare Bild, die übrigen danach je 2 gleichzeitig nacheinander (`fill()`, erst kommende, dann vergangene; nach Verschieben/Zoomen wieder nur das sichtbare Bild, `onMoved()`). Abspielen schaltet nur die Sichtbarkeit um und überspringt noch nicht geladene Bilder; Label zeigt "lädt …" bzw. "nicht verfügbar" (Diagnose: Tile-Fehler pro Bild). Vorher (19 Schichten à 256 px, alle auf einmal) lud es am Handy 10-15 s. Karte wird erst gebaut, wenn sie nahe am Bildschirm ist (`IntersectionObserver`). Am Handy bewegen/zoomen zwei Finger
    (ein Finger scrollt die Seite), am Desktop Mausrad erst nach Klick. Panes: Karte (200) < Radar (250) < Ortsnamen (350). Kartenrand: `clip-path` + Maske (iOS ignoriert `border-radius` bei transformierten Kindern sonst). **Weiche Radarflächen** (Niklas wollte "Ecken abrunden, mehr wie Regenwolken", gemeint sind die kantigen 1-km-Pixel): CSS-`blur` auf der Radar-Pane, Stärke ca. 0,3 Pixel-Größe von 1 km, begrenzt 0,6 bis 7 px, wird bei jedem Zoom neu gesetzt (`softenRadar()`), läuft auf der GPU; zusätzlich WMS-Zusatzparameter `interpolations=Bilinear` (GeoServer, unbekannt ob der DWD ihn auswertet, schadet nicht). **Farben**: Die Radarfarben sind der feste DWD-Stil (15 Klassen von 0,1 bis 150+ mm/h, eigene SLD-Styles lehnt der Dienst laut Fremdprojekt ab); Umfärben ginge nur per Pixelverarbeitung im Browser (braucht CORS, ungeklärt, kostet Rechenzeit) oder CSS-Filter (nur grobe Farbverschiebung, keine feste Palette) – bewusst nicht gemacht. Stattdessen aufklappbare, selbst gebaute Legende (Niklas: DWD-Bild zu hässlich): senkrechter, abgerundeter Farbverlauf mit den 15 DWD-Klassen daneben ("0,1–0,2 mm/h" … "ab 150 mm/h"), Farben vom DWD-Legendenbild abgelesen (Näherungswerte, in `radarmap.js` `init()`). Attribution: Esri, OSM und "Radar: Deutscher Wetterdienst" in Karte und Footer. WetterOnline-Karte bewusst NICHT nachgebaut/gescrapt (fremdes Produkt, Repo ist öffentlich).
  - Regensatz über der Leiste (`rainSummary()`): immer nur EINE Aussage zum nächsten Ereignis: "Regen ab 22:00", "Regen bis 22:30" (bis zum ersten trockenen Block, stärkste Stufe), "..., kurze Pause zwischen a und b" (trockene Lücke <= 2 Blöcke), "Trocken in den nächsten 2 Stunden". Die Stufe im Satz ist die stärkste des zusammenhängenden Regens (passt zu den Tropfen). Namen: Nieselregen, Regen, Starker Regen, Starkregen, Gewitter, Schnee. `RADAR_DROPS_MM` (0,02 mm pro 15 min) ist ungeprüft; wirken die Tropfen zu oft, Wert erhöhen.
  - **Nicht gegen die echten Dienste geprüft** (Entwicklungsumgebung erreicht sie nicht): Bright-Sky-Antwortformat/CORS, Zeitformat und Verfügbarkeit des WMS, ob die Ebene `EPSG:3857` und `time` so akzeptiert.
    Bei Auffälligkeiten zuerst die Konsole des Browsers lesen (Meldungen beginnen mit "Radar").
- Regenleiste komplett trocken: ruhige, halbtransparente Leiste (weder grell hell noch dunkel) mit Haken und "Kein Regen" (bei Nieselregen-Zellen keine Meldung über den Zellen, nur der Satz). Niederschlag in mm (1 mm = 1 Liter pro m²), Hinweis steht in der Legende.
- Stündlich hat eine **eigene** Scrollleiste (`#hbar`, per JavaScript, zieh- und antippbar, runde Pille); die native ist ausgeblendet,
  weil sich systemeigene Scrollleisten je nach Browser nicht abrunden lassen.
- Regenleiste: trocken (< 0,1 mm/15 min) = leer, 0,1–0,8 = hellblau, 0,8–2 = mittelblau, > 2 = dunkelblau, Gewitter (Wettercode ≥ 95) = lila
  (Farben als CSS-Variablen `--rain-*`, dieselben in Stündlich, Tagen und Kacheln). Dazu ein Satz (`rainSummary()`, z. B. "Regen ab 15:15.").
  Das "Wann kann ich raus?"-Fenster beurteilt Niklas selbst an der Leiste. Quelle: Radar (Bright Sky), sonst Modell (`minutely_15`).
- Stufe "Tropfen" (Niklas: "vielleicht ein paar Tropfen in der Luft"): 15-Minuten-Block < 0,1 mm, aber Regenwahrscheinlichkeit der Stunde >= 50 %, Stunde mit >= 0,1 mm
  oder Niesel-/Leichtregen-Code. Zellen zeigen die Stufe per Tropfen, **ohne Legende und ohne Text** (Niklas 27.10.): Tropfen nebeneinander (4 als 2 x 2); auch bei trockenem Radar zählt ein Block als Nieselregen, wenn das Modell in dieser Stunde Niesel/Regen meldet (Wettercode in `DROPS_CODES` oder Stundenmenge >= 0,1 mm) – Radar sieht feinen Niesel oft nicht (Niklas 2.11. morgens: Radar "Kein Regen", Stündlich überall Nieselregen); Regenwahrscheinlichkeit allein reicht nur ohne Radar: 1 Tropfen auf sehr hellem Blau (#d4ebff) = Nieselregen, 2 = Regen (0,1–0,8 mm je 15 min), 3 = starker Regen (0,8–2 mm), 4 = Starkregen (> 2 mm, dunkelblau), Gewitter = lila mit Blitz. Transparentes Hellblau wirkte grau, Punktmuster wie ein Pflaster; sind alle Blöcke trocken oder Tropfen, wird die Leiste ruhig und hell, nur ganz ohne Tropfen steht "Kein Regen" darüber (sonst sagt es der Satz).
  Hintergrund: Open-Meteo speichert Niederschlag nur mit 0,1 mm Genauigkeit (nach eigenem Wissen, nicht an echten Daten geprüft), Werte < 0,1 kommen also nie an.
  Schwelle `DROPS_PP` und `DROPS_CODES` in `app.js`; erst nach echten Regentagen nachjustieren.
- Standort: beim Öffnen Geolocation; schlägt sie fehl, still der zuletzt genutzte Ort (localStorage); gibt es keinen, **Hombruch (Dortmund)**. Der Hinweis "Standortfreigabe fehlt" erscheint nur nach Tippen auf den Fadenkreuz-Button.
- Hintergrund passt sich an Wettercode und Tageszeit an (kein separater Dark Mode, nachts dunkel). Farben in `THEMES` in `app.js`.
- Aktualisierung beim Öffnen und alle 15 Minuten, solange die Seite offen ist. PWA: installierbar, letzte Daten werden sofort
  mit "Stand HH:MM" gezeigt (localStorage), Service Worker cached nur die App-Dateien (Netzwerk zuerst mit `no-cache`, Cache erst bei Offline, Fehlerantwort oder nach 8 s; Cache-Schlüssel ohne Query; Install holt mit `cache:'reload'`; bei neuem SW lädt die Seite einmal neu – sonst liefen alte und neue Dateien gemischt, (Ursache des Flackerns auf dem Desktop war aber ein anderer: die Regenleiste wurde erst aus Modelldaten gezeigt und nach dem Radar ersetzt; jetzt startet das Radar parallel zur Vorhersage und die Leiste zeigt bis dahin "Regen wird geladen …", `state.radarWait`); der Cache-Name folgt automatisch der Version, weil `app.js` `sw.js?v=VERSION` registriert). **Versionsnummer:** bei jeder Änderung `VERSION` in `app.js`, `<meta name="app-version">` und die `?v=` an `style.css`/`radarmap.js`/`app.js` in `index.html` gemeinsam hochzählen; sichtbar im Footer ("v12"). Gespeicherte Vorhersagen älter als 3 Tage werden beim Start nicht mehr gezeigt. `checkVersion()` holt `index.html` mit `no-store`, bei Abweichung werden Caches und Service Worker verworfen und einmal neu geladen (Anlass 27.10.: Handy zeigte alten Stand, Desktop neuen, "selber Code, andere Anzeige" – Niklas dachte erst an Geräteunterschiede).
- Mobile-first, getestet bis 320 px Breite. Keine festen Pixelbreiten für Inhalte, `min-width: 0` in Grid/Flex, Spalte auf 560 px begrenzt.
- Alte Wetterseite von Niklas bleibt online, bis diese hier besser ist.

## Testen
- Die Entwicklungsumgebung von Claude erreicht Open-Meteo nicht. Getestet wurde mit headless Chromium (Playwright) und
  simulierten API-Antworten (320 px, 390 px, Desktop; Themes; Fehlerfälle; Offline; v12 zusätzlich Antippen/Pfeiltasten in Stündlich, Warnung bleibt offen, schnelle Suche mit Enter).
  Die Open-Meteo-Doku ist über GitHub (`open-meteo/open-meteo-website`, `src/routes/en/docs/+page.svelte`) lesbar, auch wenn open-meteo.com gesperrt ist.
- **Noch nicht gegen die echte API geprüft:** ob `minutely_15` den `weather_code` liefert (sonst greift der stündliche Code als Ersatz)
  und ob `forecast_minutely_15` wie erwartet ab dem aktuellen Viertelstunden-Slot beginnt. Bei Auffälligkeiten zuerst dort schauen.

## Ideen für später (nicht beauftragt)
- Hintergrund der Radar-Wahl (Recherche 27.10., nur aus Dokus und Projekten Dritter):
  - Aktuell nutzt die Regenleiste Open-Meteo `minutely_15`; für Mitteleuropa laut Open-Meteo nativ aus DWD ICON-D2 (2 km, kein reines Interpolat).
  - **DWD-WMS** `https://maps.dwd.de/geoserver/dwd/wms`, Layer `dwd:Niederschlagsradar` (= RV-Produkt, 1 km, 5 min, -2 h bis +2 h, 49 Bilder, Vorhersage im selben Layer über Zeitparameter),
    ohne Key, Lizenz GeoNutzV / CC BY 4.0, Quellenangabe "Quelle: Deutscher Wetterdienst". Kartenbilder (Leaflet-WMS-Overlay) brauchen kein CORS. Offen: genaues Zeitformat (GetCapabilities),
    ob `GetFeatureInfo` (Wert am Punkt) per Browser-`fetch` erlaubt ist (CORS).
  - **Bright Sky `/radar`**: gleiche DWD-RV-Daten als Zahlenwerte für einen Punkt (`lat`, `lon`, `distance`, `format=plain`, 0,01 mm pro 5 min, bis +120 min). CORS ungeprüft. Die Zahlen eignen sich für die Regenleiste.
  - **RainViewer** ungeeignet: seit 1.1.2026 keine Vorhersage mehr, nur 2 h Rückblick in 10-Minuten-Schritten, max. Zoom 7, 100 Anfragen/min je IP.
  - Dienste mit Key (OpenWeatherMap, Pirate Weather, Tomorrow.io u. a.) scheiden aus, weil das Repo öffentlich ist.
- Schwellenwerte der Regenfarben nach Gefühl nachjustieren.
