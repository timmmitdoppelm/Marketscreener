## 2026-12-30 – Achsen und Quellen an den Graphen

- Die eigenen Graphen haben eine x- und y-Skala mit Raster und Zahlen. Unter jedem Bild steht die Quelle klein.

## 2026-12-30 – Krypto-On-Chain

- Der Krypto-Tab zeigt MVRV, den daraus abgeleiteten realisierten Preis, den Börsenbestand, den Börsen-Nettofluss, das Angebot im Gewinn und Verlust, realisierte Verluste, die Stablecoin-Supply-Ratio, Bitfinex-Longs und den Wochen-MACD.
- Wallet-Kohorten, Langfristhalter, Stablecoin-Bestände auf Börsen und die Liquidationskarte haben keine freie Tagesquelle und stehen als Lücke. Keine Anlageberatung.

## 2026-12-30 – Krypto-Tageslage

- Der Krypto-Tab beginnt mit einer Tageslage: Breite von Bitcoin, Ether, Solana, Chainlink, Aave und XRP, Flüsse der US-Spot-ETFs, OKX-Liquidationen, offenes Interesse, Makro-Kacheln und Schlagzeilen mit Quelle.
- Die Einordnung wird aus dem Datenstand gebildet. Fondsflüsse, Liquidationen und Kurs sind getrennt beschriftet. Keine Anlageberatung.

## 2026-12-30 – Marktlage, Krypto-Desk und ausgelagerte Playbooks

- Der Tab Marktlage steht direkt nach dem Überblick. Er zeigt Geldmenge, Staatsanleihen, den Fed-Funds-Future, den EZB-Einlagensatz und weitere Marktgrößen aus dem Datenstand.
- Der Tab Krypto zeigt Bitcoin-Dominanz, die Marktkapitalisierung ohne Bitcoin, Ether und die Top-10-Altcoins. Fear and Greed gilt für den Kryptomarkt. Zufluss und Abfluss sind die Änderung der Marktkapitalisierung über sieben Tage.
- Die langen Playbook-Texte liegen auf eigenen Seiten. Checklisten, Boards und Charts bleiben auf der Hauptseite.

## 2026-12-30 – Universum, Setups und ruhigeres Regime

- Das Universum ist S&P 500, Nasdaq 100 und DAX. RS wird in den USA und in Europa getrennt gerankt. Laggards stehen in den Opportunities, und „seit dem Tief“ misst die letzten 20 Sitzungen.
- Jeder Titel hat eine Detailseite mit EMA9, enger Base, austrocknendem Volumen, Anchored VWAP und Fundamentaldaten. Der Krypto-Screener zeigt die 40 größten Coins mit Trend, Stärke gegen BTC, Dominanz und OKX-Funding. Token-Unlocks haben keine freie Quelle.
- Das Regime nimmt Indextrend, VIX und den Spread HYG gegen LQD dazu. Unter der SMA200 von QQQ bleibt die Stufe höchstens selektiv und wechselt erst nach drei gleichen Tagen. SMH zählt nicht mehr neben SOXX.
- Der Episodic-Backtest zieht 0,1R Kosten ab und nutzt die längere Kursreihe. Delistete Titel fehlen, der Test bleibt auf die heutigen Indexmitglieder beschränkt.
- Die Datenaktualisierung läuft vorbörslich und nach dem US-Schluss. Die Altersgrenze ist 72 Stunden in der Handelswoche und 96 Stunden sonst.
- Die Fragen-Antwort liest DAX-Ticker wie G24.DE als eigenen Titel und nicht als das US-Kürzel hinter dem Punkt.

## 2026-12-25 – Proxy-Gleichlauf und Twelve-Prüfung

- Der Index-Proxy entsteht nur, wenn die ETF-Tagesrendite am Vortag und an den letzten drei gemeinsamen Tagen höchstens 0,5 Prozentpunkte von der Indexrendite abweicht. Ein Crash oder eine Rally über 5 % am fehlenden Tag darf trotzdem einen Proxy bekommen.
- Twelve Data bleibt nur für EUR/USD, XAU/USD und QQQ. ES lieferte eine NYSE-Aktie um 70, NQ war ungültig, Silber und WTI sind erst ab dem Grow-Tarif verfügbar.
- Weicht ein Twelve-Schluss um mehr als 20 % vom gespeicherten Kurs oder von der Yahoo-Reihe ab, wird die Reihe verworfen und der Lauf warnt. Yahoo-Kerzen tragen den bereinigten Schluss und den Ex-Dividenden-Tag.

## 2026-12-25 – Proxy und Twelve-Indizes

- Der Index-Proxy nutzt den bereinigten ETF-Schluss, wenn Yahoo ihn liefert. Am Ex-Dividenden-Tag ohne bereinigten Schluss und bei klar abweichendem ETF-Tag entsteht kein Proxy. Hoch und Tief der Proxy-Kerze spannen Vortag und Schluss, das Volumen bleibt 0.
- Twelve Data wird für die Indizes nicht mehr gefragt. Ein Probe-Abruf je Symbol lieferte keine brauchbare Indexreihe. Antwortet Twelve mit Code 404 und „available starting with“, enden weitere Versuche für dieses Symbol im selben Lauf.

## 2026-12-25 – Stundenschluss und Twelve-Log

- Ein Stundenschluss trägt `closeAt`, den Zeitpunkt der letzten Stundenkerze. Am selben Tag ersetzt ein neuer Stundenschluss den gespeicherten nur, wenn `closeAt` später ist. Zeilen ohne `closeSrc` bleiben ersetzbar.
- Scheitert Twelve Data, nennt das Log je Symbol den HTTP-Status und `status`, `code` und `message` der Antwort, ohne den Schlüssel. Der Lauf sagt, ob `TWELVE_DATA_KEY` gesetzt ist.
- Der Tarif liefert SPX erst ab Pro und NDX an der NASDAQ nicht. Stooq antwortet aus GitHub Actions mit 403. Fehlt der Indexschluss weiter, setzt der Tagesschritt von SPY bzw. QQQ den letzten Indexstand fort. Die Quote trägt `closeSrc` `proxy` und die Seite zeigt „Proxy SPY“ oder „Proxy QQQ“.
- Die Browser-Tests klicken auf der gefilterten Momentum-Map einen tatsächlich aufsteigenden Punkt. SOXX muss nicht mehr aufsteigend sein.

## 2026-12-23 – Indexkerze und Future-Woche

- Fehlt bei Yahoo die letzte NYSE-Sitzung, wird der Abruf wiederholt und für zugeordnete Symbole Twelve Data gefragt. Der Nasdaq 100 läuft dort als `NDX` an der NASDAQ. Bleibt die Tageskerze ohne Schluss, trägt die abgeschlossene Stundenkerze den Tag nach.
- Bleibt ein Index auf dem gespeicherten Stand, übernimmt die zugehörige Future-Woche dieses Datum und lässt Overnight weg. Vor dem Commit prüft der Datenlauf, dass ES und NQ am Indexdatum enden.
- Wiederholung, Twelve Data und Stundenkerze gelten nur für die Future-Indizes und die Twelve-Symbole. Fehlt bei `NDX` die Börse in der Twelve-Antwort, steht eine Warnung im Log.
- Jede Quote kann `closeSrc` tragen: `daily`, `hourly` oder `twelve`. Am selben Datum ersetzt ein Stundenschluss keinen gespeicherten Tages- oder Twelve-Schluss. Das Log nennt je Index die Quelle des Schlusses und je Lauf die Twelve-Abrufe.

## 2026-12-22 – Kein Einbetten der Seite

- Im fremden Rahmen bleibt das Dashboard leer und zeigt einen Hinweis. Der Service Worker setzt für gesteuerte Seitenaufrufe `frame-ancestors 'none'`.
- Der Finnhub-Schlüssel im Browser bleibt in der Abfrage. Finnhub erlaubt den Header `X-Finnhub-Token` aus dem Browser nicht, der Abruf würde sonst scheitern.

## 2026-12-22 – Momentum-Universum und Diagrammbeschriftung

- Der Momentum-Screener liest ADR, Umsatz und Volumen aus dem Universum. Die Presets Martin Leader, Qullamaggie, Martin Pullback und 3M-Leader filtern wieder diese Werte.
- Im Meilenstein-Diagramm bleibt „Mitte 2022“ im Bild. Die Stop-Labels +25 %, +50 % und +75 % liegen nicht mehr übereinander.

## 2026-12-20 – Stufen im Fehlerkatalog und alte Stream-Zahlen

- Der Fehlerkatalog ist eine eigene Ableitung (E). Die Fälle stehen auf C, GME wie im Hintergrund-Kasten.
- 0,3–0,4 % und ~20–23 % sind als Stream-Zusammenfassung 2026 beschriftet. Die Kacheln bleiben beim späteren Interview.
- Der Qullamaggie-Chart nennt nur EMA 10/20 und SMA 50. Die Risikokachel trägt für „0,5 % oder weniger“ die Stufe A.
- Der doppelte Teilverkauf steht nur noch in der Exit-Karte.

## 2026-12-20 – Playbooks Luk/Qullamaggie aus der Warum-Analyse

- Tab 09 und Tab 10 tragen die belegten Zahlen mit Stufe P, A, B, C oder E. Widersprüchliche Stop-Angaben stehen beide.
- Der Mini-Rechner zeigt die Position aus Risiko und Stop. Der Positionsrechner hat die Profile Eigen, Qullamaggie und Luk. Der Erwartungswert-Rechner sitzt im Qullamaggie-Tab.
- Martin Pullback ist ein Preset. Das Luk-Board filtert Pullback, Extended und die Schnittmenge. Die TradingView-Texte sagen, dass die Indikatoren nicht voreingestellt sind.
- Keine Änderung an data.json und kein neuer Datenabruf.

## 2026-12-19 – Deploy prüft die Shell, der Hinweis bleibt

- Der Deploy führt `node scripts/smoke.mjs` aus, bevor die Seite gepackt wird. Ein vergessener Shell-Hash geht nicht mehr live.
- `npm run build:shell` schreibt den Hash. `npm ci` aktiviert den Pre-Commit-Hook dafür.
- „Neue Version liegt bereit“ bleibt mit dem Knopf „Neu laden“ stehen, bis er bedient wird.

## 2026-12-19 – Update-Hinweis und Shell-Hash

- Der Hinweis „Neue Version liegt bereit“ vergleicht eine Kopie, bevor die Seite den Cache-Body liest.
- Die Service-Worker-Version ist der Hash aus index.html, app.js, chat.js, Manifest und Icons. `node scripts/shell-version.mjs` schreibt sie. Ein vergessener Sprung fällt im Smoke-Test auf.
- Die Hintergrundprüfung fragt mit `no-cache` nach. `chat.js` trägt dieselbe Version und liegt im Precache.
- Im Fehlerzustand starten Sichtbarkeit und das Event `online` die Abrufe neu.
- Service Worker folgt dem Shell-Hash.

## 2026-12-18 – Fehlerzustand statt Demo

- Ein fehlender oder zu langsamer Datenabruf zeigt „Daten nicht erreichbar“ und versucht es mit Abstand erneut. Die Beispielzahlen gibt es nur mit `?demo=1`.
- Der Service Worker liefert den gespeicherten Stand, wenn das Netz nach 3,5 Sekunden noch hängt oder einen Fehler meldet. `index.html` und `app.js` werden nur zusammen mit einer neuen Worker-Version ersetzt. `app.js` hängt an `?v=`.
- Die gelbe Zeile lässt sich einklappen. Ein vollständiger Snapshot heißt „Snapshot + Krypto live“, auch wenn CoinGecko gerade fehlt. `meta.quoteSymbols` nennt die betroffenen Kurse.
- Build-Abrufe brechen nach 15 Sekunden ab. Ein leerer Durchschnitt bleibt leer. Eine Zahl, die als Text ankommt, wirft die Seite nicht mehr um.
- Service Worker `pulse-v34`.

## 2026-12-18 – Zeitraum, Zurück und Zähler

- 1M bis 1Y klemmt den Tag auf die Länge des Zielmonats. Der 31.03.2026 geht auf den 28.02., der 31.05. auf den 30.04., der 31.03.2024 auf den 29.02.
- Dieselbe Sprungmarke ersetzt den History-Eintrag. Zurück, Vor und ein gesetzter Hash markieren den Abschnitt und legen ihn unter die Leiste.
- Chart, Tape und Momentum-Map fallen bei einem Fehler auf den letzten Datenstand zurück. `meta.sectionFallback` zählt das.
- `meta.quoteRoll` zählt die Öl-Rollwoche und eine noch offene Auslands-Sitzung. Nur `quoteFallback` und fehlende Kerzen färben das Banner gelb.
- Service Worker `pulse-v33`.

## 2026-12-18 – Charts bleiben stehen

- QQQ, Marktbreite und McClellan zeichnen auch bei einer Lücke, einem fehlenden Hoch/Tief oder einem Datum ohne ISO-Form. Der Zeitraum 1M bis 1Y kürzt das Fenster, die Durchschnitte bleiben über die ganze Reihe gerechnet. Eine schmale Fläche oder eine Drehung zeichnet die Charts neu.
- Service Worker `pulse-v32`.

## 2026-12-18 – Market Overview und Sprungleiste

- Abschnitt 01 zeigt die drei Kennzahlenkarten mit großem Wert links und den drei Details rechts, den QQQ-Chart mit EMA10, EMA20, SMA50 und SMA200 über den Kerzen, die Umschaltung 1M bis 1Y, die Marktbreite als eine SMA50-Fläche und den Universum-McClellan. Die Tabellen nennen Referenz, eigene 1M-Rendite, RS-Score und den Rang über fünf Sitzungen.
- Die Breite bleibt die des Seiten-Universums. Sie wird nicht als Nasdaq 100 beschriftet.
- Ein Klick auf 01 bis 12 markiert diese Zahl. Die Leiste hält sie, auch wenn der Abschnitt nur knapp unter dem Balken steht.
- Service Worker `pulse-v31`.

## 2026-12-18 – Futures-Basis, Halbtag und sichtbare Fallbacks

- ES und NQ: ein Quartalskontrakt, dessen Tagesschluss am Indexdatum innerhalb von 0,15 % an der fortlaufenden Kerze liegt. 1T und 1W enden am Kassa-Schluss 16:00 ET. Ohne Treffer steht `basis: "continuous"`; in einer Rollwoche bleibt 1W leer.
- Overnight nur, solange der letzte Kurs noch derselbe Kontrakt ist. An der Quartalsgrenze (Abendkurs schon der nächste Kontrakt) bleibt Overnight leer.
- Halbtag 13:00 ET am 3. Juli nur, wenn der 3. und der 4. Juli Werktage sind. Der 2.7.2026, der 2.7.2027 und der 1.7.2022 sind volle Tage. Dazu Black Friday und Heiligabend, sofern gehandelt wird.
- Öl bleibt fortlaufend. In der Rollwoche (Monatswechsel, z. B. `CLF27.NYM` auf `CLG27.NYM`) wird 1W ausgeblendet, am Rolltag auch 1T. Gold und Silber bleiben mit ausgewiesener Woche als fortlaufend gekennzeichnet.
- `meta.quoteExtra`, `meta.quoteMiss` und `meta.quoteFallback` zählen Zusatzabrufe, fehlende Kerzen und Fallbacks. Banner und `verify-pages` warnen, wenn eine Kerze fehlt oder ein Fallback greift.
- Service Worker `pulse-v30`.

## 2026-12-14 – Rechner, Datenaktualisierung und Bedienung

- Positionsrechner: prüft Pflichtfelder und Stop-Reihenfolge; die auf ganze Stücke verteilten Stops bleiben innerhalb des Risikobudgets. Der Plan zeigt die tatsächlichen Anteile und den geplanten Verlust.
- Beide Aktualisieren-Buttons laden den veröffentlichten Datenstand erneut. Ein fehlgeschlagener Abruf verwirft den bestehenden Stand nicht; der Offline-Cache wird als solcher gekennzeichnet.
- Die Score-Historie unterscheidet veröffentlichte und nachgerechnete Punkte. Historische Index-Health-Werte benötigen ausreichend SMA200-Vorlauf; fehlende Werte bleiben als Lücken sichtbar.
- Watchlist-Rückmeldungen sind auch ohne Maus sichtbar. Eingabefelder haben eindeutige Labels, die wichtigsten Steuerelemente größere Touch-Ziele.
- Der Datenlauf kann validierte Seiten-Artefakte direkt veröffentlichen und vergleicht anschließend die öffentliche `data.json` mit dem bereitgestellten Artefakt.

## 2026-12-14 – Historie, Charts, Watchlist

- Score-Historie: die letzten ~90 Handelstage werden aus den 1-Jahres-Kerzen nachgerechnet. Schon veröffentlichte Tage bleiben stehen, der heutige Punkt ist der Live-Score. Earnings und Pre-Market werden nicht zurückgerechnet. Die Kurve nutzt das heutige Universum, nicht archivierte Snapshots.
- TradingView läuft als iframe auf s.tradingview.com. Das Elterndokument lädt kein tv.js mehr. `script-src` ist nur noch `'self'`. Indikatoren stellt man im Widget ein.
- Watchlist: Ticker aus dem Universum lesen Kurs, 1T% und 1W% aus `data.json`. Nur Ticker außerhalb fragen Yahoo direkt. corsproxy.io und allorigins.win sind raus.
- Datenschutz nennt sessionStorage für das Passwort-Häkchen, den Service Worker und das iframe. Impressum bleibt Platzhalter, bis Name, Straße, PLZ/Ort und E-Mail da sind.
- Service Worker `pulse-v6`.

## 2026-12-14 – Review-Fixes

- Samstag galt im Daten-Workflow bis 20:00 ET als Handelstag. Session-Check liegt jetzt in `scripts/market-session.mjs` (gleicher Kalender wie die Seite) und schließt den ganzen Samstag.
- Tagesreferenz und Score-Historie nutzen das New-York-Datum, nicht UTC.
- ETF-Breadth steckt in der Breadth-Komponente (55/45) und wird nicht noch einmal in den Regime-Score gemittelt.
- RS-Rang ist als Perzentil aus 60 % 3M + 40 % 1M beschriftet, nicht mehr als „RS 1M“. Momentum- und Korrekturfilter wenden 1M-Performance und RS-Rang zusammen an.
- VIX-Anstieg ist rot. Pre-Market-Hinweis außerhalb der Pre-Market-Session. Uhr zeigt Berlin neben der ET-Session.
- Handy: Button-Gruppen umbrechen, Navigation und Tabellen sprengen die Breite nicht mehr.
- Passwort-Text sagt, dass das Tor kein echter Schutz ist. Doppelklick auf Entsperren startet die App nur einmal.
- DOM-Tests entsperren das Tor, sonst lief der Rechner nie.

## 2026-12-14 – ETF-Breadth + Score-Historie

- `config.example.json`: `etfThemes`, `regimeEtfs`
- Build: ETF-Breadth, RS vs SPY, Breadth-Mischung Stock/ETF, Komponente ETF-Breadth
- History: regime, health, state, breadth, etfBreadth, topTheme (90 Tage); MOCK füllt 14 Tage
- UI: ETF-Tabelle + Score-Historie in Sektion 02


## 2026-12-14 – US 23/5 Session

- Session-UI und Banner kennen **Overnight** (21:00–04:00 ET), **Pause** (20:00–21:00), Core/Pre/After-Hours.
- „Handelstag“ = erweiterte 23/5-Woche (So 21:00–Fr 20:00 ET), nicht nur Mo–Fr Kalender.
- `update-data` / `verify-pages` nutzen dieselbe 23/5-Logik; Wochenend-Lücke Fr 20:00–So 21:00.

## 2026-12-14 – Deploy-Check & Session-Banner

- `scripts/verify-pages.mjs` + Workflow `verify-pages`: prüft die öffentliche Pages-`data.json` (kein DEMO, Alter je nach US-Handelstag).
- Banner: am Wochenende/Feiertag höhere Veraltet-Schwelle (80h statt 26h); Session-Text unterscheidet Feiertag/Wochenende.
- `update-data`: Schedule-Builds an NY-Feiertagen überspringen; manuell (`workflow_dispatch`) weiterhin möglich.

# Pulse Dashboard – Änderungsübersicht (Stand 05.12.2026)

Zweck: Dokument zum Gegenprüfen (z. B. mit Cursor). Ausgangspunkt war die hochgeladene `pulse-dashboard.html` (~100 KB, 1759 Zeilen). Alle Aussagen unten wurden nur per Syntax-Check, Static-Checks und jsdom-Tests mit Zufallsdaten (`MOCK=1`) geprüft – **nicht** gegen Live-APIs oder in echten Browsern.

## 1. Dateien
| Datei | Zweck |
|---|---|
| `index.html` + `app.js` | Dashboard: HTML+CSS in `index.html`, gesamte Logik in `app.js` (ausgelagert, damit die CSP kein `unsafe-inline` für Skripte braucht) |
| `data.json` | Platzhalter (`meta.demo:true`); wird von der Action überschrieben |
| `scripts/build-data.mjs` | Node 20, keine Dependencies; erzeugt `data.json` (Yahoo + optional Finnhub) |
| `scripts/schema.mjs`, `scripts/validate-data.mjs`, `scripts/csp-hash.mjs`, `scripts/smoke.mjs` | Schema-Prüfung, CLI-Validator, CSP-Hash-Updater, Node-Smoke (`npm test`) |
| `tests/dom-smoke.cjs`, `tests/e2e.spec.mjs`, `playwright.config.mjs`, `package.json` | jsdom-Tests (`npm run test:dom`, 26 Prüfungen), optionaler Playwright-Test (ungetestet), Scripts |
| `.github/workflows/ci.yml` | CI: CSP-Hash-Check + `npm test` bei Push/PR |
| `.github/workflows/data.yml` | Cron-Action: `*/15 8-14` und `*/30 15-21` (UTC, Mo–Fr) + `30 22`; Secret `FINNHUB_KEY` optional |
| `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | PWA (Service Worker `pulse-v4` (cacht zusätzlich `app.js`), network-first, Cache nur für `res.ok`; Maskable-Icon mit Safe-Zone) |
| `config.example.json` | Vorlage: als `config.json` ins Repo-Root legen, um Universum und Schwellen zu überschreiben |

Setup: Dateien ins Repo, Pages aktivieren, optional Secret `FINNHUB_KEY`, Action `update-data` einmal manuell starten. Lokal testen: `MOCK=1 OUT=/tmp/d.json node scripts/build-data.mjs`.

## 2. Bugfixes gegenüber dem Original
- Watchlist: Delete-Buttons wurden erst nach dem Laden aller Kurse gebunden → Event-Delegation; Race-Guard (`wlRun`); Ticker-Regex beim Rendern.
- `fmtPrice`: de-DE, FX (`=X`) mit 4 Stellen; `fmtPct` mit Komma.
- Status-Badge: war sofort „LIVE" → jetzt LÄDT / LIVE / TEILWEISE / FALLBACK; Krypto-Fallback mit festen Fantasiepreisen entfernt (leer + Hinweis).
- TradingView: Skript einmal per Promise geladen (vorher 3×), Lazy-Load per `IntersectionObserver`, kein `NASDAQ:`-Präfix mehr für nackte Ticker; `CRYPTOCAP:OTHERS` als eigener Button, `TOTAL3` korrekt beschriftet.
- Session-Uhr: `Intl.DateTimeFormat` statt `new Date(toLocaleString)`; US-Feiertage 2026-12-25 bis 2027-12-24 (`HOL`).
- Rechner: Stop-Seiten-Validierung, Warnung bei Stop 2 näher als Stop 1, Aufräumen bei ungültiger Eingabe, 1R = tatsächlicher Verlust/Stück (`oneR`), Max-Verlust aus gefloorten Stückzahlen, Warnung bei Positionswert > Konto bzw. Gewicht > 25 %, Feld „Risiko in %" (verknüpft mit Betrag), Währungsumschaltung ehrlich als „nur Anzeige" beschriftet.
- Checklisten: Zustand in `localStorage` (`pulse_chk_<ml|qq|gcr>`), Reset-Button, neutrale Statustexte („noch offen / vollständig").
- Sinus-„Breadth-Oszillator" ersetzt durch echten QQQ-Kursverlauf (`health.series`).
- Executive-Zahlen werden aus Tabellen abgeleitet statt doppelt hardcodiert.
- Regime-„Δ vs. Vortag" war ein Vergleich mit dem letzten Lauf → echte Tagesreferenz (`regime.dayRef`).
- Screener: `atrExt` null-sicher. Rendering von `data.json`-Texten maskiert (`esc`) in Executive, Regime, Health, Narratives, Opportunities, Screener.
- Fear & Greed: Extremzonen (<25 / >75) markiert (Kontraindikator-Hinweis, kein Signal).
- Kleinkram: `collapsible`-Attribut entfernt, `alert()` → Toast, Resize-Debounce, Favicon, `aria-*`/`htmlFor`/`inputmode`, `prefers-reduced-motion`, `:focus-visible`, Kontrast (`--text-dim` #8a8a99).

## 3. Neue Funktionen
- **data.json-Architektur:** Dashboard lädt `data.json` (Quotes, Regime, Health, Narratives, Opportunities, Screener, Martin-Board, ETFs, Earnings, History). Fehlt sie oder ist `meta.demo` gesetzt → Demo-Daten mit „DEMO-DATEN"-Badge je Sektion. Alter-Badge in Sektion 01.
- **Analyse-Panels** (regelbasiert, Funktionen `panel`, `renderAnalyses`, `renderOverviewAnalysis`): Überblick, Regime, Index Health, Narratives, Opportunities, Screener. Neue Spalte „Top-Titel" bei Narratives, Dist SMA50/200 bei Health, Regime-Verlaufschart (`DATA.history`, 90 Tage).
- **Sektion 09 Martin Luk:** Screener-Board mit 5 Tabs (Leader, Potent, Pre-Market, Top 10 Marktkap., ETFs/Sektoren): Sortierung, Themenfilter, Mehrfach-Treffer, Setup-Tags (`tagsOf`), Analyse je Tab (`analyze`), „Alle → Watchlist", CSV. Neue Inhaltskarten aus Video (3 Screener) und PDF (Einstieg/Trigger, Gewinne, Risiko/Drawdown, Psychologie/Journal, Overnight, Jahresverlauf, „Risikoangaben richtig lesen"-Mini-Rechner), 4 neue Checklistenpunkte am Ende (Indizes bleiben kompatibel), 3 neue Warnhinweise.
- **Earnings:** Builder holt Finnhub-Kalender (30 Tage, nur Universum); Earnings-Radar (Sektion 08), Ticker-Feld im Rechner mit Gap-Warnung, Tags im Board, Hinweis im Journal.
- **Sektion 12 Trade-Journal:** Erfassung, R-Multiples, Winrate, Ø Gewinn/Verlust, Expectancy, Profit Factor, Equity-Kurve, Offenes Risiko (Heat), CSV-Export (Formel-Injection-Schutz), Übernahme in Expectancy-Rechner und aus dem Rechner.
- **Settings-Export/-Import** (`pulse_*`-Schlüssel; Finnhub-Key nur per Checkbox), Expectancy: Break-even-Winrate + Profit Factor.
- **PWA**, **Impressum-/Datenschutz-Vorlagen** (Platzhalter!), **CSP** mit expliziter Hostliste, Fonts nur noch System-Stack (Google Fonts entfernt).
- **Faktencheck-Karten** in GCR (Do-Kwon-Wette belegt: The Block 03/2022 und 05/2022; Cover-Kurs/Anzahl Shorts ungeprüft) und Qullamaggie (Winrate/Legenden ungeprüft).

## 4. `data.json`-Schema (Top-Level)
`meta{generated,demo,source,universe}`, `changes[{tag,text}]`, `history[{date,regime,health}]`, `earnings{asOf,map{TICKER:{date,hour}}}|null`, `quotes{us,global,cmdty:[{name,symbol,price,d1,w1}]}`, `regime{score,state,delta,dayRef,components,tacticalMap}`, `health{score,state,modifiers,mas,breadth,series}`, `narratives[{name,strength,thrust,members,leaders,status}]`, `opportunities[...]`, `screener[...]`, `martin{etfs,mega,leader,themeCount,potent,premarket,premktAt}`.

## 5. Bekannte Einschränkungen / Annahmen
- Universum ~75 Titel (`THEMES`, `MEGA` in `build-data.mjs`); Marktkap. wird über Tagesumsatz angenähert; „Vol. 1W" = Ø Tagesspanne 5 Tage (TradingView-Definition unbekannt). Top 10: FTSE Russell, 30.10.2026 (SPCX = SpaceX, gelistet 12.06.2026).
- Schwellen in `tagsOf`/`analyze` (3 %, 2 %, 12 %, ATR-Ext. 6/8, ±2 Pkt Rotation) sind eigene Annahmen.
- Yahoo-Endpunkte inoffiziell; Proxy-Fallbacks (`corsproxy.io`, `allorigins.win`) unzuverlässig; CSP enthält `'unsafe-inline'`.
- Maskable-Icon ohne Safe-Zone; Inter-Font nicht geladen.
- Impressum/Datenschutz müssen ausgefüllt und rechtlich geprüft werden. Keine Anlageberatung.

## 6. Prüfaufträge für Cursor
1. `index.html`: JS-Syntax, tote Funktionen (`loadTradingView`, `fetchYahoo`-Pfade), doppelte Logik, ungeschützte `innerHTML`-Stellen mit Daten aus `data.json`/`localStorage`.
2. `build-data.mjs`: Berechnungen (EMA/ATR/ATR-Ext., `vol1w`, `dv5`, RS-Perzentil, Pre-Market via `chartPreviousClose`), Fehlerpfade, Rate-Limits, Verhalten bei fehlenden Ticker-Daten; Mock-Lauf ausführen.
3. Gegenprobe der Rechner-Formeln (Abschnitt 2) mit eigenen Zahlen, inkl. Short und 2-Stop.
4. CSP/Service Worker/Manifest in echtem Browser (Lighthouse, Installierbarkeit, Offline).
5. Abgleich Annahmen aus Abschnitt 5 gegen echte API-Antworten nach dem ersten Action-Lauf.

## 7. Nachträge (Härtung & Konfiguration)
- **XSS:** Alle Strings aus `data.json` werden beim Laden bereinigt (`clean()`: entfernt `<`, `>`, Backtick). Zusätzlich `esc()` für `fng.label`, Quote-Namen; `quality` in Klassen nur `[a-z-]`; `rs1m` über `fmtPrice`. Audit aller `${…}`-Ausdrücke in Template-Literalen durchgeführt (Rest sind Zahlen, `textContent`-Ziele oder bereits maskiert).
- **Import/Journal:** `okImport(k, v)` validiert jeden importierten Schlüssel (Größe ≤ 200 KB, JSON-Form je Schlüssel, Finnhub-Key `^[A-Za-z0-9]{10,64}$`, Watchlist-Ticker-Regex); Toast meldet „N importiert, M abgelehnt“. `jLoad()` filtert Journal-Einträge zusätzlich per Ticker-Regex.
- **Konfigurierbar:** Builder liest optional `config.json` (`themes`, `mega`, `thresholds`: `avgVol`, `dvLeader`, `dvOther`, `vol1w`, `extAtr`, `leaderRs`, `screenRs`); Client-Schwellen stehen in `TH` (`nearHigh`, `pullbackPct`, `extPct`, `extAtr`, `rotation`). Die Beispieltexte in `analyze()` nennen weiterhin die Standardwerte.
- **Impressum-Platzhalter** sind jetzt per `<mark>` gelb hervorgehoben.
- **Getestet (jsdom):** Injektions-Payloads in Narratives, Quotes, Opportunities, Screener, Board, Changes, Regime erzeugen 0 `<img>`-Elemente; manipulierter Import wird bis auf zwei gültige Schlüssel abgelehnt.

## 8. Weiterhin offen (nur manuell möglich)
Action-Lauf mit/ohne `FINNHUB_KEY` gegen echte Yahoo-/Finnhub-Antworten, Lighthouse/PWA-Installierbarkeit, CSP-Violations und TradingView im echten Browser, Rechner mit eigenen Zahlen (Long/Short/2-Stop), Impressum/Datenschutz ausfüllen und rechtlich prüfen.

## 9. Härtungsrunde (CSP, Pipeline, Rechner/Journal, UX, QA)
### CSP (Meta-Tag in `index.html`)
`default-src 'self'; script-src 'self' https://s3.tradingview.com https://s.tradingview.com; style-src 'self' 'sha256-<Hash>'; style-src-attr 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' <CoinGecko, alternative.me, Finnhub, Yahoo, corsproxy.io, allorigins.win>; frame-src https://*.tradingview.com https://s.tradingview.com; object-src 'none'; base-uri 'none'; form-action 'self'; upgrade-insecure-requests`
- **Weg:** JS komplett nach `app.js` (kein Inline-Script mehr, keine Inline-Handler). Inline-`<style>` per SHA-256 erlaubt; nach jeder CSS-Änderung `npm run csp` (CI schlägt sonst fehl).
- **Dokumentierte Rest-Ausnahme:** `style-src-attr 'unsafe-inline'`, weil ~240 `style="…"`-Attribute und Template-Strings in `app.js` Inline-Styles erzeugen (Attribute können kein Skript ausführen). Älteren Browsern ohne CSP3-`style-src-attr` fehlen dann Inline-Styles.
- **`frame-ancestors` fehlt bewusst:** in Meta-CSPs wirkungslos (wird ignoriert, ebenso `report-uri`/`sandbox`). GitHub Pages erlaubt keine Header; Clickjacking-Schutz nur über Hosting mit Headern (Cloudflare Pages/Netlify `_headers`).
- **Proxys:** `corsproxy.io`/`allorigins.win` werden von `fetchYahoo` für die Watchlist genutzt → bleiben in `connect-src`. Entfernen, sobald ein eigener Worker/`data.json` die Watchlist-Kurse liefert.
- **Zu prüfen im Browser:** ob TradingView (`tv.js`) im Eltern-Dokument eigene `<style>`-Elemente erzeugt (würde blockiert, nur kosmetisch); CSP-Violations für TradingView, CoinGecko, alternative.me, Finnhub, Yahoo (`tests/e2e.spec.mjs` sammelt `securitypolicyviolation`).
### Daten-Pipeline
- `scripts/schema.mjs`: Pflichtfelder/Typen (`meta`, `regime`, `health`, `narratives`, `opportunities`, `screener`, `quotes`; `martin.*` falls vorhanden; Score 0–100; Narratives/Opportunities nicht leer).
- `build-data.mjs`: validiert vor dem Schreiben, bricht bei Fehler oder Universum < 10 mit Exit 1 ab (alte `data.json` bleibt), schreibt atomar (`.tmp` + rename), überspringt Schreiben ohne inhaltliche Änderung (ignoriert `generated`/`asOf`/`premktAt`). Yahoo: 3 Versuche mit Backoff; fehlgeschlagene Abrufe → `meta.partial: true`, `meta.failed: N`.
- `data.yml`: Build → `validate-data.mjs` → Commit nur bei Diff, Message `data: regime X STATE, screener N (partial)`, `pull --rebase` vor Push. Vorheriger Stand bleibt über Git-Historie verfügbar.
### Rechner / Journal
- Rechner: Short-Pfad explizit getestet (Stop über Entry), Stop-2-Validierung (fehlt / falsche Seite / näher als Stop 1), Stop-1-Anteil auf 0–100 % begrenzt, Warnungen Position > Konto und Gewicht > 25 % bleiben.
- Journal: Trades bearbeiten (✎, Modus „Aktualisieren“/„Abbrechen“), CSV-Import mit `sanitizeTrade()` (Datum `YYYY-MM-DD`, Ticker-Regex, Richtung Long/Short/±1, Zahlen > 0, Stop-Seite, Stück ganzzahlig, Setup-Whitelist, `<>`/Backtick entfernt, Export-Präfix `'` entfernt, Duplikate/≥ 1 MB/> 2000 Zeilen abgewiesen), Heat-Hinweis bei mehreren offenen Positionen im selben Thema (Themen aus Board/Opportunities).
### UX
- Globaler Banner (`#statusBanner`): DEMO (keine `data.json` / Platzhalter), LIVE mit Stand, „veraltet“ ab > 26 h, „Teilweise Daten“ bei `meta.partial`; aktualisiert sich alle 5 Minuten. Hinweis: Am Wochenende kann „veraltet“ korrekt erscheinen, weil bei unveränderten Daten nicht neu committet wird.
- Sektion 09: Leerzustände getrennt: „keine data.json“ / „Platzhalter, Action nicht gelaufen“ / „data.json ohne Board-Daten“ / „Daten geladen – keine Treffer“.
### Schwellen – zwei getrennte Ebenen
| Ebene | Wo | Wirkung |
|---|---|---|
| Build | `T` in `build-data.mjs`, überschreibbar über `config.json` → `thresholds` (`avgVol`, `dvLeader`, `dvOther`, `vol1w`, `extAtr`, `leaderRs`, `screenRs`) | Welche Titel in die Listen/Screener von `data.json` kommen |
| Frontend | `TH` in `app.js` (`nearHigh`, `pullbackPct`, `extPct`, `extAtr`, `rotation`) | Nur Setup-Tags und Rotationstext im Browser; Beispieltexte in `analyze()` nennen die Standardwerte |
### Tests
- `npm test` → `scripts/smoke.mjs`: MOCK-Build, Schema, ≥ 1 Regime-Score, Arrays vorhanden, `meta.partial` boolesch, Fehlerpfad (zu kleines Universum → Exit 1, Datei unverändert), keine Inline-Skripte/-Handler, kein `eval`, CSP ohne `unsafe-inline` in `script-src`/`style-src`, CSS-Hash aktuell, PWA-Dateien vorhanden.
- `npm run test:dom` (jsdom): 26 Prüfungen – Long/Short/2-Stop inkl. Randfälle, Journal-Edit, CSV-Import (2 gültig, 4 abgelehnt), Settings-Import-Whitelist, XSS-Payloads (0 eingeschleuste Elemente), Banner-Zustände, Board-Leerzustände.
- `npm run test:e2e` (Playwright): **ungetestet**, nur Vorlage.
### innerHTML-Audit (`app.js`)
23 HTML-Zuweisungen, 0× `outerHTML`/`insertAdjacentHTML`. Jeder dynamische Wert ist (a) über `esc()` maskiert, (b) Zahl/`fmt*`-Ausgabe, (c) Ziel von `textContent`, (d) durch `clean()` beim Laden von `data.json` von `<`, `>`, Backtick befreit, oder (e) per Regex validierter Ticker. `quality` in Klassenattributen nur `[a-z-]`. Import-/Journal-Daten laufen zusätzlich durch Whitelist bzw. `sanitizeTrade()`/`jLoad()`-Filter.

## 10. Weiterhin offen (nur manuell möglich)
Action-Lauf gegen echte Yahoo-/Finnhub-Antworten (inkl. `meta.partial`-Verhalten), CSP-Violations/TradingView im echten Browser, Lighthouse/PWA, Impressum/Datenschutz ausfüllen.
