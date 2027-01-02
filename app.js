(() => {
  'use strict';

  /* ══════════════════════════════════════════════════════════════
     ODIN · Global Watch — app core
     ══════════════════════════════════════════════════════════════ */

  const THEME_KEY = 'odin_theme';
  const MAG_KEY = 'odin_mag_threshold';
  const AIR_KEY = 'odin_adsb_proxy';

  const ODIN = window.ODIN_DATA || { chokepoints: [], conflictZones: [], liveTv: [], countryCoords: {} };
  const MAP = window.WORLD_MAP;

  // Realtime FMI wire: one keyword query, pulled from Google News RSS (via rss2json) and GDELT DOC 2.0.
  const FMI_WIRE_SEARCH = '("disinformation" OR "influence operation" OR "coordinated inauthentic" OR "foreign interference" OR "troll farm" OR "bot network" OR "election interference" OR "information manipulation")';
  const FMI_GOOGLE_NEWS_WIRE_FEED = `https://news.google.com/rss/search?q=${encodeURIComponent(`${FMI_WIRE_SEARCH} when:2d`)}&hl=en-US&gl=US&ceid=US:en`;

  // World news desk: free, keyless public RSS feeds aggregated live from 10 outlets.
  // Direct feeds send CORS headers; the others are bridged through rss2json.
  const HEADLINE_SOURCES = [
    { key: 'bbc', label: 'BBC World', short: 'BBC', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', via: 'rss2json', limit: 5, color: '#ff6b7d' },
    { key: 'google', label: 'Google News', short: 'Google News', url: 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en', via: 'rss2json', limit: 5, google: true, color: '#8fb4ff' },
    { key: 'nyt', label: 'New York Times', short: 'NYT', url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', via: 'direct', limit: 5, color: '#e8eef8' },
    { key: 'dw', label: 'Deutsche Welle', short: 'DW', url: 'https://rss.dw.com/rdf/rss-en-world', via: 'direct', limit: 5, color: '#5cecff' },
    { key: 'abc', label: 'ABC News', short: 'ABC News', url: 'https://abcnews.com/abcnews/internationalheadlines', via: 'direct', limit: 5, color: '#ffc857' },
    { key: 'fox', label: 'Fox News', short: 'Fox News', url: 'https://moxie.foxnews.com/google-publisher/world.xml', via: 'direct', limit: 5, color: '#ff9a5a' },
    { key: 'aljazeera', label: 'Al Jazeera', short: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml', via: 'rss2json', limit: 5, color: '#ffb454' },
    { key: 'france24', label: 'France 24', short: 'France 24', url: 'https://www.france24.com/en/rss', via: 'rss2json', limit: 5, color: '#9d84ff' },
    { key: 'sky', label: 'Sky News', short: 'Sky News', url: 'https://feeds.skynews.com/feeds/rss/world.xml', via: 'rss2json', limit: 5, color: '#ff67c8' },
    { key: 'cbs', label: 'CBS News', short: 'CBS', url: 'https://www.cbsnews.com/latest/rss/world', via: 'rss2json', limit: 5, color: '#6ef2b4' },
  ];
  const HEADLINE_SOURCE_BY_KEY = Object.fromEntries(HEADLINE_SOURCES.map((src) => [src.key, src]));
  const LOC_KEY = 'odin_local_place';
  const LOC_CACHE_KEY = 'odin_local_cache';
  const UNIT_KEY = 'odin_temp_unit';
  const DEFAULT_PLACE = { name: 'New York', region: 'New York, United States', cc: 'US', lat: 40.7128, lon: -74.006 };
  const RSS2JSON = (url) => `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(url)}`;

  const APIS = {
    quakes: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
    eonet: 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=20',
    gdacsKey: 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=EQ,TC,FL,VO,DR,WF&alertlevel=Orange;Red',
    gdacsGreen: 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=EQ,TC,FL,VO,DR,WF&alertlevel=Green',
    who: 'https://www.who.int/api/news/diseaseoutbreaknews?$orderby=PublicationDate%20desc&$top=8',
    iss: 'https://api.wheretheiss.at/v1/satellites/25544',
    noaaScales: 'https://services.swpc.noaa.gov/products/noaa-scales.json',
    noaaKp: 'https://services.swpc.noaa.gov/json/planetary_k_index_1m.json',
    noaaAlerts: 'https://services.swpc.noaa.gov/products/alerts.json',
    launches: 'https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=8&mode=normal',
    fng: 'https://api.alternative.me/fng/?limit=8',
    crypto: 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,ripple,chainlink&vs_currencies=usd&include_24hr_change=true',
    fx: 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR,GBP,JPY,CHF,CAD,AUD',
    space: 'https://api.spaceflightnewsapi.net/v4/articles/?limit=8',
    poly: 'https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=8&order=volume24hr&ascending=false',
    euvsdisinfo: 'https://euvsdisinfo.eu/feed/',
    dfrlab: 'https://dfrlab.org/wp-json/wp/v2/posts?per_page=8&_fields=link,date,title,excerpt',
    chinaobservers: 'https://chinaobservers.eu/wp-json/wp/v2/posts?per_page=8&_fields=link,date,title,excerpt',
    mapinfluence: 'https://mapinfluence.eu/wp-json/wp/v2/posts?per_page=8&_fields=link,date,title,excerpt',
    eudisinfo: 'https://www.disinfo.eu/wp-json/wp/v2/posts?per_page=8&_fields=link,date,title,excerpt',
    bellingcat: RSS2JSON('https://www.bellingcat.com/feed/'),
    fmiWireGoogle: RSS2JSON(FMI_GOOGLE_NEWS_WIRE_FEED),
    fmiWireGdelt: 'https://api.gdeltproject.org/api/v2/doc/doc?' + new URLSearchParams({
      query: `${FMI_WIRE_SEARCH} sourcelang:english`,
      mode: 'ArtList', format: 'json', maxrecords: '24', timespan: '2d', sort: 'datedesc',
    }).toString(),
  };

  const FEEDS = [
    { key: 'quakes', label: 'USGS Earthquakes' },
    { key: 'natural', label: 'NASA EONET' },
    { key: 'gdacs', label: 'GDACS Disasters' },
    { key: 'who', label: 'WHO Outbreak News' },
    { key: 'iss', label: 'ISS Orbit' },
    { key: 'noaa', label: 'NOAA Space Weather' },
    { key: 'launches', label: 'Launch Library 2' },
    { key: 'fng', label: 'Crypto Fear & Greed' },
    { key: 'crypto', label: 'CoinGecko' },
    { key: 'fx', label: 'Frankfurter FX' },
    { key: 'news', label: 'World Headlines' },
    { key: 'space', label: 'Spaceflight News' },
    { key: 'poly', label: 'Polymarket' },
    { key: 'fmiWire', label: 'FMI Realtime Wire' },
    { key: 'fmiNews', label: 'FMI Research Watch' },
    { key: 'local', label: 'Local Weather & Air (Open-Meteo)' },
    { key: 'nws', label: 'NWS Severe Alerts' },
    { key: 'outages', label: 'IODA Internet Outages' },
    { key: 'cyber', label: 'NVD / CISA KEV' },
    { key: 'trending', label: 'Wikipedia Trending' },
    { key: 'tech', label: 'Hacker News' },
  ];
  const FEED_LABELS = Object.fromEntries(FEEDS.map((f) => [f.key, f.label]));

  const CRYPTO_META = [
    { id: 'bitcoin', sym: 'BTC', name: 'Bitcoin', c1: '#ffc857', c2: '#ff8a3d' },
    { id: 'ethereum', sym: 'ETH', name: 'Ethereum', c1: '#a58cff', c2: '#5cecff' },
    { id: 'solana', sym: 'SOL', name: 'Solana', c1: '#8dffb0', c2: '#6c8cff' },
    { id: 'ripple', sym: 'XRP', name: 'XRP', c1: '#5cecff', c2: '#54b8ff' },
    { id: 'chainlink', sym: 'LINK', name: 'Chainlink', c1: '#6f8cff', c2: '#ff67c8' },
  ];

  const GDACS_TYPES = { EQ: 'Earthquake', TC: 'Tropical cyclone', FL: 'Flood', VO: 'Volcano', DR: 'Drought', WF: 'Wildfire' };
  const GDACS_RANK = { Red: 0, Orange: 1, Green: 2 };

  /* ── Iran Alert (Iran) layer + live feed constants ───────────── */
  const MAHSA_API_BASE = 'https://api.mahsaalert.app/api/v1';
  const MAHSA_DETAIL_URL = `${MAHSA_API_BASE}/features/`;
  const MAHSA_POST_BASE = 'https://s3.mahsaalert.app/';
  const MAHSA_LAYER_ID_BY_KEY = {
    FieldReport: 42, citizenReport: 36, strikePoint: 19, newTargets: 32, protestPoint: 15,
    javidnam: 16, chelom: 22, salgard: 50, regimeGathering: 40, Checkpoint: 39,
    MaritimeEvents: 37, notam: 38, evacArea: 14,
    nuclearPrograms: 6, missilePrograms: 7, antiAirBase: 8, radarBase: 9, areowayBase: 10,
    militaryBase: 11, prisonPoly: 5, intelligence: 2, marakezGhazayi: 34, basijBase: 1,
    marakezEntezami: 3, unknownBase: 12,
  };
  const MAHSA_KEY_BY_LAYER_ID = Object.fromEntries(Object.entries(MAHSA_LAYER_ID_BY_KEY).map(([key, id]) => [id, key]));
  const MAHSA_LAYER_NAMES = {
    1: 'Basij centre', 2: 'Intelligence facility', 3: 'Police centre', 4: 'Religious site', 5: 'Prison',
    6: 'Nuclear programme site', 7: 'Missile programme site', 8: 'Air-defence site', 9: 'Radar site',
    10: 'Airbase / airfield', 11: 'Military area', 12: 'Unconfirmed military area', 13: 'Confirmed attack',
    14: 'Evacuation warning', 15: 'Protest', 16: 'Remembered name', 17: 'Government point', 19: 'Strike',
    20: 'Surveillance camera', 22: 'Mourning ceremony', 23: 'Clinic', 25: 'Hospital', 26: 'Medical clinic',
    27: 'Pharmacy', 28: 'Red Crescent base', 29: 'Rescue base', 30: 'Emergency base', 31: 'Health centre',
    32: 'Confirmed attack', 34: 'Judicial centre', 35: 'Telecom infrastructure', 36: 'Citizen report',
    37: 'Maritime event', 38: 'Airspace notice', 39: 'Checkpoint', 40: 'Regime gathering', 42: 'Field report',
    47: 'Earthquake', 50: 'Anniversary ceremony',
  };
  const MAHSA_GROUP_BY_ID = {
    42: 'alert', 36: 'alert', 47: 'alert',
    19: 'strike', 32: 'strike', 13: 'strike',
    15: 'civic', 16: 'civic', 22: 'civic', 50: 'civic',
    39: 'notice', 40: 'notice', 37: 'notice', 38: 'notice', 14: 'notice',
  };

  const state = {
    region: 'global',
    layers: { quakes: true, hazards: true, outbreaks: true, chokes: false, conflict: false, fmi: false, iran: false, mil: false, iss: true },
    wireFilter: 'all',
    wireQuery: '',
    headlineOutlet: '',
    tickerPaused: false,
    place: loadPlace(),
    tempUnit: localStorage.getItem(UNIT_KEY) === 'C' ? 'C' : 'F',
    local: null, nws: [], outages: [], cyber: [], trending: [], tech: [],
    magThreshold: loadThreshold(),
    quakes: [], natural: [], gdacs: [], who: [], iss: null, noaa: null, launches: [], fng: null,
    crypto: null, fx: null, news: [], space: [], poly: [], fmiWire: [], fmiNews: [],
    health: {},
    feedCount: { live: 0, total: FEEDS.length },
    snapshot: null,
    refreshing: false,
    lastRefreshAt: 0,
    selectedPin: null,
    selectedDetail: null,
    pins: [],
    mahsa: {
      data: null, loading: false, loaded: false, error: null,
      live: null, liveLoading: false, liveUpdated: 0, liveError: null,
      liveCursor: null, liveHasMore: false, liveMoreLoading: false,
      liveSeen: new Map(), liveNewUntil: new Map(),
      detailCache: new Map(), rawDetails: new Map(), detailPromises: new Map(),
      byU: new Map(), indexFor: null, hydrating: new Set(),
      syncAt: 0, syncLoading: false,
    },
    mahsaSocialCache: new Map(),
    mapView: null,
    mapDrag: null,
    mapDragEnd: 0,
    iranTab: {
      inited: false, group: 'all', search: '', keys: null, filtered: [], sorted: [], rendered: 0,
      view: { x: 444, y: 96, w: 47, h: 40 }, drag: null, dragEnd: 0,
      pointers: new Map(), pinch: null,
    },
    streamDetails: [],
    detailByUrl: new Map(),
    readerDetail: null,
    fmiUi: { actor: '', query: '', technique: '', limit: 12, newsSource: '', newsLimit: 9, wireSource: '', wireLimit: 6 },
    fmiReady: false,
    tvChannel: null,
    tvSourceIdx: 0,
    mil: {
      url: readInitialMilUrl(),
      aircraft: [],
      total: 0,
      airborne: 0,
      updatedAt: null,
      loading: false,
      error: null,
      timer: null,
    },
  };

  const $ = (id) => document.getElementById(id);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  /* ── Small utilities ─────────────────────────────────────────── */
  function loadThreshold() {
    const raw = Number(localStorage.getItem(MAG_KEY) || 5);
    return Number.isFinite(raw) ? Math.min(6.5, Math.max(2.5, raw)) : 5;
  }

  function normalizeUrl(raw) {
    const value = String(raw || '').trim().replace(/\/+$/, '');
    if (!value) return '';
    try {
      const u = new URL(value);
      const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
      if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) return '';
      if (u.username || u.password) return '';
      return u.href.replace(/\/+$/, '');
    } catch {
      return '';
    }
  }

  function readInitialMilUrl() {
    const fromConfig = window.ODIN_CONFIG && window.ODIN_CONFIG.adsbProxyUrl;
    const storedRaw = localStorage.getItem(AIR_KEY);
    // An explicitly stored empty string means the user disconnected the relay, so do not fall back to config.js.
    if (storedRaw !== null) return normalizeUrl(storedRaw) || '';
    return normalizeUrl(fromConfig) || '';
  }

  function toMs(value) {
    if (typeof value === 'number') return value;
    if (!value) return NaN;
    let s = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(s)) {
      s = s.replace(' ', 'T') + 'Z';
    }
    return Date.parse(s);
  }

  function timeAgo(value) {
    const ms = toMs(value);
    if (!Number.isFinite(ms)) return 'Recent';
    const diff = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}d ago`;
    if (diff < 86400 * 365) return `${Math.floor(diff / (86400 * 30))}mo ago`;
    return `${Math.floor(diff / (86400 * 365))}y ago`;
  }

  function shortAge(value) {
    const ms = toMs(value);
    if (!Number.isFinite(ms)) return '—';
    const diff = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diff < 60) return `${diff}s`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
    return `${Math.floor(diff / 86400)}d`;
  }

  // All human-readable clocks and timestamps are shown in US Eastern Time (EST / EDT).
  const DISPLAY_TZ = 'America/New_York';

  function fmtEtShort(value, withTime = true) {
    const ms = toMs(value);
    if (!Number.isFinite(ms)) return '—';
    const opts = { month: 'short', day: 'numeric', timeZone: DISPLAY_TZ };
    if (withTime) Object.assign(opts, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' });
    return new Intl.DateTimeFormat('en-US', opts).format(new Date(ms));
  }

  function fmtEtTime(value) {
    const ms = toMs(value);
    if (!Number.isFinite(ms)) return '';
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: DISPLAY_TZ, timeZoneName: 'short',
    }).format(new Date(ms));
  }

  function fmtUsd(n) {
    if (!Number.isFinite(n)) return '—';
    if (n >= 100) return `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
    return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
  }

  function fmtNumber(n, digits = 0) {
    if (!Number.isFinite(n)) return '—';
    return n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });
  }

  function safeHref(url, fallback = '#') {
    try {
      const u = new URL(String(url), location.href);
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : fallback;
    } catch {
      return fallback;
    }
  }

  function stripHtml(html) {
    if (!html) return '';
    try {
      const doc = new DOMParser().parseFromString(String(html), 'text/html');
      return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
    } catch {
      return String(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    }
  }

  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function linkEl(className, href, text) {
    const a = el('a', className);
    a.href = safeHref(href);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (text != null) a.textContent = text;
    return a;
  }

  let toastTimer = null;
  function toast(message) {
    const node = $('toast');
    if (!node) return;
    node.textContent = message;
    node.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('is-visible'), 3000);
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* ── Theme ───────────────────────────────────────────────────── */
  function applyTheme(theme) {
    const light = theme === 'light';
    if (light) document.documentElement.setAttribute('data-theme', 'light');
    else document.documentElement.removeAttribute('data-theme');
    $('icon-sun').hidden = light;
    $('icon-moon').hidden = !light;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', light ? '#edf3ff' : '#05060f');
  }

  function initTheme() {
    applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
    $('theme-btn').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
    });
  }

  /* ── Clock + countdowns ──────────────────────────────────────── */
  function formatCountdown(netMs) {
    if (!Number.isFinite(netMs)) return 'TBD';
    const diff = netMs - Date.now();
    if (diff > 0) {
      const total = Math.floor(diff / 1000);
      const days = Math.floor(total / 86400);
      const hours = Math.floor((total % 86400) / 3600);
      const mins = Math.floor((total % 3600) / 60);
      const secs = total % 60;
      const pad = (n) => String(n).padStart(2, '0');
      if (days > 0) return `T- ${days}d ${pad(hours)}h`;
      if (hours > 0) return `T- ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
      return `T- ${pad(mins)}:${pad(secs)}`;
    }
    const past = -diff;
    if (past < 3 * 3600 * 1000) return `T+ ${Math.floor(past / 60000)}m`;
    return 'LIFTOFF PASSED';
  }

  function tickClock() {
    const now = new Date();
    $('et-clock').textContent = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
      timeZone: DISPLAY_TZ, timeZoneName: 'short',
    }).format(now);
    $$('.launch-countdown').forEach((node) => {
      const net = Number(node.dataset.net);
      node.textContent = formatCountdown(net);
    });
    const sync = $('mil-sync');
    if (sync && state.mil.url && state.mil.updatedAt) sync.textContent = shortAge(state.mil.updatedAt);
  }

  /* ── SVG helpers + base map ──────────────────────────────────── */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (v != null) node.setAttribute(k, String(v));
    });
    return node;
  }

  function drawBaseMap() {
    const grid = $('map-grid');
    grid.textContent = '';

    // star specks under the graticule
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 85; i += 1) {
      grid.appendChild(svgEl('circle', {
        cx: (rand() * 720).toFixed(1),
        cy: (rand() * 360).toFixed(1),
        r: (0.25 + rand() * 0.65).toFixed(2),
        class: 'map-star',
        opacity: (0.18 + rand() * 0.45).toFixed(2),
      }));
    }

    for (let x = 0; x <= 720; x += 60) {
      grid.appendChild(svgEl('line', { x1: x, y1: 0, x2: x, y2: 360, class: 'grid-line' }));
    }
    for (let y = 0; y <= 360; y += 60) {
      grid.appendChild(svgEl('line', { x1: 0, y1: y, x2: 720, y2: y, class: 'grid-line' }));
    }
    // equator + tropics
    grid.appendChild(svgEl('line', { x1: 0, y1: 180, x2: 720, y2: 180, class: 'grid-line grid-line--equator' }));
    [66.56, 293.44].forEach((y) => {
      grid.appendChild(svgEl('line', { x1: 0, y1: y.toFixed(2), x2: 720, y2: y.toFixed(2), class: 'grid-line grid-line--tropic' }));
    });

    const land = $('map-land');
    land.textContent = '';
    land.appendChild(svgEl('path', {
      d: MAP.landPath,
      class: 'land-path',
      'fill-rule': 'evenodd',
      'clip-rule': 'evenodd',
    }));
  }

  /* ── Data normalization ──────────────────────────────────────── */
  function normalizeQuake(raw) {
    const f = raw.features || [];
    return f
      .map((x) => {
        const p = x.properties || {};
        const c = (x.geometry && x.geometry.coordinates) || [];
        return {
          id: x.id || p.ids || String(p.time),
          mag: Number(p.mag),
          place: p.place || 'Unknown location',
          time: Number(p.time),
          url: p.url || 'https://earthquake.usgs.gov/earthquakes/map/',
          lat: Number(c[1]),
          lon: Number(c[0]),
          depth: Number(c[2]),
          tsunami: p.tsunami === 1,
        };
      })
      .filter((q) => Number.isFinite(q.mag) && Number.isFinite(q.lat) && Number.isFinite(q.lon))
      .sort((a, b) => b.time - a.time);
  }

  function normalizeEonet(raw) {
    return (raw.events || [])
      .map((ev) => {
        const geo = (ev.geometry || [])[0] || {};
        let c = geo.coordinates || [];
        if (Array.isArray(c[0])) c = c[0];
        const cat = (ev.categories && ev.categories[0] && ev.categories[0].title) || 'Natural event';
        const src = (ev.sources && ev.sources[0]) || {};
        return {
          id: ev.id,
          title: ev.title || cat,
          category: cat,
          date: geo.date || ev.closed || '',
          url: src.url || 'https://eonet.gsfc.nasa.gov/',
          lon: Number(c[0]),
          lat: Number(c[1]),
        };
      })
      .filter((e) => Number.isFinite(e.lat) && Number.isFinite(e.lon))
      .sort((a, b) => toMs(b.date) - toMs(a.date));
  }

  function normalizeGdacs(raw) {
    return (raw.features || [])
      .map((f) => {
        const p = f.properties || {};
        const c = (f.geometry && f.geometry.coordinates) || [];
        const level = String(p.alertlevel || 'Green');
        return {
          id: `${p.eventtype || 'EV'}${p.eventid || f.id || ''}${p.episodeid || ''}`,
          type: p.eventtype || 'EV',
          typeLabel: GDACS_TYPES[p.eventtype] || 'Event',
          name: String(p.name || p.description || 'Disaster event').replace(/\s+/g, ' ').trim(),
          country: p.country || '',
          alertLevel: level,
          alertScore: Number(p.alertscore) || 0,
          lat: Number(c[1]),
          lon: Number(c[0]),
          fromDate: p.fromdate || p.datemodified || '',
          toDate: p.todate || '',
          description: stripHtml(p.htmldescription || p.description || ''),
          url: (p.url && p.url.report) || 'https://www.gdacs.org/',
          source: p.source || 'GDACS',
        };
      })
      .filter((e) => Number.isFinite(e.lat) && Number.isFinite(e.lon) && GDACS_RANK[e.alertLevel] != null);
  }

  function gdacsSort(a, b) {
    const rank = GDACS_RANK[a.alertLevel] - GDACS_RANK[b.alertLevel];
    if (rank !== 0) return rank;
    return (toMs(b.fromDate) || 0) - (toMs(a.fromDate) || 0);
  }

  function gdacsKeyCount(events) {
    return events.filter((e) => e.alertLevel !== 'Green').length;
  }

  function geocodeWho(title) {
    const text = String(title || '').trim();
    const keys = Object.keys(ODIN.countryCoords).sort((a, b) => b.length - a.length);
    for (const key of keys) {
      if (text.length <= key.length) continue;
      const tail = text.slice(-key.length);
      if (tail.toLowerCase() !== key) continue;
      const sep = text[text.length - key.length - 1];
      if (sep && /[a-z0-9]/i.test(sep)) continue;
      const coords = ODIN.countryCoords[key];
      if (coords) return { country: humanCountry(key), coords };
    }
    return { country: '', coords: null };
  }

  function humanCountry(key) {
    return key
      .split(' ')
      .map((w) => (['of', 'the', 'and'].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(' ');
  }

  function jitter(lat, lon, seed) {
    let h = 2166136261;
    const s = String(seed || 'odin');
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const a = ((h >>> 0) % 2001) / 1000 - 1;
    const b = ((h >>> 12) % 2001) / 1000 - 1;
    return {
      lat: clamp(lat + a * 1.8, -82, 82),
      lon: clamp(lon + b * 2.4, -179, 179),
    };
  }

  function normalizeWho(raw) {
    return (raw.value || []).slice(0, 8).map((item) => {
      const title = stripHtml(item.Title || item.TitleText || 'Untitled outbreak notice');
      const geo = geocodeWho(title);
      const urlName = item.UrlName || '';
      const rawUrl = item.ItemDefaultUrl || '';
      const url = urlName
        ? `https://www.who.int/emergencies/disease-outbreak-news/item/${encodeURIComponent(urlName)}`
        : safeHref(rawUrl, 'https://www.who.int/emergencies/disease-outbreak-news');
      const pos = geo.coords ? jitter(geo.coords[0], geo.coords[1], item.Id || title) : null;
      return {
        id: String(item.Id || urlName || title),
        title,
        summary: stripHtml(item.Summary || '').slice(0, 420),
        url,
        publishedAt: item.PublicationDate || item.PublicationDateAndTime || '',
        country: geo.country,
        lat: pos ? pos.lat : null,
        lon: pos ? pos.lon : null,
      };
    });
  }

  function normalizeIss(raw) {
    const iss = {
      lat: Number(raw.latitude),
      lon: Number(raw.longitude),
      alt: Number(raw.altitude),
      vel: Number(raw.velocity),
      vis: String(raw.visibility || 'unknown'),
    };
    if (!Number.isFinite(iss.lat) || !Number.isFinite(iss.lon)) throw new Error('ISS payload missing coordinates');
    return iss;
  }

  function normScalePart(part, probKeys) {
    const obj = part || {};
    const out = {
      scale: obj.Scale == null ? null : String(obj.Scale),
      text: obj.Text || 'none',
    };
    (probKeys || []).forEach((k) => {
      if (obj[k] != null) out[k] = Number(obj[k]);
    });
    return out;
  }

  function normalizeNoaa(scalesRaw, kpRaw, alertsRaw) {
    const curRaw = scalesRaw['0'] || {};
    const current = {
      dateStamp: curRaw.DateStamp || '',
      timeStamp: curRaw.TimeStamp || '',
      R: normScalePart(curRaw.R, ['MinorProb', 'MajorProb']),
      S: normScalePart(curRaw.S, ['Prob']),
      G: normScalePart(curRaw.G),
    };
    const forecast = ['1', '2', '3']
      .map((k, i) => {
        const d = scalesRaw[k];
        if (!d) return null;
        return {
          day: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `Day ${i + 1}`,
          dateStamp: d.DateStamp || '',
          R: normScalePart(d.R, ['MinorProb', 'MajorProb']),
          S: normScalePart(d.S, ['Prob']),
          G: normScalePart(d.G),
        };
      })
      .filter(Boolean);

    let kpVal = null;
    let kpTime = '';
    if (Array.isArray(kpRaw)) {
      for (let i = kpRaw.length - 1; i >= 0; i -= 1) {
        const row = kpRaw[i];
        const v = Number(row.estimated_kp != null ? row.estimated_kp : row.kp_index);
        if (Number.isFinite(v)) {
          kpVal = v;
          kpTime = row.time_tag || '';
          break;
        }
      }
    }

    const seen = new Set();
    const alerts = [];
    (Array.isArray(alertsRaw) ? alertsRaw : []).forEach((a) => {
      const msg = String(a.message || '').replace(/\r/g, '');
      const lines = msg.split('\n').map((l) => l.trim()).filter(Boolean);
      let title = lines.find((l) => /^(ALERT|WARNING|WATCH|SUMMARY|CANCEL|CANCELLATION|EXTENDED|CONTINUED)\b[:\s]/i.test(l));
      if (!title) title = lines.find((l) => !/^(Space Weather Message Code|Serial Number|Issue Time|NOAA Space Weather Scale|Potential Impacts|NOAA Scales|Rationale|Estimated Velocity|Duration|Threshold|Synoptic Period|Active Warning|Continue to monitor)/i.test(l) && l.length > 4);
      if (!title) return;
      const levelMatch = title.match(/^([A-Z]+)/);
      const prefix = (levelMatch ? levelMatch[1] : '').toUpperCase();
      const key = `${prefix}|${title}`;
      if (seen.has(key)) return;
      seen.add(key);
      const level = prefix === 'ALERT' || prefix === 'WARNING' ? 'alert' : prefix === 'WATCH' ? 'watch' : prefix === 'SUMMARY' ? 'summary' : prefix === 'CANCEL' || prefix === 'CANCELLATION' ? 'cancel' : 'info';
      // Cancellation bulletins refer to older products; keep the list focused on active alerts, watches and summaries.
      if (level === 'cancel') return;
      const issued = a.issue_datetime || (lines.find((l) => /^Issue Time/i.test(l)) || '').replace(/^Issue Time:\s*/i, '');
      alerts.push({
        id: String(a.product_id || key),
        title: title.replace(/\s+/g, ' ').slice(0, 170),
        level,
        issuedAt: issued,
      });
    });
    alerts.sort((a, b) => (toMs(b.issuedAt) || 0) - (toMs(a.issuedAt) || 0));
    return {
      current,
      forecast,
      kp: kpVal == null ? null : { value: kpVal, timeTag: kpTime },
      alerts: alerts.slice(0, 5),
      updatedAt: new Date().toISOString(),
    };
  }

  // Launch Library 2 UUID/slug identifies the launch, but its raw `url` is API JSON.
  // Build human launch pages instead: Space Launch Now for the card, Go4Liftoff search as a second source.
  function slugifyLaunch(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/&/g, ' ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function launchLinks(l) {
    const slug = String((l && l.slug) || slugifyLaunch(l && l.name) || '').trim();
    return {
      slug,
      sln: slug ? `https://spacelaunchnow.app/launch/${slug}/` : 'https://spacelaunchnow.app/launch/upcoming/',
      go: `https://go4liftoff.com/launches?search=${encodeURIComponent((l && l.name) || '')}`,
    };
  }

  function normalizeLaunches(raw) {
    const rows = Array.isArray(raw) ? raw : raw.results || [];
    const now = Date.now();
    const mapped = rows
      .map((l) => {
        const loc = (l.pad && l.pad.location) || {};
        const img = l.image || {};
        const status = (l.status && (l.status.abbrev || l.status.name)) || 'TBD';
        const netMs = toMs(l.net);
        const name = l.name || 'Unnamed mission';
        const slug = String(l.slug || slugifyLaunch(name));
        const links = launchLinks({ name, slug });
        return {
          id: String(l.id || l.slug || l.name || netMs),
          slug,
          name,
          net: l.net || '',
          status,
          provider: (l.launch_service_provider && l.launch_service_provider.name) || 'Unknown provider',
          rocket: (l.rocket && l.rocket.configuration && l.rocket.configuration.full_name) || '',
          pad: (l.pad && l.pad.name) || '',
          location: loc.name || '',
          countryCode: (loc.country && loc.country.alpha_2_code) || '',
          image: img.image_url || img.thumbnail_url || '',
          mission: (l.mission && l.mission.name) || '',
          missionDesc: (l.mission && l.mission.description) || '',
          orbit: (l.mission && l.mission.orbit && l.mission.orbit.abbrev) || '',
          url: links.sln,
          goUrl: links.go,
          webcastLive: Boolean(l.webcast_live),
          _netMs: netMs,
        };
      })
      .filter((l) => l.name);
    const upcoming = mapped
      .filter((l) => Number.isFinite(l._netMs) && l._netMs > now - 3600000 && !/^(Success|Failure)$/i.test(l.status))
      .sort((a, b) => a._netMs - b._netMs);
    const chosen = (upcoming.length ? upcoming : mapped.filter((l) => Number.isFinite(l._netMs)).sort((a, b) => a._netMs - b._netMs)).slice(0, 8);
    chosen.forEach((l) => delete l._netMs);
    return chosen;
  }

  function fngColor(value) {
    if (value <= 24) return '#ff5c7a';
    if (value <= 44) return '#ff9a5c';
    if (value <= 55) return '#ffc857';
    if (value <= 74) return '#6ef2b4';
    return '#5cecff';
  }

  function normalizeFng(raw) {
    const rows = Array.isArray(raw.data) ? raw.data : [];
    if (!rows.length) throw new Error('Fear & Greed payload empty');
    const parsed = rows
      .map((r) => ({
        value: clamp(Math.round(Number(r.value)), 0, 100),
        classification: r.value_classification || 'Neutral',
        timestamp: Number(r.timestamp),
      }))
      .filter((r) => Number.isFinite(r.value) && Number.isFinite(r.timestamp))
      .sort((a, b) => a.timestamp - b.timestamp);
    if (!parsed.length) throw new Error('Fear & Greed payload invalid');
    const history = parsed.slice(-8);
    const latest = history[history.length - 1];
    return { value: latest.value, classification: latest.classification, timestamp: latest.timestamp, history };
  }

  function normalizePoly(raw) {
    const rows = Array.isArray(raw) ? raw : [];
    return rows
      .map((m) => {
        if (m && typeof m.question === 'string' && Number.isFinite(Number(m.yes))) {
          return {
            question: m.question,
            yes: Number(m.yes),
            volume: Number(m.volume) || 0,
            endDate: m.endDate || '',
            url: m.url || 'https://polymarket.com/',
          };
        }
        let outcomes = [];
        let prices = [];
        try { outcomes = typeof m.outcomes === 'string' ? JSON.parse(m.outcomes) : m.outcomes || []; } catch { outcomes = []; }
        try { prices = typeof m.outcomePrices === 'string' ? JSON.parse(m.outcomePrices) : m.outcomePrices || []; } catch { prices = []; }
        let idx = outcomes.findIndex((o) => String(o).trim().toLowerCase() === 'yes');
        if (idx < 0) idx = 0;
        const yes = Number(prices[idx]);
        if (!Number.isFinite(yes)) return null;
        const slug = m.slug || '';
        return {
          question: stripHtml(m.question || 'Untitled market'),
          yes: clamp(yes, 0, 1),
          volume: Number(m.volume24hr || m.volumeNum || m.volume || 0) || 0,
          endDate: m.endDateIso || m.endDate || '',
          url: m.url || (slug ? `https://polymarket.com/market/${slug}` : 'https://polymarket.com/'),
        };
      })
      .filter(Boolean)
      .slice(0, 8);
  }

  function headlineRecord(item, src, publisher, summarySource) {
    let title = stripHtml(item.title || '').slice(0, 190);
    if (!title) return null;
    const link = String(item.link || item.guid || '').trim();
    if (!/^https?:\/\//i.test(link)) return null;
    if (src.key === 'dw' && title === 'DW') return null;
    const ms = toMs(item.pubDate || item.date || '');
    const text = src.google ? '' : stripHtml(stripHtml(summarySource || ''));
    return {
      title, url: link, publishedAt: Number.isFinite(ms) ? new Date(ms).toISOString() : '',
      source: publisher || src.label, outlet: src.label, outletKey: src.key, kind: 'world',
      summary: text.slice(0, 340), excerpt: text.slice(0, 1200),
    };
  }

  function splitGoogleHeadline(rawTitle) {
    const raw = String(rawTitle || '').trim();
    let title = raw;
    let publisher = '';
    const cut = raw.lastIndexOf(' - ');
    if (cut > 12 && raw.length - cut <= 46) {
      title = raw.slice(0, cut).trim();
      publisher = raw.slice(cut + 3).trim();
    }
    return { title, publisher };
  }

  function parseHeadlineXml(xml, src) {
    const doc = new DOMParser().parseFromString(String(xml || ''), 'application/xml');
    if (!doc || doc.querySelector('parsererror')) throw new Error(`${src.label} RSS parse error`);
    const items = Array.from(doc.querySelectorAll('item')).slice(0, (src.limit || 5) + 4);
    const out = [];
    items.forEach((node) => {
      const pick = (tag) => {
        const child = node.getElementsByTagName(tag)[0];
        return child ? child.textContent : '';
      };
      let title = pick('title');
      let publisher = src.label;
      if (src.google) {
        const pub = stripHtml(pick('source'));
        const split = splitGoogleHeadline(stripHtml(title));
        title = split.title;
        publisher = pub || split.publisher || src.label;
      }
      const rec = headlineRecord({
        title, link: (pick('link') || pick('guid') || '').trim(), pubDate: pick('pubDate') || pick('dc:date') || '',
      }, src, publisher, pick('description') || pick('content:encoded') || '');
      if (rec) out.push(rec);
    });
    return out.slice(0, src.limit || 5);
  }

  function parseHeadlineRss2Json(payload, src) {
    if (!payload || payload.status !== 'ok' || !Array.isArray(payload.items)) throw new Error(`${src.label} feed unavailable`);
    const out = [];
    payload.items.slice(0, (src.limit || 5) + 4).forEach((item) => {
      if (!item) return;
      let title = item.title || '';
      let publisher = src.label;
      if (src.google) {
        const split = splitGoogleHeadline(title);
        title = split.title;
        publisher = split.publisher || src.label;
      }
      const rec = headlineRecord({ title, link: item.link || item.guid || '', pubDate: item.pubDate || '' }, src, publisher, item.description || item.content || '');
      if (rec) out.push(rec);
    });
    return out.slice(0, src.limit || 5);
  }

  async function fetchHeadlinesLive() {
    const jobs = HEADLINE_SOURCES.map(async (src) => {
      if (src.via === 'direct') return parseHeadlineXml(await fetchText(src.url, 12000), src);
      return parseHeadlineRss2Json(await fetchJson(RSS2JSON(src.url), 13000), src);
    });
    const settled = await Promise.allSettled(jobs);
    const items = settled.flatMap((r) => (r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []));
    if (!items.length) {
      const reasons = settled.map((r, i) => `${HEADLINE_SOURCES[i].short}: ${r.status === 'rejected' ? ((r.reason && r.reason.message) || r.reason) : 'empty'}`).slice(0, 3).join(' · ');
      throw new Error(`World headlines unavailable (${reasons})`);
    }
    const seenUrls = new Set();
    const seenTitles = new Set();
    const perOutlet = new Map();
    return items.filter((it) => {
      const urlKey = String(it.url).replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
      const titleKey = String(it.title).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (seenUrls.has(urlKey) || (titleKey && seenTitles.has(titleKey))) return false;
      const src = HEADLINE_SOURCE_BY_KEY[it.outletKey];
      const cap = (src && src.limit) || 5;
      const count = perOutlet.get(it.outletKey) || 0;
      if (count >= cap) return false;
      seenUrls.add(urlKey);
      if (titleKey) seenTitles.add(titleKey);
      perOutlet.set(it.outletKey, count + 1);
      return true;
    }).sort((a, b) => (toMs(b.publishedAt) || 0) - (toMs(a.publishedAt) || 0)).slice(0, 40);
  }

  function normalizeSpaceNews(raw) {
    const rows = Array.isArray(raw) ? raw : raw.results || [];
    return rows.slice(0, 8).map((a) => ({
      title: stripHtml(a.title || ''),
      url: a.url || 'https://www.spaceflightnewsapi.net/',
      publishedAt: a.published_at || a.pubDate || '',
      source: a.news_site || a.source || 'Spaceflight',
      kind: 'space',
      summary: stripHtml(a.summary || '').slice(0, 360),
    })).filter((i) => i.title);
  }

  /* ── Detail card builders ────────────────────────────────────── */
  function detailQuake(q) {
    const depth = Number.isFinite(q.depth) ? `${q.depth.toFixed(1)} km deep` : 'depth n/a';
    return {
      badge: `M ${q.mag.toFixed(1)}`, tone: q.mag >= 6 ? 'red' : 'gold', accent: q.mag >= 6 ? '#ff5f7a' : '#ffc857',
      title: q.place,
      meta: `${fmtEtShort(q.time)} · ${depth} · ${Math.abs(q.lat).toFixed(2)}°${q.lat >= 0 ? 'N' : 'S'} ${Math.abs(q.lon).toFixed(2)}°${q.lon >= 0 ? 'E' : 'W'}`,
      desc: q.tsunami ? 'USGS flags a possible tsunami for this event. Follow national tsunami warning centres for official guidance.' : 'Magnitude reported by the USGS comprehensive earthquake catalogue. Aftershocks are possible in the following hours and days.',
      facts: [
        ['Magnitude', `M ${q.mag.toFixed(1)}`],
        ['Depth', Number.isFinite(q.depth) ? `${q.depth.toFixed(1)} km` : 'Not available'],
        ['Time (Eastern)', fmtEtShort(q.time)],
        ['Coordinates', `${Math.abs(q.lat).toFixed(3)}°${q.lat >= 0 ? 'N' : 'S'}, ${Math.abs(q.lon).toFixed(3)}°${q.lon >= 0 ? 'E' : 'W'}`],
        ['Tsunami flag', q.tsunami ? 'Flagged by USGS' : 'None'],
        ['Source', 'USGS Earthquake Hazards Program'],
      ],
      note: 'Live USGS feed data. Verify official warnings and guidance with local authorities.',
      feedKey: 'quakes',
      url: q.url,
    };
  }

  function detailGdacs(e) {
    const tone = e.alertLevel === 'Red' ? 'red' : e.alertLevel === 'Orange' ? 'gold' : 'blue';
    return {
      badge: `${e.alertLevel} · ${e.alertScore.toFixed(1)}`, tone, accent: tone === 'red' ? '#ff5f7a' : tone === 'gold' ? '#ffb454' : '#54b8ff',
      title: e.name,
      meta: `${e.typeLabel} · ${e.country || 'Region n/a'} · ${fmtEtShort(e.fromDate)} · GDACS score ${e.alertScore.toFixed(1)}`,
      desc: e.description || `${e.alertLevel} alert issued by GDACS for this ${e.typeLabel.toLowerCase()}.`,
      facts: [
        ['Alert level', e.alertLevel],
        ['GDACS score', e.alertScore.toFixed(1)],
        ['Hazard', e.typeLabel],
        ['Country / region', e.country || 'Region n/a'],
        ['From (Eastern)', fmtEtShort(e.fromDate)],
        ['To (Eastern)', e.toDate ? fmtEtShort(e.toDate) : 'Not listed'],
        ['Source', e.source || 'GDACS'],
      ],
      note: 'GDACS alert data is a rapid global overview; follow national and local emergency services for official instructions.',
      feedKey: 'gdacs',
      url: e.url,
    };
  }

  function detailEonet(e) {
    return {
      badge: 'EONET', tone: 'blue', accent: '#54b8ff',
      title: e.title,
      meta: `${e.category} · ${fmtEtShort(e.date)} · ${Math.abs(e.lat).toFixed(1)}°, ${Math.abs(e.lon).toFixed(1)}°`,
      desc: 'Open natural event tracked by NASA’s Earth Observatory Natural Event Tracker. Boundaries and locations are approximate.',
      facts: [
        ['Category', e.category],
        ['Observed (Eastern)', fmtEtShort(e.date)],
        ['Coordinates', `${Math.abs(e.lat).toFixed(2)}°, ${Math.abs(e.lon).toFixed(2)}°`],
        ['Tracker', 'NASA EONET'],
      ],
      note: 'NASA EONET aggregates natural-event sources for situational awareness; it is not an official warning service.',
      feedKey: 'natural',
      url: e.url,
    };
  }

  function detailWho(w) {
    return {
      badge: w.country || 'WHO', tone: 'magenta', accent: '#ff67c8',
      title: w.title,
      meta: `WHO Disease Outbreak News · ${fmtEtShort(w.publishedAt)}${w.country ? ` · pin near ${w.country}` : ' · no single-country pin'}`,
      desc: w.summary || 'Read the full WHO Disease Outbreak News bulletin at the primary source.',
      facts: [
        ['Country / region', w.country || 'Multi-region / global'],
        ['Published (Eastern)', fmtEtShort(w.publishedAt)],
        ['Map pin', w.lat != null ? `Approximate pin near ${w.country || 'region'}` : 'No single-country pin'],
        ['Source', 'WHO Disease Outbreak News'],
      ],
      note: 'Outbreak brief shown from the WHO Disease Outbreak News feed. Confirm details in the full WHO bulletin.',
      feedKey: 'who',
      url: w.url,
    };
  }

  function detailChoke(c) {
    return {
      badge: 'CHOKEPOINT', tone: 'gold', accent: '#ffb454',
      title: c.name,
      meta: `${c.label} · ${c.meta} · Reference overlay`,
      desc: c.note,
      facts: [
        ['Flow / significance', c.label],
        ['Route', c.meta],
        ['Coordinates', `${Math.abs(c.lat).toFixed(2)}°${c.lat >= 0 ? 'N' : 'S'}, ${Math.abs(c.lon).toFixed(2)}°${c.lon >= 0 ? 'E' : 'W'}`],
        ['Type', 'Curated reference overlay'],
      ],
      note: 'Hand-curated maritime reference, not live traffic data or a real-time risk assessment.',
      url: c.url,
    };
  }

  function detailConflict(z) {
    return {
      badge: 'CONFLICT ZONE', tone: 'red', accent: '#ff5f7a',
      title: z.name,
      meta: `${z.severity} · ${z.since} · Hand-curated reference zone — not a verified frontline`,
      desc: `${z.note} This polygon is an approximate situational reference and is not updated in real time.`,
      facts: [
        ['Severity', z.severity],
        ['Since', z.since],
        ['Overlay center', `${z.labelLat.toFixed(1)}°, ${z.labelLon.toFixed(1)}°`],
        ['Type', 'Curated reference polygon'],
      ],
      note: 'Approximate reference zone only — not a verified frontline, active shelling map or live conflict dataset.',
      url: z.url,
    };
  }

  function fmiDataset() {
    const fmi = state.snapshot && state.snapshot.fmi;
    return fmi && fmi.dataset && Array.isArray(fmi.incidents) ? fmi : null;
  }

  function detailFmiTarget(t) {
    const fmi = fmiDataset();
    return {
      badge: 'FMI TARGET', tone: 'magenta', accent: '#ff67c8',
      title: t.name,
      meta: `${fmtNumber(t.count)} attributed incidents name this target · DE-CONSPIRATOR v${fmi ? fmi.dataset.version : '2.4.3'}`,
      desc: 'Circle size reflects how many incidents in the public DE-CONSPIRATOR FIMI Attribution Event Dataset name this country as a target. This is a historical research record — not a real-time threat score and not Odin\'s own attribution.',
      facts: [
        ['Target country', t.name],
        ['Attributed incidents', fmtNumber(t.count)],
        ['Dataset', `DE-CONSPIRATOR v${fmi ? fmi.dataset.version : '2.4.3'}`],
        ['Coverage', 'Full public release (historical research)'],
      ],
      note: 'Publicly attributed historical research — not real-time detection and not Odin attribution.',
      url: fmi && fmi.dataset ? fmi.dataset.url : 'https://fimi-event-dataset.deconspirator.eu/',
    };
  }

  function detailIss(iss) {
    return {
      badge: 'ISS · NORAD 25544', tone: 'green', accent: '#6ef2b4',
      title: 'International Space Station',
      meta: `${Math.abs(iss.lat).toFixed(2)}°${iss.lat >= 0 ? 'N' : 'S'} ${Math.abs(iss.lon).toFixed(2)}°${iss.lon >= 0 ? 'E' : 'W'} · ${fmtNumber(iss.alt, 1)} km · ${fmtNumber(iss.vel, 0)} km/h`,
      desc: `Live orbital position from Where the ISS at? · ${iss.vis === 'daylight' ? 'Currently in daylight' : iss.vis === 'eclipsed' ? 'Currently in Earth’s shadow' : 'Visibility: ' + iss.vis}.`,
      facts: [
        ['Latitude', fmtCoord(iss.lat, 'N', 'S')],
        ['Longitude', fmtCoord(iss.lon, 'E', 'W')],
        ['Altitude', `${fmtNumber(iss.alt, 1)} km`],
        ['Velocity', `${fmtNumber(iss.vel, 0)} km/h`],
        ['Visibility', String(iss.vis || 'unknown').replace(/^./, (c) => c.toUpperCase())],
        ['Catalog', 'NORAD 25544'],
      ],
      note: 'Live orbital telemetry from the Where the ISS at? API, refreshed with the Space feed.',
      feedKey: 'iss',
      url: 'https://wheretheiss.at/w/developer',
    };
  }

  function detailMil(a) {
    const alt = Number.isFinite(a.alt) ? `${fmtNumber(a.alt, 0)} ft` : 'altitude n/a';
    const speed = Number.isFinite(a.speed) ? `${fmtNumber(a.speed, 0)} kt` : 'speed n/a';
    const track = Number.isFinite(a.track) ? `${fmtNumber(a.track, 0)}°` : '—';
    return {
      badge: a.type || 'MIL', tone: 'lime', accent: '#8dffb0',
      title: a.callsign || a.registration || a.hex.toUpperCase(),
      meta: `${alt} · ${speed} · track ${track} · squawk ${a.squawk || '----'} · hex ${a.hex.toUpperCase()}`,
      desc: `${a.registration ? `Registration ${a.registration}. ` : ''}${a.category ? `Category ${a.category}. ` : ''}Community-sourced ADS-B / MLAT contact relayed from adsb.lol. Coverage is uneven and not authoritative — never use for navigation or targeting.`,
      facts: [
        ['Callsign', a.callsign || 'Not listed'],
        ['Hex code', a.hex.toUpperCase()],
        ['Registration', a.registration || 'Not listed'],
        ['Type', a.type || 'Not listed'],
        ['Altitude', alt],
        ['Speed', speed],
        ['Track', track],
        ['Squawk', a.squawk || '----'],
      ],
      note: 'Community-sourced ADS-B / MLAT contact via adsb.lol. Coverage is uneven and not authoritative — never use for navigation or targeting.',
      url: `https://globe.adsb.lol/?icao=${encodeURIComponent(a.hex)}`,
    };
  }

  function detailLaunch(l) {
    const links = launchLinks(l);
    const netMs = toMs(l.net);
    const facts = [
      ['Provider', l.provider],
      ['Rocket', l.rocket],
      ['Launch site', l.location],
      ['Pad', l.pad],
      ['Status', l.status],
      ['NET (Eastern)', l.net ? fmtEtShort(l.net) : 'TBD'],
      ['Countdown', formatCountdown(netMs)],
      ['Mission', l.mission],
      ['Orbit', l.orbit],
    ].filter(([, value]) => value && value !== '—');
    if (l.webcastLive) facts.push(['Webcast', 'Live now']);
    return {
      badge: 'LAUNCH', tone: 'violet', accent: '#9d7dff',
      title: l.name || 'Launch',
      meta: `${l.provider || 'Provider n/a'}${l.rocket ? ` · ${l.rocket}` : ''} · ${fmtEtShort(l.net)}`,
      desc: l.missionDesc || 'Upcoming mission listed in the Launch Library 2 manifest. Schedule, pad and launch window can change; verify with the provider before liftoff.',
      image: l.image,
      facts,
      note: 'Launch manifest from The Space Devs Launch Library 2. Countdown and Eastern Time update inside Odin. External launch pages are only opened if you choose a button below.',
      feedKey: 'launches',
      links: [
        { href: links.sln, label: 'Space Launch Now ↗' },
        { href: links.go, label: 'Go4Liftoff ↗' },
      ],
      link: links.sln,
      linkLabel: 'Open Space Launch Now ↗',
    };
  }

  function detailPoly(m) {
    const pct = clamp(Number(m.yes) * 100, 0, 100);
    return {
      badge: 'POLYMARKET', tone: 'violet', accent: '#9d7dff',
      title: m.question,
      meta: `YES ${pct.toFixed(0)}% · ${compactMoney(m.volume)} 24h volume${m.endDate ? ` · ends ${fmtEtShort(m.endDate, false)}` : ''}`,
      desc: 'Implied probability from Polymarket’s YES share on an active prediction market. Prices reflect what traders are willing to pay, not a forecast by Odin.',
      facts: [
        ['Implied YES', `${pct.toFixed(1)}%`],
        ['Implied NO', `${(100 - pct).toFixed(1)}%`],
        ['24h volume', compactMoney(m.volume)],
        ['End date', m.endDate ? fmtEtShort(m.endDate, false) : 'Open-ended'],
      ],
      note: 'Prediction-market odds are third-party market data and can move continuously. Not financial advice.',
      feedKey: 'poly',
      link: m.url,
      linkLabel: 'Open market on Polymarket ↗',
    };
  }

  function detailHeadline(h) {
    const src = HEADLINE_SOURCE_BY_KEY[h.outletKey] || {};
    const outlet = h.outlet || src.label || h.source || 'World news';
    const publisher = h.source && h.source !== outlet ? h.source : '';
    const base = h.summary || '';
    const excerpt = h.excerpt && h.excerpt !== base && h.excerpt.length > base.length + 20 ? h.excerpt : '';
    const when = h.publishedAt ? `${fmtEtShort(h.publishedAt)} · ${timeAgo(h.publishedAt)}` : 'Recent';
    return {
      badge: `WORLD · ${(src.short || outlet).toUpperCase()}`, tone: 'amber', accent: '#ffc857',
      title: h.title || 'Untitled headline',
      meta: `${outlet}${publisher ? ` · ${publisher}` : ''} · ${when}`,
      source: `World News Desk · ${outlet}`,
      desc: base || `Top headline from ${outlet}, retrieved live from its free public RSS feed. Odin shows the feed metadata inside the app; the publisher's full report is only opened if you press the button below.`,
      facts: [
        ['Outlet', outlet],
        ['Publisher', publisher || outlet],
        ['Published (Eastern)', h.publishedAt ? fmtEtShort(h.publishedAt) : 'Recent'],
        ['Desk', 'World news · top headlines'],
        ['Feed bridge', src.via === 'direct' ? 'Direct public RSS' : 'Public RSS via rss2json'],
        ['Feed type', 'Third-party headline'],
      ],
      sections: excerpt ? [{ heading: 'From the publisher’s feed', text: excerpt }] : [],
      note: 'Third-party headline and feed summary shown inside Odin. Reporting and conclusions belong to the publisher — verify developing stories at the original source.',
      feedKey: 'news',
      link: h.url,
      linkLabel: 'Open original report ↗',
    };
  }

  function detailFmiWire(it) {
    const key = it.sourceKey || 'other';
    const label = FMI_WIRE_SOURCE_LABEL[key] || 'Wire';
    const when = it.publishedAt ? `${fmtEtShort(it.publishedAt)} · ${timeAgo(it.publishedAt)}` : 'Recent';
    return {
      badge: `FMI WIRE · ${label.toUpperCase()}`, tone: 'green', accent: '#6ef2b4',
      title: it.title || 'Untitled',
      meta: `${when}${it.source ? ` · via ${it.source}` : ''}`,
      desc: it.summary || `Headline matched Odin’s FMI keyword query and was retrieved from ${label}. Odin shows the feed metadata inside the app; the full report is third-party coverage and may concern FMI, policy or a false positive.`,
      facts: [
        ['Index', label],
        ['Publisher', it.source || 'Not listed'],
        ['Published (Eastern)', it.publishedAt ? fmtEtShort(it.publishedAt) : 'Recent'],
        ['Feed type', 'Keyword-matched news wire'],
      ],
      note: 'Third-party headline — not a verified attribution, incident record or Odin detection.',
      feedKey: 'fmiWire',
      link: it.url,
      linkLabel: 'Open original report ↗',
    };
  }

  function detailFmiNews(it) {
    const key = it.sourceKey || 'other';
    const label = it.source || FMI_SOURCE_LABEL[key] || 'Research';
    return {
      badge: `RESEARCH · ${label.toUpperCase()}`, tone: 'blue', accent: '#54b8ff',
      title: it.title || 'Untitled',
      meta: it.publishedAt ? `${fmtEtShort(it.publishedAt)} · ${timeAgo(it.publishedAt)} · ${label}` : `Recent · ${label}`,
      desc: it.summary || `Article from ${label} retrieved via its public RSS / WordPress feed. Odin displays the feed metadata in-app; the full analysis is at the publisher.`,
      facts: [
        ['Publisher', label],
        ['Published (Eastern)', it.publishedAt ? fmtEtShort(it.publishedAt) : 'Recent'],
        ['Feed', 'Public RSS / WordPress'],
        ['Feed type', 'Disinformation research watch'],
      ],
      note: 'Third-party research item. Findings and conclusions belong to the publisher, not Odin.',
      feedKey: 'fmiNews',
      link: it.url,
      linkLabel: 'Open at publisher ↗',
    };
  }

  function humanKey(value) {
    const s = String(value || '').replace(/_/g, ' ').trim();
    return s ? s.replace(/^./, (c) => c.toUpperCase()) : '';
  }

  function detailFmiIncident(model, inc) {
    const fmi = fmiDataset();
    const datasetUrl = fmi && fmi.dataset ? fmi.dataset.url : 'https://fimi-event-dataset.deconspirator.eu/';
    const techRows = (inc.ttp || []).map((code) => {
      const meta = model.techByCode.get(code);
      const tactic = meta ? model.tacticById.get(meta.tacticId) : null;
      return meta ? `${code} · ${meta.name}${tactic ? ` (${tactic.id} ${tactic.name})` : ''}` : code;
    });
    const yearText = inc.yearIsIncident ? String(inc.y) : (inc.p ? `Published ${inc.p}` : 'Not recorded');
    const facts = [
      ['Attributed state', inc.a || 'No state named'],
      ['Actor type', inc.at ? humanKey(inc.at) : 'Not recorded'],
      ['Actor category', inc.an ? humanKey(inc.an) : 'Not recorded'],
      ['Target', inc.c || 'Target not named'],
      ['Target type', inc.it || 'Not recorded'],
      ['Year', yearText],
      ['Confidence', inc.cf || 'Unknown'],
      ['Scope', inc.sc || 'Not recorded'],
      ['Reported by', inc.si || 'Institution not recorded'],
      ['Corroborated', inc.corr ? 'Yes' : 'No'],
      ['Official response', inc.resp ? 'Recorded' : 'None recorded'],
      ['Data type', inc.dt || 'Not recorded'],
      ['Record ID', inc.id || 'Not listed'],
      ['Source document', inc.doc || 'Not listed'],
    ];
    return {
      badge: 'ATTRIBUTED INCIDENT', tone: 'magenta', accent: '#ff67c8',
      title: inc.t || 'Untitled incident',
      meta: `${inc.a || 'No state named'} → ${inc.c || 'Target not named'} · ${yearText} · ${inc.cf || 'Unknown'} confidence`,
      desc: inc.d || 'No short description is recorded in the compact snapshot for this incident.',
      facts,
      sections: [
        { heading: `Recorded DISARM techniques (${techRows.length})`, text: techRows.length ? techRows.join('  ·  ') : 'No technique codes are recorded for this incident in the bundled snapshot.' },
      ],
      note: 'Publicly attributed historical research record from DE-CONSPIRATOR (CC BY 4.0). Attribution reflects the finding of the reporting institution — not real-time detection and not Odin’s own conclusion.',
      source: 'Bundled DE-CONSPIRATOR release · historical research',
      link: datasetUrl,
      linkLabel: 'Open DE-CONSPIRATOR dataset ↗',
    };
  }

  function detailWireItem(it) {
    if (it.kind === 'outbreak') {
      const w = state.who.find((x) => safeHref(x.url, '') === safeHref(it.url, ''));
      if (w) return detailWho(w);
    }
    if (it.source === 'GDACS') {
      const e = state.gdacs.find((x) => safeHref(x.url, '') === safeHref(it.url, ''));
      if (e) return detailGdacs(e);
    }
    if (it.source === 'NASA EONET') {
      const e = state.natural.find((x) => safeHref(x.url, '') === safeHref(it.url, ''));
      if (e) return detailEonet(e);
    }
    const kindLabel = { world: 'World news', space: 'Space & technology', outbreak: 'Outbreak', hazard: 'Hazard' }[it.kind] || 'Newswire';
    return {
      badge: `${String(it.source || 'WIRE').toUpperCase()} · WIRE`, tone: 'amber', accent: '#ffc857',
      title: it.title || 'Untitled',
      meta: `${it.publishedAt ? fmtEtShort(it.publishedAt) : 'Recent'} · ${it.source || 'Newswire'}`,
      desc: it.summary || `Headline from ${it.source || 'the newswire'}. Odin shows the feed metadata inside the app; the full report is third-party coverage at the publisher.`,
      facts: [
        ['Source', it.source || 'Newswire'],
        ['Published (Eastern)', it.publishedAt ? fmtEtShort(it.publishedAt) : 'Recent'],
        ['Category', kindLabel],
        ['Feed type', 'Merged signal wire'],
      ],
      note: 'Third-party headline displayed from a public feed. Verify developing stories at the primary source.',
      feedKey: it.kind === 'world' ? 'news' : it.kind === 'space' ? 'space' : it.kind === 'outbreak' ? 'who' : it.source === 'GDACS' ? 'gdacs' : it.source === 'NASA EONET' ? 'natural' : 'news',
      link: it.url,
      linkLabel: 'Open original report ↗',
    };
  }

  function detailOsomeCard(a) {
    const url = safeHref(a.href, '');
    const title = (a.querySelector('h3') && a.querySelector('h3').textContent) || stripArrow(a.textContent) || 'OSoMe resource';
    const desc = (a.querySelector('p') && a.querySelector('p').textContent) || '';
    const kind = (a.querySelector('.fmi-source-tag') && a.querySelector('.fmi-source-tag').textContent) || 'OSoMe resource';
    return {
      badge: kind.toUpperCase(), tone: 'green', accent: '#6ef2b4',
      title,
      meta: `${hostOf(url)} · Observatory on Social Media (Indiana University)`,
      desc,
      facts: [
        ['Resource type', kind],
        ['Provider', 'OSoMe · Indiana University'],
        ['Website', hostOf(url)],
        ['Scope', 'External research tool / open-source code'],
      ],
      note: 'OSoMe is an independent research center at Indiana University; Odin is not affiliated with or endorsed by OSoMe. Bot scores are probabilistic research signals, not proof of intent. The external page opens only when you press “Open original”.',
      link: url,
      linkLabel: 'Open tool / repository ↗',
    };
  }

  function stripArrow(text) {
    return String(text || '').replace(/\s*[↗→]\s*$/, '').trim();
  }

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
  }

  function registerDetail(url, detail) {
    const key = safeHref(url, '');
    if (key && key !== '#' && detail) state.detailByUrl.set(key, detail);
  }

  const RESOURCE_INFO = [
    { re: /osome\.iu\.edu\/resources\/open-source/i, title: 'OSoMe open-source index', badge: 'OSoMe INDEX', tone: 'green', desc: 'Indiana University’s Observatory on Social Media index of open-source tools, datasets and research code for studying social media manipulation, bots and information spread.' },
    { re: /osome\.iu\.edu\/resources\/tools|osome\.iu\.edu\/tools\/?$/i, title: 'OSoMe tools directory', badge: 'OSoMe TOOLS', tone: 'green', desc: 'Directory of free web tools from OSoMe for exploring social-media data, bot scores, coordination and information diffusion.' },
    { re: /github\.com\/osome-iu\/?$/i, title: 'OSoMe on GitHub', badge: 'OSoMe CODE', tone: 'green', desc: 'Open-source repositories from Indiana University’s Observatory on Social Media, including bot detection, coordination research and Bluesky data collection.' },
    { re: /github\.com\/osome-iu\//i, title: 'OSoMe open-source repository', badge: 'OSoMe CODE', tone: 'green', desc: 'Open-source research code maintained by OSoMe. Self-host or inspect the code in its own environment; Odin does not run these models.' },
    { re: /botometer\.osome\.iu\.edu/i, title: 'Botometer X', badge: 'OSoMe TOOL', tone: 'green', desc: 'OSoMe’s bot-scoring tool for Bluesky accounts and an archive of previously computed X/Twitter scores.' },
    { re: /fimi-event-dataset\.deconspirator\.eu/i, title: 'DE-CONSPIRATOR FIMI Attribution Event Dataset', badge: 'FMI DATASET', tone: 'magenta', desc: 'Public release portal for the DE-CONSPIRATOR FIMI Attribution Event Dataset v2.4.3 (CC BY 4.0), the source of Odin’s attributed incident explorer and aggregate statistics.' },
    { re: /creativecommons\.org\/licenses\/by\/4\.0/i, title: 'Creative Commons Attribution 4.0 (CC BY 4.0)', badge: 'LICENCE', tone: 'cyan', desc: 'CC BY 4.0 lets you share and adapt licensed material for any purpose, provided you give appropriate credit, link to the licence and indicate changes.' },
    { re: /creativecommons\.org\/licenses\/by-sa\/4\.0/i, title: 'Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)', badge: 'LICENCE', tone: 'cyan', desc: 'CC BY-SA 4.0 allows reuse and adaptation with attribution and share-alike terms for derivative works.' },
    { re: /github\.com\/DISARMFoundation\/DISARMframeworks/i, title: 'DISARM Frameworks', badge: 'TAXONOMY', tone: 'violet', desc: 'The DISARM Foundation’s open framework of tactics and techniques for describing influence operations. Odin uses it to name technique codes in the DE-CONSPIRATOR data (CC BY-SA 4.0).' },
    { re: /who\.int\/emergencies\/disease-outbreak-news/i, title: 'WHO Disease Outbreak News', badge: 'WHO', tone: 'magenta', desc: 'Official World Health Organization outbreak briefs. Odin pulls the public Disease Outbreak News API and shows the brief metadata in-app.' },
    { re: /earthquake\.usgs\.gov/i, title: 'USGS Earthquake Hazards Program', badge: 'USGS', tone: 'gold', desc: 'Official USGS earthquake feeds and maps. Odin uses the public 2.5+ magnitude 24-hour GeoJSON summary feed for its seismic layer.' },
    { re: /gdacs\.org/i, title: 'GDACS · Global Disaster Alert and Coordination System', badge: 'GDACS', tone: 'blue', desc: 'A joint European Commission and UN rapid disaster alert system covering earthquakes, cyclones, floods, volcanoes, droughts and wildfires.' },
    { re: /swpc\.noaa\.gov/i, title: 'NOAA Space Weather Prediction Center', badge: 'NOAA SWPC', tone: 'cyan', desc: 'Official US space-weather forecasts, planetary K-index observations and R/S/G scales. Odin reads public SWPC product feeds.' },
    { re: /spacelaunchnow\.app/i, title: 'Space Launch Now', badge: 'LAUNCH TRACKER', tone: 'violet', desc: 'A human-friendly launch schedule and tracker built on Launch Library 2 data. Odin opens launch details in its own reader first; this button is the external lookup.' },
    { re: /go4liftoff\.com/i, title: 'Go4Liftoff', badge: 'LAUNCH TRACKER', tone: 'violet', desc: 'Community launch schedule and historical flight database. Used alongside Space Launch Now as a second human-readable launch lookup.' },
    { re: /thespacedevs\.com\/llapi/i, title: 'The Space Devs · Launch Library 2 API', badge: 'LAUNCH API', tone: 'violet', desc: 'Free launch manifest API powering Odin’s upcoming-launch list. Raw Launch Library JSON URLs are never used as card links.' },
    { re: /adsb\.lol/i, title: 'adsb.lol', badge: 'ADS-B', tone: 'lime', desc: 'Community ADS-B / MLAT flight-tracking network. Odin’s optional military-aircraft layer reads a public military feed through your own free relay Worker.' },
    { re: /euvsdisinfo\.eu/i, title: 'EUvsDisinfo', badge: 'RESEARCH', tone: 'blue', desc: 'The European External Action Service’s project tracking and exposing pro-Kremlin disinformation. Odin reads its public RSS feed.' },
    { re: /dfrlab\.org/i, title: 'DFRLab · Digital Forensic Research Lab', badge: 'RESEARCH', tone: 'blue', desc: 'Atlantic Council’s digital forensics research lab. Odin reads its public WordPress REST feed.' },
    { re: /disinfo\.eu/i, title: 'EU DisinfoLab', badge: 'RESEARCH', tone: 'blue', desc: 'Independent research organisation investigating disinformation and influence operations. Odin reads its public WordPress REST feed.' },
    { re: /bellingcat\.com/i, title: 'Bellingcat', badge: 'RESEARCH', tone: 'blue', desc: 'Open-source investigative journalism outlet. Odin reads its public RSS feed via the rss2json bridge.' },
    { re: /news\.google\.com/i, title: 'Google News', badge: 'WIRE INDEX', tone: 'green', desc: 'Third-party news aggregation index used as one source of Odin’s FMI realtime wire. Headlines may include false positives and are not verified attributions.' },
    { re: /gdeltproject\.org/i, title: 'GDELT Project', badge: 'WIRE INDEX', tone: 'green', desc: 'Global open news-events database. Odin uses GDELT DOC 2.0 ArtList queries as the second source of its FMI realtime wire.' },
    { re: /osome\.iu\.edu/i, title: 'OSoMe · Observatory on Social Media', badge: 'OSoMe', tone: 'green', desc: 'Indiana University’s Observatory on Social Media, a research center studying bots, misinformation and online information diffusion.' },
    { re: /polymarket\.com/i, title: 'Polymarket', badge: 'POLYMARKET', tone: 'violet', desc: 'Prediction-market platform whose public active-market data powers Odin’s odds panel. Prices are implied probabilities, not Odin forecasts.' },
    { re: /crisisgroup\.org/i, title: 'International Crisis Group', badge: 'REFERENCE', tone: 'red', desc: 'Independent conflict-prevention research organisation. Odin’s curated chokepoint and conflict-zone cards link to Crisis Group analysis for further context.' },
    { re: /dash\.cloudflare\.com/i, title: 'Cloudflare dashboard', badge: 'DEPLOYMENT', tone: 'cyan', desc: 'Cloudflare dashboard where you can deploy the optional free Worker relay for the adsb.lol military-aircraft layer.' },
    { re: /eia\.gov/i, title: 'U.S. Energy Information Administration', badge: 'REFERENCE', tone: 'gold', desc: 'Official US energy analysis, including the World Oil Transit Chokepoints reference used for maritime overlay context.' },
  ];

  function resourceDetail(a) {
    const url = safeHref(a.getAttribute('href'), '');
    const text = stripArrow(a.textContent || a.getAttribute('aria-label') || 'External reference') || 'External reference';
    const host = hostOf(url);
    const hit = RESOURCE_INFO.find((entry) => entry.re.test(url));
    const section = a.closest('section');
    const sectionTitle = section && section.querySelector('.section-title, .view-title');
    const context = sectionTitle ? sectionTitle.textContent.replace(/\s+/g, ' ').trim() : '';
    const title = hit && hit.title ? hit.title : text;
    const tone = hit && hit.tone ? hit.tone : 'cyan';
    const baseDesc = hit ? hit.desc : `Reference link from ${context || 'Odin'} to ${host || 'an external website'}. Odin opens this summary inside the app rather than sending you to a new tab automatically.`;
    return {
      badge: hit && hit.badge ? hit.badge : 'EXTERNAL REFERENCE', tone, accent: TONE_COLORS[tone] || '#5cecff',
      title,
      meta: `${host || 'External site'}${url ? ` · ${url.replace(/^https?:\/\//, '').slice(0, 90)}` : ''}`,
      desc: `${baseDesc}${context ? ` Linked from the “${context}” section in Odin.` : ''}`,
      facts: [
        ['Website', host || 'External site'],
        ['Link label', text],
        ['Linked from', context || 'Odin'],
        ['Access', 'External reference · opens only on request'],
      ],
      note: 'This is an external reference. Odin is showing an in-app summary; the live website opens only if you press “Open original page”.',
      link: url,
      linkLabel: 'Open original page ↗',
    };
  }

  function readerLiveText(detail) {
    if (!detail.feedKey) return detail.source || (detail.link ? hostOf(detail.link) : 'From Odin feed data');
    const h = state.health[detail.feedKey] || {};
    const label = FEED_LABELS[detail.feedKey] || 'Feed';
    if (h.status === 'live') return `${label} · LIVE · updated ${h.updatedAt ? timeAgo(h.updatedAt) : 'just now'}`;
    if (h.status === 'snapshot') return `${label} · SNAPSHOT FALLBACK${h.updatedAt ? ` · checked ${timeAgo(h.updatedAt)}` : ''}`;
    if (h.status === 'offline') return `${label} · OFFLINE`;
    if (h.status === 'loading') return `${label} · REFRESHING LIVE…`;
    return `${label} · ${String(h.status || 'idle').toUpperCase()}`;
  }

  let readerReturnFocus = null;

  function openReader(detail, opts = {}) {
    const modal = $('info-reader');
    if (!modal || !detail) return;
    const wasOpen = !modal.hidden;
    if (!opts.keepFocus && !wasOpen) readerReturnFocus = document.activeElement;
    state.readerDetail = detail;
    modal.style.setProperty('--reader-accent', detail.accent || TONE_COLORS[detail.tone] || '#5cecff');
    const badge = $('reader-badge');
    badge.className = `badge badge--${detail.tone || 'cyan'}`;
    badge.textContent = detail.badge || 'DETAIL';
    $('reader-source').textContent = readerLiveText(detail);
    $('reader-title').textContent = detail.title || '—';
    $('reader-meta').textContent = detail.meta || '';
    $('reader-meta').hidden = !detail.meta;
    const body = $('reader-body');
    const prevScroll = wasOpen ? body.scrollTop : 0;
    body.textContent = '';
    if (detail.image && /^https:\/\//i.test(detail.image)) {
      const img = document.createElement('img');
      img.className = 'info-reader__media';
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.loading = 'lazy';
      img.src = detail.image;
      img.addEventListener('error', () => img.remove());
      body.appendChild(img);
    }
    if (detail.desc) body.appendChild(el('p', 'info-reader__desc', detail.desc));
    const facts = (detail.facts || []).filter((row) => row && row[1] != null && String(row[1]).trim() && String(row[1]).trim() !== '—');
    if (facts.length) {
      const dl = el('dl', 'info-reader__facts');
      facts.forEach(([label, value]) => {
        const cell = el('div', 'info-reader__fact');
        cell.append(el('dt', '', label), el('dd', '', String(value)));
        dl.appendChild(cell);
      });
      body.appendChild(dl);
    }
    (detail.sections || []).forEach((section) => {
      if (!section || !section.text) return;
      const wrap = el('section', 'info-reader__section');
      wrap.append(el('h3', '', section.heading || 'Details'), el('p', '', section.text));
      body.appendChild(wrap);
    });
    if (detail.bullets && detail.bullets.length) {
      const ul = el('ul', 'info-reader__bullets');
      detail.bullets.forEach((line) => ul.appendChild(el('li', '', line)));
      body.appendChild(ul);
    }
    if (detail.tags && detail.tags.length) {
      const tags = el('div', 'info-reader__tags-list');
      detail.tags.forEach((tag) => tags.appendChild(el('span', 'info-reader__tag', tag)));
      body.appendChild(tags);
    }
    if (detail.code) body.appendChild(el('pre', 'info-reader__code', detail.code));
    if (detail.note) body.appendChild(el('p', 'info-reader__note', detail.note));
    if (typeof detail.mount === 'function') {
      try { detail.mount(body); } catch (err) { console.warn('Odin: reader section failed', err); }
    }

    const foot = $('reader-foot');
    foot.textContent = '';
    foot.appendChild(el('span', 'info-reader__foot-note', 'READING IN ODIN · NO NEW TAB OPENED'));
    const actions = el('div', 'info-reader__foot-actions');
    const closeBtn = el('button', 'btn btn--ghost', 'Back to app');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', closeReader);
    actions.appendChild(closeBtn);
    const fallbackHref = detail.link || detail.url || '';
    const extra = Array.isArray(detail.links) && detail.links.length ? detail.links : (fallbackHref ? [{ href: fallbackHref, label: detail.linkLabel || (detail.feedKey ? 'Open original source ↗' : 'Open original page ↗') }] : []);
    extra.forEach((item, idx) => {
      if (!item || !item.href) return;
      const link = linkEl(`btn${idx === extra.length - 1 ? ' btn--open' : ''}`, item.href);
      link.textContent = item.label || 'Open original ↗';
      actions.appendChild(link);
    });
    foot.appendChild(actions);
    modal.hidden = false;
    modal.classList.add('is-open');
    document.body.classList.add('reader-open');
    if (opts.keepFocus) body.scrollTop = prevScroll;
    if (!opts.keepFocus) {
      const close = $('reader-close');
      if (close) close.focus({ preventScroll: true });
    }
  }

  function refreshOpenReader() {
    const modal = $('info-reader');
    const current = state.readerDetail;
    if (!modal || modal.hidden || !current) return;
    const urls = [];
    if (current.link) urls.push(current.link);
    if (current.url) urls.push(current.url);
    if (Array.isArray(current.links)) current.links.forEach((x) => { if (x && x.href) urls.push(x.href); });
    for (const url of urls) {
      const fresh = state.detailByUrl.get(safeHref(url, ''));
      if (fresh && fresh !== current) { openReader(fresh, { keepFocus: true }); return; }
    }
  }

  function closeReader() {
    const modal = $('info-reader');
    if (!modal || modal.hidden) return;
    modal.classList.remove('is-open');
    modal.hidden = true;
    document.body.classList.remove('reader-open');
    state.readerDetail = null;
    if (readerReturnFocus && typeof readerReturnFocus.focus === 'function' && document.contains(readerReturnFocus)) {
      try { readerReturnFocus.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
    readerReturnFocus = null;
  }

  async function openLocalReader(a) {
    let fileUrl;
    try { fileUrl = new URL(a.getAttribute('href'), location.href).href; } catch { return; }
    const label = stripArrow(a.textContent) || fileUrl.split('/').pop();
    try {
      const res = await fetch(fileUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      openReader({
        badge: 'LOCAL FILE', tone: 'cyan', accent: TONE_COLORS.cyan,
        title: label, meta: new URL(fileUrl).pathname, source: 'Bundled with Odin',
        desc: `Local Odin file shown inside the app (${text.length.toLocaleString('en-US')} characters). Nothing opened in another tab.`,
        code: text,
        note: 'Source file bundled with the Odin PWA. Copy it into your own Cloudflare Worker if you want to enable the adsb.lol relay.',
        link: fileUrl, linkLabel: 'Open file in new tab ↗',
      });
    } catch (err) {
      openReader({
        badge: 'LOCAL FILE', tone: 'red', accent: TONE_COLORS.red,
        title: label, meta: new URL(fileUrl).pathname, source: 'Bundled with Odin',
        desc: `Odin could not read this local file inside the app (${(err && err.message) || 'request failed'}).`,
        note: 'The file is still available from the project folder.',
        link: fileUrl, linkLabel: 'Open file in new tab ↗',
      });
    }
  }

  const TONE_COLORS = {
    amber: '#ffc857', gold: '#ffb454', red: '#ff5f7a', blue: '#54b8ff', green: '#6ef2b4',
    magenta: '#ff67c8', violet: '#9d7dff', cyan: '#5cecff', lime: '#8dffb0', muted: '#91a4ca',
  };

  /* ── Network + offline snapshot ──────────────────────────────── */
  async function fetchJson(url, timeoutMs = 13000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchText(url, timeoutMs = 13000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { Accept: 'application/rss+xml, application/xml, text/xml, text/plain, */*' },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } finally {
      clearTimeout(timer);
    }
  }

  function parseWpLive(payload, source, sourceKey, limit = 8) {
    return (Array.isArray(payload) ? payload : []).map((item) => {
      if (!item) return null;
      const title = stripHtml((item.title && item.title.rendered) || '').slice(0, 190);
      const url = item.link || '';
      const rawDate = String(item.date_gmt || item.date || '');
      const ms = toMs(rawDate);
      if (!title || !/^https?:\/\//i.test(url)) return null;
      return {
        title, url, publishedAt: Number.isFinite(ms) ? new Date(ms).toISOString() : '',
        source, sourceKey, summary: stripHtml((item.excerpt && item.excerpt.rendered) || '').slice(0, 230),
      };
    }).filter(Boolean).slice(0, limit);
  }

  function parseRssLive(xml, source, sourceKey, limit = 8) {
    const doc = new DOMParser().parseFromString(String(xml || ''), 'application/xml');
    if (!doc || doc.querySelector('parsererror')) throw new Error(`${source} RSS parse error`);
    const items = Array.from(doc.querySelectorAll('item')).slice(0, limit);
    return items.map((item) => {
      const pick = (tag) => {
        const node = item.getElementsByTagName(tag)[0];
        return node ? node.textContent : '';
      };
      const title = stripHtml(pick('title')).slice(0, 190);
      const link = (pick('link') || pick('guid') || '').trim();
      if (!title || !/^https?:\/\//i.test(link)) return null;
      const ms = toMs((pick('pubDate') || '').trim());
      return {
        title, url: link, publishedAt: Number.isFinite(ms) ? new Date(ms).toISOString() : '',
        source, sourceKey, summary: stripHtml(pick('description')).slice(0, 230),
      };
    }).filter(Boolean);
  }

  function parseRss2JsonLive(payload, source, sourceKey, limit = 8) {
    if (!payload || payload.status !== 'ok' || !Array.isArray(payload.items)) throw new Error(`${source} feed unavailable`);
    return payload.items.slice(0, limit).map((item) => {
      const title = stripHtml(item.title || '').slice(0, 190);
      const link = item.link || item.guid || '';
      if (!title || !/^https?:\/\//i.test(link)) return null;
      const ms = toMs(item.pubDate || '');
      return {
        title, url: link, publishedAt: Number.isFinite(ms) ? new Date(ms).toISOString() : '',
        source, sourceKey, summary: stripHtml(item.description || '').slice(0, 230),
      };
    }).filter(Boolean);
  }

  async function fetchFmiNewsLive() {
    const sources = [
      fetchText(APIS.euvsdisinfo, 12000).then((xml) => parseRssLive(xml, 'EUvsDisinfo', 'euvsdisinfo', 8)),
      fetchJson(APIS.dfrlab, 12000).then((raw) => parseWpLive(raw, 'DFRLab', 'dfrlab', 8)),
      fetchJson(APIS.eudisinfo, 12000).then((raw) => parseWpLive(raw, 'EU DisinfoLab', 'eudisinfo', 8)),
      fetchJson(APIS.bellingcat, 12000).then((raw) => parseRss2JsonLive(raw, 'Bellingcat', 'bellingcat', 8)),
      fetchJson(APIS.chinaobservers, 12000).then((raw) => parseWpLive(raw, 'China Observers (CHOICE)', 'chinaobservers', 6)),
      fetchJson(APIS.mapinfluence, 12000).then((raw) => parseWpLive(raw, 'MapInfluenCE (AMO)', 'mapinfluence', 6)),
    ];
    const settled = await Promise.allSettled(sources);
    const items = settled.flatMap((r) => (r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []));
    if (!items.length) throw new Error('Research feeds unavailable');
    const seen = new Set();
    return items.filter((it) => {
      const key = String(it.url).replace(/[?#].*$/, '').replace(/\/$/, '');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => (toMs(b.publishedAt) || 0) - (toMs(a.publishedAt) || 0)).slice(0, 36);
  }

  function parseGoogleNewsWire(payload) {
    if (!payload || payload.status !== 'ok' || !Array.isArray(payload.items)) throw new Error('Google News wire unavailable');
    return payload.items.map((item) => {
      if (!item) return null;
      const rawTitle = stripHtml(item.title || '').trim();
      if (!rawTitle) return null;
      // Google News appends " - Publisher" to each headline; split it off for display.
      let title = rawTitle;
      let publisher = 'Google News';
      const cut = rawTitle.lastIndexOf(' - ');
      if (cut > 12 && rawTitle.length - cut <= 46) {
        title = rawTitle.slice(0, cut).trim();
        publisher = rawTitle.slice(cut + 3).trim() || publisher;
      }
      const url = item.link || item.guid || '';
      if (!/^https?:\/\//i.test(url)) return null;
      const ms = toMs(item.pubDate || '');
      return {
        title: title.slice(0, 190), url,
        publishedAt: Number.isFinite(ms) ? new Date(ms).toISOString() : '',
        source: publisher, sourceKey: 'googlenews', summary: '',
      };
    }).filter(Boolean);
  }

  function normalizeGdeltWire(payload) {
    if (!payload || !Array.isArray(payload.articles)) throw new Error('GDELT wire unavailable');
    return payload.articles.map((a) => {
      if (!a) return null;
      const urls = String(a.url || '').split(/\s+/).filter((u) => /^https?:\/\//i.test(u));
      const url = urls[0] || '';
      const title = stripHtml(a.title || '').slice(0, 190);
      if (!title || !url) return null;
      const m = String(a.seendate || '').match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
      return {
        title, url,
        publishedAt: m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : '',
        source: a.domain || 'GDELT', sourceKey: 'gdelt',
        summary: [a.sourcecountry, a.language].filter(Boolean).join(' · ').slice(0, 80),
      };
    }).filter(Boolean);
  }

  async function fetchFmiWireLive() {
    const settled = await Promise.allSettled([
      fetchJson(APIS.fmiWireGoogle, 12000).then(parseGoogleNewsWire),
      fetchJson(APIS.fmiWireGdelt, 15000).then(normalizeGdeltWire),
    ]);
    const items = settled.flatMap((r) => (r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []));
    if (!items.length) {
      const reasons = settled.map((r) => (r.status === 'rejected' ? String((r.reason && r.reason.message) || r.reason) : 'empty')).join(' · ');
      throw new Error(`Realtime wire unavailable (${reasons})`);
    }
    const seenUrls = new Set();
    const seenTitles = new Set();
    return items.filter((it) => {
      const urlKey = String(it.url).replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
      const titleKey = String(it.title).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (seenUrls.has(urlKey) || (titleKey && seenTitles.has(titleKey))) return false;
      seenUrls.add(urlKey);
      if (titleKey) seenTitles.add(titleKey);
      return true;
    }).sort((a, b) => (toMs(b.publishedAt) || 0) - (toMs(a.publishedAt) || 0)).slice(0, 36);
  }

  async function fetchLive(key) {
    switch (key) {
      case 'quakes': return normalizeQuake(await fetchJson(APIS.quakes));
      case 'natural': return normalizeEonet(await fetchJson(APIS.eonet));
      case 'gdacs': {
        // Fetch key alerts (Orange/Red) separately from recent Green events, then merge.
        const [keyRaw, greenRaw] = await Promise.all([fetchJson(APIS.gdacsKey, 16000), fetchJson(APIS.gdacsGreen, 16000)]);
        const seen = new Set();
        return [...normalizeGdacs(keyRaw), ...normalizeGdacs(greenRaw)].filter((e) => {
          if (seen.has(e.id)) return false;
          seen.add(e.id);
          return true;
        });
      }
      case 'who': return normalizeWho(await fetchJson(APIS.who));
      case 'iss': return normalizeIss(await fetchJson(APIS.iss));
      case 'noaa': {
        const [scales, kp, alerts] = await Promise.all([
          fetchJson(APIS.noaaScales), fetchJson(APIS.noaaKp), fetchJson(APIS.noaaAlerts),
        ]);
        if (!scales || typeof scales !== 'object') throw new Error('NOAA scales malformed');
        return normalizeNoaa(scales, kp, alerts);
      }
      case 'launches': return normalizeLaunches(await fetchJson(APIS.launches, 16000));
      case 'fng': return normalizeFng(await fetchJson(APIS.fng));
      case 'crypto': {
        const raw = await fetchJson(APIS.crypto);
        if (!raw || !raw.bitcoin) throw new Error('CoinGecko payload malformed');
        return raw;
      }
      case 'fx': {
        const raw = await fetchJson(APIS.fx);
        if (!raw || !raw.rates) throw new Error('Frankfurter payload malformed');
        return raw;
      }
      case 'news': return fetchHeadlinesLive();
      case 'space': return normalizeSpaceNews(await fetchJson(APIS.space));
      case 'poly': return normalizePoly(await fetchJson(APIS.poly));
      case 'fmiWire': return fetchFmiWireLive();
      case 'fmiNews': return fetchFmiNewsLive();
      case 'local': return fetchLocalLive();
      case 'nws': return normalizeNws(await fetchJson('https://api.weather.gov/alerts/active?status=actual&severity=Extreme,Severe', 15000));
      case 'outages': return fetchOutagesLive();
      case 'cyber': return fetchCyberLive();
      case 'trending': return fetchTrendingLive();
      case 'tech': return fetchTechLive();
      default: throw new Error(`Unknown feed ${key}`);
    }
  }

  function snapshotValue(key) {
    if (key === 'local') {
      try {
        const cached = JSON.parse(localStorage.getItem(LOC_CACHE_KEY) || 'null');
        if (cached && cached.current && samePlace(cached.place, state.place)) return cached;
      } catch { /* ignore */ }
      const snapLocal = state.snapshot && state.snapshot.local;
      return snapLocal && snapLocal.current && samePlace(snapLocal.place, state.place) ? snapLocal : undefined;
    }
    const s = state.snapshot;
    if (!s) return undefined;
    switch (key) {
      case 'quakes': return Array.isArray(s.quakes) ? s.quakes : undefined;
      case 'natural': return Array.isArray(s.natural) ? s.natural : undefined;
      case 'gdacs': return Array.isArray(s.gdacs) ? s.gdacs : undefined;
      case 'who': return Array.isArray(s.who) ? s.who : undefined;
      case 'iss': return s.iss && Number.isFinite(Number(s.iss.lat)) ? s.iss : undefined;
      case 'noaa': return s.spaceWeather && s.spaceWeather.current ? s.spaceWeather : undefined;
      case 'launches': return Array.isArray(s.launches) ? s.launches : undefined;
      case 'fng': return s.fng && Array.isArray(s.fng.history) ? s.fng : undefined;
      case 'crypto': return s.crypto && typeof s.crypto === 'object' ? s.crypto : undefined;
      case 'fx': return s.fx && s.fx.rates ? s.fx : undefined;
      case 'news': return Array.isArray(s.news) ? s.news : undefined;
      case 'space': return Array.isArray(s.space) ? s.space : undefined;
      case 'poly': return Array.isArray(s.poly) ? s.poly : undefined;
      case 'fmiWire': return s.fmi && Array.isArray(s.fmi.wire) ? s.fmi.wire : undefined;
      case 'fmiNews': return s.fmi && Array.isArray(s.fmi.news) ? s.fmi.news : undefined;
      case 'nws': case 'outages': case 'cyber': case 'trending': case 'tech': return Array.isArray(s[key]) ? s[key] : undefined;
      default: return undefined;
    }
  }

  function applyData(key, value) {
    switch (key) {
      case 'quakes': state.quakes = value; break;
      case 'natural': state.natural = value; break;
      case 'gdacs': state.gdacs = value; break;
      case 'who': state.who = value; break;
      case 'iss': state.iss = value; break;
      case 'noaa': state.noaa = value; break;
      case 'launches': state.launches = value; break;
      case 'fng': state.fng = value; break;
      case 'crypto': state.crypto = value; break;
      case 'fx': state.fx = value; break;
      case 'news': state.news = value; break;
      case 'space': state.space = value; break;
      case 'poly': state.poly = value; break;
      case 'fmiWire': state.fmiWire = value; break;
      case 'fmiNews': state.fmiNews = value; break;
      case 'local': state.local = value; break;
      case 'nws': state.nws = value; break;
      case 'outages': state.outages = value; break;
      case 'cyber': state.cyber = value; break;
      case 'trending': state.trending = value; break;
      case 'tech': state.tech = value; break;
      default: break;
    }
  }

  const EMPTY = {
    quakes: [], natural: [], gdacs: [], who: [], iss: null, noaa: null, launches: [], fng: null,
    crypto: null, fx: null, news: [], space: [], poly: [], fmiWire: [], fmiNews: [],
    local: null, nws: [], outages: [], cyber: [], trending: [], tech: [],
  };

  async function loadSnapshot() {
    try {
      const res = await fetch('./snapshot.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.snapshot = data;
    } catch (err) {
      state.snapshot = null;
      console.warn('Odin: offline snapshot unavailable', err);
    }
  }

  async function fetchFeed(key) {
    try {
      const live = await fetchLive(key);
      applyData(key, live);
      state.health[key] = { status: 'live', updatedAt: Date.now(), error: null };
    } catch (err) {
      const fallback = snapshotValue(key);
      if (fallback !== undefined) {
        applyData(key, fallback);
        state.health[key] = { status: 'snapshot', updatedAt: Date.now(), error: String(err.message || err) };
      } else {
        applyData(key, EMPTY[key]);
        state.health[key] = { status: 'offline', updatedAt: Date.now(), error: String(err.message || err) };
      }
    }
  }

  async function refreshAll(opts = {}) {
    if (state.refreshing) return;
    state.refreshing = true;
    FEEDS.forEach((f) => { state.health[f.key] = { ...(state.health[f.key] || {}), status: 'loading' }; });
    updateHeader();
    renderFeedHealth();
    const btn = $('refresh-btn');
    btn.disabled = true;
    $('refresh-icon').classList.add('is-spinning');
    await Promise.allSettled(FEEDS.map((f) => fetchFeed(f.key)));
    state.refreshing = false;
    state.lastRefreshAt = Date.now();
    btn.disabled = false;
    $('refresh-icon').classList.remove('is-spinning');
    recomputeFeedCount();
    renderAll();
    updateHeader();
    if (state.mil.url) loadMil({ silent: true });
    if (opts.manual) {
      const c = state.feedCount;
      const parts = [`${c.live}/${c.total} feeds live`];
      if (c.snapshot) parts.push(`${c.snapshot} from snapshot`);
      if (c.offline) parts.push(`${c.offline} offline`);
      toast(parts.join(' · '));
    }
  }

  function recomputeFeedCount() {
    const counts = { live: 0, snapshot: 0, offline: 0, loading: 0, total: FEEDS.length };
    FEEDS.forEach((f) => {
      const st = state.health[f.key] && state.health[f.key].status;
      if (st === 'live') counts.live += 1;
      else if (st === 'snapshot') counts.snapshot += 1;
      else if (st === 'offline') counts.offline += 1;
      else counts.loading += 1;
    });
    state.feedCount = counts;
  }

  function updateHeader() {
    recomputeFeedCount();
    const c = state.feedCount;
    const dot = $('live-dot');
    dot.classList.toggle('is-offline', c.snapshot > 0 || (c.offline > 0 && c.live > 0));
    dot.classList.toggle('is-error', c.offline > 0 && c.live === 0 && c.loading === 0);
    let text;
    if (c.loading > 0 && c.live === 0 && c.snapshot === 0) text = 'Syncing feeds…';
    else if (c.live === c.total) text = `${c.total}/${c.total} feeds live`;
    else {
      const bits = [`${c.live}/${c.total} live`];
      if (c.snapshot) bits.push(`${c.snapshot} snapshot`);
      if (c.offline) bits.push(`${c.offline} offline`);
      text = bits.join(' · ');
    }
    $('feed-status').textContent = text;
    document.body.classList.toggle('is-offline', c.live === 0 && c.offline > 0);
  }

  /* ── Feed health panel ───────────────────────────────────────── */
  const STATUS_TEXT = { live: 'LIVE', snapshot: 'SNAPSHOT', offline: 'OFFLINE', loading: 'SYNC', idle: 'IDLE' };

  function renderFeedHealth() {
    const list = $('feed-health-list');
    list.textContent = '';
    FEEDS.forEach((f) => {
      const h = state.health[f.key] || { status: 'idle' };
      const li = el('li', 'feed-row');
      li.dataset.status = h.status;
      if (h.error) li.title = `${f.label}: ${h.error}${h.status === 'snapshot' ? ' — showing bundled snapshot' : ''}`;
      const dot = el('span', 'feed-dot');
      const name = el('span', 'feed-name', f.label);
      const age = h.updatedAt && h.status !== 'loading' ? ` · ${shortAge(h.updatedAt)}` : '';
      const stateText = h.status === 'live' || h.status === 'loading' ? STATUS_TEXT[h.status] : `${STATUS_TEXT[h.status]}${age}`;
      const st = el('span', 'feed-state', stateText);
      li.append(dot, name, st);
      list.appendChild(li);
    });
    // MIL relay is a bring-your-own connection and is tracked separately from the keyless feeds.
    const m = state.mil;
    const milRow = el('li', 'feed-row');
    let milStatus = 'idle';
    let milLabel = 'DISCONNECTED';
    if (m.url) {
      if (m.loading && !m.updatedAt) { milStatus = 'loading'; milLabel = 'SYNC'; }
      else if (m.error) { milStatus = 'offline'; milLabel = 'ERROR'; }
      else if (m.updatedAt) { milStatus = 'live'; milLabel = `LIVE · ${shortAge(m.updatedAt)}`; }
      else { milStatus = 'idle'; milLabel = 'CONNECTED'; }
    }
    milRow.dataset.status = milStatus;
    milRow.title = m.error ? `adsb.lol relay: ${m.error}` : 'adsb.lol military aircraft relay (optional, bring your own Worker URL)';
    milRow.append(el('span', 'feed-dot'), el('span', 'feed-name', 'adsb.lol Military (relay)'), el('span', 'feed-state', milLabel));
    list.appendChild(milRow);
    recomputeFeedCount();
    const c = state.feedCount;
    $('feed-health-count').textContent = `${c.live}/${c.total} LIVE`;
  }

  /* ── Map: base registration, regions, zoom/pan and overlays ──── */
  function parseViewBoxStr(str) {
    const p = String(str || '0 0 720 360').trim().split(/[\s,]+/).map(Number);
    return { x: Number.isFinite(p[0]) ? p[0] : 0, y: Number.isFinite(p[1]) ? p[1] : 0, w: Number.isFinite(p[2]) && p[2] > 0 ? p[2] : 720, h: Number.isFinite(p[3]) && p[3] > 0 ? p[3] : 360 };
  }
  function fmtViewBox(v) { return `${v.x.toFixed(3)} ${v.y.toFixed(3)} ${v.w.toFixed(3)} ${v.h.toFixed(3)}`; }
  function svgScreenScale(svg) {
    if (!svg) return 1;
    try {
      const ctm = svg.getScreenCTM && svg.getScreenCTM();
      if (ctm) { const s = Math.min(Math.abs(ctm.a), Math.abs(ctm.d)); if (Number.isFinite(s) && s > 0) return s; }
      const rect = svg.getBoundingClientRect();
      const vb = parseViewBoxStr(svg.getAttribute('viewBox'));
      if (rect.width > 0) return Math.min(rect.width / vb.w, (rect.height || rect.width) / vb.h) || (rect.width / vb.w);
    } catch { /* ignore */ }
    return 1;
  }
  function mapScreenPoint(svg, e) {
    if (!svg || !svg.getScreenCTM) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(ctm.inverse());
  }
  function clampMainView(v) {
    const w = clamp(v.w, 6, 720);
    const aspect = (v.h / v.w) || 0.5;
    const h = clamp(w * aspect, 3, 360);
    return { x: clamp(v.x, 0, Math.max(0, 720 - w)), y: clamp(v.y, 0, Math.max(0, 360 - h)), w, h };
  }
  function applyMainView(v, opts = {}) {
    const svg = $('world-svg');
    if (!svg) return;
    state.mapView = clampMainView(v);
    svg.setAttribute('viewBox', fmtViewBox(state.mapView));
    if (opts.redraw !== false) drawOverlays();
  }
  function zoomMainView(factor, cx, cy) {
    const svg = $('world-svg');
    if (!svg) return;
    const v = state.mapView || parseViewBoxStr(svg.getAttribute('viewBox'));
    const nw = clamp(v.w * factor, 6, 720);
    const f = nw / v.w;
    const nh = v.h * f;
    const ax = cx == null ? v.x + v.w / 2 : cx;
    const ay = cy == null ? v.y + v.h / 2 : cy;
    applyMainView({ x: ax - (ax - v.x) * f, y: ay - (ay - v.y) * f, w: nw, h: nh });
  }
  function mapZoomScale() {
    const v = state.mapView;
    return v ? clamp(v.w / 720, 0.02, 1) : 1;
  }

  function setRegion(region) {
    const key = MAP.regions[region] ? region : 'global';
    const r = MAP.regions[key];
    state.region = key;
    const svg = $('world-svg');
    const vb = parseViewBoxStr(r.viewBox);
    state.mapView = { ...vb };
    svg.setAttribute('viewBox', r.viewBox);
    const card = $('map-card');
    if (card) card.classList.toggle('is-iran', key === 'iran');
    $$('#region-chips .chip').forEach((btn) => {
      const active = btn.dataset.region === state.region;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    hideCrosshair();
    if (state.region === 'iran' && !state.layers.iran) {
      state.layers.iran = true;
      ensureMahsa();
    }
    syncLayerButtons();
    drawOverlays();
  }
  const CHOKE_LABEL_OFFSETS = {
    hormuz: { dx: 8, dy: -7, anchor: 'start' },
    suez: { dx: -8, dy: 3, anchor: 'end' },
    'bab-el-mandeb': { dx: 8, dy: 11, anchor: 'start' },
    malacca: { dx: 8, dy: -6, anchor: 'start' },
    panama: { dx: -9, dy: 10, anchor: 'end' },
    gibraltar: { dx: -9, dy: 3, anchor: 'end' },
    bosphorus: { dx: 9, dy: -5, anchor: 'start' },
    kerch: { dx: 9, dy: 2, anchor: 'start' },
    'taiwan-strait': { dx: 9, dy: 10, anchor: 'start' },
    cape: { dx: -9, dy: 8, anchor: 'end' },
    'danish-straits': { dx: 9, dy: -6, anchor: 'start' },
  };

  function quakeRadius(mag) {
    return clamp(2.3 + Math.pow(Math.max(mag - 2.2, 0), 1.32) * 1.05, 2.6, 8.2);
  }

  function quakeTone(mag) {
    if (mag >= 6) return 'red';
    if (mag >= 5) return 'amber';
    if (mag >= 4) return 'cyan';
    return 'blue';
  }

  function drawConflictLayer(group) {
    ODIN.conflictZones.forEach((zone) => {
      const points = zone.polygon.map(([lon, lat]) => {
        const p = MAP.project(lat, lon);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      }).join(' ');
      const poly = svgEl('polygon', {
        points, class: 'overlay-conflict', 'data-kind': 'conflict', 'data-id': zone.id,
        tabindex: '0', role: 'button', 'aria-label': `${zone.name} conflict reference zone`,
      });
      poly.appendChild(svgEl('title', {})).textContent = `${zone.name} — click for reference details`;
      group.appendChild(poly);
      const lp = MAP.project(zone.labelLat, zone.labelLon);
      const label = svgEl('text', {
        x: lp.x.toFixed(1), y: lp.y.toFixed(1), class: 'overlay-label', 'font-size': '7',
      });
      label.textContent = zone.short;
      group.appendChild(label);
    });
  }

  function drawChokeLayer(group) {
    ODIN.chokepoints.forEach((c) => {
      const p = MAP.project(c.lat, c.lon);
      const g = svgEl('g', {
        class: 'choke-group', 'data-kind': 'choke', 'data-id': c.id,
        transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`,
      });
      g.appendChild(svgEl('title', {})).textContent = `${c.name} — ${c.label}`;
      g.appendChild(svgEl('circle', { r: 13, class: 'choke-glow' }));
      g.appendChild(svgEl('circle', { r: 8.4, class: 'choke-ring' }));
      g.appendChild(svgEl('rect', { x: -4.7, y: -4.7, width: 9.4, height: 9.4, class: 'choke-diamond', transform: 'rotate(45)' }));
      g.appendChild(svgEl('circle', { r: 1.7, class: 'choke-dot' }));
      const off = CHOKE_LABEL_OFFSETS[c.id] || { dx: 8, dy: -6, anchor: 'start' };
      const label = svgEl('text', {
        x: off.dx, y: off.dy, class: 'overlay-label overlay-label--choke', 'font-size': '6.3',
        'text-anchor': off.anchor === 'end' ? 'end' : 'start',
      });
      label.textContent = c.short;
      g.appendChild(label);
      group.appendChild(g);
    });
  }

  function drawFmiLayer(group) {
    const fmi = fmiDataset();
    if (!fmi) return;
    const top = (fmi.targets || []).filter((t) => Number.isFinite(t.lat) && Number.isFinite(t.lon)).slice(0, 24);
    const max = Math.max(1, ...top.map((t) => t.count));
    top.forEach((t) => {
      const p = MAP.project(t.lat, t.lon);
      const r = 3.2 + Math.sqrt(t.count / max) * 13;
      const g = svgEl('g', {
        class: 'fmi-target', 'data-kind': 'fmi', 'data-id': t.name,
        transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`,
        tabindex: '0', role: 'button', 'aria-label': `FMI target: ${t.name}, ${t.count} attributed incidents`,
      });
      g.appendChild(svgEl('title', {})).textContent = `${t.name} — ${t.count} attributed incidents (DE-CONSPIRATOR)`;
      g.appendChild(svgEl('circle', { r: +(r * 1.55).toFixed(1), class: 'fmi-glow' }));
      g.appendChild(svgEl('circle', { r: r.toFixed(1), class: 'fmi-ring' }));
      g.appendChild(svgEl('circle', { r: '1.7', class: 'fmi-dot' }));
      if (t.count >= 200) {
        const leftSide = t.lon > 100;
        const label = svgEl('text', {
          x: (leftSide ? -(r + 3) : r + 3).toFixed(1), y: '2.4', class: 'fmi-map-label', 'font-size': '7.2',
          'text-anchor': leftSide ? 'end' : 'start',
        });
        label.textContent = t.name.length > 15 ? `${t.name.slice(0, 14)}…` : t.name;
        g.appendChild(label);
      }
      group.appendChild(g);
    });
  }

  /* ── Iran Alert (Iran): open places layer + live feed + in-app social fetch ── */
  function mahsaLayerMeta(key) {
    const layers = state.mahsa.data && state.mahsa.data.meta && state.mahsa.data.meta.layers;
    return Array.isArray(layers) ? layers.find((l) => l.key === key) : null;
  }
  const MAHSA_TONE = { alert: 'amber', strike: 'red', civic: 'magenta', notice: 'gold', site: 'cyan' };
  const MAHSA_ACCENT = { alert: '#ffc857', strike: '#ff5f7a', civic: '#ff67c8', notice: '#ffb454', site: '#5cecff' };
  const MAHSA_SHORT = { alert: 'REPORT', strike: 'STRIKE', civic: 'CIVIC', notice: 'NOTICE', site: 'SITE' };
  function mahsaGroup(key) {
    const m = mahsaLayerMeta(key);
    return (m && m.group) || 'site';
  }
  function mahsaLabel(key) {
    const m = mahsaLayerMeta(key);
    return (m && m.label) || key;
  }
  function mahsaGroupById(id) { return MAHSA_GROUP_BY_ID[id] || 'site'; }
  function mahsaLabelById(id) { return MAHSA_LAYER_NAMES[id] || 'Alert'; }

  function ensureMahsa(force = false) {
    const m = state.mahsa;
    if (m.loaded && !force) return Promise.resolve(m.data);
    if (m.promise) return m.promise;
    m.loading = true;
    m.error = null;
    updateLayerCounts();
    m.promise = (async () => {
      try {
        const res = await fetch('./mahsa-ir.json', { cache: force ? 'no-store' : 'default' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!data || !Array.isArray(data.features)) throw new Error('Unexpected Iran Alert data');
        m.data = data;
        m.loaded = true;
        m.byU = new Map();
        m.indexFor = null;
        ensureMahsaIndex();
      } catch (err) {
        m.error = String(err.message || err);
        console.warn('Odin: Iran Alert places layer unavailable', err);
        toast('Iran Alert places layer could not be loaded');
      }
      m.loading = false;
      m.promise = null;
      if (state.layers.iran) drawOverlays(); else updateLayerCounts();
      if (m.loaded) {
        maybeHydrateFromFeed(30);
        if (state.activeTab === 'iran' && state.iranTab.inited) {
          renderIranLayerList();
          drawIranTabMap({ keepShown: true });
          renderIranMeta();
        }
      }
      return m.data;
    })();
    return m.promise;
  }

  function drawIranLayer(group) {
    const data = state.mahsa.data;
    if (!data || !Array.isArray(data.features)) return;
    const ppu = svgScreenScale($('world-svg')) || 1;
    const pxR = { site: 2.1, notice: 2.4, civic: 2.6, alert: 2.9, strike: 3.3 };
    const order = { site: 0, notice: 1, civic: 2, alert: 3, strike: 4 };
    const rows = data.features.map((f, idx) => ({ f, idx })).filter(({ f }) => Number.isFinite(f.lat) && Number.isFinite(f.lon));
    rows.sort((a, b) => (order[mahsaGroup(a.f.l)] || 0) - (order[mahsaGroup(b.f.l)] || 0));
    rows.forEach(({ f, idx }) => {
      const groupKey = mahsaGroup(f.l);
      const pos = MAP.project(f.lat, f.lon);
      const r = Math.max(0.018, (pxR[groupKey] || 2.5) / ppu);
      const label = mahsaLabel(f.l);
      const c = svgEl('circle', {
        cx: pos.x.toFixed(2), cy: pos.y.toFixed(2), r: r.toFixed(4),
        class: `iran-place iran-dot iran-dot--${groupKey}`, 'data-kind': 'iran', 'data-id': String(idx),
        tabindex: '-1', role: 'button', 'aria-label': `${label}: ${f.n}${f.c ? `, ${f.c}` : ''}`,
      });
      const title = svgEl('title', {});
      title.textContent = `${f.n} · ${label}${f.c ? ` · ${f.c}` : ''}`;
      c.appendChild(title);
      group.appendChild(c);
    });
  }

  function mahsaSocialLinks(sources) {
    const arr = Array.isArray(sources) ? sources : [];
    const out = [];
    arr.forEach((raw) => {
      const u = String(raw || '').trim().replace(/[),.]+$/, '');
      if (/^https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/[A-Za-z0-9_]{1,20}\/status\/\d+/i.test(u)) out.push(u);
      else if (/^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me)\/[A-Za-z][A-Za-z0-9_]{3,31}\/\d+/i.test(u)) out.push(u);
    });
    return [...new Set(out)].slice(0, 10);
  }
  function mahsaPostEndpoint(url) {
    let m = url.match(/(?:x\.com|twitter\.com)\/[A-Za-z0-9_]+\/status\/(\d+)/i);
    if (m) return `${MAHSA_POST_BASE}tweets/v1/${m[1]}.json`;
    m = url.match(/(?:t\.me|telegram\.me)\/([A-Za-z][A-Za-z0-9_]{3,31})\/(\d+)/i);
    if (m) return `${MAHSA_POST_BASE}telegram/v1/${m[1].toLowerCase()}/${m[2]}.json`;
    return '';
  }
  function mahsaPostMedia(post) {
    const out = [];
    (Array.isArray(post.media) ? post.media : []).forEach((m) => {
      if (!m) return;
      const file = m.type === 'photo' ? (m.file || m.preview) : (m.poster || m.preview || m.file);
      if (file && /^media\/[A-Za-z0-9_.-]+$/.test(String(file))) out.push({ file: String(file), type: m.type || 'photo' });
    });
    return out.slice(0, 2);
  }
  async function fetchMahsaPost(url) {
    const cached = state.mahsaSocialCache.get(url);
    if (cached) return cached;
    const endpoint = mahsaPostEndpoint(url);
    if (!endpoint) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    try {
      const res = await fetch(endpoint, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const post = await res.json();
      if (!post || typeof post !== 'object') throw new Error('Bad post');
      state.mahsaSocialCache.set(url, post);
      return post;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  function mountMahsaSocial(body, urls) {
    const links = mahsaSocialLinks(urls);
    if (!links.length) return;
    const section = el('section', 'mahsa-social');
    const head = el('div', 'mahsa-social__head');
    const stateText = el('span', 'mahsa-social__state', `Fetching ${links.length} cached post${links.length === 1 ? '' : 's'}…`);
    head.append(el('h3', '', 'Social media fetch · in-app'), stateText);
    const list = el('div', 'mahsa-social__list');
    section.append(head, list);
    body.appendChild(section);
    stateText.textContent = `Loading ${links.length} linked post${links.length === 1 ? '' : 's'}…`;
    let done = 0;
    links.forEach((url) => {
      fetchMahsaPost(url).then((post) => {
        done += 1;
        const card = el('article', 'mahsa-post');
        if (!post) {
          const isX = /x\.com|twitter\.com/i.test(url);
          card.append(el('span', `mahsa-post__platform${isX ? '' : ' mahsa-post__platform--tg'}`, isX ? 'X' : 'TELEGRAM'));
          card.append(el('p', 'mahsa-post__fallback', 'This linked post is not in Iran Alert’s public cache yet. Source:'));
          const src = linkEl('mahsa-post__url', url);
          src.target = '_blank';
          src.rel = 'noopener noreferrer';
          src.textContent = url;
          card.append(src);
          list.appendChild(card);
          if (done === links.length) stateText.textContent = `Checked ${links.length} post${links.length === 1 ? '' : 's'} · fetched inside Odin`;
          return;
        }
        const isX = post.platform !== 'telegram';
        const top = el('div', 'mahsa-post__top');
        top.append(el('span', `mahsa-post__platform${isX ? '' : ' mahsa-post__platform--tg'}`, isX ? 'X' : 'TELEGRAM'));
        const author = post.author || {};
        if (author.name) top.append(el('span', 'mahsa-post__author', String(author.name)));
        if (author.handle) top.append(el('span', 'mahsa-post__handle', `@${author.handle}`));
        if (post.created_at) top.append(el('span', 'mahsa-post__time', fmtEtShort(post.created_at)));
        card.appendChild(top);
        card.appendChild(el('p', 'mahsa-post__text', String(post.text || '').trim() || 'No text in this post.'));
        const media = mahsaPostMedia(post);
        if (media.length) {
          const grid = el('div', 'mahsa-post__media');
          media.forEach((mm) => {
            const img = document.createElement('img');
            img.loading = 'lazy';
            img.referrerPolicy = 'no-referrer';
            img.alt = '';
            img.src = `${MAHSA_POST_BASE}${mm.file}`;
            img.addEventListener('error', () => img.remove());
            grid.appendChild(img);
          });
          card.appendChild(grid);
        }
        if (post.quoted && post.quoted.text) {
          card.appendChild(el('p', 'mahsa-post__fallback', `Quoted @${(post.quoted.author && post.quoted.author.handle) || 'post'}: ${String(post.quoted.text).slice(0, 280)}`));
        }
        list.appendChild(card);
        if (done === links.length) stateText.textContent = `Fetched ${links.length} post${links.length === 1 ? '' : 's'} · shown in Odin`;
      });
    });
  }

  function mahsaCleanText(v) {
    return String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function mahsaCleanInline(v, max = 0) {
    let out = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    if (max && out.length > max) out = out.slice(0, max);
    return out;
  }
  function mahsaFirstLine(text) {
    const line = mahsaCleanText(text).split('\n').map((x) => x.trim()).find(Boolean) || '';
    return line.length > 110 ? `${line.slice(0, 107)}…` : line;
  }
  function mahsaIsGenericTitle(name, label) {
    const n = String(name || '').trim().toLowerCase();
    if (!n) return true;
    const l = String(label || '').trim().toLowerCase();
    return n === l || n === 'field report' || n === 'citizen report' || n === 'report'
      || n === 'گزارش میدانی' || n === 'گزارش شهروندی';
  }
  function mahsaTitleFor(name, label, desc) {
    if (mahsaIsGenericTitle(name, label)) {
      const first = mahsaFirstLine(desc);
      if (first) return first;
    }
    return name || label;
  }
  function mahsaBase64(str) {
    try { return btoa(unescape(encodeURIComponent(str))); } catch { return btoa(str); }
  }
  function mahsaPublicId(layerId, sourceId) {
    if (layerId == null || sourceId == null) return '';
    return mahsaBase64(`${layerId}:${String(sourceId).slice(0, 12)}`);
  }
  function mahsaParseInfo(info) {
    if (!info) return {};
    if (typeof info === 'object') return info;
    try { const out = JSON.parse(info); return out && typeof out === 'object' ? out : {}; } catch { return {}; }
  }
  function mahsaUrlsOf(v) {
    if (!v) return [];
    const text = Array.isArray(v) ? v.join(' ') : String(v);
    const out = [];
    const re = /https?:\/\/[^\s,"'\]]+/g;
    let m;
    while ((m = re.exec(text))) out.push(m[0].replace(/[),.]+$/, ''));
    return [...new Set(out)];
  }
  function mahsaParseDate(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') {
      if (!Number.isFinite(v) || v <= 0) return null;
      return v > 1e12 ? Math.round(v / 1000) : Math.round(v);
    }
    const text = String(v).trim();
    if (!text) return null;
    if (/^\d+(?:\.\d+)?$/.test(text)) return mahsaParseDate(Number(text));
    const hit = text.match(/\d{9,13}/);
    if (hit) return mahsaParseDate(Number(hit[0]));
    const ms = Date.parse(text);
    return Number.isFinite(ms) ? Math.round(ms / 1000) : null;
  }
  function mahsaIsSocialUrl(u) {
    return /^https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/[A-Za-z0-9_]{1,20}\/status\/\d+/i.test(u)
      || /^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me)\/[A-Za-z][A-Za-z0-9_]{3,31}\/\d+/i.test(u);
  }
  function mahsaInfoLinks(info) {
    const urls = [...new Set([
      ...mahsaUrlsOf(info && info.sources),
      ...mahsaUrlsOf(info && info.geolocates),
      ...mahsaUrlsOf(info && info.notamSource),
      ...mahsaUrlsOf(info && info.source),
    ])];
    return {
      social: urls.filter(mahsaIsSocialUrl).slice(0, 8),
      sources: urls.filter((u) => !mahsaIsSocialUrl(u)).slice(0, 12),
    };
  }
  function mahsaDetailMedia(det) {
    const arr = Array.isArray(det && det.media) ? det.media : [];
    const out = [];
    arr.forEach((m) => {
      if (!m || typeof m !== 'object') return;
      const url = typeof m.url === 'string' ? m.url : '';
      if (!/^https:\/\//i.test(url)) return;
      let poster = typeof m.poster === 'string' ? m.poster : (typeof m.preview === 'string' ? m.preview : '');
      if (!/^https?:\/\//i.test(poster)) poster = '';
      out.push({ url, type: m.type === 'video' ? 'video' : 'image', poster });
    });
    return out.slice(0, 12);
  }
  function mahsaGeometryCenter(geometry) {
    if (!geometry) return null;
    const text = typeof geometry === 'string' ? geometry : JSON.stringify(geometry);
    const nums = (text.match(/-?\d+(?:\.\d+)?/g) || []).map(Number).filter(Number.isFinite);
    if (nums.length < 2) return null;
    if (/^\s*(?:MULTI)?POINT/i.test(text)) {
      for (let i = 0; i + 1 < nums.length; i += 1) {
        const lng = nums[i], lat = nums[i + 1];
        if (Math.abs(lng) <= 180 && Math.abs(lat) <= 90) return { lng, lat };
      }
      return null;
    }
    let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity, pairs = 0;
    for (let i = 0; i + 1 < nums.length; i += 2) {
      const lng = nums[i], lat = nums[i + 1];
      if (!(Math.abs(lng) <= 180 && Math.abs(lat) <= 90)) continue;
      minLng = Math.min(minLng, lng); maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
      pairs += 1;
    }
    if (!pairs) return null;
    return { lng: (minLng + maxLng) / 2, lat: (minLat + maxLat) / 2 };
  }
  function mahsaIsExpired(item, now = Date.now()) {
    const t = mahsaParseDate(item && item.expirationDate);
    return !!(t && t * 1000 < now - 6 * 3600 * 1000);
  }
  function mahsaFeatureFromApi(item, fallbackKey = '') {
    if (!item || typeof item !== 'object') return null;
    const layerId = Number(item.layerId);
    const key = MAHSA_KEY_BY_LAYER_ID[layerId] || fallbackKey || '';
    if (!key) return null;
    if (mahsaIsExpired(item)) return null;
    let coords = item.coordinates && typeof item.coordinates === 'object' ? item.coordinates : null;
    if (!coords || !Number.isFinite(Number(coords.lat)) || !Number.isFinite(Number(coords.lng))) {
      coords = mahsaGeometryCenter(item.geometry);
    }
    if (!coords) return null;
    const lat = Number(coords.lat), lon = Number(coords.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const info = mahsaParseInfo(item.info);
    const label = mahsaLabel(key);
    let nameEn = mahsaCleanInline(info['name:en'] || info['unofficial_name:en'], 140);
    const nameFa = mahsaCleanInline(info['name:fa'] || info['unofficial_name:fa'], 140);
    const desc = mahsaCleanText(info['description:en'] || '').slice(0, 900);
    const descFa = mahsaCleanText(info.description || '').slice(0, 900);
    const city = mahsaCleanInline(info['city:en'] || info.city, 80);
    const province = mahsaCleanInline(info['province:en'] || info.province, 80);
    if (!nameEn && nameFa) nameEn = nameFa;
    if (!nameEn) nameEn = `${label}${city || province ? ` · ${city || province}` : ''}`;
    const links = mahsaInfoLinks(info);
    const t = mahsaParseDate(info.date) || mahsaParseDate(item.createdAt) || mahsaParseDate(item.updatedAt);
    const out = {
      l: key,
      lat: Math.round(lat * 1e5) / 1e5,
      lon: Math.round(lon * 1e5) / 1e5,
      n: nameEn,
      live: true,
    };
    if (nameFa && nameFa !== nameEn) out.nf = nameFa;
    if (desc) out.d = desc;
    else if (descFa && !/[\u0600-\u06FF]/.test(descFa)) out.d = descFa;
    if (descFa && /[\u0600-\u06FF]/.test(descFa) && descFa !== desc) out.df = descFa;
    if (city) out.c = city;
    if (province) out.pv = province;
    if (t) out.t = t;
    if (links.social.length) out.sm = links.social.slice(0, 6);
    if (links.sources.length) out.ns = Math.min(links.sources.length, 9);
    const verification = mahsaCleanInline(item.verificationTag, 24);
    if (verification && verification !== 'null') out.v = verification;
    const publicId = item.publicId || mahsaPublicId(layerId, item.sourceId);
    if (publicId) out.u = String(publicId);
    out._rev = `${Date.now()}`;
    return out;
  }
  function ensureMahsaIndex() {
    const m = state.mahsa;
    const data = m.data;
    if (!data || !Array.isArray(data.features)) return m.byU;
    if (m.indexFor === data) return m.byU;
    const map = new Map();
    data.features.forEach((f, idx) => {
      if (f && f.u) map.set(String(f.u), idx);
    });
    m.byU = map;
    m.indexFor = data;
    return map;
  }
  function mergeMahsaFeatures(list) {
    const data = state.mahsa.data;
    if (!data || !Array.isArray(data.features) || !Array.isArray(list) || !list.length) return 0;
    const byU = ensureMahsaIndex();
    let changed = 0;
    list.forEach((incoming) => {
      if (!incoming || !Number.isFinite(incoming.lat) || !Number.isFinite(incoming.lon)) return;
      const u = incoming.u ? String(incoming.u) : '';
      if (u && byU.has(u)) {
        const idx = byU.get(u);
        const prev = data.features[idx];
        if (!prev) return;
        const before = `${prev.n}|${prev.d}|${prev.v}|${prev.t}|${prev.sm ? prev.sm.length : 0}`;
        const merged = { ...prev, ...incoming };
        merged.l = prev.l || incoming.l;
        if ((!incoming.n || mahsaIsGenericTitle(incoming.n, mahsaLabel(merged.l))) && prev.n) merged.n = prev.n;
        if (prev.d && (!incoming.d || incoming.d.length < prev.d.length)) merged.d = prev.d;
        if (prev.df && (!incoming.df || incoming.df.length < prev.df.length)) merged.df = prev.df;
        if (prev.sm && (!incoming.sm || !incoming.sm.length)) merged.sm = prev.sm;
        data.features[idx] = merged;
        const after = `${merged.n}|${merged.d}|${merged.v}|${merged.t}|${merged.sm ? merged.sm.length : 0}`;
        if (before !== after) changed += 1;
      } else {
        const idx = data.features.push(incoming) - 1;
        if (u) byU.set(u, idx);
        changed += 1;
      }
    });
    if (changed) {
      state.mahsa.featuresRevision = (state.mahsa.featuresRevision || 0) + 1;
      state.mahsa.byU = byU;
    }
    return changed;
  }
  function refreshIranAfterSync(changed = 0) {
    if (!changed) return;
    const m = state.mahsa;
    if (!m.loaded) return;
    if (state.layers.iran) drawOverlays();
    else updateLayerCounts();
    if (state.activeTab === 'iran' && state.iranTab.inited) {
      renderIranLayerList();
      drawIranTabMap({ keepShown: true });
      renderIranMeta();
    }
  }
  async function fetchMahsaDetail(publicId) {
    const key = String(publicId || '');
    const m = state.mahsa;
    if (!key) throw new Error('Missing Iran Alert id');
    if (m.rawDetails.has(key)) return m.rawDetails.get(key);
    if (m.detailPromises.has(key)) return m.detailPromises.get(key);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const promise = fetch(`${MAHSA_DETAIL_URL}${encodeURIComponent(key)}`, { signal: ctrl.signal, headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); })
      .then((det) => { if (!det || typeof det !== 'object') throw new Error('Bad detail'); m.rawDetails.set(key, det); return det; })
      .finally(() => { clearTimeout(timer); m.detailPromises.delete(key); });
    m.detailPromises.set(key, promise);
    return promise;
  }
  function mahsaRecFromDetail(det, item = null, fallback = null) {
    const f = fallback || {};
    const info = mahsaParseInfo(det && det.info);
    const layerId = Number((det && det.layerId) != null ? det.layerId : (item && item.layerId));
    const key = (Number.isFinite(layerId) && MAHSA_KEY_BY_LAYER_ID[layerId]) || f.l || '';
    const label = key ? mahsaLabel(key) : mahsaLabelById(layerId);
    const group = key ? mahsaGroup(key) : mahsaGroupById(layerId);
    const links = mahsaInfoLinks(info);
    const sm = links.social.length ? links.social : mahsaSocialLinks(f.sm || []);
    const media = mahsaDetailMedia(det);
    const coords = (det && det.coordinates) || {};
    const lat = Number.isFinite(Number(coords.lat)) ? Number(coords.lat) : (Number.isFinite(f.lat) ? f.lat : null);
    const lon = Number.isFinite(Number(coords.lng)) ? Number(coords.lng) : (Number.isFinite(f.lon) ? f.lon : null);
    const descEn = mahsaCleanText(info['description:en'] || '');
    const descFa = mahsaCleanText(info.description || '');
    let desc = descEn || f.d || '';
    if (!desc && descFa && !/[\u0600-\u06FF]/.test(descFa)) desc = descFa;
    const rawName = mahsaCleanInline((info['name:en'] || info['unofficial_name:en']) || f.n || (item && item.nameEn) || '', 140);
    const nameFa = mahsaCleanInline((info['name:fa'] || info['unofficial_name:fa']) || f.nf || '', 140);
    const title = mahsaTitleFor(rawName, label, desc || descFa);
    const city = mahsaCleanInline((info['city:en'] || info.city) || f.c || (item && item.cityEn) || '', 80);
    const province = mahsaCleanInline((info['province:en'] || info.province) || f.pv || (item && item.provinceEn) || '', 80);
    const date = mahsaParseDate(info.date) || mahsaParseDate(det && det.createdAt) || f.t || null;
    const updatedAt = mahsaParseDate(det && det.updatedAt);
    const verification = (det && det.verificationTag) || f.v || '';
    return {
      group, layerLabel: label, badge: `${label.toUpperCase()} · IRAN ALERT${det ? ' · LIVE' : ''}`,
      name: title, rawName, nameFa, desc,
      descFa: descFa && /[\u0600-\u06FF]/.test(descFa) && descFa !== desc ? descFa : '',
      city, province, date, lat, lon, verification, sm, sources: links.sources, media,
      publicId: (det && det.publicId) || f.u || (item && item.publicId) || '',
      updatedAt, reportSource: (det && det.reportSource) || '',
      isDanger: !!(det && det.isDanger), dangerRadius: det && det.dangerRadiusMeters,
    };
  }
  function mahsaRecFromFeature(f, det = null) {
    if (det) return mahsaRecFromDetail(det, null, f);
    const group = mahsaGroup(f.l);
    const label = mahsaLabel(f.l);
    const desc = f.d || (f.df && !/[\u0600-\u06FF]/.test(f.df) ? f.df : '') || '';
    const descFa = f.df && /[\u0600-\u06FF]/.test(f.df) ? f.df : '';
    return {
      group, layerLabel: label, badge: `${label.toUpperCase()} · IRAN ALERT`,
      name: mahsaTitleFor(f.n, label, desc), rawName: f.n || '',
      nameFa: f.nf || '', desc, descFa,
      city: f.c || '', province: f.pv || '', date: f.t || null, lat: f.lat, lon: f.lon,
      verification: f.v || '', sm: mahsaSocialLinks(f.sm || []), sources: [], media: [],
      publicId: f.u || '', updatedAt: null, reportSource: '', isDanger: false, dangerRadius: null,
    };
  }
  function mountMahsaMedia(body, media) {
    if (!Array.isArray(media) || !media.length) return;
    const section = el('section', 'mahsa-media');
    section.appendChild(el('h3', '', `Media · ${media.length}`));
    const grid = el('div', 'mahsa-media__grid');
    media.forEach((m) => {
      if (!m || !m.url) return;
      if (m.type === 'video') {
        const video = document.createElement('video');
        video.className = 'mahsa-media__item';
        video.controls = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.referrerPolicy = 'no-referrer';
        if (m.poster) video.poster = m.poster;
        video.src = m.url;
        grid.appendChild(video);
      } else {
        const img = document.createElement('img');
        img.className = 'mahsa-media__item';
        img.loading = 'lazy';
        img.alt = 'Iran Alert report media';
        img.referrerPolicy = 'no-referrer';
        img.src = m.url;
        img.addEventListener('error', () => img.remove());
        grid.appendChild(img);
      }
    });
    if (!grid.childElementCount) return;
    section.appendChild(grid);
    body.appendChild(section);
  }
  function mountMahsaSources(body, sources) {
    if (!Array.isArray(sources) || !sources.length) return;
    const section = el('section', 'mahsa-sources');
    section.appendChild(el('h3', '', `Source links · ${sources.length}`));
    section.appendChild(el('p', 'mahsa-sources__note', 'Links published with this Iran Alert report. They open only if you choose to view the original page.'));
    const list = el('div', 'mahsa-source-list');
    sources.forEach((url, idx) => {
      const a = linkEl('mahsa-source', url);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      const host = hostOf(url) || 'source';
      a.append(
        el('span', 'mahsa-source__label', `Source ${idx + 1} · ${host} ↗`),
        el('span', 'mahsa-source__url', String(url).replace(/^https?:\/\//, '').slice(0, 140)),
      );
      list.appendChild(a);
    });
    section.appendChild(list);
    body.appendChild(section);
  }
  function buildMahsaDetail(rec, opts = {}) {
    const group = rec.group || 'alert';
    const tone = MAHSA_TONE[group] || 'red';
    const rawMs = toMs(rec.date);
    const dateMs = Number.isFinite(rawMs) && typeof rec.date === 'number' && rec.date > 0 && rec.date < 1e11 ? rec.date * 1000 : rawMs;
    const date = Number.isFinite(dateMs) ? fmtEtShort(dateMs) : '';
    const place = [rec.city, rec.province].filter(Boolean).join(', ');
    const facts = [
      ['Layer', rec.layerLabel || 'Iran Alert'],
      ['Datetime (Eastern)', date || '—'],
      ['Place', place || '—'],
    ];
    if (rec.lat != null && rec.lon != null) facts.push(['Coordinates', `${Math.abs(rec.lat).toFixed(4)}°${rec.lat >= 0 ? 'N' : 'S'}, ${Math.abs(rec.lon).toFixed(4)}°${rec.lon >= 0 ? 'E' : 'W'}`]);
    if (rec.verification) facts.push(['Verification', rec.verification === 'verified' ? 'Verified by Iran Alert' : String(rec.verification)]);
    if (rec.updatedAt) {
      const updatedMs = rec.updatedAt > 1e11 ? rec.updatedAt : rec.updatedAt * 1000;
      facts.push(['Updated (Eastern)', fmtEtShort(updatedMs)]);
    }
    if (rec.reportSource) facts.push(['Report source', String(rec.reportSource)]);
    if (rec.isDanger && rec.dangerRadius) facts.push(['Danger radius', `${fmtNumber(Math.round(rec.dangerRadius))} m`]);
    if (rec.media && rec.media.length) facts.push(['Media', `${rec.media.length} attached`]);
    if (rec.sources && rec.sources.length) facts.push(['Source links', `${rec.sources.length} link${rec.sources.length === 1 ? '' : 's'}`]);
    if (rec.sm && rec.sm.length) facts.push(['Social posts', `${rec.sm.length} linked · fetched inside Odin below`]);
    if (rec.nameFa && rec.nameFa !== rec.name) facts.push(['Farsi name', rec.nameFa]);
    return {
      badge: rec.badge || `${(rec.layerLabel || 'Iran Alert').toUpperCase()} · CC BY 4.0`,
      tone, accent: MAHSA_ACCENT[group] || '#ff5f7a',
      title: rec.name || rec.layerLabel || 'Iran Alert',
      meta: `${rec.layerLabel || 'Iran Alert'}${place ? ` · ${place}` : ''}${date ? ` · ${date}` : ''}${opts.loading ? ' · loading full detail…' : ''}`,
      desc: rec.desc || '',
      facts,
      publicId: rec.publicId || '',
      note: 'Data: Iran Alert open data, CC BY 4.0. Field and citizen reports are user submissions; Odin shows them as published and has not independently verified them.',
      mount: (body) => {
        if (opts.loading) body.appendChild(el('p', 'mahsa-detail-loading', 'Fetching the full report, media and source links from Iran Alert…'));
        if (rec.descFa) {
          const fa = el('p', 'mahsa-desc-fa', rec.descFa);
          fa.dir = 'rtl';
          fa.lang = 'fa';
          body.appendChild(fa);
        }
        if (rec.media && rec.media.length) mountMahsaMedia(body, rec.media);
        mountMahsaSocial(body, rec.sm || []);
        if (rec.sources && rec.sources.length) mountMahsaSources(body, rec.sources);
      },
    };
  }
  function detailMahsaStatic(f, opts = {}) {
    return buildMahsaDetail(mahsaRecFromFeature(f, opts.detail || null), opts);
  }
  function mahsaFeatureById(id) {
    const data = state.mahsa.data;
    const idx = Number(id);
    return data && Array.isArray(data.features) ? data.features[idx] || null : null;
  }
  async function openMahsaFeature(idx) {
    const f = mahsaFeatureById(idx);
    if (!f) return;
    const m = state.mahsa;
    const u = f.u || '';
    if (!u) { openReader(detailMahsaStatic(f)); return; }
    if (m.rawDetails.has(u)) {
      const rec = mahsaRecFromFeature(f, m.rawDetails.get(u));
      const detail = buildMahsaDetail(rec);
      m.detailCache.set(u, detail);
      openReader(detail);
      return;
    }
    const fallback = detailMahsaStatic(f, { loading: true });
    openReader(fallback);
    try {
      const det = await fetchMahsaDetail(u);
      const rec = mahsaRecFromFeature(f, det);
      const detail = buildMahsaDetail(rec);
      m.detailCache.set(u, detail);
      const fast = mahsaFeatureFromApi(det, f.l);
      if (fast) {
        fast.n = f.n || fast.n;
        if (f.d && f.d.length >= fast.d.length) fast.d = f.d;
        mergeMahsaFeatures([fast]);
      }
      if (state.readerDetail && state.readerDetail.publicId === u) openReader(detail, { keepFocus: true });
    } catch (err) {
      console.warn('Odin: Iran Alert full detail unavailable', err);
      toast('Full report unavailable — showing the bundled summary');
    }
  }
  async function hydrateMahsaLiveItems(items, cap = 8) {
    const m = state.mahsa;
    const data = m.data;
    if (!data || !Array.isArray(data.features) || !Array.isArray(items)) return 0;
    const byU = ensureMahsaIndex();
    const todo = items.filter((it) => {
      if (!it || !it.publicId) return false;
      const key = MAHSA_KEY_BY_LAYER_ID[Number(it.layerId)];
      if (!key) return false;
      const u = String(it.publicId);
      if (byU.has(u) || m.hydrating.has(u) || m.rawDetails.has(u)) return false;
      return true;
    }).slice(0, cap);
    if (!todo.length) return 0;
    todo.forEach((it) => m.hydrating.add(String(it.publicId)));
    const fetched = [];
    await Promise.all(todo.map(async (it) => {
      try {
        const det = await fetchMahsaDetail(it.publicId);
        const f = mahsaFeatureFromApi(det, MAHSA_KEY_BY_LAYER_ID[Number(it.layerId)] || '');
        if (f) fetched.push(f);
      } catch { /* skip this live item */ } finally {
        m.hydrating.delete(String(it.publicId));
      }
    }));
    if (!fetched.length) return 0;
    const changed = mergeMahsaFeatures(fetched);
    refreshIranAfterSync(changed);
    return changed;
  }
  function maybeHydrateFromFeed(max = 30) {
    const m = state.mahsa;
    if (!m.loaded || !Array.isArray(m.live) || !m.live.length) return;
    hydrateMahsaLiveItems(m.live, max).catch(() => {});
  }
  async function syncMahsaHotLayers(force = false) {
    const m = state.mahsa;
    if (!m.loaded || m.syncLoading) return;
    if (!force && Date.now() - (m.syncAt || 0) < 600000) return;
    m.syncLoading = true;
    try {
      const specs = [
        ['FieldReport', 100, 0],
        ['citizenReport', 30, 0],
        ['newTargets', 30, 0],
        ['protestPoint', 30, 0],
        ['regimeGathering', 30, 0],
        ['Checkpoint', 30, 0],
      ];
      const batches = await Promise.all(specs.map(async ([key, limit, offset]) => {
        const id = MAHSA_LAYER_ID_BY_KEY[key];
        if (!id) return [];
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 15000);
        try {
          const res = await fetch(`${MAHSA_API_BASE}/features?layerId=${id}&limit=${limit}&offset=${offset}`, { signal: ctrl.signal, headers: { Accept: 'application/json' }, cache: 'no-store' });
          if (!res.ok) return [];
          const raw = await res.json();
          return (Array.isArray(raw && raw.data) ? raw.data : []).map((it) => mahsaFeatureFromApi(it, key)).filter(Boolean);
        } catch { return []; } finally { clearTimeout(timer); }
      }));
      const changed = mergeMahsaFeatures(batches.flat());
      m.syncAt = Date.now();
      m.syncLoading = false;
      refreshIranAfterSync(changed);
      if (state.activeTab === 'iran' && state.iranTab.inited) renderIranMeta();
    } catch {
      m.syncLoading = false;
    }
  }
  async function fetchMahsaFeed(limit = 50, before = '') {
    const params = new URLSearchParams({ limit: String(limit) });
    if (before) params.set('before', before);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 13000);
    try {
      const res = await fetch(`${MAHSA_API_BASE}/features/feed?${params}`, { signal: ctrl.signal, headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = await res.json();
      return {
        items: Array.isArray(raw && raw.data) ? raw.data : [],
        hasMore: !!(raw && raw.hasMore),
        nextCursor: (raw && raw.nextCursor) || null,
      };
    } finally {
      clearTimeout(timer);
    }
  }
  function mahsaLiveId(item) {
    return item ? String(item.publicId || `id-${item.id}`) : '';
  }
  function mahsaLiveSig(item) {
    return `${item && item.kind || ''}:${item && (item.updatedAt || item.createdAt) || ''}`;
  }
  async function ensureMahsaLive(force = false) {
    const m = state.mahsa;
    if (m.liveLoading) return;
    if (!force && m.live && Date.now() - m.liveUpdated < 25000) return;
    const first = !m.live;
    m.liveLoading = true;
    if (!m.live) renderMahsaLive();
    try {
      const page = await fetchMahsaFeed(50);
      const prev = Array.isArray(m.live) ? m.live : [];
      if (first) {
        page.items.forEach((it) => m.liveSeen.set(mahsaLiveId(it), mahsaLiveSig(it)));
        m.live = page.items;
        m.liveHasMore = page.hasMore;
        m.liveCursor = page.nextCursor;
        m.liveNewUntil = new Map();
      } else {
        const now = Date.now();
        const fresh = [];
        page.items.forEach((it) => {
          const id = mahsaLiveId(it);
          const sig = mahsaLiveSig(it);
          if (m.liveSeen.get(id) === sig) return;
          m.liveSeen.set(id, sig);
          m.liveNewUntil.set(id, now + 180000);
          fresh.push(it);
        });
        const merged = new Map();
        [...fresh, ...prev].forEach((it) => {
          const id = mahsaLiveId(it);
          if (!merged.has(id)) merged.set(id, it);
        });
        m.live = [...merged.values()].slice(0, 500);
        if (!m.liveCursor) {
          m.liveCursor = page.nextCursor;
          m.liveHasMore = page.hasMore;
        }
        for (const [id, until] of [...m.liveNewUntil.entries()]) {
          if (until < now) m.liveNewUntil.delete(id);
        }
        if (fresh.length) {
          toast(`Iran Alert: ${fresh.length} new live ${fresh.length === 1 ? 'item' : 'items'}`);
          maybeHydrateFromFeed(10);
        }
      }
      m.liveUpdated = Date.now();
      m.liveError = null;
      m.liveLoading = false;
      renderMahsaLive();
      if (first) maybeHydrateFromFeed(30);
    } catch (err) {
      m.liveError = String(err.message || err);
      m.liveLoading = false;
      renderMahsaLive();
    }
  }
  async function loadMoreMahsaLive() {
    const m = state.mahsa;
    if (m.liveMoreLoading || !m.liveHasMore || !m.liveCursor) return;
    m.liveMoreLoading = true;
    renderIranLive();
    try {
      const page = await fetchMahsaFeed(50, m.liveCursor);
      const prev = Array.isArray(m.live) ? m.live : [];
      const seen = new Set(prev.map(mahsaLiveId));
      const add = page.items.filter((it) => !seen.has(mahsaLiveId(it)));
      add.forEach((it) => m.liveSeen.set(mahsaLiveId(it), mahsaLiveSig(it)));
      m.live = [...prev, ...add].slice(0, 500);
      m.liveHasMore = page.hasMore;
      m.liveCursor = page.nextCursor;
      m.liveMoreLoading = false;
      m.liveUpdated = Date.now();
      renderMahsaLive();
      if (state.activeTab === 'iran' && state.iranTab.inited) renderIranMeta();
      if (add.length) hydrateMahsaLiveItems(add, 25).catch(() => {});
    } catch (err) {
      m.liveMoreLoading = false;
      m.liveError = String(err.message || err);
      renderMahsaLive();
      toast('Could not load older Iran Alert items');
    }
  }

  function renderMahsaLive() {
    renderIranLive();
    const list = $('mahsa-live-list');
    if (!list) return;
    const stateEl = $('mahsa-live-state');
    const meta = $('mahsa-live-meta');
    const m = state.mahsa;
    if (m.liveLoading && !m.live) {
      if (stateEl) { stateEl.className = 'badge badge--muted'; stateEl.textContent = 'SYNC'; }
      if (meta) meta.textContent = 'Connecting to Iran Alert’s public live feed…';
      return;
    }
    if (m.liveError && !m.live) {
      if (stateEl) { stateEl.className = 'badge badge--red'; stateEl.textContent = 'OFFLINE'; }
      if (meta) meta.textContent = 'Iran Alert live feed is unreachable right now. The map places layer still works when loaded.';
      list.textContent = '';
      list.appendChild(el('li', 'empty-state', 'Live feed unavailable — you can still open the Iran Alert map layer.'));
      return;
    }
    const items = Array.isArray(m.live) ? m.live : [];
    if (stateEl) {
      stateEl.className = `badge ${m.liveError ? 'badge--gold' : 'badge--green'}`;
      stateEl.textContent = m.liveError ? 'STALE' : 'LIVE';
    }
    if (meta) {
      meta.textContent = `From Iran Alert's public API · refreshed ${timeAgo(m.liveUpdated)} · ${items.length} loaded${m.liveHasMore ? ' of newest' : ''} · click any item to read it and its linked posts inside Odin.`;
    }
    list.textContent = '';
    if (!items.length) {
      list.appendChild(el('li', 'empty-state', 'No recent Iran Alert items right now.'));
      return;
    }
    items.slice(0, 16).forEach((item, idx) => {
      const group = m.liveNewUntil && m.liveNewUntil.get(mahsaLiveId(item)) > Date.now() ? 'alert' : mahsaGroupById(item.layerId);
      const label = mahsaLabelById(item.layerId);
      const li = el('li');
      const btn = el('button', 'event-row');
      btn.type = 'button';
      btn.dataset.mahsaLive = String(idx);
      const pill = el('span', `event-pill mahsa-pill--${group}`, MAHSA_SHORT[group] || 'ALERT');
      const body = el('span', 'event-body');
      const place = [item.cityEn, item.provinceEn].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(', ');
      const title = `${label}${item.cityEn ? ` · ${item.cityEn}` : ''}`;
      body.append(el('span', 'event-title', title), el('span', 'event-sub', `${timeAgo(item.createdAt)}${place ? ` · ${place}` : ''} · ${item.kind || 'live'}`));
      btn.append(pill, body);
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  async function openMahsaLiveItem(item) {
    if (!item || !item.publicId) return;
    const m = state.mahsa;
    const key = item.publicId;
    if (m.detailCache.has(key)) { openReader(m.detailCache.get(key)); return; }
    toast('Fetching Iran Alert item…');
    try {
      const det = await fetchMahsaDetail(key);
      let f = null;
      const keyName = MAHSA_KEY_BY_LAYER_ID[Number(item.layerId)] || '';
      if (keyName) {
        f = mahsaFeatureFromApi(det, keyName);
        if (f) {
          const changed = mergeMahsaFeatures([f]);
          refreshIranAfterSync(changed);
        }
      }
      const rec = mahsaRecFromDetail(det, item, f);
      const detail = buildMahsaDetail(rec);
      m.detailCache.set(key, detail);
      openReader(detail);
    } catch (err) {
      console.warn('Odin: Iran Alert live item failed', err);
      toast('Could not load that Iran Alert item');
    }
  }

  /* ── Iran Alert tab: full map, layer chooser, results and live feed ── */
  let iranSearchTimer = 0;
  const IRAN_COLORS = { alert: '#ffc857', strike: '#ff5f7a', civic: '#ff67c8', notice: '#ffb454', site: '#5cecff' };
  const IRAN_DEFAULT_VIEW = { x: 444, y: 96, w: 47, h: 40 };
  const IRAN_PX_R = { site: 2.1, notice: 2.5, civic: 2.7, alert: 3.0, strike: 3.4 };
  const IRAN_RESULTS_CHUNK = 120;

  function iranLayerList() {
    const meta = state.mahsa.data && state.mahsa.data.meta;
    return meta && Array.isArray(meta.layers) ? meta.layers : [];
  }
  function ensureIranKeys() {
    if (!state.iranTab.keys) state.iranTab.keys = new Set(iranLayerList().map((l) => l.key));
    return state.iranTab.keys;
  }
  function clampIranView(v) {
    const w = clamp(v.w, 9, 82);
    const h = w * (IRAN_DEFAULT_VIEW.h / IRAN_DEFAULT_VIEW.w);
    const cx = clamp(v.x + v.w / 2, 447, 488);
    const cy = clamp(v.y + v.h / 2, 101, 131);
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }
  function rescaleIranTabMap() {
    const svg = $('iran-svg');
    if (!svg || !svg.isConnected) return;
    const ppu = svgScreenScale(svg);
    if (!Number.isFinite(ppu) || ppu <= 0.001) return;
    svg.querySelectorAll('[data-px]').forEach((node) => {
      const px = Number(node.dataset.px);
      if (!Number.isFinite(px)) return;
      if (node.tagName.toLowerCase() === 'circle') node.setAttribute('r', Math.max(0.012, px / ppu).toFixed(4));
      else node.setAttribute('font-size', Math.max(0.12, px / ppu).toFixed(4));
    });
  }
  function setIranTabView(nv) {
    const svg = $('iran-svg');
    if (!svg) return;
    state.iranTab.view = clampIranView(nv);
    svg.setAttribute('viewBox', fmtViewBox(state.iranTab.view));
    rescaleIranTabMap();
  }
  function zoomIranTab(factor, cx, cy) {
    const v = state.iranTab.view;
    const nw = clamp(v.w * factor, 9, 82);
    const f = nw / v.w;
    const nh = v.h * f;
    const ax = cx == null ? v.x + v.w / 2 : cx;
    const ay = cy == null ? v.y + v.h / 2 : cy;
    setIranTabView({ x: ax - (ax - v.x) * f, y: ay - (ay - v.y) * f, w: nw, h: nh });
  }
  function iranSearchBlob(f) {
    return `${f.n || ''} ${f.nf || ''} ${f.d || ''} ${f.df || ''} ${f.c || ''} ${f.pv || ''} ${mahsaLabel(f.l)}`.toLowerCase();
  }
  function iranMatches(f, groupFilter, q, keys) {
    if (!f || !Number.isFinite(f.lat) || !Number.isFinite(f.lon)) return false;
    const grp = mahsaGroup(f.l);
    if (groupFilter !== 'all' && grp !== groupFilter) return false;
    if (keys && !keys.has(f.l)) return false;
    if (q && !iranSearchBlob(f).includes(q)) return false;
    return true;
  }

  function drawIranBase() {
    const svg = $('iran-svg');
    if (!svg) return;
    const grid = $('iran-grid'), land = $('iran-land'), labels = $('iran-ref-labels');
    if (!grid || !land || !labels) return;
    grid.textContent = '';
    land.textContent = '';
    labels.textContent = '';
    for (let lon = 35; lon <= 75; lon += 5) {
      const x = ((lon + 180) / 360) * 720;
      grid.appendChild(svgEl('line', { x1: x.toFixed(2), y1: 60, x2: x.toFixed(2), y2: 170, class: 'grid-line' }));
    }
    for (let lat = 15; lat <= 50; lat += 5) {
      const y = ((90 - lat) / 180) * 360;
      grid.appendChild(svgEl('line', { x1: 412, y1: y.toFixed(2), x2: 536, y2: y.toFixed(2), class: 'grid-line' }));
    }
    land.appendChild(svgEl('path', { d: MAP.landPath, class: 'land-path' }));
    const addLabel = (lat, lon, text, cls, px) => {
      const p = MAP.project(lat, lon);
      const t = svgEl('text', { x: p.x.toFixed(2), y: p.y.toFixed(2), class: `iran-ref ${cls}`, 'data-px': String(px) });
      t.textContent = text;
      labels.appendChild(t);
    };
    addLabel(31.2, 59.4, 'IRAN', 'iran-ref--country', 13);
    addLabel(41.3, 50.8, 'CASPIAN SEA', 'iran-ref--water', 7);
    addLabel(26.9, 51.2, 'PERSIAN GULF', 'iran-ref--water', 6.6);
    addLabel(23.8, 59.3, 'GULF OF OMAN', 'iran-ref--water', 6.2);
    addLabel(33.2, 44.3, 'IRAQ', 'iran-ref--country', 6.4);
    addLabel(39.4, 44.2, 'TURKEY', 'iran-ref--country', 6);
    addLabel(40.4, 48.2, 'AZERBAIJAN', 'iran-ref--country', 5.6);
    addLabel(39.2, 59.4, 'TURKMENISTAN', 'iran-ref--country', 6);
    addLabel(33.9, 61.0, 'AFGHANISTAN', 'iran-ref--country', 6);
    addLabel(27.6, 62.8, 'PAKISTAN', 'iran-ref--country', 6);
    addLabel(23.8, 45.6, 'SAUDI ARABIA', 'iran-ref--country', 6);
    addLabel(25.1, 52.4, 'QATAR', 'iran-ref--country', 5);
    addLabel(23.8, 54.9, 'UAE', 'iran-ref--country', 5);
    addLabel(29.4, 47.6, 'KUWAIT', 'iran-ref--country', 5);
    addLabel(21.8, 56.2, 'OMAN', 'iran-ref--country', 5);
    const cities = [
      ['Tehran', 35.69, 51.39, 1], ['Mashhad', 36.30, 59.61, 1], ['Isfahan', 32.65, 51.67, 1], ['Karaj', 35.84, 50.99],
      ['Shiraz', 29.61, 52.53, 1], ['Tabriz', 38.08, 46.29, 1], ['Qom', 34.64, 50.88], ['Ahvaz', 31.32, 48.69, 1],
      ['Kermanshah', 34.31, 47.07], ['Urmia', 37.55, 45.07], ['Rasht', 37.28, 49.59], ['Sari', 36.56, 53.06],
      ['Kerman', 30.28, 57.08], ['Zahedan', 29.50, 60.86], ['Bandar Abbas', 27.18, 56.28, 1], ['Bushehr', 28.92, 50.83],
      ['Yazd', 31.90, 54.37], ['Chabahar', 25.29, 60.62], ['Abadan', 30.34, 48.30], ['Sanandaj', 35.31, 47.00],
    ];
    cities.forEach(([name, lat, lon, big]) => {
      const p = MAP.project(lat, lon);
      labels.appendChild(svgEl('circle', { cx: p.x.toFixed(2), cy: p.y.toFixed(2), r: 0.2, class: 'iran-city-dot', 'data-px': big ? '2.4' : '1.8' }));
      const t = svgEl('text', { x: (p.x + 0.26).toFixed(2), y: (p.y - 0.2).toFixed(2), class: 'iran-ref iran-ref--city', 'data-px': big ? '8.4' : '7.1' });
      t.textContent = name;
      labels.appendChild(t);
    });
    rescaleIranTabMap();
  }

  function iranResultTitle(f) {
    return mahsaTitleFor(f.n, mahsaLabel(f.l), f.d || f.df || '');
  }
  function drawIranTabMap(opts = {}) {
    const svg = $('iran-svg'), groupG = $('iran-places'), data = state.mahsa.data;
    if (!svg || !groupG) return;
    if (!data || !Array.isArray(data.features)) {
      groupG.textContent = '';
      state.iranTab.filtered = [];
      state.iranTab.sorted = [];
      renderIranResults({ reset: true });
      return;
    }
    const keys = ensureIranKeys();
    const gf = state.iranTab.group || 'all';
    const q = (state.iranTab.search || '').trim().toLowerCase();
    const order = { site: 0, notice: 1, civic: 2, alert: 3, strike: 4 };
    const ppu = svgScreenScale(svg) || 12;
    const matches = [];
    data.features.forEach((f, idx) => {
      if (!iranMatches(f, gf, q, keys)) return;
      matches.push({ f, idx, grp: mahsaGroup(f.l) });
    });
    matches.sort((a, b) => (order[a.grp] || 0) - (order[b.grp] || 0));
    state.iranTab.filtered = matches;
    state.iranTab.sorted = matches.slice().sort((a, b) => (Number(b.f.t) || 0) - (Number(a.f.t) || 0));
    groupG.textContent = '';
    const frag = document.createDocumentFragment();
    matches.forEach(({ f, idx, grp }) => {
      const pos = MAP.project(f.lat, f.lon);
      const px = IRAN_PX_R[grp] || 2.5;
      const label = mahsaLabel(f.l);
      const c = svgEl('circle', {
        cx: pos.x.toFixed(3), cy: pos.y.toFixed(3), r: Math.max(0.012, px / ppu).toFixed(4),
        class: `iran-place iran-dot iran-dot--${grp}`, 'data-iran-idx': String(idx), 'data-px': String(px),
        tabindex: matches.length > 1600 ? '-1' : '0', role: 'button',
        'aria-label': `${label}: ${f.n}${f.c ? `, ${f.c}` : ''}`,
      });
      const title = svgEl('title', {});
      const when = f.t ? fmtEtShort(Number(f.t) < 1e11 ? Number(f.t) * 1000 : f.t) : '';
      title.textContent = `${f.n}${f.c ? ` · ${f.c}` : ''} · ${label}${when ? ` · ${when}` : ''}`;
      c.appendChild(title);
      frag.appendChild(c);
    });
    groupG.appendChild(frag);
    rescaleIranTabMap();
    renderIranResults({ reset: !opts.keepShown });
    updateIranMapMeta();
  }

  function renderIranLayerList() {
    const wrap = $('iran-layer-list');
    if (!wrap) return;
    const layers = iranLayerList();
    const data = state.mahsa.data;
    if (!layers.length || !data) { wrap.textContent = ''; wrap.appendChild(el('p', 'empty-state', 'Loading layers…')); return; }
    const keys = ensureIranKeys();
    const gf = state.iranTab.group || 'all';
    const q = (state.iranTab.search || '').trim().toLowerCase();
    const counts = new Map();
    const loaded = new Map();
    (data.features || []).forEach((f) => {
      if (!f || !Number.isFinite(f.lat) || !Number.isFinite(f.lon)) return;
      loaded.set(f.l, (loaded.get(f.l) || 0) + 1);
      if (gf !== 'all' && mahsaGroup(f.l) !== gf) return;
      if (q && !iranSearchBlob(f).includes(q)) return;
      counts.set(f.l, (counts.get(f.l) || 0) + 1);
    });
    wrap.textContent = '';
    layers.forEach((l) => {
      const grp = l.group || mahsaGroup(l.key);
      const on = keys.has(l.key);
      const count = counts.get(l.key) || 0;
      const row = el('button', `iran-layer-row${on ? ' is-on' : ''}${gf !== 'all' && gf !== grp ? ' is-outside' : ''}`);
      row.type = 'button';
      row.dataset.layerKey = l.key;
      row.setAttribute('aria-pressed', on ? 'true' : 'false');
      row.title = `${l.label} · ${fmtNumber(count)} matching · ${fmtNumber(loaded.get(l.key) || 0)} loaded in Odin (snapshot + live)`;
      const sw = el('span', 'iran-layer-swatch');
      sw.style.setProperty('--sw', IRAN_COLORS[grp] || '#5cecff');
      row.append(sw, el('span', 'iran-layer-label', l.label), el('span', 'iran-layer-count mono', fmtNumber(count)));
      wrap.appendChild(row);
    });
  }

  function ensureIranResultsFoot() {
    const list = $('iran-results');
    if (!list) return null;
    let foot = list.querySelector('.iran-results-foot');
    if (!foot) {
      foot = el('li', 'iran-results-foot');
      list.appendChild(foot);
    }
    return foot;
  }
  function updateIranResultsFoot() {
    const list = $('iran-results');
    if (!list) return;
    const total = (state.iranTab.sorted || []).length;
    const shown = Math.min(state.iranTab.rendered || 0, total);
    let foot = list.querySelector('.iran-results-foot');
    if (shown >= total) {
      if (foot) foot.remove();
      return;
    }
    if (!foot) foot = ensureIranResultsFoot();
    foot.textContent = '';
    foot.appendChild(el('span', 'iran-results-foot__text', `Showing ${fmtNumber(shown)} of ${fmtNumber(total)} places`));
    const row = el('div', 'iran-results-foot__row');
    const more = el('button', 'iran-more-btn', `Load ${fmtNumber(Math.min(IRAN_RESULTS_CHUNK, total - shown))} more`);
    more.type = 'button';
    more.dataset.iranMore = '1';
    const all = el('button', 'iran-more-btn iran-more-btn--ghost', `Show all ${fmtNumber(total)}`);
    all.type = 'button';
    all.dataset.iranShowAll = '1';
    row.append(more, all);
    foot.appendChild(row);
  }
  function appendIranResultRows(count = IRAN_RESULTS_CHUNK) {
    const list = $('iran-results');
    if (!list) return;
    const sorted = state.iranTab.sorted || [];
    const total = sorted.length;
    const start = Math.min(state.iranTab.rendered || 0, total);
    if (start >= total) { updateIranResultsFoot(); return; }
    const end = Math.min(total, start + count);
    const frag = document.createDocumentFragment();
    for (let i = start; i < end; i += 1) {
      const { f, idx, grp } = sorted[i];
      const li = el('li', 'iran-result-item');
      const btn = el('button', 'iran-result');
      btn.type = 'button';
      btn.dataset.iranIdx = String(idx);
      const dot = el('span', `iran-result__dot iran-dot--${grp}`);
      dot.style.background = IRAN_COLORS[grp] || '#5cecff';
      dot.style.color = IRAN_COLORS[grp] || '#5cecff';
      const body = el('span', 'iran-result__body');
      const sub = [mahsaLabel(f.l), f.c || f.pv].filter(Boolean).join(' · ');
      body.append(el('span', 'iran-result__name', iranResultTitle(f)), el('span', 'iran-result__sub', sub));
      btn.append(dot, body);
      li.appendChild(btn);
      frag.appendChild(li);
    }
    const foot = list.querySelector('.iran-results-foot');
    if (foot) list.insertBefore(frag, foot);
    else list.appendChild(frag);
    state.iranTab.rendered = end;
    updateIranResultsFoot();
  }
  function renderIranResults(opts = {}) {
    const list = $('iran-results');
    const countEl = $('iran-results-count');
    if (!list) return;
    const matches = Array.isArray(state.iranTab.filtered) ? state.iranTab.filtered : [];
    const sorted = Array.isArray(state.iranTab.sorted) && state.iranTab.sorted.length === matches.length
      ? state.iranTab.sorted
      : matches.slice().sort((a, b) => (Number(b.f.t) || 0) - (Number(a.f.t) || 0));
    state.iranTab.sorted = sorted;
    if (countEl) countEl.textContent = `${fmtNumber(sorted.length)} ${sorted.length === 1 ? 'place' : 'places'}`;
    const keepScroll = !opts.reset ? list.scrollTop : 0;
    list.textContent = '';
    const total = sorted.length;
    if (!total) {
      state.iranTab.rendered = 0;
      list.appendChild(el('li', 'empty-state', 'No places match these layers, category and search.'));
      return;
    }
    let target = Number(state.iranTab.rendered) || 0;
    if (opts.reset || !target) target = Math.min(IRAN_RESULTS_CHUNK, total);
    target = Math.min(Math.max(target, Math.min(IRAN_RESULTS_CHUNK, total)), total);
    state.iranTab.rendered = 0;
    appendIranResultRows(target);
    list.scrollTop = keepScroll;
  }

  function renderIranMeta() {
    const wrap = $('iran-meta');
    if (!wrap) return;
    const data = state.mahsa.data;
    if (!data) return;
    const meta = data.meta || {};
    const layers = Array.isArray(meta.layers) ? meta.layers : [];
    const keys = ensureIranKeys();
    const onCount = layers.filter((l) => keys.has(l.key)).length;
    const m = state.mahsa;
    const lastSync = Math.max(m.syncAt || 0, m.liveUpdated || 0);
    const tiles = [
      ['Places', fmtNumber((data.features || []).length)],
      ['Layers on', `${onCount} / ${layers.length}`],
      ['Live feed', m.live ? `${fmtNumber(m.live.length)}${m.liveHasMore ? '+' : ''}` : '—'],
      ['Last sync', lastSync ? timeAgo(lastSync) : '—'],
    ];
    wrap.textContent = '';
    tiles.forEach(([label, value]) => {
      const t = el('div', 'iran-meta__tile');
      t.append(el('span', 'iran-meta__val mono', value), el('span', 'iran-meta__label', label));
      wrap.appendChild(t);
    });
    const stamp = el('p', 'iran-meta__updated mono', `Snapshot: ${meta.sourceUpdated ? fmtEtShort(meta.sourceUpdated) : 'pending'}${meta.builtAt ? ` · bundled ${timeAgo(meta.builtAt)}` : ''}${lastSync ? ` · live sync ${timeAgo(lastSync)}` : ''}`);
    wrap.appendChild(stamp);
  }

  function updateIranMapMeta() {
    const countEl = $('iran-results-count');
    if (countEl && !state.iranTab.filtered.length) countEl.textContent = '0 places';
  }

  function renderIranLive() {
    const list = $('iran-live-list');
    if (!list) return;
    const stateEl = $('iran-live-state');
    const meta = $('iran-live-meta');
    const m = state.mahsa;
    if (m.liveLoading && !m.live) {
      if (stateEl) { stateEl.className = 'badge badge--muted'; stateEl.textContent = 'SYNC'; }
      if (meta) meta.textContent = 'Connecting to Iran Alert’s public live feed…';
      return;
    }
    if (m.liveError && !m.live) {
      if (stateEl) { stateEl.className = 'badge badge--red'; stateEl.textContent = 'OFFLINE'; }
      if (meta) meta.textContent = 'Iran Alert live feed is unreachable right now. The map places still work from the bundled snapshot.';
      list.textContent = '';
      list.appendChild(el('li', 'empty-state', 'Live feed unavailable right now.'));
      return;
    }
    const items = Array.isArray(m.live) ? m.live : [];
    if (stateEl) {
      stateEl.className = `badge ${m.liveError ? 'badge--gold' : 'badge--green'}`;
      stateEl.textContent = m.liveError ? 'STALE' : 'LIVE';
    }
    if (meta) {
      meta.textContent = `From Iran Alert’s public feed · refreshed ${m.liveUpdated ? timeAgo(m.liveUpdated) : 'just now'} · ${fmtNumber(items.length)} loaded${m.liveHasMore ? ' · older items available' : ''} · click any item to read it and its linked posts inside Odin.`;
    }
    list.textContent = '';
    if (!items.length) {
      list.appendChild(el('li', 'empty-state', 'No recent Iran Alert items right now.'));
      return;
    }
    const frag = document.createDocumentFragment();
    items.forEach((item, idx) => {
      const group = mahsaGroupById(item.layerId);
      const label = mahsaLabelById(item.layerId);
      const li = el('li');
      const btn = el('button', 'event-row');
      btn.type = 'button';
      btn.dataset.iranLive = String(idx);
      const id = mahsaLiveId(item);
      const isNew = m.liveNewUntil && (m.liveNewUntil.get(id) || 0) > Date.now();
      const pill = el('span', `event-pill mahsa-pill--${group}`, MAHSA_SHORT[group] || 'ALERT');
      const body = el('span', 'event-body');
      const place = [item.cityEn, item.provinceEn].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(', ');
      const generic = mahsaIsGenericTitle(item.nameEn, label);
      const title = !generic && item.nameEn ? item.nameEn : `${label}${item.cityEn ? ` · ${item.cityEn}` : ''}`;
      const subBits = [];
      if (!generic && item.nameEn) subBits.push(label);
      subBits.push(timeAgo(item.createdAt));
      if (place) subBits.push(place);
      subBits.push(item.kind || 'live');
      body.append(el('span', 'event-title', title), el('span', 'event-sub', subBits.join(' · ')));
      btn.append(pill, body);
      if (isNew) btn.append(el('span', 'mahsa-new-pill', 'NEW'));
      li.appendChild(btn);
      frag.appendChild(li);
    });
    list.appendChild(frag);
    if (m.liveHasMore || m.liveMoreLoading) {
      const foot = el('li', 'iran-live-foot');
      const more = el('button', 'iran-more-btn', m.liveMoreLoading ? 'Loading older items…' : 'Load older live items');
      more.type = 'button';
      more.id = 'iran-live-more';
      more.dataset.iranLiveMore = '1';
      more.disabled = !!m.liveMoreLoading;
      foot.appendChild(more);
      list.appendChild(foot);
    } else if (items.length) {
      list.appendChild(el('li', 'iran-live-foot iran-live-foot--end', `End of loaded live feed · ${fmtNumber(items.length)} items`));
    }
  }

  function handleIranClick(e) {
    const result = e.target.closest('[data-iran-idx]');
    if (result) {
      openMahsaFeature(Number(result.dataset.iranIdx));
      return true;
    }
    return false;
  }

  function bindIranTabControls() {
    const svg = $('iran-svg');
    if (!svg) return;

    $$('#iran-group-chips .chip').forEach((btn) => btn.addEventListener('click', () => {
      state.iranTab.group = btn.dataset.group || 'all';
      $$('#iran-group-chips .chip').forEach((b) => {
        const on = (b.dataset.group || 'all') === state.iranTab.group;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      renderIranLayerList();
      drawIranTabMap();
      renderIranMeta();
    }));

    $('iran-layer-list').addEventListener('click', (e) => {
      const row = e.target.closest('[data-layer-key]');
      if (!row) return;
      const keys = ensureIranKeys();
      if (keys.has(row.dataset.layerKey)) keys.delete(row.dataset.layerKey);
      else keys.add(row.dataset.layerKey);
      renderIranLayerList();
      drawIranTabMap();
      renderIranMeta();
    });
    $('iran-layers-all').addEventListener('click', () => {
      state.iranTab.keys = new Set(iranLayerList().map((l) => l.key));
      renderIranLayerList();
      drawIranTabMap();
      renderIranMeta();
    });
    $('iran-layers-none').addEventListener('click', () => {
      state.iranTab.keys = new Set();
      renderIranLayerList();
      drawIranTabMap();
      renderIranMeta();
    });
    $('iran-search').addEventListener('input', (e) => {
      state.iranTab.search = e.target.value || '';
      clearTimeout(iranSearchTimer);
      iranSearchTimer = setTimeout(() => {
        renderIranLayerList();
        drawIranTabMap();
      }, 140);
    });
    $('iran-open-main-map').addEventListener('click', () => {
      state.layers.iran = true;
      switchView('map');
      setRegion('iran');
      ensureMahsa().then(() => { if (state.region === 'iran') drawOverlays(); });
      setTimeout(() => {
        const card = $('map-card');
        if (card) card.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
      }, 80);
    });
    $('iran-live-refresh').addEventListener('click', () => {
      ensureMahsaLive(true);
      syncMahsaHotLayers(true);
    });
    $('iran-live-list').addEventListener('click', (e) => {
      if (e.target.closest('[data-iran-live-more]')) { loadMoreMahsaLive(); return; }
      const btn = e.target.closest('[data-iran-live]');
      if (!btn) return;
      const item = state.mahsa.live && state.mahsa.live[Number(btn.dataset.iranLive)];
      if (item) openMahsaLiveItem(item);
    });
    const iranResults = $('iran-results');
    if (iranResults) {
      iranResults.addEventListener('click', (e) => {
        if (e.target.closest('[data-iran-more]')) { appendIranResultRows(IRAN_RESULTS_CHUNK); return; }
        if (e.target.closest('[data-iran-show-all]')) { appendIranResultRows((state.iranTab.sorted || []).length); return; }
        const btn = e.target.closest('[data-iran-idx]');
        if (!btn) return;
        openMahsaFeature(Number(btn.dataset.iranIdx));
      });
      iranResults.addEventListener('scroll', () => {
        const total = (state.iranTab.sorted || []).length;
        if ((state.iranTab.rendered || 0) >= total) return;
        if (iranResults.scrollTop + iranResults.clientHeight >= iranResults.scrollHeight - 56) {
          appendIranResultRows(IRAN_RESULTS_CHUNK);
        }
      }, { passive: true });
    }

    $('iran-zoom-in').addEventListener('click', () => zoomIranTab(0.7));
    $('iran-zoom-out').addEventListener('click', () => zoomIranTab(1.42));
    $('iran-zoom-reset').addEventListener('click', () => setIranTabView({ ...IRAN_DEFAULT_VIEW }));

    const pointers = state.iranTab.pointers;

    function startIranPinch() {
      if (pointers.size < 2) return;
      const [a, b] = [...pointers.values()];
      const midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2;
      const anchor = mapScreenPoint(svg, { clientX: midX, clientY: midY });
      state.iranTab.pinch = {
        d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        view: { ...state.iranTab.view },
        anchor: anchor ? { x: anchor.x, y: anchor.y } : { x: state.iranTab.view.x + state.iranTab.view.w / 2, y: state.iranTab.view.y + state.iranTab.view.h / 2 },
      };
      state.iranTab.drag = null;
      state.iranTab.dragEnd = Date.now();
      svg.classList.add('is-dragging');
    }

    function releaseIranPointer(pointerId) {
      if (!pointers.delete(pointerId)) return;
      if (pointers.size >= 2) return;
      if (pointers.size === 1) {
        const p = [...pointers.values()][0];
        const wasPinch = !!state.iranTab.pinch;
        state.iranTab.pinch = null;
        state.iranTab.drag = { x: p.x, y: p.y, view: { ...state.iranTab.view }, moved: wasPinch || !!(state.iranTab.drag && state.iranTab.drag.moved) };
        if (wasPinch) rescaleIranTabMap();
        return;
      }
      const d = state.iranTab.drag;
      if ((d && d.moved) || state.iranTab.pinch) {
        state.iranTab.dragEnd = Date.now();
        rescaleIranTabMap();
      }
      state.iranTab.drag = null;
      state.iranTab.pinch = null;
      svg.classList.remove('is-dragging');
    }

    svg.addEventListener('pointermove', (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pinch = state.iranTab.pinch;
      if (pinch && pointers.size >= 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        const nw = clamp(pinch.view.w * (pinch.d / dist), 9, 82);
        const f = nw / pinch.view.w;
        const ax = pinch.anchor.x, ay = pinch.anchor.y;
        const nv = clampIranView({ x: ax - (ax - pinch.view.x) * f, y: ay - (ay - pinch.view.y) * f, w: nw, h: pinch.view.h * f });
        state.iranTab.view = nv;
        svg.setAttribute('viewBox', fmtViewBox(nv));
        return;
      }
      if (state.iranTab.drag) {
        const d = state.iranTab.drag;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) > 4) { d.moved = true; svg.classList.add('is-dragging'); }
        if (d.moved) {
          state.iranTab.dragEnd = Date.now();
          const ctm = svg.getScreenCTM();
          const scale = ctm ? Math.abs(ctm.a) : 1;
          const nv = clampIranView({ x: d.view.x - dx / (scale || 1), y: d.view.y - dy / (scale || 1), w: d.view.w, h: d.view.h });
          state.iranTab.view = nv;
          svg.setAttribute('viewBox', fmtViewBox(nv));
          return;
        }
      }
      if (e.pointerType === 'touch') return;
      const local = mapScreenPoint(svg, e);
      if (!local) return;
      const coords = MAP.unproject(local.x, local.y);
      const lat = clamp(coords.lat, -90, 90);
      const lon = ((coords.lon + 540) % 360) - 180;
      const readout = $('iran-map-coords');
      if (readout) readout.textContent = `LAT ${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'} · LON ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;
    });
    svg.addEventListener('pointerleave', (e) => {
      releaseIranPointer(e.pointerId);
      const readout = $('iran-map-coords');
      if (readout) readout.textContent = 'LAT --.-° · LON ---.-°';
    });
    svg.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        state.iranTab.drag = { x: e.clientX, y: e.clientY, view: { ...state.iranTab.view }, moved: false };
        state.iranTab.pinch = null;
      } else if (pointers.size === 2) {
        startIranPinch();
      }
    });
    const onPointerEnd = (e) => releaseIranPointer(e.pointerId);
    svg.addEventListener('pointerup', onPointerEnd);
    svg.addEventListener('pointercancel', onPointerEnd);
    svg.addEventListener('dblclick', (e) => {
      if (e.target.closest('[data-iran-idx]')) return;
      const p = mapScreenPoint(svg, e);
      if (p) zoomIranTab(0.65, p.x, p.y);
    });
    svg.addEventListener('click', (e) => {
      if (Date.now() - (state.iranTab.dragEnd || 0) < 250) return;
      const circle = e.target.closest('[data-iran-idx]');
      if (!circle) return;
      openMahsaFeature(Number(circle.dataset.iranIdx));
    });
    svg.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const circle = e.target.closest('[data-iran-idx]');
      if (!circle) return;
      e.preventDefault();
      openMahsaFeature(Number(circle.dataset.iranIdx));
    });
  }

  function initIranTab() {
    if (state.iranTab.inited) return;
    state.iranTab.inited = true;
    drawIranBase();
    bindIranTabControls();
  }

  function ensureIranTabReady() {
    initIranTab();
    ensureMahsa().then((data) => {
      if (!data) {
        const wrap = $('iran-layer-list');
        if (wrap) { wrap.textContent = ''; wrap.appendChild(el('p', 'empty-state', 'Iran Alert places could not be loaded. Check your connection and try again.')); }
        return;
      }
      if (!state.iranTab.keys) state.iranTab.keys = new Set(iranLayerList().map((l) => l.key));
      renderIranLayerList();
      renderIranMeta();
      requestAnimationFrame(() => {
        drawIranBase();
        drawIranTabMap();
        renderIranMeta();
      });
      maybeHydrateFromFeed(30);
      syncMahsaHotLayers();
    });
  }

  function buildPins() {
    const pins = [];
    state.quakes.forEach((q) => {
      pins.push({
        lat: q.lat, lon: q.lon, tone: quakeTone(q.mag), r: quakeRadius(q.mag), kind: 'quake', plus: true,
        pulse: q.mag >= 5.4, tag: q.mag >= 5.2 ? `M${q.mag.toFixed(1)}` : '', detail: detailQuake(q),
      });
    });

    const gdacsHazards = state.gdacs.filter((e) => e.type !== 'EQ').sort(gdacsSort).slice(0, 16);
    gdacsHazards.forEach((e) => {
      const tone = e.alertLevel === 'Red' ? 'red' : e.alertLevel === 'Orange' ? 'amber' : 'blue';
      pins.push({
        lat: e.lat, lon: e.lon, tone, r: e.alertLevel === 'Red' ? 5 : e.alertLevel === 'Orange' ? 4.4 : 3.2,
        kind: 'hazard', plus: false, pulse: e.alertLevel !== 'Green', tag: e.alertLevel === 'Green' ? '' : e.type,
        detail: detailGdacs(e),
      });
    });
    state.natural.slice(0, 10).forEach((e) => {
      pins.push({
        lat: e.lat, lon: e.lon, tone: 'blue', r: 2.7, kind: 'hazard', plus: false, pulse: false, tag: '', detail: detailEonet(e),
      });
    });
    state.who.filter((w) => Number.isFinite(w.lat) && Number.isFinite(w.lon)).forEach((w, i) => {
      pins.push({
        lat: w.lat, lon: w.lon, tone: 'magenta', r: 3.6, kind: 'outbreak', plus: false, pulse: i < 3, tag: '', detail: detailWho(w),
      });
    });
    return pins;
  }

  function drawPin(group, p, idx, scale = 1) {
    const pos = MAP.project(p.lat, p.lon);
    const pr = Math.max(p.r * scale, 0.09);
    const sc = Math.max(scale, 0.045);
    const g = svgEl('g', {
      class: `map-pin pin-tone-${p.tone}`, 'data-pin': idx,
      transform: `translate(${pos.x.toFixed(2)} ${pos.y.toFixed(2)})`,
      tabindex: '0', role: 'button', 'aria-label': `${p.kind}: ${p.detail.title}`,
    });
    g.appendChild(svgEl('circle', { r: +(pr * 2.2).toFixed(3), class: 'pin-halo' }));
    if (p.pulse) g.appendChild(svgEl('circle', { r: +pr.toFixed(3), class: 'pin-ring pin-pulse' }));
    g.appendChild(svgEl('circle', { r: +pr.toFixed(3), class: 'pin-core' }));
    if (p.plus) {
      const d = +(pr * 0.56).toFixed(3);
      g.appendChild(svgEl('line', { x1: -d, y1: 0, x2: d, y2: 0, class: 'pin-plus' }));
      g.appendChild(svgEl('line', { x1: 0, y1: -d, x2: 0, y2: d, class: 'pin-plus' }));
    }
    if (p.tag) {
      const rightSide = p.lon <= 115;
      const off = pr + 3.2 * scale;
      const t = svgEl('text', {
        x: rightSide ? +off.toFixed(3) : +(-off).toFixed(3),
        y: -(pr + 2.2 * scale).toFixed(3),
        class: 'pin-tag', 'font-size': +(8.4 * sc).toFixed(3), 'text-anchor': rightSide ? 'start' : 'end',
      });
      t.textContent = p.tag;
      g.appendChild(t);
    }
    group.appendChild(g);
  }

  function drawIssMarker(group, scale = 1) {
    const iss = state.iss;
    if (!state.layers.iss || !iss || !Number.isFinite(iss.lat) || !Number.isFinite(iss.lon)) return;
    const pos = MAP.project(iss.lat, iss.lon);
    const sc = Math.max(scale, 0.045);
    const g = svgEl('g', {
      class: 'map-pin pin-tone-green', 'data-iss': '1', tabindex: '0', role: 'button', 'aria-label': 'International Space Station',
      transform: `translate(${pos.x.toFixed(2)} ${pos.y.toFixed(2)})`,
    });
    g.appendChild(svgEl('circle', { r: +(15 * sc).toFixed(3), class: 'pin-iss-orbit', 'pointer-events': 'none' }));
    g.appendChild(svgEl('circle', { r: +(8 * sc).toFixed(3), class: 'pin-halo' }));
    g.appendChild(svgEl('circle', { r: +(3.5 * sc).toFixed(3), class: 'pin-core' }));
    g.appendChild(svgEl('line', { x1: -(5 * sc).toFixed(3), y1: 0, x2: (5 * sc).toFixed(3), y2: 0, class: 'pin-plus' }));
    g.appendChild(svgEl('line', { x1: 0, y1: -(5 * sc).toFixed(3), x2: 0, y2: (5 * sc).toFixed(3), class: 'pin-plus' }));
    const rightSide = iss.lon <= 115;
    const tag = svgEl('text', {
      x: rightSide ? +(8 * sc).toFixed(3) : +(-8 * sc).toFixed(3), y: -(7 * sc).toFixed(3), class: 'pin-tag', 'font-size': +(8.6 * sc).toFixed(3),
      'text-anchor': rightSide ? 'start' : 'end',
    });
    tag.textContent = 'ISS';
    g.appendChild(tag);
    group.appendChild(g);
  }

  function drawMilOverlays(scale = 1) {
    const group = $('map-mil');
    if (!group) return;
    group.textContent = '';
    if (!state.layers.mil || !state.mil.aircraft.length) return;
    const reduce = prefersReducedMotion();
    const sc = Math.max(scale, 0.045);
    state.mil.aircraft.forEach((a, i) => {
      const pos = MAP.project(a.lat, a.lon);
      const g = svgEl('g', {
        class: 'mil-plane', 'data-mil': i, transform: `translate(${pos.x.toFixed(2)} ${pos.y.toFixed(2)}) scale(${sc.toFixed(4)})`,
        tabindex: '0', role: 'button', 'aria-label': `Military aircraft ${a.callsign || a.hex}`,
      });
      g.appendChild(svgEl('title', {})).textContent = `${a.callsign || a.hex} · ${a.type || 'aircraft'} · ${Number.isFinite(a.alt) ? Math.round(a.alt) + ' ft' : 'alt n/a'}`;
      g.appendChild(svgEl('circle', { r: 7.5, class: 'plane-halo', 'pointer-events': 'none' }));
      const inner = svgEl('g', { transform: `rotate(${Number.isFinite(a.track) ? a.track.toFixed(1) : 0})` });
      inner.appendChild(svgEl('circle', { r: 9, class: 'plane-hit' }));
      const body = svgEl('path', {
        d: 'M0,-5 L1.35,-1.3 L5.2,0.35 L5.2,1.65 L1.35,1.05 L1,4.1 L2.4,5 L2.4,5.8 L0,5.15 L-2.4,5.8 L-2.4,5 L-1,4.1 L-1.35,1.05 L-5.2,1.65 L-5.2,0.35 L-1.35,-1.3 Z',
        class: 'plane-body', transform: 'scale(0.9)',
      });
      inner.appendChild(body);
      g.appendChild(inner);
      if (!reduce) g.style.transition = 'opacity .3s ease';
      group.appendChild(g);
    });
  }

  function updateLayerCounts() {
    const c = (kind) => state.pins.filter((p) => p.kind === kind).length;
    $('count-quakes').textContent = String(c('quake'));
    $('count-hazards').textContent = String(c('hazard'));
    $('count-outbreaks').textContent = String(c('outbreak'));
    const fmi = fmiDataset();
    const fmiCount = fmi ? (fmi.targets || []).filter((t) => Number.isFinite(t.lat) && Number.isFinite(t.lon)).slice(0, 24).length : 0;
    $('count-fmi').textContent = String(fmiCount);
    const countIran = $('count-iran');
    if (countIran) {
      const m = state.mahsa;
      if (m.loading) countIran.textContent = 'SYNC';
      else if (m.error) countIran.textContent = 'ERR';
      else if (m.data && Array.isArray(m.data.features)) countIran.textContent = fmtNumber(m.data.features.length);
      else countIran.textContent = '—';
    }
    const m = state.mil;
    const countMil = $('count-mil');
    if (!m.url) countMil.textContent = 'SETUP';
    else if (m.loading && !m.updatedAt) countMil.textContent = 'SYNC';
    else if (m.error && !m.aircraft.length) countMil.textContent = 'ERR';
    else countMil.textContent = String(m.aircraft.length);
    const milBtn = $('mil-layer-toggle');
    const needsSetup = !m.url;
    milBtn.classList.toggle('needs-setup', needsSetup);
    milBtn.classList.toggle('is-active', Boolean(state.layers.mil && !needsSetup));
    milBtn.setAttribute('aria-pressed', state.layers.mil && !needsSetup ? 'true' : 'false');
    milBtn.title = needsSetup ? 'Set up the adsb.lol relay in Ops to enable live military aircraft' : 'Toggle live military aircraft from adsb.lol';
  }

  function syncLayerButtons() {
    $$('#layer-rail .layer-toggle').forEach((btn) => {
      const layer = btn.dataset.layer;
      if (layer === 'mil') return;
      const active = Boolean(state.layers[layer]);
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    updateLayerCounts();
  }

  function drawOverlays() {
    state.pins = buildPins();
    const conflict = $('map-conflict');
    const chokes = $('map-chokes');
    const fmiLayer = $('map-fmi');
    const iranLayer = $('map-iran');
    const pins = $('map-pins');
    conflict.textContent = '';
    chokes.textContent = '';
    if (fmiLayer) fmiLayer.textContent = '';
    if (iranLayer) iranLayer.textContent = '';
    pins.textContent = '';
    if (state.layers.conflict) drawConflictLayer(conflict);
    if (state.layers.chokes) drawChokeLayer(chokes);
    if (state.layers.fmi && fmiLayer) drawFmiLayer(fmiLayer);
    if (state.layers.iran && iranLayer) drawIranLayer(iranLayer);
    const zoomScale = mapZoomScale();
    state.pins.forEach((p, idx) => {
      const show = (p.kind === 'quake' && state.layers.quakes)
        || (p.kind === 'hazard' && state.layers.hazards)
        || (p.kind === 'outbreak' && state.layers.outbreaks);
      if (show) drawPin(pins, p, idx, zoomScale);
    });
    drawIssMarker(pins, zoomScale);
    drawMilOverlays(zoomScale);
    syncLayerButtons();
  }

  function hideCrosshair() {
    const ch = $('map-crosshair');
    if (ch) ch.setAttribute('hidden', '');
    const coords = $('map-coords');
    if (coords) coords.textContent = 'LAT --.-° · LON ---.-°';
  }

  function initMapInteractions() {
    const svg = $('world-svg');
    svg.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const local = pt.matrixTransform(ctm.inverse());
      const coords = MAP.unproject(local.x, local.y);
      const lat = clamp(coords.lat, -90, 90);
      const lon = ((coords.lon + 540) % 360) - 180;
      $('map-coords').textContent = `LAT ${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'} · LON ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;
      const ch = $('map-crosshair');
      ch.removeAttribute('hidden');
      $('crosshair-h').setAttribute('y1', local.y.toFixed(1));
      $('crosshair-h').setAttribute('y2', local.y.toFixed(1));
      $('crosshair-v').setAttribute('x1', local.x.toFixed(1));
      $('crosshair-v').setAttribute('x2', local.x.toFixed(1));
      $('crosshair-dot').setAttribute('cx', local.x.toFixed(1));
      $('crosshair-dot').setAttribute('cy', local.y.toFixed(1));
    });
    svg.addEventListener('pointerleave', hideCrosshair);

    const activate = (target) => {
      if (!target) return;
      if (target.dataset.pin != null) {
        const p = state.pins[Number(target.dataset.pin)];
        if (p) showDetail(p.detail);
      } else if (target.dataset.iss != null) {
        if (state.iss) showDetail(detailIss(state.iss));
      } else if (target.dataset.mil != null) {
        const a = state.mil.aircraft[Number(target.dataset.mil)];
        if (a) showDetail(detailMil(a));
      } else if (target.dataset.kind === 'choke') {
        const c = ODIN.chokepoints.find((x) => x.id === target.dataset.id);
        if (c) showDetail(detailChoke(c));
      } else if (target.dataset.kind === 'conflict') {
        const z = ODIN.conflictZones.find((x) => x.id === target.dataset.id);
        if (z) showDetail(detailConflict(z));
      } else if (target.dataset.kind === 'fmi') {
        const fmi = fmiDataset();
        const t = fmi && (fmi.targets || []).find((x) => x.name === target.dataset.id);
        if (t) showDetail(detailFmiTarget(t));
      } else if (target.dataset.kind === 'iran') {
        openMahsaFeature(Number(target.dataset.id));
      }
    };

    // Zoom and pan on the main map (works with region presets too).
    $('map-zoom-in')?.addEventListener('click', () => zoomMainView(0.7));
    $('map-zoom-out')?.addEventListener('click', () => zoomMainView(1.42));
    $('map-zoom-reset')?.addEventListener('click', () => setRegion(state.region));
    svg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.pointerType === 'touch') return;
      const v = state.mapView || parseViewBoxStr(svg.getAttribute('viewBox'));
      state.mapDrag = { x: e.clientX, y: e.clientY, view: { ...v }, moved: false };
    });
    svg.addEventListener('pointermove', (e) => {
      const d = state.mapDrag;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) > 4) { d.moved = true; svg.classList.add('is-dragging'); }
      if (!d.moved) return;
      const ctm = svg.getScreenCTM();
      const scale = ctm ? Math.abs(ctm.a) : 1;
      const nv = clampMainView({ x: d.view.x - dx / (scale || 1), y: d.view.y - dy / (scale || 1), w: d.view.w, h: d.view.h });
      state.mapView = nv;
      svg.setAttribute('viewBox', fmtViewBox(nv));
    });
    const endMainDrag = () => {
      const d = state.mapDrag;
      if (!d) return;
      if (d.moved) state.mapDragEnd = Date.now();
      state.mapDrag = null;
      svg.classList.remove('is-dragging');
    };
    svg.addEventListener('pointerup', endMainDrag);
    svg.addEventListener('pointercancel', endMainDrag);
    svg.addEventListener('pointerleave', () => { if (state.mapDrag) endMainDrag(); });
    svg.addEventListener('dblclick', (e) => {
      if (e.target.closest('[data-pin],[data-iss],[data-mil],[data-kind]')) return;
      const p = mapScreenPoint(svg, e);
      if (p) zoomMainView(0.65, p.x, p.y);
    });

    svg.addEventListener('click', (e) => {
      if (Date.now() - (state.mapDragEnd || 0) < 250) return;
      const target = e.target.closest('[data-pin],[data-iss],[data-mil],[data-kind]');
      activate(target);
    });
    svg.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const target = e.target.closest('[data-pin],[data-iss],[data-mil],[data-kind]');
      if (!target) return;
      e.preventDefault();
      activate(target);
    });

    $$('#region-chips .chip').forEach((btn) => {
      btn.addEventListener('click', () => setRegion(btn.dataset.region));
    });

    $('pin-close-btn').addEventListener('click', () => {
      $('pin-detail').hidden = true;
      state.selectedDetail = null;
    });
  }

  function showDetail(detail, opts = {}) {
    if (!detail) return;
    state.selectedDetail = detail;
    registerDetail(detail.url, detail);
    const box = $('pin-detail');
    const badge = $('pin-badge');
    badge.className = `badge badge--${detail.tone || 'amber'}`;
    badge.textContent = detail.badge || 'EVENT';
    $('pin-title').textContent = detail.title || '—';
    $('pin-meta').textContent = detail.meta || '';
    const desc = $('pin-desc');
    desc.textContent = detail.desc || '';
    desc.hidden = !detail.desc;
    const link = $('pin-link');
    if (detail.url) {
      link.href = safeHref(detail.url);
      link.hidden = false;
    } else {
      link.hidden = true;
    }
    box.style.setProperty('--panel-accent', detail.accent || TONE_COLORS[detail.tone] || '#5cecff');
    box.hidden = false;
    if (opts.scroll) {
      const reduce = prefersReducedMotion();
      box.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
    }
  }

  /* ── Event stream + KPI cards ────────────────────────────────── */
  function buildStreamItems() {
    const items = [];
    state.quakes.slice(0, 10).forEach((q) => {
      items.push({
        tone: q.mag >= 6 ? 'red' : q.mag >= 5 ? 'amber' : 'amber',
        pill: `M${q.mag.toFixed(1)}`,
        title: q.place,
        sub: `USGS · ${Math.abs(q.lat).toFixed(1)}°, ${Math.abs(q.lon).toFixed(1)}°`,
        time: q.time,
        detail: detailQuake(q),
      });
    });
    let gdacsTop = state.gdacs.filter((e) => e.alertLevel !== 'Green').sort(gdacsSort).slice(0, 8);
    if (!gdacsTop.length) gdacsTop = state.gdacs.slice().sort(gdacsSort).slice(0, 5);
    gdacsTop.forEach((e) => {
      const tone = e.alertLevel === 'Red' ? 'red' : e.alertLevel === 'Orange' ? 'amber' : 'blue';
      items.push({
        tone,
        pill: e.alertLevel === 'Red' ? 'RED' : e.alertLevel === 'Orange' ? 'ORNG' : e.type,
        title: e.name,
        sub: `GDACS · ${e.typeLabel}${e.country ? ` · ${e.country}` : ''}`,
        time: e.fromDate,
        detail: detailGdacs(e),
      });
    });
    state.who.slice(0, 4).forEach((w) => {
      items.push({
        tone: 'magenta', pill: 'WHO', title: w.title,
        sub: `WHO · ${w.country || 'Multi-region / global'}`,
        time: w.publishedAt, detail: detailWho(w),
      });
    });
    return items
      .sort((a, b) => (toMs(b.time) || 0) - (toMs(a.time) || 0))
      .slice(0, 16);
  }

  function renderEventStream() {
    const list = $('map-event-list');
    const items = buildStreamItems();
    state.streamDetails = items.map((i) => i.detail);
    list.textContent = '';
    $('stream-count').textContent = String(items.length);
    if (!items.length) {
      const li = el('li', 'empty-state', state.refreshing ? 'Acquiring live signals…' : 'No live events available right now.');
      list.appendChild(li);
      return;
    }
    items.forEach((item, idx) => {
      const li = el('li');
      const btn = el('button', 'event-row');
      btn.type = 'button';
      btn.dataset.stream = String(idx);
      const pill = el('span', `event-pill event-pill--${item.tone}`, item.pill);
      const body = el('span', 'event-body');
      body.append(el('span', 'event-title', item.title), el('span', 'event-sub', `${timeAgo(item.time)} · ${item.sub}`));
      btn.append(pill, body);
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function renderKpis() {
    const max = state.quakes.length ? Math.max(...state.quakes.map((q) => q.mag)) : NaN;
    $('kpi-max-quake').textContent = Number.isFinite(max) ? `M${max.toFixed(1)}` : '—';
    $('kpi-disasters').textContent = state.gdacs.length ? String(gdacsKeyCount(state.gdacs)) : '—';
    $('kpi-outbreaks').textContent = state.who.length ? String(state.who.length) : '—';
    const kp = state.noaa && state.noaa.kp ? state.noaa.kp.value : NaN;
    $('kpi-kp').textContent = Number.isFinite(kp) ? kp.toFixed(1) : '—';
  }

  /* ── Local conditions + Global pulse (all free, keyless, browser-direct) ── */
  const WMO = {
    0: ['Clear sky', '☀️', '🌙'], 1: ['Mainly clear', '🌤️', '🌙'], 2: ['Partly cloudy', '⛅', '☁️'], 3: ['Overcast', '☁️'],
    45: ['Fog', '🌫️'], 48: ['Freezing fog', '🌫️'], 51: ['Light drizzle', '🌦️'], 53: ['Drizzle', '🌦️'], 55: ['Dense drizzle', '🌧️'],
    56: ['Freezing drizzle', '🌧️'], 57: ['Freezing drizzle', '🌧️'], 61: ['Light rain', '🌦️'], 63: ['Rain', '🌧️'], 65: ['Heavy rain', '🌧️'],
    66: ['Freezing rain', '🌧️'], 67: ['Heavy freezing rain', '🌧️'], 71: ['Light snow', '🌨️'], 73: ['Snow', '🌨️'], 75: ['Heavy snow', '❄️'],
    77: ['Snow grains', '🌨️'], 80: ['Rain showers', '🌦️'], 81: ['Rain showers', '🌧️'], 82: ['Violent rain showers', '⛈️'],
    85: ['Snow showers', '🌨️'], 86: ['Heavy snow showers', '❄️'], 95: ['Thunderstorm', '⛈️'], 96: ['Thunderstorm with hail', '⛈️'], 99: ['Severe thunderstorm with hail', '⛈️'],
  };
  function wmo(code, isDay = 1) {
    const w = WMO[code] || ['Conditions n/a', '·'];
    return { text: w[0], icon: !isDay && w[2] ? w[2] : w[1] };
  }
  const isC = () => state.tempUnit === 'C';
  function fmtTemp(c) { return Number.isFinite(c) ? (isC() ? `${Math.round(c)}°C` : `${Math.round((c * 9) / 5 + 32)}°F`) : '—'; }
  function fmtDeg(c) { return Number.isFinite(c) ? `${Math.round(isC() ? c : (c * 9) / 5 + 32)}°` : '—'; }
  function fmtWind(kmh) { return Number.isFinite(kmh) ? (isC() ? `${Math.round(kmh)} km/h` : `${Math.round(kmh * 0.621371)} mph`) : '—'; }
  function fmtPrecip(mm) { return Number.isFinite(mm) ? (isC() ? `${mm.toFixed(1)} mm` : `${(mm / 25.4).toFixed(2)} in`) : '—'; }
  function compass(deg) { return Number.isFinite(deg) ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8] : ''; }
  function aqiLevel(v) {
    if (!Number.isFinite(v)) return ['', 'n/a'];
    if (v <= 50) return ['good', 'Good'];
    if (v <= 100) return ['moderate', 'Moderate'];
    if (v <= 150) return ['usg', 'Unhealthy for sensitive groups'];
    if (v <= 200) return ['unhealthy', 'Unhealthy'];
    if (v <= 300) return ['very', 'Very unhealthy'];
    return ['hazardous', 'Hazardous'];
  }
  function loadPlace() {
    try {
      const p = JSON.parse(localStorage.getItem(LOC_KEY) || 'null');
      if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon)) return p;
    } catch { /* ignore */ }
    return { ...DEFAULT_PLACE };
  }
  const samePlace = (a, b) => a && b && Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;
  const nwsUrl = (p) => `https://forecast.weather.gov/MapClick.php?lat=${p.lat.toFixed(4)}&lon=${p.lon.toFixed(4)}`;

  function normalizeNws(raw, limit = 40) {
    const rank = { Extreme: 0, Severe: 1, Moderate: 2, Minor: 3 };
    return ((raw && raw.features) || []).map((f) => {
      const p = (f && f.properties) || {};
      if (!p.event) return null;
      return {
        id: String(p.id || f.id || `${p.event}-${p.sent}`), event: p.event, headline: p.headline || p.event,
        severity: p.severity || 'Unknown', urgency: p.urgency || '', certainty: p.certainty || '',
        area: String(p.areaDesc || '').slice(0, 500), sent: p.sent || '', expires: p.ends || p.expires || '',
        sender: p.senderName || 'National Weather Service',
        description: String(p.description || '').slice(0, 2600), instruction: String(p.instruction || '').slice(0, 1500),
      };
    }).filter(Boolean)
      .sort((a, b) => ((rank[a.severity] ?? 9) - (rank[b.severity] ?? 9)) || ((toMs(b.sent) || 0) - (toMs(a.sent) || 0)))
      .slice(0, limit);
  }

  async function fetchLocalLive() {
    const p = state.place;
    const q = `latitude=${p.lat.toFixed(4)}&longitude=${p.lon.toFixed(4)}`;
    const wxUrl = `https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_speed_10m_max&timezone=auto&forecast_days=7`;
    const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,uv_index&timezone=auto`;
    const tryNws = !p.cc || p.cc === 'US';
    const [wx, aq, al] = await Promise.allSettled([
      fetchJson(wxUrl, 12000), fetchJson(aqUrl, 12000),
      tryNws ? fetchJson(`https://api.weather.gov/alerts/active?point=${p.lat.toFixed(4)},${p.lon.toFixed(4)}`, 12000) : Promise.resolve(null),
    ]);
    if (wx.status !== 'fulfilled' || !wx.value || !wx.value.current) throw new Error('Open-Meteo forecast unavailable');
    const w = wx.value;
    const off = (Number(w.utc_offset_seconds) || 0) * 1000;
    const now = Date.now();
    const h = w.hourly || {};
    const hourly = (h.time || []).map((t, i) => ({
      ms: Date.parse(`${t}:00Z`) - off, local: String(t).slice(11, 16),
      temp: h.temperature_2m && h.temperature_2m[i], pop: h.precipitation_probability && h.precipitation_probability[i], code: h.weather_code && h.weather_code[i],
    })).filter((x) => x.ms >= now - 3600000).slice(0, 12);
    const d = w.daily || {};
    const daily = (d.time || []).map((t, i) => ({
      date: t, code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i],
      pop: d.precipitation_probability_max ? d.precipitation_probability_max[i] : null, rain: d.precipitation_sum ? d.precipitation_sum[i] : null,
      sunrise: d.sunrise ? String(d.sunrise[i]).slice(11, 16) : '', sunset: d.sunset ? String(d.sunset[i]).slice(11, 16) : '',
      uv: d.uv_index_max ? d.uv_index_max[i] : null, wind: d.wind_speed_10m_max ? d.wind_speed_10m_max[i] : null,
    }));
    const place = { ...p };
    if (place.name === 'My location' && w.timezone) place.region = `${String(w.timezone).split('/').pop().replace(/_/g, ' ')} area · ${p.lat.toFixed(2)}, ${p.lon.toFixed(2)}`;
    const result = {
      place, timezone: w.timezone || '', tzAbbr: w.timezone_abbreviation || '', current: w.current, daily, hourly,
      aq: aq.status === 'fulfilled' && aq.value ? aq.value.current || null : null,
      alerts: al.status === 'fulfilled' && al.value ? normalizeNws(al.value, 8) : [],
      fetchedAt: new Date().toISOString(),
    };
    try { localStorage.setItem(LOC_CACHE_KEY, JSON.stringify(result)); } catch { /* storage full */ }
    return result;
  }

  async function fetchOutagesLive() {
    const until = Math.floor(Date.now() / 1000);
    const raw = await fetchJson(`https://api.ioda.inetintel.cc.gatech.edu/v2/outages/summary?from=${until - 86400}&until=${until}&entityType=country&limit=20`, 15000);
    if (!raw || !Array.isArray(raw.data)) throw new Error('IODA unavailable');
    return raw.data.map((x) => ({
      code: (x.entity && x.entity.code) || '', name: (x.entity && x.entity.name) || '', events: Number(x.event_cnt) || 0,
      score: Number(x.scores && x.scores.overall) || 0,
      signals: Object.keys(x.scores || {}).filter((k) => k !== 'overall').map((k) => k.replace(/\.median$/, '')),
    })).filter((o) => o.name).sort((a, b) => b.score - a.score).slice(0, 15);
  }

  function normalizeCve(v, kind) {
    const c = v && v.cve;
    if (!c || !c.id) return null;
    const m = c.metrics || {};
    const metric = (m.cvssMetricV31 || m.cvssMetricV40 || m.cvssMetricV30 || m.cvssMetricV2 || [])[0];
    const data = (metric && metric.cvssData) || {};
    const desc = ((c.descriptions || []).find((x) => x.lang === 'en') || {}).value || '';
    const cwes = [];
    (c.weaknesses || []).forEach((wk) => (wk.description || []).forEach((dd) => { if (dd.value && !cwes.includes(dd.value)) cwes.push(dd.value); }));
    return {
      id: c.id, kind, published: c.published || '', modified: c.lastModified || '', status: c.vulnStatus || '',
      score: Number(data.baseScore), severity: data.baseSeverity || (metric && metric.baseSeverity) || '', vector: data.vectorString || '',
      description: desc.slice(0, 2200), cwes: cwes.slice(0, 4),
      kevName: c.cisaVulnerabilityName || '', kevAdded: c.cisaExploitAdd || '', kevDue: c.cisaActionDue || '', kevAction: c.cisaRequiredAction || '',
      refs: (c.references || []).map((r) => r.url).filter(Boolean).slice(0, 6),
    };
  }

  async function fetchCyberLive() {
    const base = 'https://services.nvd.nist.gov/rest/json/cves/2.0?';
    const iso = (ms) => new Date(ms).toISOString().slice(0, 23);
    const now = Date.now();
    const kevRaw = await fetchJson(base + new URLSearchParams({ kevStartDate: iso(now - 30 * 86400000), kevEndDate: iso(now), resultsPerPage: '120' }), 20000);
    const kev = (kevRaw.vulnerabilities || []).map((v) => normalizeCve(v, 'kev')).filter(Boolean)
      .sort((a, b) => String(b.kevAdded).localeCompare(String(a.kevAdded)) || String(b.published).localeCompare(String(a.published))).slice(0, 12);
    let crit = [];
    try {
      const critRaw = await fetchJson(base + new URLSearchParams({ pubStartDate: iso(now - 3 * 86400000), pubEndDate: iso(now), cvssV3Severity: 'CRITICAL', resultsPerPage: '200' }), 20000);
      const seen = new Set(kev.map((k) => k.id));
      crit = (critRaw.vulnerabilities || []).map((v) => normalizeCve(v, 'critical')).filter((x) => x && !seen.has(x.id))
        .sort((a, b) => String(b.published).localeCompare(String(a.published))).slice(0, 12);
    } catch { /* KEV list alone is still useful */ }
    const out = [...kev, ...crit];
    if (!out.length) throw new Error('NVD returned no vulnerabilities');
    return out;
  }

  async function fetchTrendingLive() {
    let data = null;
    for (let back = 1; back <= 3 && !data; back += 1) {
      const d = new Date(Date.now() - back * 86400000);
      const ymd = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`;
      try {
        const raw = await fetchJson(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${ymd}`, 12000);
        if (raw && raw.items && raw.items[0]) data = { ymd, arts: raw.items[0].articles || [] };
      } catch { /* try the previous day */ }
    }
    if (!data) throw new Error('Wikipedia pageviews unavailable');
    const skip = /^(Main_Page|Special:|Wikipedia:|Portal:|File:|Help:|Talk:|Template:|Category:|User:|Draft:|-$)|xxx|porn|sex|nude|hentai|onlyfans/i;
    const top = data.arts.filter((a) => a && a.article && !skip.test(a.article)).slice(0, 15);
    const sums = await Promise.allSettled(top.map((a) => fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(a.article)}`, 10000)));
    return top.map((a, i) => {
      const s = sums[i].status === 'fulfilled' && sums[i].value ? sums[i].value : {};
      return {
        article: a.article, title: s.title || a.article.replace(/_/g, ' '), views: Number(a.views) || 0, rank: i + 1,
        date: data.ymd.replace(/\//g, '-'), description: s.description || '', extract: String(s.extract || '').slice(0, 1800),
        thumb: (s.thumbnail && s.thumbnail.source) || '',
        url: (s.content_urls && s.content_urls.desktop && s.content_urls.desktop.page) || `https://en.wikipedia.org/wiki/${encodeURIComponent(a.article)}`,
      };
    });
  }

  async function fetchTechLive() {
    const ids = await fetchJson('https://hacker-news.firebaseio.com/v0/topstories.json', 10000);
    if (!Array.isArray(ids)) throw new Error('Hacker News unavailable');
    const rows = await Promise.allSettled(ids.slice(0, 15).map((id) => fetchJson(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, 10000)));
    const out = rows.filter((r) => r.status === 'fulfilled' && r.value && r.value.title).map((r, i) => {
      const it = r.value;
      return {
        id: it.id, rank: i + 1, title: stripHtml(it.title), url: it.url || `https://news.ycombinator.com/item?id=${it.id}`,
        hnUrl: `https://news.ycombinator.com/item?id=${it.id}`, by: it.by || '', score: Number(it.score) || 0,
        comments: Number(it.descendants) || 0, time: (Number(it.time) || 0) * 1000, text: stripHtml(it.text || '').slice(0, 1800),
      };
    });
    if (!out.length) throw new Error('Hacker News returned no stories');
    return out;
  }

  /* detail builders for the reader */
  function detailLocal(l) {
    const c = l.current || {};
    const cond = wmo(c.weather_code, c.is_day);
    const today = l.daily[0] || {};
    const aq = l.aq || {};
    const [, aqText] = aqiLevel(Number(aq.us_aqi));
    const place = l.place || state.place;
    return {
      badge: 'LOCAL WEATHER', tone: 'cyan', accent: '#5cecff',
      title: `${place.name} · ${fmtTemp(c.temperature_2m)} ${cond.icon} ${cond.text}`,
      meta: `${place.region || ''}${l.timezone ? ` · local time zone ${l.tzAbbr || l.timezone}` : ''} · updated ${fmtEtShort(l.fetchedAt)}`,
      desc: `Feels like ${fmtTemp(c.apparent_temperature)}. Today ${fmtTemp(today.max)} / ${fmtTemp(today.min)}${Number.isFinite(today.pop) ? `, ${today.pop}% chance of precipitation` : ''}. Wind ${fmtWind(c.wind_speed_10m)} ${compass(c.wind_direction_10m)}, gusts ${fmtWind(c.wind_gusts_10m)}. Air quality: ${Number.isFinite(Number(aq.us_aqi)) ? `US AQI ${Math.round(aq.us_aqi)} (${aqText})` : 'not available'}.`,
      facts: [
        ['Temperature', fmtTemp(c.temperature_2m)], ['Feels like', fmtTemp(c.apparent_temperature)], ['Humidity', Number.isFinite(c.relative_humidity_2m) ? `${c.relative_humidity_2m}%` : '—'],
        ['Wind', `${fmtWind(c.wind_speed_10m)} ${compass(c.wind_direction_10m)}`], ['Gusts', fmtWind(c.wind_gusts_10m)], ['Pressure', Number.isFinite(c.pressure_msl) ? `${Math.round(c.pressure_msl)} hPa` : '—'],
        ['Cloud cover', Number.isFinite(c.cloud_cover) ? `${c.cloud_cover}%` : '—'], ['Precipitation now', fmtPrecip(c.precipitation)],
        ['US AQI', Number.isFinite(Number(aq.us_aqi)) ? `${Math.round(aq.us_aqi)} · ${aqText}` : '—'], ['PM2.5', Number.isFinite(aq.pm2_5) ? `${aq.pm2_5.toFixed(1)} µg/m³` : '—'],
        ['PM10', Number.isFinite(aq.pm10) ? `${aq.pm10.toFixed(1)} µg/m³` : '—'], ['Ozone', Number.isFinite(aq.ozone) ? `${Math.round(aq.ozone)} µg/m³` : '—'],
        ['UV index (max)', Number.isFinite(today.uv) ? today.uv.toFixed(1) : '—'], ['Sunrise / sunset (local)', today.sunrise ? `${today.sunrise} / ${today.sunset}` : '—'],
      ],
      tags: l.hourly.map((x) => `${x.local} · ${fmtDeg(x.temp)} ${wmo(x.code).icon}${Number.isFinite(x.pop) ? ` · ${x.pop}%` : ''}`),
      sections: [{ heading: 'Next 12 hours (local time) are listed below · 7-day outlook', text: l.daily.map((dd) => `${new Date(`${dd.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })} ${wmo(dd.code).icon} ${wmo(dd.code).text} ${fmtDeg(dd.max)}/${fmtDeg(dd.min)}${Number.isFinite(dd.pop) ? ` · ${dd.pop}%` : ''}`).join('  ·  ') }],
      bullets: (l.alerts || []).map((a) => `⚠ ${a.event} — ${a.severity} · until ${a.expires ? fmtEtShort(a.expires) : 'further notice'}`),
      note: 'Forecast and air quality from Open-Meteo (free, no key; CC BY 4.0, CAMS/ECMWF/NOAA models). Alerts for US locations from the National Weather Service. Not an official warning service — follow local authorities.',
      feedKey: 'local', link: place.cc === 'US' ? nwsUrl(place) : 'https://open-meteo.com/', linkLabel: place.cc === 'US' ? 'Open NWS forecast ↗' : 'About Open-Meteo ↗',
    };
  }

  function detailNws(a, local) {
    return {
      badge: `${String(a.severity).toUpperCase()} · NWS`, tone: a.severity === 'Extreme' ? 'red' : 'gold', accent: a.severity === 'Extreme' ? '#ff5f7a' : '#ffb454',
      title: a.headline || a.event, meta: `${a.event} · ${a.area.slice(0, 140)}${a.area.length > 140 ? '…' : ''}`,
      desc: a.description || `${a.event} issued by ${a.sender}.`,
      facts: [['Event', a.event], ['Severity', a.severity], ['Urgency', a.urgency], ['Certainty', a.certainty],
        ['Issued (Eastern)', a.sent ? fmtEtShort(a.sent) : '—'], ['Expires (Eastern)', a.expires ? fmtEtShort(a.expires) : 'Until further notice'], ['Issued by', a.sender]],
      sections: [a.instruction ? { heading: 'What to do', text: a.instruction } : null, { heading: 'Areas', text: a.area }].filter(Boolean),
      note: 'Official National Weather Service alert text shown in full inside Odin. Follow local emergency officials.',
      feedKey: local ? 'local' : 'nws', link: 'https://www.weather.gov/alerts', linkLabel: 'Open weather.gov alerts ↗',
    };
  }

  const IODA_SIGNAL = { bgp: 'BGP routing (announced networks)', 'ping-slash24': 'Active probing (responding hosts)', 'merit-nt': 'Darknet telescope traffic', gtr: 'Google product traffic' };
  function detailOutage(o) {
    return {
      badge: `INTERNET · ${o.code || 'NET'}`, tone: 'magenta', accent: '#ff67c8',
      title: `${o.name}: connectivity disruption signal`,
      meta: `${o.events} outage event${o.events === 1 ? '' : 's'} in the last 24h · ${o.signals.length} signal${o.signals.length === 1 ? '' : 's'} affected`,
      desc: `Georgia Tech's IODA project detected a drop in ${o.name}'s internet connectivity in the past 24 hours. Causes can include government shutdowns, power cuts, cable cuts, conflict damage or technical failures — IODA measures the drop, not the cause.`,
      facts: [['Country', `${o.name} (${o.code})`], ['Outage events (24h)', String(o.events)], ['Severity score', o.score ? o.score.toExponential(2) : '—'], ['Signals affected', o.signals.map((s) => IODA_SIGNAL[s] || s).join(' · ') || '—']],
      note: 'IODA (Internet Outage Detection and Analysis), Georgia Institute of Technology — free public API, no account. Scores are relative magnitudes, not user counts.',
      feedKey: 'outages', link: `https://ioda.inetintel.cc.gatech.edu/country/${encodeURIComponent(o.code)}`, linkLabel: 'Open IODA dashboard ↗',
    };
  }

  function detailCve(v) {
    const sev = v.severity || (v.kind === 'kev' ? 'EXPLOITED' : 'CRITICAL');
    return {
      badge: v.kind === 'kev' ? 'KNOWN EXPLOITED' : `CVSS ${Number.isFinite(v.score) ? v.score.toFixed(1) : ''} ${sev}`.trim(), tone: 'red', accent: '#ff5f7a',
      title: v.kevName ? `${v.id} · ${v.kevName}` : v.id,
      meta: `Published ${fmtEtShort(v.published)}${v.kevAdded ? ` · added to CISA KEV ${v.kevAdded}` : ''} · NVD status ${v.status || 'n/a'}`,
      desc: v.description || 'No description recorded yet.',
      facts: [['CVE', v.id], ['CVSS score', Number.isFinite(v.score) ? `${v.score.toFixed(1)} (${sev})` : 'Not yet scored'], ['Known exploited', v.kevAdded ? `Yes · CISA added ${v.kevAdded}` : 'Not in CISA KEV'],
        ['Fix due (US federal)', v.kevDue || '—'], ['Weakness', v.cwes.join(', ') || '—'], ['Last modified', v.modified ? fmtEtShort(v.modified) : '—']],
      sections: [v.kevAction ? { heading: 'CISA required action', text: v.kevAction } : null, v.vector ? { heading: 'CVSS vector', text: v.vector } : null].filter(Boolean),
      tags: v.refs.map((u) => hostOf(u) || u),
      note: 'Data from the NIST National Vulnerability Database (free API, no key), including CISA Known Exploited Vulnerabilities flags. Patch guidance comes from the vendor.',
      feedKey: 'cyber', link: `https://nvd.nist.gov/vuln/detail/${encodeURIComponent(v.id)}`, linkLabel: 'Open NVD record ↗',
    };
  }

  function detailTrend(t) {
    return {
      badge: `#${t.rank} · WIKIPEDIA`, tone: 'violet', accent: '#9d7dff', image: t.thumb,
      title: t.title, meta: `${fmtNumber(t.views)} views on ${t.date} (UTC)${t.description ? ` · ${t.description}` : ''}`,
      desc: t.extract || t.description || 'No summary available.',
      facts: [['Rank', `#${t.rank}`], ['Views (24h)', fmtNumber(t.views)], ['Day (UTC)', t.date], ['Source', 'English Wikipedia']],
      note: 'Article summary from Wikipedia (CC BY-SA 4.0) and pageview counts from the Wikimedia REST API — free, no account. Spikes often reflect breaking news, deaths, releases or sports.',
      feedKey: 'trending', link: t.url, linkLabel: 'Open full article ↗',
    };
  }

  function detailTech(t) {
    return {
      badge: `#${t.rank} · HACKER NEWS`, tone: 'green', accent: '#6ef2b4',
      title: t.title, meta: `${fmtNumber(t.score)} points · ${fmtNumber(t.comments)} comments · by ${t.by} · ${timeAgo(t.time)}`,
      desc: t.text || `Story submitted to Hacker News linking to ${hostOf(t.url) || 'a discussion thread'}.`,
      facts: [['Points', fmtNumber(t.score)], ['Comments', fmtNumber(t.comments)], ['Posted (Eastern)', fmtEtShort(t.time)], ['Links to', hostOf(t.url) || 'news.ycombinator.com']],
      note: 'Top stories from the official Hacker News Firebase API (free, no account). Opinions belong to their authors.',
      feedKey: 'tech', links: [{ href: t.hnUrl, label: 'HN discussion ↗' }, { href: t.url, label: 'Open article ↗' }],
    };
  }

  /* renderers */
  function badgeFor(key, count) {
    const st = (state.health[key] || {}).status;
    const cls = st === 'live' ? 'green' : st === 'snapshot' ? 'gold' : st === 'offline' ? 'red' : 'muted';
    if (st === 'loading' && count) return { cls: 'badge badge--muted', txt: `UPDATING · ${count}` };
    const txt = st === 'live' ? `LIVE${count != null ? ` · ${count}` : ''}` : st === 'snapshot' ? `SNAPSHOT${count != null ? ` · ${count}` : ''}` : st === 'offline' ? 'OFFLINE' : 'SYNC';
    return { cls: `badge badge--${cls}`, txt };
  }

  function renderLocal() {
    const panel = $('local-panel');
    if (!panel) return;
    const l = state.local;
    const place = (l && l.place) || state.place;
    $('local-place').textContent = place.name;
    $('local-place').title = place.region || '';
    $('local-unit').textContent = isC() ? '°C' : '°F';
    const b = badgeFor('local');
    $('local-state').className = b.cls;
    $('local-state').textContent = b.txt;
    const stats = $('local-stats');
    const days = $('local-days');
    const alerts = $('local-alerts');
    stats.textContent = ''; days.textContent = ''; alerts.textContent = '';
    if (!l || !l.current) {
      $('local-icon').textContent = '·';
      $('local-temp').textContent = '—';
      $('local-cond').textContent = (state.health.local || {}).status === 'offline' ? 'Forecast unavailable right now' : 'Loading forecast…';
      $('local-aqi').textContent = 'AQI —';
      $('local-aqi').dataset.level = '';
      return;
    }
    const c = l.current;
    const cond = wmo(c.weather_code, c.is_day);
    const today = l.daily[0] || {};
    $('local-icon').textContent = cond.icon;
    $('local-temp').textContent = fmtTemp(c.temperature_2m);
    $('local-cond').textContent = `${cond.text} · feels ${fmtTemp(c.apparent_temperature)} · H ${fmtDeg(today.max)} L ${fmtDeg(today.min)}`;
    const aqi = Number(l.aq && l.aq.us_aqi);
    const [lvl, lvlText] = aqiLevel(aqi);
    $('local-aqi').dataset.level = lvl;
    $('local-aqi').textContent = Number.isFinite(aqi) ? `AQI ${Math.round(aqi)} ${lvlText.split(' ')[0]}` : 'AQI n/a';
    [['Wind', `${fmtWind(c.wind_speed_10m)} ${compass(c.wind_direction_10m)}`], ['Humidity', `${c.relative_humidity_2m}%`],
      ['Rain', Number.isFinite(today.pop) ? `${today.pop}%` : '—'], ['UV', Number.isFinite(today.uv) ? today.uv.toFixed(0) : '—']].forEach(([k, v]) => {
      const cell = el('div', 'local-stat');
      cell.append(el('b', '', k), el('span', '', v));
      stats.appendChild(cell);
    });
    l.daily.slice(0, 7).forEach((dd, i) => {
      const cell = el('div', 'local-day');
      cell.title = `${wmo(dd.code).text}${Number.isFinite(dd.pop) ? ` · ${dd.pop}% precipitation` : ''}`;
      cell.append(el('b', '', i === 0 ? 'TODAY' : new Date(`${dd.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).toUpperCase()),
        el('i', '', wmo(dd.code).icon), el('strong', '', fmtDeg(dd.max)), el('span', '', fmtDeg(dd.min)));
      days.appendChild(cell);
    });
    (l.alerts || []).slice(0, 3).forEach((a, i) => {
      const li = el('li');
      const btn = el('button', 'local-alert');
      btn.type = 'button';
      btn.dataset.localAlert = String(i);
      btn.append(`⚠ ${a.event}`, el('small', '', `${a.severity} · until ${a.expires ? fmtEtShort(a.expires) : 'further notice'} · tap to read`));
      li.appendChild(btn);
      alerts.appendChild(li);
    });
  }

  function pulseItem(kind, idx, pill, color, title, sub, pct) {
    const li = el('li');
    const btn = el('button', 'pulse-item');
    btn.type = 'button';
    btn.dataset.pulseKind = kind;
    btn.dataset.idx = String(idx);
    const p = el('span', 'pulse-pill', pill);
    p.style.setProperty('--pc', color);
    const body = el('span', 'pulse-body');
    body.append(el('strong', '', title), el('span', '', sub));
    if (pct != null) {
      const bar = el('span', 'pulse-bar');
      const fill = el('i');
      fill.style.width = `${clamp(pct, 3, 100)}%`;
      bar.appendChild(fill);
      body.appendChild(bar);
    }
    btn.append(p, body);
    li.appendChild(btn);
    return li;
  }

  const PULSE = {
    nws: { list: () => state.nws, detail: (x) => detailNws(x, false), empty: 'No extreme or severe NWS alerts right now.' },
    outages: { list: () => state.outages, detail: detailOutage, empty: 'No country-level internet outages detected in the last 24h.' },
    cyber: { list: () => state.cyber, detail: detailCve, empty: 'No new exploited or critical vulnerabilities right now.' },
    trending: { list: () => state.trending, detail: detailTrend, empty: 'Wikipedia trends unavailable right now.' },
    tech: { list: () => state.tech, detail: detailTech, empty: 'Hacker News unavailable right now.' },
  };

  function renderPulse() {
    Object.keys(PULSE).forEach((key) => {
      const list = $(`pulse-${key}-list`);
      if (!list) return;
      const items = PULSE[key].list() || [];
      const b = badgeFor(key, items.length);
      $(`pulse-${key}-badge`).className = b.cls;
      $(`pulse-${key}-badge`).textContent = b.txt;
      list.textContent = '';
      if (!items.length) {
        const st = (state.health[key] || {}).status;
        list.appendChild(el('li', 'empty-state', st === 'loading' || st === 'idle' || !st ? 'Loading…' : PULSE[key].empty));
        return;
      }
      const maxLog = key === 'outages' ? Math.max(...items.map((o) => Math.log10(o.score + 1))) || 1 : 1;
      items.forEach((x, i) => {
        registerDetail(PULSE[key].detail(x).link || x.url, PULSE[key].detail(x));
        if (key === 'nws') list.appendChild(pulseItem(key, i, x.severity === 'Extreme' ? 'EXTR' : 'SEV', x.severity === 'Extreme' ? 'var(--red)' : 'var(--gold)', x.event, `${x.area.split(';').slice(0, 3).join(';')}${x.area.split(';').length > 3 ? '…' : ''} · ${timeAgo(x.sent)}`));
        else if (key === 'outages') list.appendChild(pulseItem(key, i, x.code || '—', 'var(--magenta)', x.name, `${x.events} event${x.events === 1 ? '' : 's'} · ${x.signals.map((s) => s.toUpperCase()).join(' · ')}`, (Math.log10(x.score + 1) / maxLog) * 100));
        else if (key === 'cyber') list.appendChild(pulseItem(key, i, x.kind === 'kev' ? 'KEV' : (Number.isFinite(x.score) ? x.score.toFixed(1) : 'CRIT'), x.kind === 'kev' ? 'var(--red)' : 'var(--gold)', x.kevName || `${x.id} · ${x.description.slice(0, 90)}`, `${x.id} · ${x.kind === 'kev' ? `exploited · added ${x.kevAdded}` : `critical · ${timeAgo(x.published)}`}`));
        else if (key === 'trending') list.appendChild(pulseItem(key, i, `#${x.rank}`, 'var(--violet)', x.title, `${fmtNumber(x.views)} views${x.description ? ` · ${x.description}` : ''}`));
        else list.appendChild(pulseItem(key, i, String(x.score), 'var(--green)', x.title, `${fmtNumber(x.comments)} comments · ${hostOf(x.url) || 'HN'} · ${timeAgo(x.time)}`));
      });
      const note = $(`pulse-${key}-note`);
      const h = state.health[key] || {};
      if (note && h.updatedAt) note.dataset.updated = String(h.updatedAt);
    });
  }

  function setPlace(place) {
    state.place = place;
    try { localStorage.setItem(LOC_KEY, JSON.stringify(place)); } catch { /* ignore */ }
    state.health.local = { status: 'loading' };
    renderLocal();
    fetchFeed('local').then(() => { recomputeFeedCount(); renderLocal(); renderFeedHealth(); updateHeader(); });
  }

  /* ── World news desk: running ticker + media monitor ─────────── */
  function headlineOutlets(items) {
    const counts = new Map();
    (items || []).forEach((it) => {
      const key = it.outletKey || 'other';
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const order = HEADLINE_SOURCES.map((src) => src.key).filter((key) => counts.has(key));
    counts.forEach((_, key) => { if (!order.includes(key)) order.push(key); });
    return order.map((key) => {
      const src = HEADLINE_SOURCE_BY_KEY[key] || {};
      return { key, label: src.short || key, full: src.label || key, color: src.color || '#5cecff', count: counts.get(key) };
    });
  }

  // Round-robin across outlets so the ticker and desk always mix sources instead of showing one feed's run.
  function headlineDeskItems() {
    const sorted = (Array.isArray(state.news) ? state.news : [])
      .filter((it) => it && it.title && it.url)
      .slice().sort((a, b) => (toMs(b.publishedAt) || 0) - (toMs(a.publishedAt) || 0));
    const byOutlet = new Map();
    sorted.forEach((it) => {
      const key = it.outletKey || 'other';
      if (!byOutlet.has(key)) byOutlet.set(key, []);
      byOutlet.get(key).push(it);
    });
    const order = HEADLINE_SOURCES.map((src) => src.key).filter((key) => byOutlet.has(key));
    byOutlet.forEach((_, key) => { if (!order.includes(key)) order.push(key); });
    const out = [];
    let added = true;
    while (added) {
      added = false;
      order.forEach((key) => {
        const q = byOutlet.get(key);
        if (q && q.length) { out.push(q.shift()); added = true; }
      });
    }
    return out;
  }

  function headlineStatus(items) {
    const h = state.health.news || { status: 'idle' };
    if (!items.length) return h.status === 'offline' ? 'offline' : 'loading';
    if (h.status === 'live') return 'live';
    if (h.status === 'snapshot') return 'snapshot';
    if (h.status === 'offline') return 'offline';
    return 'loading';
  }

  function headlineFreshness(status) {
    const h = state.health.news || {};
    if (!h.updatedAt) return '';
    return status === 'live' ? `updated ${timeAgo(h.updatedAt)}` : `snapshot checked ${timeAgo(h.updatedAt)}`;
  }

  function renderNewsTicker() {
    const ticker = $('news-ticker');
    const track = $('ticker-track');
    const stateEl = $('ticker-state');
    if (!ticker || !track) return;
    const items = headlineDeskItems().slice(0, 18);
    const all = Array.isArray(state.news) ? state.news : [];
    const status = headlineStatus(items);
    ticker.dataset.status = status;
    const outlets = headlineOutlets(all).length;
    if (stateEl) stateEl.textContent = status === 'live' ? `LIVE · ${items.length}` : status === 'snapshot' ? `SNAPSHOT · ${items.length}` : status === 'offline' ? 'OFFLINE' : items.length ? 'UPDATING' : 'SYNC';
    ticker.classList.toggle('is-paused', Boolean(state.tickerPaused));
    const pauseBtn = $('ticker-pause');
    if (pauseBtn) {
      pauseBtn.setAttribute('aria-pressed', state.tickerPaused ? 'true' : 'false');
      pauseBtn.setAttribute('aria-label', state.tickerPaused ? 'Resume headline ticker' : 'Pause headline ticker');
      pauseBtn.title = state.tickerPaused ? 'Resume ticker' : 'Pause ticker and browse';
      const icoPause = $('ticker-ico-pause');
      const icoPlay = $('ticker-ico-play');
      if (icoPause) icoPause.hidden = Boolean(state.tickerPaused);
      if (icoPlay) icoPlay.hidden = !state.tickerPaused;
    }
    ticker.title = items.length
      ? `${outlets} outlets · ${items.length} running headlines · ${headlineFreshness(status) || status}. Hover to pause, press the pause button to browse, select any headline to read it inside Odin.`
      : (status === 'offline' ? 'World headlines are unavailable right now.' : 'Acquiring live world headlines…');
    track.textContent = '';
    track.style.removeProperty('--ticker-duration');
    if (!items.length) {
      track.appendChild(el('span', 'news-ticker__idle mono', status === 'offline' ? 'World headlines unavailable right now.' : 'Acquiring live world headlines…'));
      return;
    }
    const buildGroup = (clone) => {
      const group = el('div', 'news-ticker__group');
      if (clone) { group.dataset.clone = 'true'; group.setAttribute('aria-hidden', 'true'); }
      items.forEach((it) => {
        const src = HEADLINE_SOURCE_BY_KEY[it.outletKey] || {};
        const tagText = it.outletKey === 'google' && it.source ? it.source : (src.short || it.source || it.outlet || 'World');
        const a = linkEl('ticker-item', it.url);
        if (clone) { a.tabIndex = -1; a.setAttribute('aria-hidden', 'true'); }
        const tag = el('span', 'ticker-item__src', tagText);
        tag.style.background = src.color || '#ffc857';
        a.append(tag, el('span', 'ticker-item__title', it.title || 'Untitled'));
        if (it.publishedAt) a.appendChild(el('span', 'ticker-item__time', fmtEtTime(it.publishedAt)));
        a.title = `${it.outlet || it.source || 'World'} · ${it.publishedAt ? fmtEtShort(it.publishedAt) : 'Recent'} — read inside Odin`;
        registerDetail(it.url, detailHeadline(it));
        group.appendChild(a);
      });
      return group;
    };
    track.append(buildGroup(false), buildGroup(true));
    // Estimated content width keeps the scroll speed calm (~72 px/s) at every viewport size.
    const width = items.reduce((sum, it) => sum + 200 + Math.min(120, String(it.title || '').length) * 6.4, 0);
    const secs = clamp(Math.round(width / 84), 32, 110);
    track.style.setProperty('--ticker-duration', `${secs}s`);
  }

  function renderWorldDesk() {
    const list = $('worlddesk-list');
    const filters = $('worlddesk-filters');
    const badge = $('worlddesk-state');
    const meta = $('worlddesk-meta');
    if (!list) return;
    const all = headlineDeskItems();
    const outlets = headlineOutlets(all);
    if (state.headlineOutlet && !outlets.some((o) => o.key === state.headlineOutlet)) state.headlineOutlet = '';
    const status = headlineStatus(all);
    if (badge) {
      badge.dataset.status = status;
      badge.className = `badge badge--${status === 'live' ? 'green' : status === 'snapshot' ? 'gold' : status === 'offline' ? 'red' : 'muted'}`;
      badge.textContent = status === 'live' ? 'LIVE' : status === 'snapshot' ? 'SNAPSHOT FALLBACK' : status === 'offline' ? 'OFFLINE' : all.length ? 'UPDATING' : 'SYNC';
    }
    if (meta) {
      if (!all.length) {
        meta.textContent = status === 'offline'
          ? 'World headlines are unavailable right now and the snapshot has no headline slice yet.'
          : 'Listening to free public RSS feeds from 10 world outlets…';
      } else {
        const fresh = headlineFreshness(status);
        const kind = status === 'snapshot' ? 'saved headlines (offline copy)' : status === 'live' ? 'live headlines' : 'headlines';
        meta.textContent = `${outlets.length} outlets · ${all.length} ${kind}${fresh ? ` · ${fresh}` : ''} · select any headline to read it inside Odin`;
      }
    }
    if (filters) {
      filters.textContent = '';
      if (all.length) {
        const addChip = (key, label, count, color) => {
          const active = state.headlineOutlet === key;
          const btn = el('button', `chip worlddesk-chip${active ? ' is-active' : ''}`);
          btn.type = 'button';
          btn.dataset.outlet = key;
          btn.setAttribute('role', 'tab');
          btn.setAttribute('aria-selected', active ? 'true' : 'false');
          if (color) {
            const dot = el('span', 'worlddesk-chip__dot');
            dot.style.background = color;
            dot.style.color = color;
            btn.appendChild(dot);
          }
          btn.appendChild(document.createTextNode(`${label} · ${count}`));
          filters.appendChild(btn);
        };
        addChip('', 'All', all.length, '');
        outlets.forEach((o) => addChip(o.key, o.label, o.count, o.color));
      }
    }
    list.textContent = '';
    if (!all.length) {
      list.appendChild(el('div', 'empty-state', status === 'offline' ? 'World headlines are unavailable right now.' : 'Acquiring live world headlines…'));
      return;
    }
    const filtered = state.headlineOutlet ? all.filter((it) => (it.outletKey || 'other') === state.headlineOutlet) : all;
    filtered.slice(0, 8).forEach((it) => {
      const src = HEADLINE_SOURCE_BY_KEY[it.outletKey] || {};
      const card = linkEl('headline-card', it.url);
      card.dataset.outlet = it.outletKey || 'other';
      registerDetail(it.url, detailHeadline(it));
      const top = el('div', 'headline-card__top');
      const tag = el('span', 'outlet-tag', it.outletKey === 'google' && it.source ? it.source : (src.short || it.source || it.outlet || 'World'));
      tag.style.setProperty('--oc', src.color || 'var(--cyan)');
      top.append(tag, el('span', 'headline-card__time mono', it.publishedAt ? `${fmtEtShort(it.publishedAt)} · ${timeAgo(it.publishedAt)}` : 'Recent'));
      card.appendChild(top);
      card.appendChild(el('h3', 'headline-card__title', it.title || 'Untitled'));
      if (it.summary) card.appendChild(el('p', 'headline-card__summary', it.summary));
      const foot = el('div', 'headline-card__foot');
      const pub = it.outletKey === 'google' ? 'Google News index' : (it.outlet || it.source || 'World desk');
      foot.append(el('span', 'headline-card__pub', pub), el('span', '', 'Read in Odin →'));
      card.appendChild(foot);
      list.appendChild(card);
    });
  }

  function renderHeadlines() {
    renderNewsTicker();
    renderWorldDesk();
  }

  /* ── Intel: WHO, GDACS, Live TV, newswire ────────────────────── */
  function emptyLi(text) {
    return el('li', 'empty-state', text);
  }

  function renderWho() {
    const list = $('who-list');
    list.textContent = '';
    if (!state.who.length) {
      list.appendChild(emptyLi(state.refreshing ? 'Loading WHO outbreak briefs…' : 'WHO outbreak briefs are unavailable right now.'));
      return;
    }
    state.who.forEach((w) => {
      const li = el('li');
      const a = linkEl('outbreak-card', w.url);
      registerDetail(w.url, detailWho(w));
      const meta = el('div', 'outbreak-meta');
      meta.appendChild(el('span', `tag ${w.country ? 'tag--country' : ''}`, w.country || 'Multi-region'));
      meta.appendChild(el('span', '', timeAgo(w.publishedAt)));
      a.appendChild(meta);
      a.appendChild(el('h3', 'outbreak-title', w.title));
      if (w.summary) a.appendChild(el('p', 'outbreak-summary', w.summary));
      const foot = el('div', 'outbreak-foot');
      foot.appendChild(el('span', '', `WHO · ${fmtEtShort(w.publishedAt, false)}${w.lat != null ? ' · mapped' : ''}`));
      foot.appendChild(el('span', '', 'Read in Odin →'));
      a.appendChild(foot);
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  function renderGdacs() {
    const summary = $('gdacs-summary');
    const list = $('gdacs-list');
    summary.textContent = '';
    list.textContent = '';
    if (!state.gdacs.length) {
      list.appendChild(emptyLi(state.refreshing ? 'Scanning GDACS alerts…' : 'GDACS alerts are unavailable right now.'));
      return;
    }
    const counts = { Red: 0, Orange: 0, Green: 0 };
    state.gdacs.forEach((e) => { counts[e.alertLevel] += 1; });
    const stats = [
      ['Red', counts.Red, 'mini-stat--red'],
      ['Orange', counts.Orange, 'mini-stat--orange'],
      ['Green', counts.Green, 'mini-stat--green'],
      ['Tracked', state.gdacs.length, ''],
    ];
    stats.forEach(([label, value, cls]) => {
      const span = el('span', `mini-stat ${cls}`);
      span.append(`${label} `, el('strong', '', String(value)));
      summary.appendChild(span);
    });
    state.gdacs.slice().sort(gdacsSort).slice(0, 12).forEach((e) => {
      const li = el('li');
      const a = linkEl('disaster-row', e.url);
      registerDetail(e.url, detailGdacs(e));
      const sev = e.alertLevel === 'Red' ? 'red' : e.alertLevel === 'Orange' ? 'orange' : 'green';
      const pill = el('span', `severity-pill severity-pill--${sev}`, e.alertLevel === 'Orange' ? 'ORNG' : e.alertLevel.slice(0, 3).toUpperCase());
      const body = el('span', 'disaster-body');
      body.append(
        el('span', 'disaster-name', e.name),
        el('span', 'disaster-meta', `${e.typeLabel}${e.country ? ` · ${e.country}` : ''} · ${timeAgo(e.fromDate)} · score ${e.alertScore.toFixed(1)}`),
      );
      a.append(pill, body, el('span', 'disaster-arrow', '→'));
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  function renderTv() {
    const grid = $('tv-grid');
    if (!grid) return;
    grid.textContent = '';
    const countLabel = $('tv-count-label');
    if (countLabel) countLabel.textContent = `${ODIN.liveTv.length} official channels · plays in-app`;
    ODIN.liveTv.forEach((ch) => {
      const btn = el('button', 'tv-card');
      btn.type = 'button';
      btn.dataset.channel = ch.name;
      btn.style.setProperty('--tv-c1', ch.c1);
      btn.style.setProperty('--tv-c2', ch.c2);
      btn.setAttribute('aria-label', `Play ${ch.name} live inside Odin`);
      const top = el('div', 'tv-top');
      const flags = el('span', 'tv-flags');
      flags.append(el('span', 'tv-live', 'LIVE'), el('span', 'tv-play', '▶'));
      top.append(el('span', 'tv-mono', ch.mono), flags);
      const meta = el('span', 'tv-meta');
      meta.append(`${ch.region} · `, el('span', 'tv-focus', ch.focus));
      btn.append(top, el('span', 'tv-name', ch.name), meta);
      grid.appendChild(btn);
    });
  }

  /* ── Live TV: in-app player modal ────────────────────────────── */
  let tvReturnFocus = null;

  // Play the exact live video first (the channel "live_stream" form fails for broadcasters running
  // several streams at once, e.g. NASA and Iran International). Fresh IDs come from snapshot.tv,
  // which the snapshot builder resolves every 2 hours; the channel form is the last resort.
  function tvSources(ch) {
    const origin = /^https?:$/.test(location.protocol) ? `&origin=${encodeURIComponent(location.origin)}` : '';
    const params = `autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1${origin}`;
    const fresh = state.snapshot && state.snapshot.tv && state.snapshot.tv[ch.channel];
    const ids = [];
    [fresh && fresh.video, ch.video].forEach((id) => { if (id && /^[\w-]{11}$/.test(id) && !ids.includes(id)) ids.push(id); });
    const out = ids.map((id, i) => ({ label: i === 0 && fresh && fresh.video === id ? 'latest live video' : 'saved live video', src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${params}` }));
    if (ch.channel) out.push({ label: 'channel live feed', src: `https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(ch.channel)}&${params}` });
    return out;
  }

  function loadTvSource(idx, auto) {
    const ch = ODIN.liveTv.find((c) => c.name === state.tvChannel);
    const frame = $('tv-player-frame');
    if (!ch || !frame) return;
    const sources = tvSources(ch);
    if (!sources.length) { frame.src = 'about:blank'; return; }
    state.tvSourceIdx = ((idx % sources.length) + sources.length) % sources.length;
    const src = sources[state.tvSourceIdx];
    frame.src = src.src;
    const info = $('tv-player-source');
    if (info) info.textContent = `SOURCE ${state.tvSourceIdx + 1}/${sources.length} · ${src.label}${auto ? ' · switched automatically after a playback error' : ''}`;
    const retry = $('tv-player-retry');
    if (retry) retry.hidden = sources.length < 2;
  }

  // YouTube's embed reports errors over postMessage once we subscribe; move to the next source.
  function initTvErrorWatch() {
    const frame = $('tv-player-frame');
    if (!frame) return;
    frame.addEventListener('load', () => {
      if (!state.tvChannel || !frame.contentWindow) return;
      try { frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'odin-tv', channel: 'widget' }), '*'); } catch { /* ignore */ }
    });
    window.addEventListener('message', (e) => {
      if (!/youtube(-nocookie)?\.com$/.test(String(e.origin).replace(/^https?:\/\//, '').split(':')[0])) return;
      if (e.source !== frame.contentWindow || !state.tvChannel) return;
      let data = e.data;
      try { if (typeof data === 'string') data = JSON.parse(data); } catch { return; }
      if (!data || data.event !== 'onError') return;
      const ch = ODIN.liveTv.find((c) => c.name === state.tvChannel);
      const total = ch ? tvSources(ch).length : 0;
      if (state.tvSourceIdx + 1 < total) loadTvSource(state.tvSourceIdx + 1, true);
      else {
        const info = $('tv-player-source');
        if (info) info.textContent = 'This broadcaster is not streaming in embeddable form right now — try "Open on YouTube" or another channel.';
      }
    });
  }

  function renderTvPlayerChips() {
    const row = $('tv-player-chips');
    if (!row) return;
    row.textContent = '';
    ODIN.liveTv.forEach((ch) => {
      const btn = el('button', `chip tv-chip${ch.name === state.tvChannel ? ' is-active' : ''}`, ch.mono);
      btn.type = 'button';
      btn.dataset.channel = ch.name;
      btn.title = ch.name;
      btn.setAttribute('aria-label', `Switch to ${ch.name}`);
      btn.setAttribute('aria-pressed', ch.name === state.tvChannel ? 'true' : 'false');
      row.appendChild(btn);
    });
  }

  function openTvPlayer(name) {
    const ch = ODIN.liveTv.find((c) => c.name === name);
    if (!ch) return;
    const modal = $('tv-player');
    const frame = $('tv-player-frame');
    if (!modal || !frame) return;
    if (modal.hidden) tvReturnFocus = document.activeElement;
    state.tvChannel = ch.name;
    $('tv-player-title').textContent = ch.name;
    $('tv-player-meta').textContent = `${ch.region} · ${ch.focus}`;
    $('tv-player-ext').href = safeHref(ch.url, 'https://www.youtube.com/');
    modal.style.setProperty('--tv-c1', ch.c1);
    modal.style.setProperty('--tv-c2', ch.c2);
    frame.title = `${ch.name} live stream`;
    loadTvSource(0, false);
    modal.hidden = false;
    modal.classList.add('is-open');
    document.body.classList.add('tv-player-open');
    renderTvPlayerChips();
    const close = $('tv-player-close');
    if (close) close.focus({ preventScroll: true });
  }

  function closeTvPlayer() {
    const modal = $('tv-player');
    if (!modal || modal.hidden) return;
    const frame = $('tv-player-frame');
    // Clearing the iframe stops audio/video playback immediately.
    if (frame) frame.src = 'about:blank';
    modal.classList.remove('is-open');
    modal.hidden = true;
    document.body.classList.remove('tv-player-open');
    state.tvChannel = null;
    if (tvReturnFocus && typeof tvReturnFocus.focus === 'function') {
      tvReturnFocus.focus({ preventScroll: true });
    }
    tvReturnFocus = null;
  }

  /* ── FMI: dataset explorer, charts, DISARM reference, research feed ── */
  const FMI_SOURCE_LABEL = { euvsdisinfo: 'EUvsDisinfo', dfrlab: 'DFRLab', eudisinfo: 'EU DisinfoLab', bellingcat: 'Bellingcat', chinaobservers: 'China Observers (CHOICE)', mapinfluence: 'MapInfluenCE (AMO)' };
  const FMI_WIRE_SOURCE_LABEL = { googlenews: 'Google News', gdelt: 'GDELT' };
  let fmiCache = null;
  let fmiControlsFor = null;

  function getFmiModel() {
    const fmi = fmiDataset();
    if (!fmi) return null;
    if (fmiCache && fmiCache.fmi === fmi) return fmiCache;
    const fields = Array.isArray(fmi.fields) ? fmi.fields : [];
    const ix = Object.fromEntries(fields.map((key, i) => [key, i]));
    const techByCode = new Map((fmi.techniques || []).map((t) => [t.code, t]));
    const tacticById = new Map((fmi.tactics || []).map((t) => [t.id, t]));
    const incidents = (fmi.incidents || []).map((row) => {
      const get = (k) => row[ix[k]];
      const y = get('y');
      const p = get('p');
      const ttp = Array.isArray(get('ttp')) ? get('ttp') : [];
      const item = {
        id: get('id') || '', t: get('t') || '', d: get('d') || '',
        y: y == null ? null : Number(y), p: p == null ? null : Number(p),
        a: get('a') || '', at: get('at') || '', an: get('an') || '', c: get('c') || '', it: get('it') || '',
        si: get('si') || '', cf: get('cf') || '', sc: get('sc') || '', ttp,
        corr: Boolean(get('corr')), resp: Boolean(get('resp')), dt: get('dt') || '', doc: get('doc') || '',
      };
      item.year = item.y != null ? item.y : item.p;
      item.yearIsIncident = item.y != null;
      item.hay = `${item.t} ${item.d} ${item.a} ${item.c} ${item.si} ${item.at} ${item.an} ${item.it} ${item.doc} ${ttp.join(' ')}`.toLowerCase();
      return item;
    });
    fmiCache = { fmi, techByCode, tacticById, incidents };
    return fmiCache;
  }

  function renderFmi() {
    const fmi = fmiDataset();
    renderFmiKpis(fmi);
    if (fmi) {
      initFmiControls(fmi);
      renderFmiProfile(fmi);
      renderFmiPatterns(fmi);
      renderFmiTactics(fmi);
      renderFmiExplorer();
    } else {
      const list = $('fmi-incident-list');
      if (list) {
        list.textContent = '';
        list.appendChild(el('div', 'empty-state', 'FMI dataset unavailable — run scripts/update-snapshot.mjs to rebuild snapshot.json.'));
      }
      const note = $('fmi-explorer-note');
      if (note) note.textContent = 'No bundled FMI dataset was found in snapshot.json.';
    }
    renderFmiWire();
    renderFmiNews();
  }

  function renderFmiKpis(fmi) {
    const box = $('fmi-kpis');
    if (!box) return;
    box.textContent = '';
    if (!fmi || !fmi.dataset) {
      const card = el('div', 'kpi kpi--magenta');
      card.append(el('span', 'kpi__value mono', '—'), el('span', 'kpi__label', 'FMI dataset unavailable'));
      box.appendChild(card);
      return;
    }
    const d = fmi.dataset;
    const m = d.meta || {};
    const total = Number(m.incidents || d.total) || 1;
    const named = (fmi.states || []).reduce((sum, s) => sum + s.count, 0);
    const items = [
      { value: fmtNumber(total), label: 'Attributed incidents', sub: `${fmtNumber(m.rows)} source-event rows`, tone: 'magenta' },
      { value: fmtNumber(m.documents), label: 'Source documents', sub: `${fmtNumber(m.sourceIdentities)} source identities`, tone: 'violet' },
      { value: fmtNumber(m.institutions), label: 'Reporting institutions', sub: `${fmtNumber(m.institutionsWithJurisdiction)} with jurisdiction`, tone: 'cyan' },
      { value: m.latencyMedian != null ? `${m.latencyMedian} yr` : '—', label: 'Median disclosure lag', sub: `${m.latencySameYearPct}% published same year`, tone: 'amber' },
      { value: m.corroboratedPct != null ? `${m.corroboratedPct}%` : '—', label: 'Strictly corroborated', sub: `${fmtNumber(m.corroborated)} incidents · ${fmtNumber(m.corroboratedIndependent)} independent`, tone: 'green' },
      { value: fmtNumber(named), label: 'Named attributed state', sub: `${Math.round((named / total) * 100)}% of release · ${(fmi.states || []).length} states`, tone: 'blue' },
    ];
    items.forEach((it) => {
      const card = el('div', `kpi kpi--${it.tone} fmi-kpi`);
      card.append(el('span', 'kpi__value mono', it.value), el('span', 'kpi__label', it.label), el('span', 'fmi-kpi__sub', it.sub));
      box.appendChild(card);
    });
    const attr = $('fmi-attribution-text');
    if (attr && d.attribution) attr.textContent = d.attribution;
  }

  function initFmiControls(fmi) {
    const chips = $('fmi-actor-chips');
    const sel = $('fmi-ttp-select');
    if (!chips || !sel) return;
    if (fmiControlsFor !== fmi) {
      fmiControlsFor = fmi;
      chips.textContent = '';
      const addChip = (value, label) => {
        const btn = el('button', 'chip', label);
        btn.type = 'button';
        btn.dataset.actor = value;
        btn.setAttribute('aria-pressed', 'false');
        chips.appendChild(btn);
      };
      addChip('', 'All states');
      (fmi.states || []).forEach((s) => addChip(s.name, `${s.name} · ${fmtNumber(s.count)}`));
      addChip('__none__', 'No state named');

      sel.textContent = '';
      const all = el('option', '', 'All DISARM techniques');
      all.value = '';
      sel.appendChild(all);
      (fmi.techniques || []).forEach((t) => {
        const opt = el('option', '', `${t.code} · ${t.name} (${fmtNumber(t.count)})`);
        opt.value = t.code;
        sel.appendChild(opt);
      });
    }
    const validTtp = (fmi.techniques || []).some((t) => t.code === state.fmiUi.technique);
    if (!validTtp) state.fmiUi.technique = '';
    sel.value = state.fmiUi.technique;
    syncFmiChips();
  }

  function syncFmiChips() {
    $$('#fmi-actor-chips [data-actor]').forEach((chip) => {
      const active = (chip.dataset.actor || '') === (state.fmiUi.actor || '');
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function fmiBarRow(label, value, max, opts = {}) {
    const row = el(opts.tag || 'div', `fmi-bar-row${opts.attr ? ' fmi-bar-row--btn' : ''}`);
    if (opts.attr) {
      row.setAttribute(opts.attr.name, opts.attr.value);
      row.setAttribute('role', 'button');
      row.tabIndex = 0;
      row.title = opts.title || '';
    }
    const head = el('div', 'fmi-bar-head');
    const name = el('span', 'fmi-bar-name');
    if (opts.code) name.append(el('em', 'fmi-bar-code mono', opts.code), ' ', label);
    else name.textContent = label;
    head.append(name, el('span', 'fmi-bar-val mono', fmtNumber(value)));
    const track = el('div', 'fmi-bar-track');
    const fill = el('div', 'fmi-bar-fill');
    fill.style.width = `${Math.max(2, Math.round((value / Math.max(1, max)) * 100))}%`;
    if (opts.tone) fill.dataset.tone = opts.tone;
    track.appendChild(fill);
    row.append(head, track);
    return row;
  }

  function renderFmiProfile(fmi) {
    const statesBox = $('fmi-states-bars');
    const targetsBox = $('fmi-targets-bars');
    const actorsBox = $('fmi-actor-types');
    if (!statesBox || !targetsBox || !actorsBox) return;
    const total = Number((fmi.dataset.meta && fmi.dataset.meta.incidents) || fmi.dataset.total) || 1;
    const named = (fmi.states || []).reduce((sum, s) => sum + s.count, 0);
    const share = $('fmi-named-share');
    if (share) share.textContent = `${Math.round((named / total) * 100)}% · ${fmtNumber(total - named)} unnamed`;

    statesBox.textContent = '';
    const states = (fmi.states || []).slice(0, 8);
    const stateMax = states.length ? states[0].count : 1;
    states.forEach((s) => statesBox.appendChild(fmiBarRow(s.name, s.count, stateMax, {
      tone: 'magenta', attr: { name: 'data-fmi-actor', value: s.name }, title: `Filter incidents attributed to ${s.name}`,
    })));
    if (!states.length) statesBox.appendChild(el('p', 'muted-xs', 'No named attributed states in this release.'));

    targetsBox.textContent = '';
    const targets = (fmi.targets || []).slice(0, 10);
    const targetMax = targets.length ? targets[0].count : 1;
    targets.forEach((t) => targetsBox.appendChild(fmiBarRow(t.name, t.count, targetMax, {
      tone: 'cyan', attr: { name: 'data-fmi-target', value: t.name }, title: `Search incidents naming ${t.name} as a target`,
    })));

    actorsBox.textContent = '';
    (fmi.actorCategories || []).forEach((a) => {
      const pill = el('span', 'fmi-pill');
      pill.append(document.createTextNode(a.label), el('strong', 'mono', fmtNumber(a.count)));
      actorsBox.appendChild(pill);
    });
  }

  function renderFmiPatterns(fmi) {
    const chart = $('fmi-year-chart');
    const techBox = $('fmi-tech-bars');
    if (!chart || !techBox) return;
    const yearMap = new Map((fmi.years || []).map(([y, c]) => [Number(y), Number(c)]));
    const startYear = 2014;
    const endYear = 2026;
    const series = [];
    for (let y = startYear; y <= endYear; y += 1) series.push([y, yearMap.get(y) || 0]);
    const max = Math.max(1, ...series.map(([, c]) => c));
    chart.textContent = '';
    series.forEach(([y, c]) => {
      const col = el('div', 'fmi-year-col');
      col.title = `${y}: ${fmtNumber(c)} attributed incidents${y === endYear ? ' (release year, partial)' : ''}`;
      const val = el('span', 'fmi-year-val mono', fmtNumber(c));
      const bar = el('span', 'fmi-year-bar');
      bar.style.height = `${Math.max(3, (c / max) * 100)}%`;
      if (y === endYear) bar.classList.add('is-partial');
      col.append(val, bar, el('span', 'fmi-year-label mono', String(y).slice(2)));
      chart.appendChild(col);
    });
    const peak = series.slice().sort((a, b) => b[1] - a[1])[0] || [endYear, 0];
    const peakLabel = $('fmi-year-peak');
    if (peakLabel) peakLabel.textContent = `PEAK ${peak[0]} · ${fmtNumber(peak[1])}`;
    if (!$('fmi-year-note')) {
      const noteEl = el('p', 'fmi-year-note muted-xs', 'Incident year, falling back to publication year when no incident year is recorded. 2026 is partial (release year).');
      noteEl.id = 'fmi-year-note';
      chart.insertAdjacentElement('afterend', noteEl);
    }

    techBox.textContent = '';
    const techs = (fmi.techniques || []).slice(0, 8);
    const techMax = techs.length ? techs[0].count : 1;
    techs.forEach((t) => {
      const meta = (fmi.tactics || []).find((x) => x.id === t.tacticId);
      const row = fmiBarRow(t.name, t.count, techMax, { code: t.code, tone: 'violet' });
      if (meta) row.title = `${t.code} ${t.name} · ${meta.id} ${meta.name}`;
      techBox.appendChild(row);
    });
  }

  function renderFmiTactics(fmi) {
    const box = $('fmi-tactics');
    if (!box) return;
    box.textContent = '';
    const tactics = (fmi.tactics || []).slice().sort((a, b) => (b.count - a.count) || a.id.localeCompare(b.id));
    if (!tactics.length) {
      box.appendChild(el('div', 'empty-state', 'DISARM tactics reference unavailable.'));
      return;
    }
    tactics.forEach((t, i) => {
      const det = el('details', 'fmi-tactic');
      if (i === 0) det.open = true;
      const sum = el('summary', 'fmi-tactic__sum');
      sum.append(
        el('span', 'fmi-tactic__id mono', t.id),
        el('span', 'fmi-tactic__name', t.name),
        el('span', 'fmi-tactic__count mono', `${fmtNumber(t.count)} incident${t.count === 1 ? '' : 's'}`),
      );
      det.appendChild(sum);
      const body = el('div', 'fmi-tactic__body');
      if (t.summary) body.appendChild(el('p', 'fmi-tactic__desc', t.summary));
      const techs = (fmi.techniques || []).filter((x) => x.tacticId === t.id).sort((a, b) => b.count - a.count);
      const wrap = el('div', 'fmi-tactic__techs');
      techs.forEach((x) => {
        const row = el('div', 'fmi-tactic__tech');
        row.append(el('span', 'mono fmi-tactic__code', x.code), el('span', 'fmi-tactic__techname', x.name), el('span', 'mono fmi-tactic__techcount', fmtNumber(x.count)));
        wrap.appendChild(row);
      });
      if (!techs.length) wrap.appendChild(el('p', 'muted-xs', 'No technique in this tactic is tagged in the current dataset.'));
      body.appendChild(wrap);
      det.appendChild(body);
      box.appendChild(det);
    });
  }

  function buildFmiIncidentCard(model, inc) {
    const card = el('article', 'fmi-inc');
    card.dataset.incidentId = inc.id || '';
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `Open in-app details for ${inc.t || 'attributed incident'}`);
    const top = el('div', 'fmi-inc__top');
    const year = el('span', 'fmi-inc__year mono', inc.yearIsIncident ? String(inc.year) : `pub. ${inc.year}`);
    year.title = inc.yearIsIncident ? `Incident year ${inc.y} · published ${inc.p || 'n/a'}` : `Incident year not recorded · published ${inc.p || 'n/a'}`;
    top.appendChild(year);
    top.appendChild(el('span', `fmi-badge ${inc.a ? 'fmi-badge--actor' : 'fmi-badge--none'}`, inc.a || 'No state named'));
    top.appendChild(el('span', 'fmi-inc__arrow', '→'));
    top.appendChild(inc.c ? el('span', 'fmi-badge fmi-badge--target', inc.c) : el('span', 'fmi-badge fmi-badge--none', 'Target not named'));
    const conf = String(inc.cf || 'Unknown').toLowerCase();
    top.appendChild(el('span', `fmi-badge fmi-badge--conf fmi-conf--${conf}`, `${inc.cf || 'Unknown'} confidence`));
    card.appendChild(top);

    card.appendChild(el('h3', 'fmi-inc__title', inc.t || 'Untitled incident'));
    if (inc.d) card.appendChild(el('p', 'fmi-inc__desc', inc.d));

    if (inc.ttp.length) {
      const tags = el('div', 'fmi-inc__tags');
      inc.ttp.slice(0, 5).forEach((code) => {
        const meta = model.techByCode.get(code);
        const tactic = meta ? model.tacticById.get(meta.tacticId) : null;
        const tag = el('span', 'fmi-ttp', meta ? `${code} · ${meta.name}` : code);
        tag.title = meta ? `${code} ${meta.name}${tactic ? ` · ${tactic.id} ${tactic.name}` : ''}` : code;
        tags.appendChild(tag);
      });
      if (inc.ttp.length > 5) {
        const more = el('span', 'fmi-ttp fmi-ttp--more', `+${inc.ttp.length - 5} more`);
        more.title = inc.ttp.slice(5).map((code) => {
          const meta = model.techByCode.get(code);
          return meta ? `${code} ${meta.name}` : code;
        }).join('\n');
        tags.appendChild(more);
      }
      card.appendChild(tags);
    }

    const meta = el('div', 'fmi-inc__meta');
    const src = el('span', 'fmi-inc__source');
    src.append(el('span', 'fmi-inc__meta-key', 'REPORTED BY '), document.createTextNode(inc.si || 'institution not recorded'));
    meta.appendChild(src);
    const flags = el('span', 'fmi-inc__flags');
    if (inc.sc) flags.appendChild(el('span', 'fmi-flag', inc.sc));
    if (inc.corr) flags.appendChild(el('span', 'fmi-flag fmi-flag--corr', 'Corroborated'));
    if (inc.resp) flags.appendChild(el('span', 'fmi-flag fmi-flag--resp', 'Official response'));
    if (inc.dt) flags.appendChild(el('span', 'fmi-flag', inc.dt));
    meta.appendChild(flags);
    card.appendChild(meta);
    if (inc.doc) {
      const doc = el('div', 'fmi-inc__doc mono');
      doc.append(el('span', 'fmi-inc__meta-key', 'SOURCE DOC '), document.createTextNode(inc.doc));
      card.appendChild(doc);
    }
    return card;
  }

  function renderFmiExplorer() {
    const model = getFmiModel();
    const list = $('fmi-incident-list');
    if (!model || !list) return;
    const ui = state.fmiUi;
    const tokens = String(ui.query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filtered = model.incidents.filter((inc) => {
      if (ui.actor === '__none__') { if (inc.a) return false; }
      else if (ui.actor && inc.a !== ui.actor) return false;
      if (ui.technique && !inc.ttp.includes(ui.technique)) return false;
      if (tokens.length && !tokens.every((tok) => inc.hay.includes(tok))) return false;
      return true;
    });
    const shown = filtered.slice(0, ui.limit);
    list.textContent = '';
    if (!shown.length) {
      list.appendChild(el('div', 'empty-state', 'No incidents in the 360 most-recent records match these filters. Try clearing a filter.'));
    } else {
      const frag = document.createDocumentFragment();
      shown.forEach((inc) => frag.appendChild(buildFmiIncidentCard(model, inc)));
      list.appendChild(frag);
    }
    const hasFilter = Boolean(ui.actor || String(ui.query || '').trim() || ui.technique);
    const reset = $('fmi-reset-btn');
    if (reset) reset.hidden = !hasFilter;
    const count = $('fmi-result-count');
    if (count) {
      count.textContent = filtered.length
        ? `Showing ${shown.length} of ${fmtNumber(filtered.length)} match${filtered.length === 1 ? '' : 'es'} · ${fmtNumber(model.incidents.length)} most-recent records`
        : `No matches · ${fmtNumber(model.incidents.length)} most-recent records`;
    }
    const more = $('fmi-more-btn');
    if (more) {
      more.hidden = filtered.length <= shown.length;
      const left = filtered.length - shown.length;
      more.textContent = left > 0 ? `Load ${Math.min(12, left)} more incident${Math.min(12, left) === 1 ? '' : 's'}` : 'Load more incidents';
    }
    const tag = $('fmi-explorer-tag');
    if (tag) tag.textContent = `${fmtNumber(model.incidents.length)} RECENT`;
    const note = $('fmi-explorer-note');
    if (note) {
      const total = Number(model.fmi.dataset.total) || model.incidents.length;
      note.textContent = hasFilter
        ? `Filters search the ${fmtNumber(model.incidents.length)} most recently dated records in the bundled snapshot. Charts on the right always describe the full ${fmtNumber(total)}-record release.`
        : `Snapshot explorer: the ${fmtNumber(model.incidents.length)} most recently dated records of the ${fmtNumber(total)}-record release. Full-release statistics are aggregated in the panels on the right.`;
    }
    const sel = $('fmi-ttp-select');
    if (sel) sel.value = state.fmiUi.technique;
    const search = $('fmi-search');
    if (search && document.activeElement !== search && search.value !== state.fmiUi.query) search.value = state.fmiUi.query;
  }

  function resetFmiFilters() {
    state.fmiUi.actor = '';
    state.fmiUi.query = '';
    state.fmiUi.technique = '';
    state.fmiUi.limit = 12;
    const search = $('fmi-search');
    if (search) search.value = '';
    const sel = $('fmi-ttp-select');
    if (sel) sel.value = '';
    syncFmiChips();
    renderFmiExplorer();
  }

  function scrollToFmiExplorer() {
    const target = document.querySelector('.fmi-explorer');
    if (target) target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  function renderFmiWire() {
    const list = $('fmi-wire-list');
    const filters = $('fmi-wire-filters');
    const badge = $('fmi-wire-health');
    const stamp = $('fmi-wire-stamp');
    if (!list) return;
    const items = Array.isArray(state.fmiWire) ? state.fmiWire : [];
    const h = state.health.fmiWire || { status: 'idle' };
    if (badge) {
      const tone = h.status === 'live' ? 'green' : h.status === 'snapshot' ? 'amber' : h.status === 'offline' ? 'red' : 'muted';
      const label = h.status === 'live' ? `LIVE · ${items.length} ITEMS` : h.status === 'snapshot' ? `SNAPSHOT · ${items.length} ITEMS` : h.status === 'offline' ? 'OFFLINE' : h.status === 'loading' ? 'SYNCING' : 'IDLE';
      badge.className = `badge badge--${tone}`;
      badge.textContent = label;
      badge.title = h.error ? `Snapshot fallback active: ${h.error}` : 'Live headlines fetched from Google News RSS (via rss2json) and GDELT DOC 2.0';
    }
    if (stamp) {
      const snapMs = toMs(state.snapshot && state.snapshot.fmi && state.snapshot.fmi.wireUpdatedAt);
      if (h.status === 'live') stamp.textContent = `Fetched live at ${fmtEtShort(Date.now())}.`;
      else if (h.status === 'snapshot' && Number.isFinite(snapMs)) stamp.textContent = `Showing the snapshot wire rebuilt at ${fmtEtShort(snapMs)}.`;
      else if (h.status === 'snapshot') stamp.textContent = 'Showing the bundled snapshot wire.';
      else if (h.status === 'offline') stamp.textContent = 'Realtime wire unavailable right now.';
      else stamp.textContent = '';
    }
    const sources = [];
    const counts = new Map();
    items.forEach((it) => {
      const key = it.sourceKey || 'other';
      if (!counts.has(key)) { counts.set(key, 0); sources.push(key); }
      counts.set(key, counts.get(key) + 1);
    });
    if (state.fmiUi.wireSource && !counts.has(state.fmiUi.wireSource)) state.fmiUi.wireSource = '';
    if (filters) {
      filters.textContent = '';
      const addChip = (value, label) => {
        const btn = el('button', `chip${state.fmiUi.wireSource === value ? ' is-active' : ''}`, label);
        btn.type = 'button';
        btn.dataset.wireSource = value;
        btn.setAttribute('aria-pressed', state.fmiUi.wireSource === value ? 'true' : 'false');
        filters.appendChild(btn);
      };
      addChip('', `All wire · ${items.length}`);
      sources.forEach((key) => addChip(key, `${FMI_WIRE_SOURCE_LABEL[key] || key} · ${counts.get(key)}`));
    }
    const filtered = state.fmiUi.wireSource ? items.filter((it) => (it.sourceKey || 'other') === state.fmiUi.wireSource) : items;
    const pageSize = 6;
    const limit = Math.max(pageSize, Number(state.fmiUi.wireLimit) || pageSize);
    const shown = filtered.slice(0, limit);
    const more = $('fmi-wire-more-btn');
    if (more) {
      const left = filtered.length - shown.length;
      more.hidden = left <= 0;
      if (left > 0) more.textContent = `Load ${Math.min(pageSize, left)} more wire item${Math.min(pageSize, left) === 1 ? '' : 's'} (${left} remaining)`;
    }
    list.textContent = '';
    if (!shown.length) {
      list.appendChild(el('div', 'empty-state', state.refreshing ? 'Loading the realtime wire…' : 'No realtime wire items available right now.'));
      return;
    }
    shown.forEach((it) => {
      const key = it.sourceKey || 'other';
      const card = linkEl(`fmi-wire-card fmi-wire-card--${key}`, it.url);
      registerDetail(it.url, detailFmiWire(it));
      const top = el('div', 'fmi-wire-card__top');
      const origin = el('span', `fmi-source-tag fmi-source-tag--${key}`, FMI_WIRE_SOURCE_LABEL[key] || 'Wire');
      top.append(origin, el('span', 'fmi-wire-card__date mono', it.publishedAt ? fmtEtShort(it.publishedAt) : 'Recent'));
      card.appendChild(top);
      card.appendChild(el('h3', 'fmi-wire-card__title', it.title || 'Untitled'));
      if (it.summary) card.appendChild(el('p', 'fmi-wire-card__summary', it.summary));
      const foot = el('div', 'fmi-wire-card__foot');
      const via = el('span', 'fmi-wire-card__via', it.source ? `via ${it.source}` : 'Third-party report');
      if (it.source) via.title = it.source;
      foot.append(via, el('span', '', 'Read in Odin →'));
      card.appendChild(foot);
      list.appendChild(card);
    });
  }

  function renderFmiNews() {
    const list = $('fmi-news-list');
    const filters = $('fmi-news-filters');
    const badge = $('fmi-news-health');
    if (!list) return;
    const items = Array.isArray(state.fmiNews) ? state.fmiNews : [];
    const h = state.health.fmiNews || { status: 'idle' };
    if (badge) {
      const tone = h.status === 'live' ? 'green' : h.status === 'snapshot' ? 'amber' : h.status === 'offline' ? 'red' : 'muted';
      const label = h.status === 'live' ? `LIVE · ${items.length} ITEMS` : h.status === 'snapshot' ? `SNAPSHOT · ${items.length} ITEMS` : h.status === 'offline' ? 'OFFLINE' : h.status === 'loading' ? 'SYNCING' : 'IDLE';
      badge.className = `badge badge--${tone}`;
      badge.textContent = label;
      badge.title = h.error ? `Fallback active: ${h.error}` : 'Live research feeds: EUvsDisinfo, DFRLab, EU DisinfoLab, Bellingcat, China Observers (CHOICE) and MapInfluenCE (AMO)';
    }
    const sources = [];
    const counts = new Map();
    items.forEach((it) => {
      const key = it.sourceKey || 'other';
      if (!counts.has(key)) { counts.set(key, 0); sources.push(key); }
      counts.set(key, counts.get(key) + 1);
    });
    if (state.fmiUi.newsSource && !counts.has(state.fmiUi.newsSource)) state.fmiUi.newsSource = '';
    if (filters) {
      filters.textContent = '';
      const addChip = (value, label) => {
        const btn = el('button', `chip${state.fmiUi.newsSource === value ? ' is-active' : ''}`, label);
        btn.type = 'button';
        btn.dataset.source = value;
        btn.setAttribute('aria-pressed', state.fmiUi.newsSource === value ? 'true' : 'false');
        filters.appendChild(btn);
      };
      addChip('', `All publishers · ${items.length}`);
      sources.forEach((key) => addChip(key, `${FMI_SOURCE_LABEL[key] || key} · ${counts.get(key)}`));
    }
    const filtered = state.fmiUi.newsSource ? items.filter((it) => (it.sourceKey || 'other') === state.fmiUi.newsSource) : items;
    const pageSize = 9;
    const newsLimit = Math.max(pageSize, Number(state.fmiUi.newsLimit) || pageSize);
    const shown = filtered.slice(0, newsLimit);
    const more = $('fmi-news-more-btn');
    if (more) {
      const left = filtered.length - shown.length;
      more.hidden = left <= 0;
      if (left > 0) more.textContent = `Load ${Math.min(pageSize, left)} more research item${Math.min(pageSize, left) === 1 ? '' : 's'} (${left} remaining)`;
    }
    list.textContent = '';
    if (!shown.length) {
      const empty = el('div', 'empty-state', state.refreshing ? 'Loading research feeds…' : 'No research items available right now.');
      list.appendChild(empty);
      return;
    }
    shown.forEach((it) => {
      const key = it.sourceKey || 'other';
      const card = linkEl(`fmi-news-card fmi-news-card--${key}`, it.url);
      registerDetail(it.url, detailFmiNews(it));
      const top = el('div', 'fmi-news-card__top');
      top.append(el('span', `fmi-source-tag fmi-source-tag--${key}`, it.source || FMI_SOURCE_LABEL[key] || 'Research'));
      const when = it.publishedAt ? `${fmtEtShort(it.publishedAt, false)} · ${timeAgo(it.publishedAt)}` : 'Recent';
      top.appendChild(el('span', 'fmi-news-card__date mono', when));
      card.appendChild(top);
      card.appendChild(el('h3', 'fmi-news-card__title', it.title || 'Untitled'));
      if (it.summary) card.appendChild(el('p', 'fmi-news-card__summary', it.summary));
      const foot = el('div', 'fmi-news-card__foot');
      foot.append(el('span', '', 'Read in Odin'), el('span', '', '→'));
      card.appendChild(foot);
      list.appendChild(card);
    });
  }

  /* ── FMI databases: fmi-db.json merges every database Odin uses (live + curated, all actors). ── */
  const FMI_DB_PAGE = 12;
  const fmiDb = {
    status: 'idle', error: '', data: null, cases: [], srcById: new Map(), controlsFor: null,
    ui: { query: '', src: '', actor: '', target: '', kind: '', year: '', europe: false, limit: FMI_DB_PAGE },
  };

  async function ensureFmiDb(force = false) {
    if (fmiDb.status === 'loading' || (fmiDb.status === 'ready' && !force)) return;
    fmiDb.status = 'loading';
    renderFmiDb();
    try {
      const res = await fetch('fmi-db.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const fields = Array.isArray(data.fields) ? data.fields : [];
      const ix = Object.fromEntries(fields.map((k, i) => [k, i]));
      const arr = (v) => (Array.isArray(v) ? v : v ? [v] : []);
      fmiDb.srcById = new Map((data.sources || []).map((s) => [s.id, s]));
      fmiDb.cases = (data.cases || []).map((r) => {
        const g = (k) => (ix[k] === undefined ? null : r[ix[k]]);
        const c = {
          id: g('id') || '', src: g('src') || '', t: g('t') || '', d: g('d') || '', q: g('q') || '', dt: g('dt') ? String(g('dt')) : '',
          a: g('a') || '', an: g('an') || '', at: g('at') || '', tg: arr(g('tg')), eu: Boolean(g('eu')), k: g('k') || '',
          ttp: arr(g('ttp')), pl: arr(g('pl')), u: g('u') || '', rt: g('rt') || '', pg: g('pg') ? String(g('pg')) : '',
          cf: g('cf') || '', sc: g('sc') || '', attr: g('attr') || '', nr: arr(g('nr')), tt: g('tt') || '',
        };
        c.year = parseInt(c.dt, 10) || null;
        const src = fmiDb.srcById.get(c.src);
        c.hay = `${c.t} ${c.d} ${c.q} ${c.a} ${c.an} ${c.at} ${c.tg.join(' ')} ${c.k} ${c.ttp.join(' ')} ${c.pl.join(' ')} ${c.rt} ${c.attr} ${c.nr.join(' ')} ${c.tt} ${src ? `${src.name} ${src.publisher}` : ''}`.toLowerCase();
        return c;
      }).sort((x, y) => ((y.year || 0) - (x.year || 0)) || String(y.dt).localeCompare(String(x.dt)) || x.src.localeCompare(y.src));
      fmiDb.data = data;
      fmiDb.status = 'ready';
      fmiDb.error = '';
    } catch (err) {
      fmiDb.status = fmiDb.data ? 'ready' : 'error';
      fmiDb.error = err && err.message ? err.message : 'unavailable';
    }
    renderFmiDb();
  }

  function fmiDbSourceLabel(id, short = false) {
    const s = fmiDb.srcById.get(id);
    if (!s) return id;
    return short ? (s.short || s.publisher || s.name) : s.name;
  }

  function fmiDbFiltered() {
    const ui = fmiDb.ui;
    const tokens = String(ui.query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const fromYear = Number(ui.year) || 0;
    return fmiDb.cases.filter((c) => {
      if (ui.src && c.src !== ui.src) return false;
      if (ui.actor === '__none__') { if (c.a) return false; } else if (ui.actor && c.a !== ui.actor) return false;
      if (ui.target && !c.tg.includes(ui.target)) return false;
      if (ui.kind && c.k !== ui.kind) return false;
      if (fromYear && (!c.year || c.year < fromYear)) return false;
      if (ui.europe && !c.eu) return false;
      if (tokens.length && !tokens.every((tok) => c.hay.includes(tok))) return false;
      return true;
    });
  }

  function initFmiDbControls() {
    if (fmiDb.controlsFor === fmiDb.data) return;
    fmiDb.controlsFor = fmiDb.data;
    const fill = (id, allLabel, entries) => {
      const sel = $(id);
      if (!sel) return;
      sel.textContent = '';
      const all = el('option', '', allLabel);
      all.value = '';
      sel.appendChild(all);
      entries.forEach(([value, label]) => {
        const opt = el('option', '', label);
        opt.value = value;
        sel.appendChild(opt);
      });
    };
    const tally = (fn) => {
      const m = new Map();
      fmiDb.cases.forEach((c) => [].concat(fn(c)).forEach((k) => { if (k) m.set(k, (m.get(k) || 0) + 1); }));
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    fill('fmi-db-src', 'All databases', (fmiDb.data.sources || []).filter((s) => s.count && s.id !== 'china_index' && s.kind !== 'reference').map((s) => [s.id, `${s.name} (${fmtNumber(s.count)})`]));
    fill('fmi-db-actor', 'All actors', [...tally((c) => c.a).map(([k, n]) => [k, `${k} (${fmtNumber(n)})`]), ['__none__', 'No state named']]);
    fill('fmi-db-target', 'All targets', tally((c) => c.tg).slice(0, 150).map(([k, n]) => [k, `${k} (${fmtNumber(n)})`]));
    fill('fmi-db-kind', 'All kinds', tally((c) => c.k).map(([k, n]) => [k, `${humanKey(k)} (${fmtNumber(n)})`]));
    const years = [...new Set(fmiDb.cases.map((c) => c.year).filter((y) => y && y >= 1990 && y <= 2100))].sort((a, b) => b - a);
    fill('fmi-db-year', 'Any year', years.map((y) => [String(y), `${y} or later`]));
  }

  function syncFmiDbControls() {
    const ui = fmiDb.ui;
    [['fmi-db-src', ui.src], ['fmi-db-actor', ui.actor], ['fmi-db-target', ui.target], ['fmi-db-kind', ui.kind], ['fmi-db-year', ui.year]].forEach(([id, v]) => {
      const sel = $(id);
      if (sel && sel.value !== v) sel.value = v;
    });
    const eu = $('fmi-db-europe');
    if (eu) eu.checked = ui.europe;
    const search = $('fmi-db-search');
    if (search && document.activeElement !== search && search.value !== ui.query) search.value = ui.query;
  }

  function fmiDbHasFilter() {
    const ui = fmiDb.ui;
    return Boolean(ui.query.trim() || ui.src || ui.actor || ui.target || ui.kind || ui.year || ui.europe);
  }

  function renderFmiDb() {
    const list = $('fmi-db-list');
    if (!list) return;
    const badge = $('fmi-db-health');
    const note = $('fmi-db-note');
    if (fmiDb.status !== 'ready') {
      if (badge) {
        badge.className = `badge badge--${fmiDb.status === 'error' ? 'red' : 'muted'}`;
        badge.textContent = fmiDb.status === 'error' ? 'UNAVAILABLE' : 'LOADING';
      }
      if (note) note.textContent = fmiDb.status === 'error' ? `The database index could not be loaded (${fmiDb.error}). It is cached for offline use after the first successful load.` : 'Loading every FMI database Odin uses…';
      list.textContent = '';
      list.appendChild(el('div', 'empty-state', fmiDb.status === 'error' ? 'Database index unavailable right now.' : 'Loading the case index…'));
      return;
    }
    const data = fmiDb.data;
    const sources = data.sources || [];
    const live = sources.filter((s) => s.mode === 'live');
    const curated = sources.filter((s) => s.mode !== 'live');
    if (badge) {
      const stale = sources.some((s) => s.status === 'stale');
      badge.className = `badge badge--${stale ? 'amber' : 'green'}`;
      badge.textContent = `${sources.length} DATABASES · ${fmtNumber(fmiDb.cases.length)} RECORDS`;
      badge.title = `${live.length} live (refreshed automatically every 2 hours) · ${curated.length} curated from published reports${fmiDb.error ? ` · last refresh failed: ${fmiDb.error}` : ''}`;
    }
    if (note) {
      note.textContent = `One searchable index across ${sources.length} databases and reports: ${live.length} live open datasets refreshed automatically every 2 hours, and ${curated.length} curated sources (official, platform and research reports, every actor) shown as short summaries with a short quote and a link to the original. Attribution is always the publisher's finding, not Odin's. Index last changed ${data.builtAt ? fmtEtShort(data.builtAt) : 'recently'}.`;
    }
    initFmiDbControls();
    syncFmiDbControls();
    renderFmiDbSources();

    const filtered = fmiDbFiltered();
    const shown = filtered.slice(0, fmiDb.ui.limit);
    list.textContent = '';
    if (!shown.length) {
      list.appendChild(el('div', 'empty-state', 'No records match these filters. Try clearing a filter.'));
    } else {
      const frag = document.createDocumentFragment();
      shown.forEach((c) => frag.appendChild(buildFmiDbCard(c)));
      list.appendChild(frag);
    }
    const count = $('fmi-db-count');
    if (count) count.textContent = filtered.length ? `Showing ${shown.length} of ${fmtNumber(filtered.length)} match${filtered.length === 1 ? '' : 'es'} · ${fmtNumber(fmiDb.cases.length)} records` : `No matches · ${fmtNumber(fmiDb.cases.length)} records`;
    const reset = $('fmi-db-reset');
    if (reset) reset.hidden = !fmiDbHasFilter();
    const more = $('fmi-db-more');
    if (more) {
      const left = filtered.length - shown.length;
      more.hidden = left <= 0;
      if (left > 0) more.textContent = `Load ${Math.min(FMI_DB_PAGE, left)} more (${fmtNumber(left)} remaining)`;
    }
    renderFmiDbReference();
  }

  function renderFmiDbSources() {
    const box = $('fmi-db-sources');
    if (!box) return;
    box.textContent = '';
    (fmiDb.data.sources || []).forEach((s) => {
      const isTable = s.id === 'china_index' || s.kind === 'reference';
      const isLink = s.kind === 'link';
      const btn = el('button', `fmi-db-src${fmiDb.ui.src === s.id ? ' is-active' : ''}${isTable || isLink ? ' fmi-db-src--ref' : ''}`);
      btn.type = 'button';
      btn.dataset.dbSrc = isTable || isLink ? '' : s.id;
      if (isTable) btn.dataset.dbRef = s.id;
      if (isLink) btn.dataset.dbLink = s.id;
      btn.setAttribute('aria-pressed', fmiDb.ui.src === s.id ? 'true' : 'false');
      const top = el('span', 'fmi-db-src__top');
      top.append(
        el('span', `fmi-source-tag ${s.mode === 'live' ? 'fmi-source-tag--tool' : isLink ? 'fmi-source-tag--bellingcat' : 'fmi-source-tag--eudisinfo'}`, s.mode === 'live' ? (s.status === 'stale' ? 'Live · stale' : 'Live') : isLink ? 'Link' : 'Curated'),
        el('span', 'fmi-db-src__count mono', isLink ? 'open tracker ↗' : isTable ? `${fmtNumber(s.count || 0)} rows` : `${fmtNumber(s.count || 0)}${s.europe ? ` · ${fmtNumber(s.europe)} EU` : ''}`),
      );
      btn.append(top, el('span', 'fmi-db-src__name', s.name), el('span', 'fmi-db-src__pub', `${s.publisher || ''}${s.licence ? ` · ${s.licence}` : ''}`));
      btn.title = `${s.name}${s.note ? ` — ${s.note}` : ''}`;
      box.appendChild(btn);
    });
  }

  function buildFmiDbCard(c) {
    const card = el('article', 'fmi-inc fmi-db-case');
    card.dataset.caseId = c.id;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `Open in-app details for ${c.t || 'record'}`);
    const top = el('div', 'fmi-inc__top');
    top.appendChild(el('span', 'fmi-inc__year mono', c.dt ? String(c.dt).slice(0, 10) : 'n.d.'));
    top.appendChild(el('span', 'fmi-source-tag', fmiDbSourceLabel(c.src, true)));
    top.appendChild(el('span', `fmi-badge ${c.a ? 'fmi-badge--actor' : 'fmi-badge--none'}`, c.a || (c.an ? humanKey(c.an) : 'Actor not named')));
    if (c.tg.length) {
      top.appendChild(el('span', 'fmi-inc__arrow', '→'));
      top.appendChild(el('span', 'fmi-badge fmi-badge--target', c.tg.slice(0, 2).join(', ') + (c.tg.length > 2 ? ` +${c.tg.length - 2}` : '')));
    }
    if (c.cf) top.appendChild(el('span', `fmi-badge fmi-badge--conf fmi-conf--${String(c.cf).toLowerCase()}`, `${c.cf} confidence`));
    card.appendChild(top);
    card.appendChild(el('h3', 'fmi-inc__title', c.t || 'Untitled record'));
    if (c.d) card.appendChild(el('p', 'fmi-inc__desc', c.d));
    else if (c.q) card.appendChild(el('p', 'fmi-inc__desc', `“${c.q}”`));
    const meta = el('div', 'fmi-inc__meta');
    const srcLine = el('span', 'fmi-inc__source');
    srcLine.append(el('span', 'fmi-inc__meta-key', c.attr ? 'REPORTED BY ' : 'SOURCE '), document.createTextNode(c.attr || c.rt || fmiDbSourceLabel(c.src)));
    meta.appendChild(srcLine);
    const flags = el('span', 'fmi-inc__flags');
    if (c.k) flags.appendChild(el('span', 'fmi-flag', humanKey(c.k)));
    if (c.an && c.a) flags.appendChild(el('span', 'fmi-flag', humanKey(c.an)));
    if (/alleged/i.test(c.attr)) flags.appendChild(el('span', 'fmi-flag', 'Alleged'));
    if (c.eu) flags.appendChild(el('span', 'fmi-flag fmi-flag--resp', 'Europe'));
    meta.appendChild(flags);
    card.appendChild(meta);
    return card;
  }

  function detailFmiCase(c) {
    const src = fmiDb.srcById.get(c.src) || { name: c.src };
    const model = getFmiModel();
    const techRows = c.ttp.map((code) => {
      const meta = model && model.techByCode.get(code);
      return meta ? `${code} · ${meta.name}` : code;
    });
    const policyNote = src.policy === 'open-licence'
      ? `Openly licensed data (${src.licence || 'see source'}).`
      : src.policy === 'title+link-only'
        ? 'Title and link only — read the full item at the publisher.'
        : 'Summary written for Odin from the published source; the quote is a short verbatim excerpt. Findings belong to the publisher.';
    const allegation = /isd|authoritarian interference/i.test(`${src.id} ${src.name}`) ? ' Entries from this tracker are allegations as reported, not proven facts.' : '';
    return {
      badge: `FMI DATABASE · ${String(src.name || c.src).toUpperCase().slice(0, 48)}`, tone: 'cyan', accent: '#5cecff',
      title: c.t || 'Untitled record',
      meta: `${c.a || c.an || 'Actor not named'}${c.tg.length ? ` → ${c.tg.join(', ')}` : ''}${c.dt ? ` · ${c.dt}` : ''}`,
      desc: c.d || (c.q ? '' : 'No summary is stored for this record. Open the original for full details.'),
      facts: [
        ['Database', src.name],
        ['Publisher', src.publisher || '—'],
        ['Attributed state', c.a || 'Not named'],
        ['Actor', c.an ? (c.an.includes('_') ? humanKey(c.an) : c.an) : '—'],
        ['Actor type', c.at ? humanKey(c.at) : '—'],
        ['Targets', c.tg.join(', ') || '—'],
        ['Date', c.dt || '—'],
        ['Kind', c.k ? humanKey(c.k) : '—'],
        ['Confidence', c.cf || '—'],
        ['Scale / scope', c.sc || '—'],
        ['Platforms', c.pl.join(', ') || '—'],
        ['Reported by / attribution', c.attr || '—'],
        ['Report', c.rt || '—'],
        ['Page', c.pg || '—'],
        ['Europe relevant', c.eu ? 'Yes' : 'No'],
        ['Record ID', c.id],
        ['Licence / terms', src.licence || 'See publisher'],
      ],
      sections: [
        c.q ? { heading: 'Short quote from the source', text: `“${c.q}”` } : null,
        c.tt ? { heading: 'Methods', text: c.tt } : null,
        c.nr.length ? { heading: 'Narratives', text: c.nr.join('  ·  ') } : null,
        techRows.length ? { heading: `DISARM techniques (${techRows.length})`, text: techRows.join('  ·  ') } : null,
        src.note ? { heading: 'About this database', text: src.note } : null,
      ].filter(Boolean),
      note: `${policyNote}${allegation} Attribution reflects the publisher's finding — not real-time detection and not Odin's own conclusion.`,
      source: `${src.name} · ${src.mode === 'live' ? 'live database' : 'curated from published reports'}`,
      link: safeHref(c.u, '') || src.url,
      linkLabel: 'Open original source ↗',
    };
  }

  function renderFmiDbReference() {
    const box = $('fmi-db-ref');
    if (!box || !fmiDb.data) return;
    const ref = fmiDb.data.reference || {};
    box.textContent = '';
    const euOnly = fmiDb.ui.europe;
    const block = (id, title, sub, onCsv) => {
      const det = el('details', 'fmi-db-refblock');
      det.id = `fmi-ref-${id}`;
      const sum = el('summary', 'fmi-db-refblock__sum');
      sum.append(el('span', 'fmi-db-refblock__title', title), el('span', 'fmi-db-refblock__sub mono', sub));
      det.appendChild(sum);
      const bar = el('div', 'fmi-result-bar');
      bar.appendChild(el('span', 'muted-xs', euOnly ? 'Showing Europe only (toggle above)' : 'All countries'));
      const csv = el('button', 'fmi-csv', 'Export CSV');
      csv.type = 'button';
      csv.addEventListener('click', onCsv);
      bar.appendChild(csv);
      det.appendChild(bar);
      box.appendChild(det);
      return det;
    };

    const ci = ref.chinaIndex;
    if (ci && Array.isArray(ci.rows) && ci.rows.length) {
      const rows = ci.rows.filter((r) => !euOnly || r.eu);
      const det = block('china-index', 'China Index 2024 · PRC influence by country', `${rows.length} COUNTRIES · DOUBLETHINK LAB · CC BY-SA 4.0`, () => {
        downloadCsv('odin-china-index-2024.csv', ['rank', 'country', 'region', 'overall_pct', 'raw_score', 'top_domains', ...ci.domains.map((d) => `${d}_pct`), 'europe', 'url'],
          rows.map((r) => [r.rank, r.country, r.region, r.overall, r.raw, (r.top || []).join('; '), ...ci.domains.map((d) => r.domains[d]), r.eu ? 'yes' : 'no', r.url]));
      });
      const wrap = el('div', 'fmi-bars');
      const max = rows.length ? rows[0].overall : 100;
      rows.slice(0, 20).forEach((r) => {
        const rowEl = fmiBarRow(`${r.country} · #${r.rank}`, r.overall, max, { tone: 'magenta' });
        rowEl.title = `${r.country}: ${r.overall}% overall · strongest domains: ${(r.top || []).join(', ')}`;
        const val = rowEl.querySelector('.fmi-bar-val');
        if (val) val.textContent = `${r.overall}%`;
        wrap.appendChild(rowEl);
      });
      det.appendChild(wrap);
      det.appendChild(el('p', 'fmi-note', 'Share of China Index indicators showing PRC influence (exposure, pressure and alignment). Survey-based expert assessment, not an incident count. Source: Doublethink Lab, china-index.io.'));
    }

    (ref.tables || []).forEach((tbl) => {
      if (!tbl || !Array.isArray(tbl.rows) || !tbl.rows.length) return;
      const cols = tbl.columns || [];
      const ci2 = cols.indexOf(tbl.countBy || 'country');
      const euIx = cols.indexOf('europe');
      const rows = tbl.rows.filter((r) => !euOnly || (euIx >= 0 ? r[euIx] : true));
      const det = block(tbl.id, tbl.title, `${rows.length} ROWS · ${String(tbl.publisher || '').toUpperCase()}${tbl.licence ? ` · ${String(tbl.licence).toUpperCase()}` : ''}`, () => {
        downloadCsv(`odin-${tbl.id}.csv`, cols, rows);
      });
      if (ci2 >= 0) {
        const m = new Map();
        rows.forEach((r) => { const k = r[ci2] || 'Unknown'; m.set(k, (m.get(k) || 0) + 1); });
        const top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
        const wrap = el('div', 'fmi-bars');
        top.forEach(([k, n]) => wrap.appendChild(fmiBarRow(k, n, top[0][1], { tone: 'cyan' })));
        det.appendChild(wrap);
      }
      if (tbl.note) det.appendChild(el('p', 'fmi-note', tbl.note));
    });
  }

  function csvCell(v) {
    const s = Array.isArray(v) ? v.join('; ') : v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function downloadCsv(filename, headers, rows) {
    const text = `\uFEFF${[headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
    const bridge = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.odinSave;
    if (bridge) {
      bridge.postMessage({ filename, text });
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(`Downloaded ${filename} (${fmtNumber(rows.length)} rows)`);
  }

  const FMI_DB_CSV_HEADERS = ['id', 'database', 'publisher', 'date', 'title', 'summary', 'quote', 'attributed_state', 'actor', 'actor_type', 'targets',
    'europe_relevant', 'kind', 'disarm_techniques', 'methods', 'narratives', 'platforms', 'confidence', 'scale_or_scope', 'reported_by_or_attribution', 'report', 'page', 'url', 'licence_or_terms'];
  function fmiDbCsvRow(c) {
    const s = fmiDb.srcById.get(c.src) || {};
    return [c.id, s.name || c.src, s.publisher || '', c.dt, c.t, c.d, c.q, c.a, c.an, c.at, c.tg, c.eu ? 'yes' : 'no', c.k, c.ttp, c.tt, c.nr, c.pl, c.cf, c.sc, c.attr, c.rt, c.pg, c.u, s.licence || ''];
  }

  function exportFmiDbCsv() {
    if (fmiDb.status !== 'ready') { toast('The database index is still loading'); return; }
    const rows = fmiDbFiltered();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(`odin-fmi-databases-${stamp}.csv`, FMI_DB_CSV_HEADERS, rows.map(fmiDbCsvRow));
  }

  function exportFmiExplorerCsv() {
    const ui = state.fmiUi;
    const tokens = String(ui.query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const stamp = new Date().toISOString().slice(0, 10);
    if (fmiDb.status === 'ready') {
      const rows = fmiDb.cases.filter((c) => {
        if (c.src !== 'deconspirator') return false;
        if (ui.actor === '__none__') { if (c.a) return false; } else if (ui.actor && c.a !== ui.actor) return false;
        if (ui.technique && !c.ttp.includes(ui.technique)) return false;
        if (tokens.length && !tokens.every((tok) => c.hay.includes(tok))) return false;
        return true;
      });
      downloadCsv(`odin-fmi-incidents-${stamp}.csv`, FMI_DB_CSV_HEADERS, rows.map(fmiDbCsvRow));
      return;
    }
    const model = getFmiModel();
    if (!model) { toast('FMI dataset unavailable'); return; }
    const rows = model.incidents.filter((inc) => {
      if (ui.actor === '__none__') { if (inc.a) return false; } else if (ui.actor && inc.a !== ui.actor) return false;
      if (ui.technique && !inc.ttp.includes(ui.technique)) return false;
      if (tokens.length && !tokens.every((tok) => inc.hay.includes(tok))) return false;
      return true;
    });
    downloadCsv(`odin-fmi-incidents-recent-${stamp}.csv`,
      ['id', 'title', 'description', 'incident_year', 'published_year', 'attributed_state', 'actor_type', 'actor_category', 'target', 'target_type', 'reported_by', 'confidence', 'scope', 'disarm_techniques', 'corroborated', 'official_response', 'data_type', 'source_document'],
      rows.map((i) => [i.id, i.t, i.d, i.y, i.p, i.a, i.at, i.an, i.c, i.it, i.si, i.cf, i.sc, i.ttp, i.corr ? 'yes' : 'no', i.resp ? 'yes' : 'no', i.dt, i.doc]));
  }

  function resetFmiDbFilters() {
    Object.assign(fmiDb.ui, { query: '', src: '', actor: '', target: '', kind: '', year: '', europe: false, limit: FMI_DB_PAGE });
    renderFmiDb();
  }

  function buildWireItems() {
    const items = [];
    const push = (it) => {
      if (it && it.title && it.url) items.push(it);
    };
    state.news.forEach((n) => push({
      title: n.title, url: n.url || n.link, publishedAt: n.publishedAt || n.pubDate || '',
      source: n.source || n.outlet || 'World desk', kind: 'world', summary: n.summary || '',
      outlet: n.outlet || '', outletKey: n.outletKey || '', detail: detailHeadline(n),
    }));
    state.space.forEach((n) => push({
      title: n.title, url: n.url || n.link, publishedAt: n.publishedAt || n.pubDate || '', source: n.source || 'Spaceflight', kind: 'space',
    }));
    state.who.forEach((w) => push({
      title: w.title, url: w.url, publishedAt: w.publishedAt, source: 'WHO', kind: 'outbreak',
    }));
    state.gdacs.slice().sort(gdacsSort).slice(0, 8).forEach((e) => push({
      title: e.name, url: e.url, publishedAt: e.fromDate, source: 'GDACS', kind: 'hazard',
    }));
    state.natural.slice(0, 8).forEach((e) => push({
      title: e.title, url: e.url, publishedAt: e.date, source: 'NASA EONET', kind: 'hazard',
    }));
    return items.sort((a, b) => (toMs(b.publishedAt) || 0) - (toMs(a.publishedAt) || 0));
  }

  function renderWire() {
    const list = $('wire-list');
    list.textContent = '';
    const all = buildWireItems();
    const wireLabel = $('wire-sources-label');
    if (wireLabel) {
      const count = headlineOutlets(Array.isArray(state.news) ? state.news : []).length;
      wireLabel.textContent = `${count || 10} world outlets · Spaceflight · Hazards · Outbreaks`;
    }
    const q = state.wireQuery.trim().toLowerCase();
    const filtered = all.filter((it) => {
      if (state.wireFilter !== 'all' && it.kind !== state.wireFilter) return false;
      if (!q) return true;
      return `${it.title} ${it.source} ${it.outlet || ''} ${it.summary || ''}`.toLowerCase().includes(q);
    }).slice(0, 80);
    if (!filtered.length) {
      const msg = all.length ? 'No headlines match this filter. Try “All” or clear the search.' : (state.refreshing ? 'Loading the newswire…' : 'The newswire is unavailable right now.');
      list.appendChild(emptyLi(msg));
      return;
    }
    filtered.forEach((it) => {
      const li = el('li');
      const a = linkEl('wire-card', it.url);
      a.dataset.kind = it.kind;
      registerDetail(it.url, it.detail || detailWireItem(it));
      const meta = el('div', 'wire-card__meta');
      meta.append(el('span', 'wire-card__source', it.source), el('span', '', timeAgo(it.publishedAt)));
      a.append(meta, el('h3', 'wire-card__title', it.title));
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  /* ── Space: NOAA SWPC, launches, ISS ─────────────────────────── */
  const SCALE_LABELS = { R: 'Radio blackouts', S: 'Solar radiation', G: 'Geomagnetic' };

  function kpWord(kp) {
    if (!Number.isFinite(kp)) return 'Awaiting';
    if (kp < 4) return 'Quiet';
    if (kp < 5) return 'Unsettled';
    if (kp < 6) return 'G1 storm';
    if (kp < 7) return 'G2 storm';
    if (kp < 8) return 'G3 storm';
    if (kp < 9) return 'G4 storm';
    return 'G5 extreme';
  }

  function scaleValue(s) {
    if (!s) return '–';
    return s.scale == null ? '0' : s.scale;
  }

  function scaleTitle(letter, s) {
    const parts = [`${letter}${scaleValue(s)} · ${(s && s.text) || 'none'}`];
    if (s && s.MinorProb != null) parts.push(`minor ${s.MinorProb}%`);
    if (s && s.MajorProb != null) parts.push(`major ${s.MajorProb}%`);
    if (s && s.Prob != null) parts.push(`prob ${s.Prob}%`);
    return parts.join(' · ');
  }

  function renderSpaceWeather() {
    const sw = state.noaa;
    const dial = $('kp-dial');
    const setScale = (letter, s) => {
      const chip = $(`sw-${letter.toLowerCase()}`).closest('.scale-chip');
      $(`sw-${letter.toLowerCase()}`).textContent = scaleValue(s);
      chip.classList.toggle('is-hot', Number(scaleValue(s)) > 0);
      chip.title = scaleTitle(letter, s);
    };
    if (!sw) {
      dial.style.setProperty('--kp-pct', '0%');
      $('sw-kp').textContent = '—';
      $('sw-kp-state').textContent = 'Awaiting';
      $('sw-headline').textContent = state.refreshing ? 'Listening for solar wind…' : 'Space weather feed unavailable';
      $('sw-note').textContent = 'NOAA planetary K-index and 3-day NOAA Space Weather Scales forecast.';
      $('sw-updated').textContent = '—';
      ['r', 's', 'g'].forEach((l) => setScale(l.toUpperCase(), null));
      $('sw-forecast').textContent = '';
      $('sw-alerts').textContent = '';
      $('sw-alerts').appendChild(emptyLi('No bulletins loaded.'));
      return;
    }
    const kp = sw.kp && Number.isFinite(sw.kp.value) ? sw.kp.value : null;
    const word = kpWord(kp);
    dial.style.setProperty('--kp-pct', `${kp == null ? 0 : clamp((kp / 9) * 100, 0, 100).toFixed(1)}%`);
    $('sw-kp').textContent = kp == null ? '—' : kp.toFixed(1);
    $('sw-kp-state').textContent = kp == null ? 'Awaiting' : word.toUpperCase();
    const cur = sw.current || {};
    const gNow = Number(scaleValue(cur.G)) || 0;
    const rNow = Number(scaleValue(cur.R)) || 0;
    let headline = 'Quiet solar wind conditions';
    if (kp == null) headline = 'Awaiting planetary K-index';
    else if (gNow > 0) headline = `Geomagnetic storming · G${gNow} in progress`;
    else if (rNow > 0) headline = `Radio blackout activity · R${rNow} observed`;
    else if (kp >= 5) headline = `Active geomagnetic conditions · Kp ${kp.toFixed(1)}`;
    else if (kp >= 4) headline = 'Unsettled geomagnetic field';
    $('sw-headline').textContent = headline;
    $('sw-note').textContent = kp != null
      ? `Planetary K-index ${kp.toFixed(1)} (${word.toLowerCase()})${sw.kp.timeTag ? ` at ${fmtEtShort(sw.kp.timeTag)}` : ''}. NOAA scales are R radio blackouts, S solar radiation storms and G geomagnetic storms.`
      : 'NOAA planetary K-index and 3-day NOAA Space Weather Scales forecast.';
    $('sw-updated').textContent = sw.updatedAt ? `Updated ${fmtEtShort(sw.updatedAt)}` : '—';
    setScale('R', cur.R);
    setScale('S', cur.S);
    setScale('G', cur.G);

    const fc = $('sw-forecast');
    fc.textContent = '';
    if (!sw.forecast || !sw.forecast.length) {
      fc.appendChild(el('div', 'empty-state', '3-day forecast unavailable.'));
    } else {
      sw.forecast.forEach((d) => {
        const row = el('div', 'forecast-row');
        const day = el('div', 'forecast-day');
        day.append(d.day || 'Day', el('small', '', d.dateStamp || ''));
        row.appendChild(day);
        ['R', 'S', 'G'].forEach((letter) => {
          const val = el('span', `fc-val fc-val--${letter.toLowerCase()}`);
          val.title = scaleTitle(letter, d[letter]);
          val.append(el('b', '', letter), ` ${scaleValue(d[letter])}`);
          row.appendChild(val);
        });
        fc.appendChild(row);
      });
    }

    const alerts = $('sw-alerts');
    alerts.textContent = '';
    if (!sw.alerts || !sw.alerts.length) {
      alerts.appendChild(emptyLi('No active SWPC bulletins in the latest batch.'));
    } else {
      const labelOf = { alert: 'ALERT', watch: 'WATCH', summary: 'SUMMARY', cancel: 'CANCEL', info: 'INFO' };
      sw.alerts.forEach((a) => {
        const li = el('li', `sw-alert sw-alert--${a.level || 'info'}`);
        const lvl = el('span', 'sw-alert__level', labelOf[a.level] || 'INFO');
        const body = el('div');
        body.appendChild(el('p', 'sw-alert__title', String(a.title || '').replace(/^[A-Z]+:\s*/, '')));
        body.appendChild(el('span', 'sw-alert__time', a.issuedAt ? `${timeAgo(a.issuedAt)} · ${fmtEtShort(a.issuedAt)}` : 'Issued recently'));
        li.append(lvl, body);
        alerts.appendChild(li);
      });
    }
  }

  function renderLaunches() {
    const list = $('launch-list');
    list.textContent = '';
    if (!state.launches.length) {
      list.appendChild(el('div', 'empty-state', state.refreshing ? 'Loading launch schedule…' : 'No upcoming launches in the manifest right now.'));
      return;
    }
    state.launches.forEach((l) => {
      const links = launchLinks(l);
      const launchDetail = detailLaunch(l);
      registerDetail(links.sln, launchDetail);
      registerDetail(links.go, launchDetail);
      const item = el('div', 'launch-item');
      const card = linkEl('launch-card', links.sln);
      card.title = `${l.name} — read launch details inside Odin`;
      const thumb = el('div', 'launch-thumb');
      const glyph = el('span', 'launch-thumb__glyph', '◈');
      thumb.appendChild(glyph);
      const imgUrl = /^https:\/\//i.test(l.image || '') ? l.image : '';
      if (imgUrl) {
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.src = imgUrl;
        img.addEventListener('error', () => img.remove());
        thumb.appendChild(img);
      }
      thumb.appendChild(el('span', 'launch-thumb__tag', l.webcastLive ? 'LIVE NOW' : (l.orbit || 'SPACE')));
      const body = el('div', 'launch-body');
      const top = el('div', 'launch-top');
      const statusKey = String(l.status || '').toLowerCase().replace(/[^a-z]/g, '');
      top.append(el('span', 'launch-provider', l.provider), el('span', `launch-status launch-status--${statusKey}`, l.status || 'TBD'));
      body.appendChild(top);
      body.appendChild(el('h3', 'launch-name', l.name));
      const metaBits = [l.rocket, l.location].filter(Boolean).join(' · ');
      body.appendChild(el('p', 'launch-meta', metaBits || l.mission || 'Launch details on Launch Library 2'));
      const bottom = el('div', 'launch-bottom');
      const netMs = toMs(l.net);
      const cd = el('span', 'launch-countdown', formatCountdown(netMs));
      if (Number.isFinite(netMs)) cd.dataset.net = String(netMs);
      bottom.append(cd, el('span', 'launch-date', fmtEtShort(l.net)));
      body.appendChild(bottom);
      card.append(thumb, body);
      item.appendChild(card);
      const alt = el('div', 'launch-alt');
      alt.append(el('span', 'launch-alt__label', 'Launch details'));
      alt.append(linkEl('launch-alt__link', links.sln, 'Space Launch Now ↗'));
      alt.append(linkEl('launch-alt__link launch-alt__link--alt', links.go, 'Go4Liftoff ↗'));
      item.appendChild(alt);
      list.appendChild(item);
    });
  }

  function fmtCoord(value, posLabel, negLabel) {
    if (!Number.isFinite(value)) return '—';
    return `${Math.abs(value).toFixed(2)}° ${value >= 0 ? posLabel : negLabel}`;
  }

  function renderIss() {
    const iss = state.iss;
    const badge = $('iss-vis-badge');
    if (!iss) {
      $('iss-lat').textContent = '—';
      $('iss-lon').textContent = '—';
      $('iss-alt').textContent = '—';
      $('iss-vel').textContent = '—';
      badge.className = 'badge badge--muted';
      badge.textContent = 'NO SIGNAL';
      return;
    }
    $('iss-lat').textContent = fmtCoord(iss.lat, 'N', 'S');
    $('iss-lon').textContent = fmtCoord(iss.lon, 'E', 'W');
    $('iss-alt').textContent = `${fmtNumber(iss.alt, 1)} km`;
    $('iss-vel').textContent = `${fmtNumber(iss.vel, 0)} km/h`;
    const vis = String(iss.vis || '').toLowerCase();
    badge.className = `badge ${vis === 'daylight' ? 'badge--green' : vis === 'eclipsed' ? 'badge--violet' : 'badge--muted'}`;
    badge.textContent = vis === 'daylight' ? 'DAYLIGHT' : vis === 'eclipsed' ? 'ECLIPSED' : (vis || 'ORBIT').toUpperCase();
  }

  /* ── Markets: Fear & Greed, crypto, FX, Polymarket ───────────── */
  const FX_PAIRS = ['EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD'];
  const FNG_COLORS = ['#ff5c7a', '#ff9a5c', '#ffc857', '#6ef2b4', '#5cecff'];

  function arcPath(cx, cy, r, startDeg, endDeg) {
    const p = (deg) => {
      const rad = (deg * Math.PI) / 180;
      return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)];
    };
    const [x0, y0] = p(startDeg);
    const [x1, y1] = p(endDeg);
    const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
    return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  }

  function renderFng() {
    const segs = $('fng-segments');
    segs.textContent = '';
    const gap = 2.6;
    for (let i = 0; i < 5; i += 1) {
      const hi = 180 - i * 36 - gap / 2;
      const lo = 180 - (i + 1) * 36 + gap / 2;
      const path = svgEl('path', { d: arcPath(130, 130, 92, hi, lo), stroke: FNG_COLORS[i], 'stroke-linecap': 'round' });
      segs.appendChild(path);
    }
    const fng = state.fng;
    const panel = document.querySelector('.fng-panel');
    const needle = $('fng-needle');
    const hist = $('fng-history');
    hist.textContent = '';
    if (!fng) {
      needle.style.transform = 'rotate(-90deg)';
      $('fng-value').textContent = '—';
      $('fng-class').textContent = state.refreshing ? 'Awaiting index' : 'Index unavailable';
      $('fng-delta').textContent = '—';
      $('fng-date').textContent = '—';
      panel.style.setProperty('--fng-color', 'var(--muted)');
      return;
    }
    const value = clamp(fng.value, 0, 100);
    const color = fngColor(value);
    panel.style.setProperty('--fng-color', color);
    $('fng-value').textContent = String(value);
    $('fng-class').textContent = fng.classification || 'Neutral';
    $('fng-date').textContent = fmtEtShort(fng.timestamp * 1000, false);
    needle.style.transform = `rotate(${(((value - 50) / 100) * 180).toFixed(1)}deg)`;
    const history = Array.isArray(fng.history) ? fng.history : [];
    const prev = history.length >= 2 ? history[history.length - 2] : null;
    if (prev) {
      const delta = value - prev.value;
      const arrow = delta > 0 ? '▲' : delta < 0 ? '▼' : '•';
      $('fng-delta').textContent = `${arrow} ${Math.abs(delta)} pts vs prior day`;
      $('fng-delta').style.color = delta > 0 ? 'var(--green)' : delta < 0 ? 'var(--red)' : 'var(--muted)';
    } else {
      $('fng-delta').textContent = 'No prior reading';
      $('fng-delta').style.color = '';
    }
    history.slice(-8).forEach((h) => {
      const bar = el('div', 'fng-bar');
      bar.title = `${h.classification} (${h.value})`;
      bar.appendChild(el('span', 'fng-bar__val', String(h.value)));
      const track = el('div', 'fng-bar__track');
      const fill = el('div', 'fng-bar__fill');
      fill.style.height = `${clamp(h.value, 5, 100)}%`;
      fill.style.setProperty('--bar-color', fngColor(h.value));
      track.appendChild(fill);
      bar.appendChild(track);
      let day = '';
      try {
        day = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: DISPLAY_TZ }).format(new Date(h.timestamp * 1000));
      } catch { day = ''; }
      bar.appendChild(el('span', 'fng-bar__day', day));
      hist.appendChild(bar);
    });
  }

  function renderCrypto() {
    const list = $('crypto-list');
    list.textContent = '';
    const data = state.crypto;
    let rows = 0;
    if (data) {
      CRYPTO_META.forEach((meta) => {
        const row = data[meta.id];
        if (!row || !Number.isFinite(Number(row.usd))) return;
        rows += 1;
        const wrap = el('div', 'market-row');
        const left = el('div', 'market-left');
        const coin = el('span', 'market-coin', meta.sym);
        coin.style.setProperty('--coin-c1', meta.c1);
        coin.style.setProperty('--coin-c2', meta.c2);
        const names = el('div');
        names.append(el('div', 'market-sym', meta.sym), el('div', 'market-name', meta.name));
        left.append(coin, names);
        const right = el('div', 'market-right');
        const chg = Number(row.usd_24h_change);
        right.appendChild(el('span', 'market-price mono', fmtUsd(Number(row.usd))));
        const chgEl = el('span', `market-chg mono ${Number.isFinite(chg) ? (chg >= 0 ? 'is-up' : 'is-down') : ''}`, Number.isFinite(chg) ? `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%` : '—');
        right.appendChild(chgEl);
        wrap.append(left, right);
        list.appendChild(wrap);
      });
    }
    if (!rows) list.appendChild(el('div', 'empty-state', state.refreshing ? 'Loading crypto prices…' : 'Crypto prices are unavailable right now.'));
  }

  function renderFx() {
    const grid = $('fx-grid');
    grid.textContent = '';
    const fx = state.fx;
    $('fx-date').textContent = fx && fx.date ? `ECB · ${fx.date}` : 'Frankfurter';
    if (!fx || !fx.rates) {
      grid.appendChild(el('div', 'empty-state fx-tile--message', state.refreshing ? 'Loading FX rates…' : 'FX rates are unavailable right now.'));
      return;
    }
    let rows = 0;
    FX_PAIRS.forEach((code) => {
      const rate = Number(fx.rates[code]);
      if (!Number.isFinite(rate)) return;
      rows += 1;
      const tile = el('div', 'fx-tile');
      const pair = el('span', 'fx-pair', `USD / ${code}`);
      const digits = code === 'JPY' ? 2 : 4;
      const val = el('span', 'fx-rate mono', rate.toFixed(digits));
      tile.append(pair, val);
      grid.appendChild(tile);
    });
    if (!rows) grid.appendChild(el('div', 'empty-state fx-tile--message', 'FX rates are unavailable right now.'));
  }

  function compactMoney(n) {
    if (!Number.isFinite(n) || n <= 0) return '$0';
    if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
    if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
    if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
    return `$${Math.round(n)}`;
  }

  function renderPoly() {
    const list = $('poly-list');
    list.textContent = '';
    if (!state.poly.length) {
      list.appendChild(emptyLi(state.refreshing ? 'Loading prediction markets…' : 'Prediction markets are unavailable right now.'));
      return;
    }
    state.poly.forEach((m) => {
      const li = el('li');
      const a = linkEl('wire-card', m.url);
      registerDetail(m.url, detailPoly(m));
      const pct = clamp(Number(m.yes) * 100, 0, 100);
      const meta = el('div', 'wire-card__meta');
      meta.append(el('span', 'wire-card__source', `YES ${pct.toFixed(0)}%`), el('span', '', `${compactMoney(m.volume)} 24h vol${m.endDate ? ` · ends ${fmtEtShort(m.endDate, false)}` : ''}`));
      a.appendChild(meta);
      a.appendChild(el('h3', 'wire-card__title', m.question));
      const bar = el('div', 'odd-bar');
      const fill = el('span');
      fill.style.width = `${pct.toFixed(1)}%`;
      bar.appendChild(fill);
      a.appendChild(bar);
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  /* ── Ops: seismic filter ─────────────────────────────────────── */
  function renderAlerts() {
    const list = $('alert-list');
    list.textContent = '';
    const t = state.magThreshold;
    $('mag-threshold-label').textContent = `M${t.toFixed(1)}+`;
    $('mag-threshold').value = String(t);
    const hits = state.quakes.filter((q) => q.mag >= t).sort((a, b) => b.mag - a.mag || b.time - a.time);
    $('threshold-summary').textContent = state.quakes.length
      ? `Showing ${hits.length} earthquake${hits.length === 1 ? '' : 's'} at or above M${t.toFixed(1)} from ${state.quakes.length} in the USGS 24h feed. Click one to open it on the map.`
      : 'Adjust the threshold to filter USGS earthquakes in the past 24 hours.';
    if (!hits.length) {
      list.appendChild(emptyLi(`No earthquakes at or above M${t.toFixed(1)} in the past 24 hours.`));
      return;
    }
    hits.slice(0, 8).forEach((q) => {
      const li = el('li');
      const btn = el('button', 'event-row');
      btn.type = 'button';
      btn.dataset.quake = q.id;
      const tone = q.mag >= 6 ? 'red' : q.mag >= 5 ? 'amber' : 'green';
      const pill = el('span', `event-pill event-pill--${tone}`, `M${q.mag.toFixed(1)}`);
      const body = el('span', 'event-body');
      body.append(el('span', 'event-title', q.place), el('span', 'event-sub', `${timeAgo(q.time)} · depth ${Number.isFinite(q.depth) ? q.depth.toFixed(0) + ' km' : 'n/a'} · USGS`));
      btn.append(pill, body);
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  /* ── Ops: military aircraft relay (adsb.lol via your Worker) ─── */
  function setMilMessage(text, kind) {
    const msg = $('mil-form-msg');
    msg.textContent = text || '';
    msg.className = `form-msg${kind ? ` is-${kind}` : ''}`;
  }

  function parseMilPayload(payload) {
    if (!payload || !Array.isArray(payload.ac)) throw new Error('Relay did not return an aircraft list');
    const all = payload.ac;
    const mapped = [];
    all.forEach((a) => {
      const lat = Number(a.lat);
      const lon = Number(a.lon);
      const hex = String(a.hex || '').trim().toLowerCase();
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || !hex) return;
      const altBaro = a.alt_baro;
      const ground = String(altBaro).toLowerCase() === 'ground';
      const alt = ground ? 0 : (Number.isFinite(Number(altBaro)) ? Number(altBaro) : (Number.isFinite(Number(a.alt_geom)) ? Number(a.alt_geom) : NaN));
      mapped.push({
        hex, lat, lon,
        callsign: String(a.flight || '').trim(),
        registration: String(a.r || '').trim(),
        type: String(a.t || '').trim(),
        category: String(a.category || '').trim(),
        alt, speed: Number.isFinite(Number(a.gs)) ? Number(a.gs) : NaN,
        track: Number.isFinite(Number(a.track)) ? Number(a.track) : NaN,
        squawk: String(a.squawk || '').trim(),
        ground,
      });
    });
    const airborne = all.filter((a) => String(a.alt_baro).toLowerCase() !== 'ground').length;
    return { aircraft: mapped, total: all.length, airborne };
  }

  async function loadMil(opts = {}) {
    const m = state.mil;
    if (!m.url || m.loading) return false;
    m.loading = true;
    m.error = null;
    renderMil();
    renderFeedHealth();
    let ok = false;
    try {
      const u = new URL(m.url);
      u.searchParams.set('t', String(Date.now()));
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      let res;
      try {
        res = await fetch(u.href, { signal: ctrl.signal, headers: { Accept: 'application/json' }, cache: 'no-store' });
      } finally {
        clearTimeout(timer);
      }
      if (!res.ok) throw new Error(`Relay returned HTTP ${res.status}`);
      const payload = await res.json();
      const parsed = parseMilPayload(payload);
      m.aircraft = parsed.aircraft;
      m.total = parsed.total;
      m.airborne = parsed.airborne;
      m.updatedAt = Date.now();
      m.error = null;
      ok = true;
    } catch (err) {
      m.error = err && err.name === 'AbortError' ? 'Relay request timed out' : String((err && err.message) || err || 'Relay request failed');
    } finally {
      m.loading = false;
    }
    renderMil();
    updateLayerCounts();
    drawMilOverlays();
    renderFeedHealth();
    if (ok && !opts.silent) toast(`adsb.lol relay synced · ${m.aircraft.length} aircraft plotted`);
    return ok;
  }

  function renderMil() {
    const m = state.mil;
    const input = $('mil-url-input');
    if (document.activeElement !== input && input.value !== m.url) input.value = m.url;
    const badge = $('mil-status-badge');
    if (!m.url) {
      badge.className = 'badge badge--muted';
      badge.textContent = 'NOT CONNECTED';
    } else if (m.error) {
      badge.className = 'badge badge--red';
      badge.textContent = 'RELAY ERROR';
    } else if (m.loading && !m.updatedAt) {
      badge.className = 'badge badge--blue';
      badge.textContent = 'SYNCING';
    } else if (state.layers.mil && m.updatedAt) {
      badge.className = 'badge badge--green';
      badge.textContent = 'LIVE ON MAP';
    } else {
      badge.className = 'badge badge--green';
      badge.textContent = 'CONNECTED';
    }
    const summary = $('mil-live-summary');
    summary.hidden = !m.url;
    $('mil-total').textContent = String(m.total || 0);
    $('mil-airborne').textContent = String(m.airborne || 0);
    $('mil-sync').textContent = m.loading && !m.updatedAt ? 'SYNC' : (m.updatedAt ? shortAge(m.updatedAt) : '—');
    const enable = $('mil-enable-btn');
    enable.textContent = state.layers.mil ? 'Disable map layer' : 'Enable map layer';
    enable.setAttribute('aria-pressed', state.layers.mil ? 'true' : 'false');
    enable.disabled = !m.url || Boolean(m.loading && !m.updatedAt);
    updateLayerCounts();
  }

  function stopMilTimer() {
    if (state.mil.timer) {
      clearInterval(state.mil.timer);
      state.mil.timer = null;
    }
  }

  function startMilTimer() {
    stopMilTimer();
    state.mil.timer = setInterval(() => {
      if (document.hidden) return;
      if (state.mil.url && state.layers.mil) loadMil({ silent: true });
    }, 15000);
  }

  function setMilEnabled(enabled) {
    const m = state.mil;
    if (enabled && !m.url) {
      switchView('ops');
      const input = $('mil-url-input');
      const reduce = prefersReducedMotion();
      $('mil-setup').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      setTimeout(() => input.focus({ preventScroll: true }), reduce ? 0 : 280);
      toast('Connect the adsb.lol relay to enable the MIL layer');
      return;
    }
    state.layers.mil = Boolean(enabled);
    if (state.layers.mil) {
      startMilTimer();
      if (!m.updatedAt || Date.now() - m.updatedAt > 14000) loadMil({ silent: true });
      toast('MIL layer enabled · auto-refreshes every 15s');
    } else {
      stopMilTimer();
      toast('MIL layer hidden');
    }
    renderMil();
    drawOverlays();
    renderFeedHealth();
  }

  async function connectMil(form) {
    const input = $('mil-url-input');
    const btn = $('mil-connect-btn');
    const url = normalizeUrl(input.value);
    if (!url) {
      setMilMessage('Enter a valid https:// Worker URL (http://localhost is allowed for local testing).', 'error');
      input.focus();
      return;
    }
    const m = state.mil;
    const previous = { url: m.url, aircraft: m.aircraft, total: m.total, airborne: m.airborne, updatedAt: m.updatedAt, error: m.error };
    m.url = url;
    m.aircraft = [];
    m.total = 0;
    m.airborne = 0;
    m.updatedAt = null;
    btn.disabled = true;
    const oldLabel = btn.textContent;
    btn.textContent = 'Testing…';
    setMilMessage('Testing relay and fetching live aircraft…', '');
    const ok = await loadMil();
    btn.disabled = false;
    btn.textContent = oldLabel;
    if (ok) {
      localStorage.setItem(AIR_KEY, url);
      input.value = url;
      setMilMessage(`Connected — ${m.aircraft.length} aircraft with positions plotted out of ${m.total} tracked. Use “Enable map layer” to show them on the map.`, 'ok');
      if (state.layers.mil) startMilTimer();
      renderMil();
      drawOverlays();
      toast('adsb.lol relay connected');
    } else {
      const reason = m.error || 'Relay request failed';
      Object.assign(m, previous, { loading: false });
      input.value = m.url;
      renderMil();
      setMilMessage(`Could not connect: ${reason}. Check the Worker URL and that the relay returns JSON.`, 'error');
    }
  }

  function disconnectMil() {
    stopMilTimer();
    const m = state.mil;
    Object.assign(m, { url: '', aircraft: [], total: 0, airborne: 0, updatedAt: null, error: null, loading: false });
    localStorage.setItem(AIR_KEY, '');
    state.layers.mil = false;
    $('mil-url-input').value = '';
    setMilMessage('Relay disconnected. Your stored Worker URL was removed from this browser.', '');
    renderMil();
    drawOverlays();
    renderFeedHealth();
  }

  /* ── Navigation + render orchestration ───────────────────────── */
  const TABS = ['map', 'intel', 'space', 'markets', 'iran', 'fmi', 'ops'];

  function switchView(tab) {
    const next = TABS.includes(tab) ? tab : 'map';
    state.activeTab = next;
    $$('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === next;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    $$('.view').forEach((sec) => {
      const active = sec.id === `view-${next}`;
      sec.hidden = !active;
      sec.classList.toggle('is-active', active);
    });
    window.scrollTo(0, 0);
    if (next === 'fmi') ensureFmiDb();
    if (next === 'map') {
      ensureMahsaLive();
      if (state.mahsa.loaded) drawOverlays();
    }
    if (next === 'iran') {
      ensureIranTabReady();
      ensureMahsaLive();
      syncMahsaHotLayers();
      renderIranLive();
    }
  }

  function renderAll() {
    renderWho();
    renderGdacs();
    renderWire();
    renderHeadlines();
    renderLocal();
    renderPulse();
    renderSpaceWeather();
    renderLaunches();
    renderIss();
    renderFng();
    renderCrypto();
    renderFx();
    renderPoly();
    renderAlerts();
    renderEventStream();
    renderMahsaLive();
    renderKpis();
    drawOverlays();
    renderMil();
    renderFeedHealth();
    renderFmi();
    refreshOpenReader();
  }

  function bindEvents() {
    $('refresh-btn').addEventListener('click', () => refreshAll({ manual: true }));

    $$('.tab-btn').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.tab)));

    // Live TV: play streams in-app, switch channels, close with button, backdrop or Escape.
    $('tv-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-channel]');
      if (card) openTvPlayer(card.dataset.channel);
    });
    $('tv-player').addEventListener('click', (e) => {
      if (e.target.closest('[data-tv-close]')) { closeTvPlayer(); return; }
      const chip = e.target.closest('#tv-player-chips [data-channel]');
      if (chip) openTvPlayer(chip.dataset.channel);
    });
    $('tv-player-close').addEventListener('click', closeTvPlayer);
    $('tv-player-retry').addEventListener('click', () => loadTvSource((state.tvSourceIdx || 0) + 1, false));
    initTvErrorWatch();

    // In-app reader: every card opens a detail sheet inside Odin instead of a new tab.
    $('info-reader').addEventListener('click', (e) => {
      if (e.target.closest('[data-reader-close]')) closeReader();
    });
    $('reader-close').addEventListener('click', closeReader);

    // OSoMe cards: register their in-app descriptions by URL.
    $$('.fmi-osome-card').forEach((a) => registerDetail(a.href, detailOsomeCard(a)));

    // Attributed incidents: articles open in the reader via click or keyboard.
    const incidentList = $('fmi-incident-list');
    if (incidentList) {
      const openIncidentCard = (card) => {
        const model = getFmiModel();
        if (!model || !card) return;
        const inc = model.incidents.find((item) => item.id === card.dataset.incidentId);
        if (inc) openReader(detailFmiIncident(model, inc));
      };
      incidentList.addEventListener('click', (e) => {
        const card = e.target.closest('.fmi-inc');
        if (card) openIncidentCard(card);
      });
      incidentList.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const card = e.target.closest('.fmi-inc');
        if (!card) return;
        e.preventDefault();
        openIncidentCard(card);
      });
    }

    // FMI databases: unified case index, filters, CSV export and source cards.
    const dbList = $('fmi-db-list');
    if (dbList) {
      const openCase = (card) => {
        const c = card && fmiDb.cases.find((x) => x.id === card.dataset.caseId);
        if (c) openReader(detailFmiCase(c));
      };
      dbList.addEventListener('click', (e) => openCase(e.target.closest('.fmi-db-case')));
      dbList.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const card = e.target.closest('.fmi-db-case');
        if (!card) return;
        e.preventDefault();
        openCase(card);
      });
      const dbSet = (key, value) => {
        fmiDb.ui[key] = value;
        fmiDb.ui.limit = FMI_DB_PAGE;
        renderFmiDb();
      };
      $('fmi-db-search').addEventListener('input', (e) => dbSet('query', e.target.value || ''));
      [['fmi-db-src', 'src'], ['fmi-db-actor', 'actor'], ['fmi-db-target', 'target'], ['fmi-db-kind', 'kind'], ['fmi-db-year', 'year']].forEach(([id, key]) => {
        $(id).addEventListener('change', (e) => dbSet(key, e.target.value || ''));
      });
      $('fmi-db-europe').addEventListener('change', (e) => dbSet('europe', e.target.checked));
      $('fmi-db-more').addEventListener('click', () => { fmiDb.ui.limit += FMI_DB_PAGE; renderFmiDb(); });
      $('fmi-db-reset').addEventListener('click', resetFmiDbFilters);
      $('fmi-db-csv').addEventListener('click', exportFmiDbCsv);
      $('fmi-db-sources').addEventListener('click', (e) => {
        const btn = e.target.closest('.fmi-db-src');
        if (!btn) return;
        if (btn.dataset.dbLink) {
          const src = fmiDb.srcById.get(btn.dataset.dbLink);
          if (src) {
            openReader({
              badge: 'FMI DATABASE · EXTERNAL', tone: 'cyan', accent: '#5cecff', title: src.name, meta: `${src.publisher || ''} · ${hostOf(src.url)}`,
              desc: src.note, facts: [['Publisher', src.publisher || '—'], ['Licence / terms', src.licence || '—'], ['In Odin', 'Link only — entries are not mirrored']],
              note: 'Odin links to this database rather than copying it. The external site opens only if you press “Open original”.',
              link: src.url, linkLabel: 'Open the tracker ↗',
            });
          }
          return;
        }
        if (btn.dataset.dbRef) {
          const det = $(btn.dataset.dbRef === 'china_index' ? 'fmi-ref-china-index' : `fmi-ref-${btn.dataset.dbRef}`);
          if (det) { det.open = true; det.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }); }
          return;
        }
        dbSet('src', fmiDb.ui.src === btn.dataset.dbSrc ? '' : btn.dataset.dbSrc);
      });
    }
    const explorerCsv = $('fmi-csv-btn');
    if (explorerCsv) explorerCsv.addEventListener('click', exportFmiExplorerCsv);

    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[href]');
      if (!a) return;
      if (a.closest('#info-reader') || a.closest('#tv-player')) return;
      if (a.id === 'pin-link') {
        if (state.selectedDetail) {
          e.preventDefault();
          openReader(state.selectedDetail);
        }
        return;
      }
      const raw = a.getAttribute('href') || '';
      if (!raw || raw.startsWith('#')) return;
      let url;
      try { url = new URL(raw, location.href); } catch { return; }
      if (!/^https?:$/.test(url.protocol)) return;
      if (url.origin === location.origin) {
        if (url.pathname === location.pathname && !url.search) return;
        e.preventDefault();
        openLocalReader(a);
        return;
      }
      e.preventDefault();
      const detail = state.detailByUrl.get(url.href) || resourceDetail(a);
      openReader(detail);
    });

    // FMI tab: explorer filters, profile shortcuts and live research source filters.
    const fmiSearch = $('fmi-search');
    if (fmiSearch) {
      fmiSearch.addEventListener('input', (e) => {
        state.fmiUi.query = e.target.value || '';
        state.fmiUi.limit = 12;
        renderFmiExplorer();
      });
    }
    $('fmi-actor-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-actor]');
      if (!chip) return;
      state.fmiUi.actor = chip.dataset.actor || '';
      state.fmiUi.limit = 12;
      syncFmiChips();
      renderFmiExplorer();
    });
    $('fmi-ttp-select').addEventListener('change', (e) => {
      state.fmiUi.technique = e.target.value || '';
      state.fmiUi.limit = 12;
      renderFmiExplorer();
    });
    $('fmi-more-btn').addEventListener('click', () => {
      state.fmiUi.limit += 12;
      renderFmiExplorer();
    });
    $('fmi-reset-btn').addEventListener('click', resetFmiFilters);
    $('fmi-wire-filters').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-wire-source]');
      if (!chip) return;
      state.fmiUi.wireSource = chip.dataset.wireSource || '';
      state.fmiUi.wireLimit = 6;
      renderFmiWire();
    });
    $('fmi-wire-more-btn').addEventListener('click', () => {
      state.fmiUi.wireLimit = (Number(state.fmiUi.wireLimit) || 6) + 6;
      renderFmiWire();
    });
    $('fmi-news-filters').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-source]');
      if (!chip) return;
      state.fmiUi.newsSource = chip.dataset.source || '';
      state.fmiUi.newsLimit = 9;
      renderFmiNews();
    });
    $('fmi-news-more-btn').addEventListener('click', () => {
      state.fmiUi.newsLimit = (Number(state.fmiUi.newsLimit) || 9) + 9;
      renderFmiNews();
    });
    $('fmi-states-bars').addEventListener('click', (e) => {
      const row = e.target.closest('[data-fmi-actor]');
      if (!row) return;
      state.fmiUi.actor = row.dataset.fmiActor || '';
      state.fmiUi.query = '';
      state.fmiUi.technique = '';
      state.fmiUi.limit = 12;
      const search = $('fmi-search');
      if (search) search.value = '';
      const sel = $('fmi-ttp-select');
      if (sel) sel.value = '';
      syncFmiChips();
      renderFmiExplorer();
      scrollToFmiExplorer();
    });
    $('fmi-targets-bars').addEventListener('click', (e) => {
      const row = e.target.closest('[data-fmi-target]');
      if (!row) return;
      state.fmiUi.query = row.dataset.fmiTarget || '';
      state.fmiUi.actor = '';
      state.fmiUi.technique = '';
      const input = $('fmi-search');
      if (input) input.value = state.fmiUi.query;
      const sel = $('fmi-ttp-select');
      if (sel) sel.value = '';
      syncFmiChips();
      state.fmiUi.limit = 12;
      renderFmiExplorer();
      scrollToFmiExplorer();
    });
    const fmiBarKey = (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const row = e.target.closest('[data-fmi-actor],[data-fmi-target]');
      if (!row) return;
      e.preventDefault();
      row.click();
    };
    $('fmi-states-bars').addEventListener('keydown', fmiBarKey);
    $('fmi-targets-bars').addEventListener('keydown', fmiBarKey);

    $('layer-rail').addEventListener('click', (e) => {
      const btn = e.target.closest('.layer-toggle');
      if (!btn) return;
      const layer = btn.dataset.layer;
      if (layer === 'mil') {
        if (!state.mil.url) setMilEnabled(true);
        else setMilEnabled(!state.layers.mil);
        return;
      }
      if (!(layer in state.layers)) return;
      state.layers[layer] = !state.layers[layer];
      if (layer === 'iran' && state.layers.iran) {
        if (!state.mahsa.loaded) ensureMahsa();
        drawOverlays();
      } else {
        drawOverlays();
      }
    });

    const mahsaList = $('mahsa-live-list');
    if (mahsaList) mahsaList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mahsa-live]');
      if (!btn) return;
      const item = state.mahsa.live && state.mahsa.live[Number(btn.dataset.mahsaLive)];
      if (item) openMahsaLiveItem(item);
    });
    const mahsaMap = $('mahsa-show-map');
    if (mahsaMap) mahsaMap.addEventListener('click', () => {
      state.layers.iran = true;
      if (!state.mahsa.loaded) ensureMahsa();
      setRegion('iran');
      drawOverlays();
      const svg = $('world-svg');
      if (svg) svg.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    });
    const openIranTab = $('open-iran-tab');
    if (openIranTab) openIranTab.addEventListener('click', () => switchView('iran'));

    $('map-event-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-stream]');
      if (!btn || !state.streamDetails) return;
      const detail = state.streamDetails[Number(btn.dataset.stream)];
      if (detail) showDetail(detail, { scroll: true });
    });

    // World news ticker: pause/resume, and let a paused ticker be scrolled by hand.
    const tickerPause = $('ticker-pause');
    if (tickerPause) tickerPause.addEventListener('click', () => {
      state.tickerPaused = !state.tickerPaused;
      const ticker = $('news-ticker');
      if (ticker) ticker.classList.toggle('is-paused', state.tickerPaused);
      tickerPause.setAttribute('aria-pressed', state.tickerPaused ? 'true' : 'false');
      tickerPause.setAttribute('aria-label', state.tickerPaused ? 'Resume headline ticker' : 'Pause headline ticker');
      tickerPause.title = state.tickerPaused ? 'Resume ticker' : 'Pause ticker and browse';
      const icoPause = $('ticker-ico-pause');
      const icoPlay = $('ticker-ico-play');
      if (icoPause) icoPause.hidden = Boolean(state.tickerPaused);
      if (icoPlay) icoPlay.hidden = !state.tickerPaused;
      if (state.tickerPaused) {
        const viewport = $('ticker-viewport');
        if (viewport) viewport.scrollLeft = 0;
      }
    });

    const deskFilters = $('worlddesk-filters');
    if (deskFilters) deskFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-outlet]');
      if (!btn) return;
      state.headlineOutlet = btn.dataset.outlet || '';
      renderWorldDesk();
    });

    // Local conditions: open full forecast, alerts, search a city, use my location, switch units.
    $('local-now').addEventListener('click', () => { if (state.local && state.local.current) openReader(detailLocal(state.local)); });
    $('local-alerts').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-local-alert]');
      const a = btn && state.local && state.local.alerts[Number(btn.dataset.localAlert)];
      if (a) openReader(detailNws(a, true));
    });
    $('local-unit').addEventListener('click', () => {
      state.tempUnit = isC() ? 'F' : 'C';
      localStorage.setItem(UNIT_KEY, state.tempUnit);
      renderLocal();
    });
    $('local-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = $('local-search').value.trim();
      const box = $('local-results');
      if (q.length < 2) return;
      box.hidden = false;
      box.textContent = '';
      box.appendChild(el('li', 'empty-state', 'Searching…'));
      try {
        const raw = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`, 10000);
        box.textContent = '';
        const rows = (raw && raw.results) || [];
        if (!rows.length) { box.appendChild(el('li', 'empty-state', 'No matching places.')); return; }
        rows.forEach((r, i) => {
          const li = el('li');
          const btn = el('button', '');
          btn.type = 'button';
          btn.dataset.place = String(i);
          btn.append(`${r.name} `, el('small', '', [r.admin1, r.country].filter(Boolean).join(', ')));
          btn.addEventListener('click', () => {
            box.hidden = true;
            $('local-search').value = '';
            setPlace({ name: r.name, region: [r.admin1, r.country].filter(Boolean).join(', '), cc: r.country_code || '', lat: r.latitude, lon: r.longitude });
          });
          li.appendChild(btn);
          box.appendChild(li);
        });
      } catch {
        box.textContent = '';
        box.appendChild(el('li', 'empty-state', 'Place search is unavailable right now.'));
      }
    });
    $('local-geo').addEventListener('click', () => {
      if (!navigator.geolocation) { toast('Location is not available in this browser'); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => setPlace({ name: 'My location', region: `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`, cc: '', lat: pos.coords.latitude, lon: pos.coords.longitude }),
        () => toast('Location permission denied — search a city instead'),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
      );
    });

    // Global pulse: every row opens in the in-app reader.
    const pulseGrid = document.querySelector('.pulse-grid');
    if (pulseGrid) pulseGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pulse-kind]');
      if (!btn) return;
      const cfg = PULSE[btn.dataset.pulseKind];
      const item = cfg && cfg.list()[Number(btn.dataset.idx)];
      if (item) openReader(cfg.detail(item));
    });

    const deskMore = $('worlddesk-more');
    if (deskMore) deskMore.addEventListener('click', () => {
      switchView('intel');
      const wirePanel = $('wire-list') ? $('wire-list').closest('.panel--wire') : null;
      if (wirePanel) wirePanel.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    });

    $('wire-search').addEventListener('input', (e) => {
      state.wireQuery = e.target.value || '';
      renderWire();
    });

    $('wire-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      state.wireFilter = btn.dataset.filter || 'all';
      $$('#wire-filters .chip').forEach((c) => c.classList.toggle('is-active', c === btn));
      renderWire();
    });

    $('alert-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quake]');
      if (!btn) return;
      const q = state.quakes.find((item) => item.id === btn.dataset.quake);
      if (!q) return;
      switchView('map');
      showDetail(detailQuake(q), { scroll: true });
    });

    $('mag-threshold').addEventListener('input', (e) => {
      const val = clamp(Number(e.target.value) || 5, 2.5, 6.5);
      state.magThreshold = val;
      localStorage.setItem(MAG_KEY, String(val));
      renderAlerts();
    });

    $('mil-form').addEventListener('submit', (e) => {
      e.preventDefault();
      connectMil();
    });
    $('mil-enable-btn').addEventListener('click', () => setMilEnabled(!state.layers.mil));
    $('mil-clear-btn').addEventListener('click', disconnectMil);

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const reader = $('info-reader');
      if (reader && !reader.hidden) { closeReader(); return; }
      const tv = $('tv-player');
      if (tv && !tv.hidden) { closeTvPlayer(); return; }
      if (!$('pin-detail').hidden) {
        $('pin-detail').hidden = true;
        state.selectedDetail = null;
      }
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Odin: service worker registration failed', err));
  }

  function init() {
    initTheme();
    registerServiceWorker();
    setRegion('global');
    drawBaseMap();
    renderTv();
    initMapInteractions();
    bindEvents();

    // Deep links and PWA shortcuts: #map, #intel, #space, #markets, #ops, #fmi.
    const applyHashTab = () => {
      const tab = location.hash.replace(/^#\/?/, '').toLowerCase();
      if (TABS.includes(tab)) switchView(tab);
    };
    applyHashTab();
    window.addEventListener('hashchange', applyHashTab);

    state.health = {};
    FEEDS.forEach((f) => { state.health[f.key] = { status: 'idle' }; });
    $('mag-threshold').value = String(state.magThreshold);
    $('mag-threshold-label').textContent = `M${state.magThreshold.toFixed(1)}+`;
    renderFeedHealth();
    renderMil();
    renderMahsaLive();
    ensureMahsaLive();
    renderFng();
    renderWireFiltersIdle();
    renderHeadlines();
    renderLocal();
    renderPulse();
    tickClock();
    setInterval(tickClock, 1000);

    // Keep relative timestamps and countdowns fresh without re-fetching.
    setInterval(() => {
      if (document.hidden) return;
      renderEventStream();
      renderWire();
      renderAlerts();
    }, 60000);

    // Resize: rescale map markers and redraw overlays at the new pixel scale.
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (state.mahsa.loaded) drawOverlays();
        if (state.activeTab === 'iran' && state.iranTab.inited) {
          drawIranBase();
          drawIranTabMap();
        }
      }, 130);
    });

    // Gentle background refresh every 5 minutes while the tab is visible.
    setInterval(() => {
      if (document.hidden) return;
      if (!state.refreshing) refreshAll();
      if (state.activeTab === 'iran') syncMahsaHotLayers();
    }, 300000);

    // Iran Alert live feed poll every 30 seconds while the Map or Iran Alert tab is visible.
    setInterval(() => {
      if (!document.hidden && (state.activeTab === 'map' || state.activeTab === 'iran')) ensureMahsaLive();
    }, 30000);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      if (!state.refreshing && Date.now() - (state.lastRefreshAt || 0) > 60000) refreshAll();
      if (state.activeTab === 'map' || state.activeTab === 'iran') ensureMahsaLive();
      if (state.activeTab === 'iran') syncMahsaHotLayers();
      if (state.mil.url && state.layers.mil && (!state.mil.updatedAt || Date.now() - state.mil.updatedAt > 15000)) {
        loadMil({ silent: true });
      }
    });

    loadSnapshot().then(() => {
      renderFmi();
      if (state.snapshot) {
        // Paint the cached snapshot immediately so the first page (map, ticker, headlines) is useful
        // while the slower live feeds are still settling; live data replaces it as soon as it arrives.
        ['quakes', 'natural', 'gdacs', 'who', 'iss', 'noaa', 'launches', 'fng', 'crypto', 'fx', 'news', 'space', 'poly', 'local', 'nws', 'outages', 'cyber', 'trending', 'tech'].forEach((key) => {
          const cached = snapshotValue(key);
          if (cached !== undefined) applyData(key, cached);
        });
        renderAll();
      }
      refreshAll();
    });
  }

  function renderWireFiltersIdle() {
    // Show a helpful idle label instead of an alarming "unavailable" before the first sync finishes.
    const list = $('wire-list');
    if (list && !list.children.length) list.appendChild(emptyLi('Loading the newswire…'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
