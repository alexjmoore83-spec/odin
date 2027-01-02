<p align="center"><img src="icon-192.png" width="110" alt="Odin icon"></p>

<h1 align="center">Odin — Global Watch</h1>

<p align="center"><b>Live world monitoring in one free app.</b><br>
News, disasters, weather, outbreaks, space, markets, Iran Alert map & live feed, internet outages, cyber threats and influence operations — updated automatically, readable without leaving the app.</p>

<p align="center">
  <a href="https://alexjmoore83-spec.github.io/odin/"><b>▶ Open Odin in your browser</b></a> ·
  <a href="https://github.com/alexjmoore83-spec/odin/releases/latest"><b>⬇ Download for Mac (Apple Silicon)</b></a> ·
  <a href="#share-odin">Share it</a>
</p>

<p align="center"><b>Alex @ 2026™</b> · Free · No account · No API keys · No tracking</p>

![Odin dashboard — live map, world news ticker, top headlines and local conditions](docs/screenshots/01-map-dashboard.png)

## Get Odin

| Device | How |
| --- | --- |
| **Any browser** (Mac, Windows, Linux, iPhone, Android) | Open **https://alexjmoore83-spec.github.io/odin/** — that's it. |
| **iPhone / iPad** | Open the link in Safari → **Share** → **Add to Home Screen**. Odin opens full-screen like an app. |
| **Android** | Open the link in Chrome → **⋮** → **Install app** / **Add to Home screen**. |
| **Windows / Linux / ChromeOS** | Open the link in Chrome or Edge → click the **install** icon in the address bar. |
| **Mac (Apple Silicon: M1–M4 and later)** | Download the latest **`Odin-<version>-AppleSilicon.dmg`** from [Releases](https://github.com/alexjmoore83-spec/odin/releases/latest), open it and drag **Odin** into **Applications**. |

### Mac app: first launch

Odin is free and is not notarized by Apple (that requires a paid developer account), so macOS asks once:

1. Open **Applications**, **right-click Odin → Open**, then click **Open**.
2. If macOS only offers *Move to Trash* / *Done*: open **System Settings → Privacy & Security**, scroll down and click **Open Anyway** next to Odin.
3. Alternative (Terminal): `xattr -dr com.apple.quarantine /Applications/Odin.app`

After that, Odin opens normally. The Mac app always loads the latest live version of Odin and falls back to a built-in offline copy when you have no internet. Links you choose to open with **Open original ↗** go to your default browser.

## Share Odin

Send people this link — it works on every phone and computer, nothing to install:

> **https://alexjmoore83-spec.github.io/odin/**

Ready-to-send message:

> 🌍 Check out **Odin — Global Watch**: a free live dashboard for world news, disasters, weather, outbreaks, space launches, markets, internet outages and cyber threats. No account, no ads. Open it here: https://alexjmoore83-spec.github.io/odin/ — on iPhone tap Share → Add to Home Screen to install it. Mac app: https://github.com/alexjmoore83-spec/odin/releases/latest

Deep links open a specific tab: `#map`, `#intel`, `#space`, `#markets`, `#fmi`, `#ops` — for example `https://alexjmoore83-spec.github.io/odin/#space`.

## Screenshots

| In-app reader | Global pulse |
| --- | --- |
| ![Reading a headline inside Odin](docs/screenshots/02-in-app-reader.png) | ![Severe weather, internet outages, cyber, Wikipedia trends and tech](docs/screenshots/03-global-pulse.png) |
| **Space** | **FMI (influence operations)** |
| ![Space weather, launches and ISS](docs/screenshots/04-space.png) | ![FMI realtime wire and attributed incidents](docs/screenshots/05-fmi.png) |
| **Markets** | **Phone (dark & light)** |
| ![Fear & Greed, crypto, FX and prediction markets](docs/screenshots/06-markets.png) | <img src="docs/screenshots/07-mobile.png" width="48%" alt="Odin on a phone"> <img src="docs/screenshots/08-mobile-light.png" width="48%" alt="Odin on a phone, light theme"> |

## Always live

- **21 free sources** refresh on open, every 5 minutes while Odin is visible, and whenever you come back to it.
- Every card says whether it is **LIVE**, **UPDATING**, or showing the **SNAPSHOT** offline copy.
- A free scheduled GitHub Action rebuilds `snapshot.json` every 2 hours, so even the offline copy stays recent.
- Everything opens **inside Odin** in a reader sheet; the original website only opens when you press **Open original ↗**.

## What is inside

| Tab | Signals |
| --- | --- |
| **Map** | A running **world news ticker** under the map and a **Top headlines** media-monitor panel (10 free outlets, live), plus an orbital map with USGS earthquakes, GDACS + NASA EONET hazards, WHO outbreak pins, live ISS position, toggleable Chokepoints, Conflict Zone, FMI target and **Iran Alert** places overlays, plus an optional live adsb.lol military-aircraft layer. Region presets for Global, Americas, Europe, MENA, **Iran** and Asia-Pac. A live **Iran Alert** panel sits in the center column under **Top headlines** (two-column list on wide screens, showing the 10 newest items) and opens each item and its linked X/Telegram posts entirely inside Odin; use **Iran Alert** in the tab bar for the full layer-controlled map and feed. Click any marker for details and a primary-source link. |
| **Intel** | WHO Disease Outbreak News, GDACS disaster alerts, 15 official YouTube live news desks (played **inside Odin**), and a merged searchable newswire (10 world news outlets, WHO, GDACS, NASA EONET, Spaceflight News). |
| **Space** | NOAA SWPC planetary K-index dial, 3-day R/S/G scales forecast, latest bulletins, upcoming rocket launches with live countdowns, and ISS telemetry. Each launch card opens its human launch page on **Space Launch Now**, with a **Go4Liftoff** lookup link — never the raw Launch Library API JSON URL. |
| **Markets** | Crypto Fear & Greed gauge with 8-day history, CoinGecko crypto pulse, USD FX rates and Polymarket predictions. |
| **Iran Alert** | A large interactive map of Iran with all **Iran Alert** places, a 26-layer chooser, category filters (Reports, Strikes, Civic, Notices, Sites), search with every matching place reachable (load-more / show-all, no result cap), zoom/pan controls and a live feed with older-item paging. Click any dot or result to load the full report in-app — complete description, media, source links, verification and linked X/Telegram posts. Live items are merged onto the map and results as they arrive. |
| **FMI** | Foreign Malign Influence monitor: a realtime influence & disinformation wire (Google News RSS + GDELT), 3,029 publicly attributed incidents from the DE-CONSPIRATOR FIMI Attribution Event Dataset v2.4.3 (CC BY 4.0), a filterable incident explorer, full-release statistics (attributed states, targets, years, actor categories, top DISARM techniques), a 16-tactic DISARM Framework reference (CC BY-SA 4.0), a live research feed from EUvsDisinfo, DFRLab, EU DisinfoLab and Bellingcat, and an OSoMe toolkit for social-media bot and coordination research. |
| **Ops** | Connect the adsb.lol military-aircraft relay, tune the USGS seismic alert threshold, inspect per-feed health (live / snapshot / offline) and open primary data sources. |

Other details:

- **Odin branding** with a custom multicolor raven-eye/orbit icon (SVG + PNG 192/512 + maskable 512 + Apple touch 180) and an **Alex @ 2026™** trademark credit in the site footer and page metadata.
- **Phone + laptop layout** — single-column mobile shell with a floating six-tab dock (Map, Intel, Space, Markets, FMI, Ops); wide desktop grids for map + event stream, two-column intel/markets/fmi/ops, and multi-up live-TV cards.
- **Deep-space dark theme** with an optional light "daylight" theme; the map remains a dark orbital display for contrast.
- **Eastern Time everywhere** — the header clock and every human-readable timestamp use US Eastern Time (`America/New_York`): EST in winter, EDT during daylight saving. Countdowns and relative ages stay relative to now.
- **In-app reader** — clicking any card, headline, launch, OSoMe tool, source link or local Worker file opens a detail sheet inside Odin instead of a new browser tab; external pages open only from the reader's explicit **Open original** button.
- **Live + fallback** — all 21 feeds fetch fresh data on load, on manual refresh, every 5 minutes while the app is open, and when you return to the tab if the last sync is over a minute old. Each reader shows whether its data is **LIVE** or a **SNAPSHOT FALLBACK** and how fresh it is.
- **Offline-first PWA** — service worker precaches the app shell, fonts and `snapshot.json`; every live feed falls back independently to the snapshot, and the bundled FMI dataset works fully offline.
- **No API keys, no trackers, no build step.** Settings (theme, seismic threshold, relay URL) live only in `localStorage`.
- **Local fonts** (Space Grotesk + JetBrains Mono, SIL OFL) so typography works offline.

## Quick start

Serve the folder over HTTP (service workers and `fetch` need `http(s)`, not `file://`):

```bash
cd world-watch-pwa
python3 -m http.server 8123 --bind 127.0.0.1
# open http://127.0.0.1:8123/index.html
```

Any static host works: Cloudflare Pages, GitHub Pages, Netlify, Vercel, S3, etc. There is no build command; publish this directory as-is.

> The folder name is kept for compatibility with the earlier build; every in-app reference is **Odin**.

## Live TV — played in-app

Tap any channel card in **Intel → Live TV** and an on-page player opens over Odin. Playback uses YouTube's privacy-enhanced embed (`youtube-nocookie.com/embed/live_stream?channel=…`) with the channel's current live video ID as fallback. Switch channels from the chip row inside the player, close with the **×** button, the backdrop or **Esc** (the iframe source is cleared on close so audio stops), and use **Open on YouTube ↗** only as an external fallback.

Channels (15): Al Jazeera English, DW News, France 24 English, Sky News, ABC News Live, NBC News NOW, Bloomberg Television, Euronews English, CNA, NHK WORLD-JAPAN, Africanews, NASA Live, Iran International, TRT Haber and VOA Farsi. Streams remain the broadcasters' own; availability can vary by region, broadcaster and network policy.

## Local conditions & Global pulse

- **Local conditions** (Map): current weather, feels-like, wind, humidity, UV, 7-day forecast and US AQI from **Open-Meteo**, plus **National Weather Service** alerts for US locations. Search any city (Open-Meteo geocoding) or press **◎ Me** to use your location (asked by the browser; never uploaded anywhere else). Switch °F/°C. Tap the panel for the full forecast and the next 12 hours inside Odin.
- **Global pulse** (Intel): **NWS** extreme/severe alerts with full official text, **IODA** (Georgia Tech) country internet outages in the last 24h, **NVD + CISA KEV** newly known-exploited and critical vulnerabilities, **Wikipedia** most-read articles with summaries, and **Hacker News** top tech stories. Every row opens inside Odin.
- All of these are free, keyless public APIs that allow direct browser access — no accounts.

## World news ticker & media monitor

The first page (**Map**) carries a running headline banner directly under the world map and a **Top headlines** panel below it.

- **Ticker** mixes headlines round-robin across outlets so no single source dominates. Each item shows the outlet, headline and Eastern Time. Hover (or focus) to pause; the ⏸ button stops it so you can swipe/scroll it by hand. Motion is disabled automatically for users with *reduced motion* enabled.
- **Top headlines** shows 8 cards with outlet filters (All / BBC / Google News / NYT / DW / ABC / Fox / Al Jazeera / France 24 / Sky / CBS) and a **Full wire →** link to the searchable Intel newswire.
- **Every headline opens in the in-app reader** with outlet, publisher, Eastern time, feed summary and a LIVE / SNAPSHOT label. The publisher's site only opens from **Open original report ↗**.
- Badges read **LIVE**, **SNAPSHOT FALLBACK** (offline copy from `snapshot.json`) or **SYNC** while loading.
- Full article bodies are not reproduced: publishers block embedding and their text is copyrighted, so Odin shows headline + feed summary only.

## In-app reader — click anything, stay in Odin

Every clickable card and link opens inside Odin rather than spawning a browser tab automatically:

- **API-backed items** show the structured record in-app: earthquakes, GDACS disasters, NASA EONET events, WHO outbreak briefs, merged newswire headlines, upcoming launches (provider, rocket, pad, countdown, mission description, image), Polymarket odds, FMI research articles, FMI realtime-wire headlines, all 360 attributed incident records (including their DISARM techniques), and Iran Alert places, field reports and their **linked X/Telegram posts** (text, author, time and media fetched from Iran Alert's public post cache and rendered inline).
- **OSoMe tool cards and reference links** show an in-app description from Odin's resource directory. External sites generally block embedding (CORS, `X-Frame-Options` and CSP `frame-ancestors`), so Odin cannot legally force their pages into the app; it shows the information it has and offers an explicit **Open original** button as the only way to leave the app.
- **Local project files** such as `worker/adsb-mil-proxy.js` are read and displayed as code inside the reader.
- **Reader header** shows the source live state: `LIVE · updated …`, `SNAPSHOT FALLBACK · checked …`, `OFFLINE` or `REFRESHING LIVE…`. If a background refresh arrives while the reader is open, its contents update in place.
- **Trademark line** and the live TV player remain unchanged; live TV still plays in-app.

## Live feeds (all free, no keys)

| Feed | Source | Notes |
| --- | --- | --- |
| Earthquakes | USGS `2.5_day.geojson` | M2.5+ in the past 24h |
| Natural events | NASA EONET v3 | Open events, mapped points |
| Disasters | GDACS SEARCH API | Orange/Red alerts fetched separately from recent Green events so key alerts are never crowded out |
| Outbreaks | WHO Disease Outbreak News | Country geocoded from the headline; multi-region items are listed but not pinned |
| ISS | Where the ISS at? | Position, altitude, velocity, daylight/eclipsed |
| Space weather | NOAA SWPC | `noaa-scales`, `planetary_k_index_1m`, `alerts` |
| Launches | The Space Devs Launch Library 2 | Upcoming manifest, recently completed launches filtered out; clicking a card opens the in-app launch reader, with Space Launch Now (`/launch/<slug>/`) + Go4Liftoff buttons inside as optional external links, never the raw API URL |
| Fear & Greed | Alternative.me | 8-day history |
| Crypto | CoinGecko simple/price | BTC, ETH, SOL, XRP, LINK |
| FX | Frankfurter (`api.frankfurter.dev`) | ECB reference rates vs USD |
| World headlines | Public RSS from BBC World, Google News top stories, New York Times World, Deutsche Welle, ABC News, Fox News, Al Jazeera, France 24, Sky News and CBS News | NYT, DW, ABC and Fox are fetched directly (they send CORS headers); the rest go through the free rss2json bridge. Up to 5 per outlet, deduplicated, 40 total. Live if any outlet answers; otherwise the snapshot copy is shown |
| Space news | Spaceflight News API v4 | Merged into the newswire |
| Prediction markets | Polymarket Gamma API | Top markets by 24h volume, YES price |
| FMI Realtime Wire | Google News RSS (via rss2json) + GDELT DOC 2.0 | Live keyword-wire headlines, deduplicated and sorted; falls back to the snapshot wire built by `update-snapshot.mjs` |
| FMI Research Watch | EUvsDisinfo RSS, DFRLab + EU DisinfoLab WordPress REST, Bellingcat RSS via rss2json | Live headlines merged and sorted; the FMI dataset itself is bundled from the snapshot builder (see below) |
| Local weather & air | Open-Meteo forecast, air-quality and geocoding APIs | Keyless, CORS-enabled; last result cached on device for offline |
| US severe alerts | National Weather Service `api.weather.gov/alerts` | Extreme + Severe nationwide; point alerts for your US location |
| Internet outages | IODA, Georgia Tech | Country outage summary, last 24h |
| Cyber | NIST NVD CVE API 2.0 | CISA KEV additions (30 days) + new CRITICAL CVEs (3 days) |
| Trending | Wikimedia pageviews + Wikipedia REST summaries | Yesterday's most-read English articles |
| Iran Alert places | Iran Alert open layers (GitHub, CC BY 4.0) | 26 selected layers compacted into `mahsa-ir.json` by `scripts/update-mahsa.mjs`, rebuilt every 2 hours when source hashes change |
| Iran Alert live feed | `api.mahsaalert.app/api/v1/features/feed` + `/api/v1/features` | Newest reports, strikes, protests and notices (50 per poll, older pages via cursor); refreshed every 30 seconds while the Map or Iran Alert tab is visible; newest features from active hot layers are re-synced and merged onto the map; full item detail opened via `/api/v1/features/{publicId}` |
| Iran Alert social posts | `s3.mahsaalert.app` public post cache | X `/tweets/v1/{id}.json` and Telegram `/telegram/v1/{channel}/{post}.json` fetched in-app when a place or live item is opened |
| Tech | Hacker News Firebase API | Top 15 stories |
| MIL aircraft | adsb.lol `/v2/mil` via **your own free Cloudflare Worker** | See below |

**Static reference layers:** 11 chokepoints (EIA/PortWatch-style strategic maritime straits) and 10 conflict zones are hand-curated situational reference overlays baked into `data.js`. They are **not real-time intelligence** and polygons are approximate. The FMI incident dataset is likewise a historical research release bundled into `snapshot.json` — the live FMI wire and research feed around it refresh, but new attributed dataset releases require re-running `scripts/update-snapshot.mjs`.

## Iran Alert — Iran places, live map, feed and in-app social fetch

Odin integrates the **Iran Alert** open layers and public feed ([upstream site](https://mahsaalert.app/)) as an Iran-focused map layer, live feed and dedicated **Iran Alert** tab. Everything is fetched and read **inside Odin** — no external tab is opened to view a place or its linked social posts.

- **Iran Alert tab (after Markets):** a large interactive map of Iran with the **PLACES** results list directly underneath it (Layers stay on the left, Live feed on the right on wide screens; on mobile the order is Map → Places → Layers → Live feed), with zoom/pan controls (buttons, double-click, drag and two-finger pinch), a 26-layer chooser with All/None controls, category chips (Reports, Strikes, Civic, Notices, Sites), search across names/Farsi names/descriptions/cities, a ranked place-results list with **no result cap** (first 120 render, then **Load more** or **Show all** / scroll-to-load reaches every matching place), and the live feed panel with in-app post reading. Layer and search choices live on the page and redraw the map instantly.
- **Map layer (`Iran Alert`, 5,091 bundled places):** a compact static copy of 26 Iran Alert layers (field reports, citizen reports, strikes, protests, remembered names, ceremonies, checkpoints, notices, evacuation areas, nuclear/missile/air-defence/radar/airbase sites, police, Basij, judicial and intelligence facilities, etc.). Huge layers are evenly capped and the heaviest layers are represented by a sampled subset. New features from the live feed and hot layers are merged into the same map and results (5,000+ places and growing live).
- **Full place detail:** clicking any dot or result calls Iran Alert's public detail endpoint (`/api/v1/features/{publicId}`) and replaces the summary with the complete untruncated description (English and Farsi), attached images/videos from `s3.mahsaalert.com`, every source link, verification tag, report source, updated time, Eastern Time, coordinates and place. If the detail request fails the bundled summary stays readable.
- **Main map Iran view:** the **Iran** region chip frames the country in a larger, taller map card with a tighter viewBox, marker sizes that stay readable in pixels, zoom/pan controls and a **Reset** button. It switches the Iran Alert layer on; **Show on map →** in the live panel does the same. The **Iran Alert** tab's **Main map ↗** button jumps back to this view.
- **Live panel (`Iran Alert` on the Map tab and inside the Iran Alert tab):** polls Iran Alert's public feed (`/api/v1/features/feed?limit=50`) every 30 seconds while either tab is visible, marks new arrivals, shows older pages on demand (**Load older live items** via cursor), and merges new feed entries into the map and results. The newest 100 features of the busiest live layers (field reports, citizen reports, confirmed attacks, protests, regime gatherings, checkpoints) are re-synced every 10 minutes while the Iran Alert tab is open. Polygon-only features (such as field-report areas) are placed by geometry centre and expired items are skipped when merging. Clicking an item fetches `/api/v1/features/{publicId}` and opens a full reader sheet — still inside Odin.
- **In-app social fetch:** sources on a place/report are parsed for X and Telegram links. The reader fetches Iran Alert's public post cache (`s3.mahsaalert.app`: `tweets/v1/{id}.json` or `telegram/v1/{channel}/{post}.json`) and renders author, handle, Eastern Time, post text and media (or a clear fallback link if a post is not cached yet). No X or Telegram API keys, accounts or embeds are used; Odin never navigates to the external post automatically.
- **Updates:** `scripts/update-mahsa.mjs` (run by the 2-hourly GitHub Action) reads Iran Alert's published `state.json`; if any selected layer hash changed it rebuilds `mahsa-ir.json`. The builder keeps the previous file if a source download fails.
- **Credit & limits:** map places, live items and social posts from Iran Alert (<https://mahsaalert.app/>, open layer repository <https://github.com/mahsanet/mahsa-alert-layers>), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Odin republishes the open layer snapshots in compact form with attribution. Field and citizen reports are **unverified user submissions**, and live items are third-party reports — they are not Odin findings or independently verified by Odin.

## FMI tab — data, licences and limits

- **Attribution, not detection.** The FMI dataset contains *publicly attributed incidents* compiled by researchers from published reports. Attribution reflects the finding of the reporting institution, not Odin's own conclusion. It is historical research data, **not real-time detection, a threat score or an operational watchlist**. The bundled release is a static snapshot (v2.4.3) rather than a live API; live FMI coverage comes from the realtime wire, research watch and map feed layers.
- **Incident explorer scope.** `snapshot.json` carries the 360 most recently dated incident records out of 3,029 (kept compact so the offline cache stays light); search, actor chips and the DISARM technique filter operate on those 360. Every KPI, bar chart, year chart and tactic count is aggregated over the full 3,029-record release.
- **No AI classification.** Odin performs no automated or LLM-based classification, attribution or generation of incidents. DISARM technique names come from the public DISARM Framework and the dataset's own code map.

### DE-CONSPIRATOR FIMI Attribution Event Dataset

> DE-CONSPIRATOR Consortium (2026). The DE-CONSPIRATOR FIMI Attribution Event Dataset, release v2.4.3. Deliverable D4.2, Horizon Europe Grant Agreement 101132671. Licensed CC BY 4.0.

- Portal: <https://fimi-event-dataset.deconspirator.eu/> (the release page embeds the full dataset inline; the snapshot builder parses that block directly).
- Licence: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Release profile: 3,029 distinct incidents, 3,131 source-event rows, 534 documents, 97 reporting institutions (55 with jurisdiction), 108 source identities. Median disclosure lag ~1 year; 2.0% strictly corroborated; 24.8% recorded an official response.

### DISARM Framework

- Tactics, technique names and descriptions: [DISARM Foundation DISARMframeworks](https://github.com/DISARMFoundation/DISARMframeworks), licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- The snapshot builder joins the 77 DISARM technique codes used in the dataset to the public 16-tactic / 391-technique index; if GitHub is unreachable it falls back to the DISARM map bundled in the DE-CONSPIRATOR portal.

### FMI databases & case index (all actors, live + curated)

**FMI → FMI databases & case index** searches one merged index (`fmi-db.json`, ~7,600 records from 27 sources) with filters for database, actor, target, kind, year and Europe/EU/NATO, opens every record in the in-app reader and exports any filtered view to **CSV** (the incident explorer has an Export CSV button too).

- **Live (rebuilt every 2 hours by `scripts/update-fmi-db.mjs`; the file is only rewritten when content changes):** DE-CONSPIRATOR (all 3,029 incidents, CC BY 4.0), DISARM Foundation incident list (CC BY-SA 4.0), China Index 2024 by Doublethink Lab (CC BY-SA 4.0). China Observers (CHOICE) and MapInfluenCE (AMO) were added to the live research feed.
- **Curated (`data/fmi-curated.json`, refreshed with `scripts/import-fmi-curated.mjs`):** EEAS FIMI threat reports, Meta adversarial threat reports, OpenAI, Microsoft MTAC, Google TAG / Mandiant, Graphika, Citizen Lab, ASPI, IRSEM, Recorded Future, DFRLab, EU DisinfoLab, CheckFirst, VIGINUM, Alliance for Securing Democracy tracker, Princeton ESOC influence-efforts data, Alliance4Europe, AMO, CEPA, Safeguard Defenders, and EUvsDisinfo (titles + links only). Reference tables: Confucius Institutes (Wikipedia, CC BY-SA 4.0) and alleged PRC overseas police stations (Safeguard Defenders).
- **Copyright policy:** report-derived records are short own-words summaries (≤ ~60 words) with at most one short verbatim quote (≤ ~40 words) and a link to the original; findings and attribution belong to the publisher. ISD's Authoritarian Interference Tracker is shown as a link only (its terms restrict re-publishing substantial copies).
- **Not detection:** every record is a publicly reported attribution or allegation, not Odin's own conclusion.

### Realtime FMI wire (free, keyless)

The **FMI → Influence & disinformation wire** adds current coverage beyond the static research watch:

- **Browser (live):** [GDELT DOC 2.0](https://api.gdeltproject.org/api/v2/doc/doc) ArtList JSON (24 articles, 2-day window) and Google News RSS through the `rss2json` bridge. Odin deduplicates by URL and normalized title, sorts newest first, displays times in Eastern Time and falls back to the snapshot wire if both sources fail.
- **Snapshot builder (`snapshot.json`):** `scripts/update-snapshot.mjs` pulls the same two free feeds at build time. GDELT asks clients to keep calls at least 5 seconds apart, so the builder retries once after 6.2 seconds. The merged wire (up to 36 items) is stored as `snapshot.fmi.wire` with `wireSources` and `wireUpdatedAt`; the previous wire is kept if both sources are unavailable. No API key, paid tier or scraping is involved.
- **Automation:** run `node scripts/update-snapshot.mjs` on a schedule (cron, GitHub Actions, Cloudflare Pages deploy hook, etc.) and publish the refreshed `snapshot.json` to keep the offline fallback and wire timestamp current. The app itself does not need a backend.
- **What it is not:** Google News and GDELT return third-party coverage matching a keyword query ("disinformation", "influence operation", "coordinated inauthentic", "foreign interference", "troll farm", "bot network", "election interference", "information manipulation"). Headlines can be about FMI, policy debates or false positives, and are not verified incident records or Odin attributions.

### Live research publishers

Headlines and short excerpts in **FMI → Disinformation research feed** are fetched live from public feeds and remain the property of their publishers: [EUvsDisinfo](https://euvsdisinfo.eu/) (European External Action Service), [DFRLab](https://dfrlab.org/) (Atlantic Council), [EU DisinfoLab](https://www.disinfo.eu/) and [Bellingcat](https://www.bellingcat.com/). Odin links to the original articles and does not alter their findings. When the live feeds are unavailable the last snapshot merge is shown and the badge switches to **SNAPSHOT**.

### OSoMe toolkit — bot detection and coordination research

**FMI → Social media manipulation toolkit** is a curated gateway to free resources from Indiana University's [Observatory on Social Media (OSoMe)](https://osome.iu.edu/resources/open-source):

- **Tools:** [Botometer X](https://botometer.osome.iu.edu/), [Bot Repository](https://botometer.osome.iu.edu/bot-repository), [Coordiscope](https://osome.iu.edu/tools/coordiscope/), [OSoMeNet](https://osome.iu.edu/tools/osomenet/) and [OSoMe Mastodon Search](https://osome.iu.edu/tools/mastodon/).
- **Open source:** [AI-powered bot detection API](https://github.com/osome-iu/AI-powered-bot-detection-API) (self-hosted FastAPI + mBERT model), [coordination-detection](https://github.com/osome-iu/coordination-detection) and [osome-bluesky-streamer](https://github.com/osome-iu/osome-bluesky-streamer).
- **No scoring inside Odin.** Odin only links out; it does not submit accounts, hold social-platform API keys, scrape social networks or run bot classifiers. Bot scores are probabilistic research signals, not proof of intent or misconduct. OSoMe is independent and does not endorse Odin.

## Enable live military aircraft (adsb.lol relay)

adsb.lol's free `/v2/mil` endpoint does not send CORS headers, so the browser cannot call it directly. The included Cloudflare Worker adds CORS plus a ~15-second edge cache.

1. Sign in to the Cloudflare dashboard → **Workers & Pages** → **Create** → **Worker**.
2. Name it (for example `odin-adsb-mil`), create it, and paste the contents of [`worker/adsb-mil-proxy.js`](worker/adsb-mil-proxy.js). Deploy — no API key, secrets or bindings are required.
3. In Odin open **Ops → Military aircraft layer**, paste your Worker URL (`https://odin-adsb-mil.<your-name>.workers.dev`) and press **Connect**.
4. Press **Enable map layer** (or tap **MIL** in the map's layer rail). Odin refreshes aircraft every 15 seconds while the layer is enabled and the tab is visible.
5. Aircraft markers are rotated by heading. Click one for callsign, type, altitude, speed, track, squawk, hex and a link to the public ADS-B globe.

Optional CLI deploy:

```bash
cd worker
npx wrangler deploy
```

Optional hardening: set `ALLOWED_ORIGIN` in `worker/wrangler.toml` to your Odin origin instead of `*`. The Worker allows `GET /`, `GET /mil` and `GET /health`, returns `502` JSON when upstream fails, and sends `X-Odin-Cache: HIT|MISS`.

You can also hard-code the relay URL in `config.js`:

```js
window.ODIN_CONFIG = { adsbProxyUrl: 'https://odin-adsb-mil.your-name.workers.dev' };
```

A URL saved in the app takes precedence; pressing **Disconnect** clears it and suppresses the `config.js` default until you reconnect.

> ADS-B/MLAT positions are community-sourced, can be delayed or wrong, and are not authoritative. Never use them for navigation or targeting. Check adsb.lol's terms and the laws in your jurisdiction before use.

## Offline snapshot

`snapshot.json` stores normalized copies of every feed, including the DE-CONSPIRATOR FMI aggregates, the 360 most recent incident records, the last merged research headlines and the realtime wire (`fmi.wire`, with `wireUpdatedAt`), plus the 40 merged world headlines (`news`, `newsSources`, `newsUpdatedAt`). The snapshot is painted immediately on load so the map, ticker and headlines appear instantly, then live data replaces it. On load, each feed is fetched live; any feed that fails (network down, CORS hiccup, rate limit) falls back to its snapshot slice and is marked **SNAPSHOT** in Ops → Feed health. If nothing is available the feed is marked **OFFLINE**.

Refresh the snapshot after changing feeds or before shipping an offline build:

```bash
node scripts/update-snapshot.mjs
```

Requires Node 18+ (no dependencies). The builder fetches the DE-CONSPIRATOR portal release, DISARM indexes, the four research feeds and the Google News + GDELT realtime wire, joins them, and writes the compact FMI slice. If one upstream fails during refresh, the script keeps the previous value for that slice and reports the failure (for example, Launch Library 2 occasionally rate-limits and GDELT may return HTTP 429; FMI slices and the previous wire are preserved independently).

## Project layout

```
index.html                 app shell, six views, tab dock, in-app TV player
styles.css                 neon deep-space design system + responsive layout + FMI/TV styles
app.js                     feed fetching, normalizers, map, charts, relay, health, FMI, TV player, in-app reader
world-map.js               projection + Natural Earth 1:110m land geometry (public domain)
data.js                    chokepoints, conflict zones, country geocoding, live-TV channel/video IDs
config.js                  optional adsb.lol relay URL
manifest.json              PWA manifest + shortcuts (#map, #intel, #space, #markets, #fmi)
sw.js                      offline shell service worker
snapshot.json              offline fallback data (including FMI dataset, research news + realtime wire)
mahsa-ir.json              Iran Alert Iran places (CC BY 4.0, built by scripts/update-mahsa.mjs)
icon.svg / icon-*.png      Odin app icon set
assets/fonts/              Space Grotesk + JetBrains Mono (latin subsets)
worker/adsb-mil-proxy.js   Cloudflare Worker relay (CORS + edge cache)
worker/wrangler.toml       optional Wrangler config
scripts/update-snapshot.mjs offline snapshot builder (feeds + FMI + DISARM + research watch + wire)
scripts/update-mahsa.mjs   Iran Alert Iran places builder (CC BY 4.0 layers → mahsa-ir.json)
```

## How fallbacks work

- `/v2/mil` is optional. Until a relay is connected, the **MIL** layer is marked `SETUP`; tapping it jumps to Ops and focuses the URL field.
- Each of the 21 keyless feeds has its own health status. Header shows `LIVE / SNAPSHOT / OFFLINE` counts.
- FMI Realtime Wire is one health entry: it is live when either Google News (via rss2json) or GDELT returns items; otherwise it falls back to the last snapshot wire. FMI Research Watch is another: it is live only when at least one publisher feed returns items; otherwise it falls back to the 28-item snapshot merge.
- Service worker strategy: network-first for same-origin assets (so updates arrive immediately), content cached on every success, fallback to cache offline. Cross-origin API calls are never intercepted; they fail fast and trigger snapshot fallback.
- The map is rendered from inline SVG with viewBox presets, so it stays crisp at any size without a mapping library.
- `prefers-reduced-motion` disables ambient animations and smooth scrolling.

## Privacy & limitations

- No accounts, analytics, ads or tracking pixels. Relay URL, theme and seismic threshold stay in this browser.
- Outbound requests go directly from your browser to the listed public APIs, the public FMI research feeds, Google News RSS and GDELT for the realtime wire, `api.rss2json.com` for the world-headline, Bellingcat and Google News RSS bridges, the NYT/DW/ABC/Fox public RSS feeds, YouTube's no-cookie embed for live TV, and your own Worker for MIL aircraft.
- **How live updates work:** live feeds refresh on load, on the Refresh button, every 5 minutes while the app is visible, and when you return to the tab if the last sync is more than 60 seconds old. Feed health in **Ops** shows per-feed state and age. When a source fails or rate-limits, its snapshot slice is shown and marked **SNAPSHOT**; when the network is down entirely, the cached app shell and snapshot render offline.
- External links (WHO bulletins, GDACS reports, launch pages, research articles, OSoMe tools, dataset/licence pages, adsb.lol globe) open an **in-app reader** first; the original website opens in a new tab only when you choose **Open original** inside the reader. **Live TV plays in-app** by default; "Open on YouTube" is a fallback. Third-party sites that block iframes (CORS / `X-Frame-Options` / CSP) cannot be embedded, so Odin shows the live feed/API record it already has rather than scraping or proxying the page.
- The map, WHO pins, conflict zones, chokepoints and FMI target markers are situational-awareness aids, not operational, navigational or safety-of-life tools. Always verify critical information at the primary source.

## Adding more free layers

The architecture is feed-oriented: add an API URL in `APIS`, a normalizer in `app.js`, a health entry in `FEEDS`, a renderer, a snapshot field + `scripts/update-snapshot.mjs` slice, and map/SVG rendering if needed. Good keyless candidates are listed in the accompanying roadmap (UCDP conflict events, ReliefWeb/UNHCR displacement, Open-Meteo weather, CISA KEV / NVD cyber, IMF PortWatch, GDELT). Prefer official public APIs with CORS and clear terms over scraping third-party dashboards.

## Mac app (build it yourself)

The Mac app is a tiny native Swift wrapper (`macos/main.swift`, ~200 lines, WebKit only — no Electron). Build the DMG on any Apple Silicon Mac with the Xcode Command Line Tools:

```bash
./macos/build-dmg.sh 1.0.0   # → dist/Odin-1.0.0-AppleSilicon.dmg
```

It loads `https://alexjmoore83-spec.github.io/odin/`, and if that is unreachable it serves the bundled copy from `Odin.app/Contents/Resources/web` through a private `odin://` scheme.

## Credits

Odin — Global Watch · **Alex @ 2026™**. Data belongs to its publishers and is shown with attribution: USGS, NASA EONET, GDACS, WHO, NOAA SWPC, NWS, Open-Meteo (CC BY 4.0), The Space Devs, Spaceflight News API, CoinGecko, Alternative.me, Frankfurter/ECB, Polymarket, BBC, Google News, NYT, DW, ABC News, Fox News, Al Jazeera, France 24, Sky News, CBS News, GDELT, EUvsDisinfo, DFRLab, EU DisinfoLab, Bellingcat, DE-CONSPIRATOR (CC BY 4.0), DISARM Foundation (CC BY-SA 4.0), Doublethink Lab China Index (CC BY-SA 4.0), China Observers (CHOICE), MapInfluenCE (AMO), and the FMI report publishers listed in the FMI databases section, OSoMe, IODA (Georgia Tech), NIST NVD, CISA, Wikimedia/Wikipedia (CC BY-SA 4.0) and Hacker News. Odin is independent and not endorsed by any of them.
