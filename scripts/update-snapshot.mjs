#!/usr/bin/env node
/**
 * Odin — refresh snapshot.json from the live keyless feeds.
 *
 * Usage:  node scripts/update-snapshot.mjs
 * Node 18+ (uses built-in fetch). No dependencies. If a feed fails, the previous
 * snapshot value for that feed is kept so one outage never blanks the offline cache.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT_PATH = path.join(ROOT, 'snapshot.json');
const UA = 'Odin-Global-Watch/2.0 (+snapshot builder)';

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
};

/* World news desk: free, keyless public RSS feeds from 10 outlets (mirrors HEADLINE_SOURCES in app.js). */
const HEADLINE_SOURCES = [
  { key: 'bbc', label: 'BBC World', short: 'BBC', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', limit: 5 },
  { key: 'google', label: 'Google News', short: 'Google News', url: 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en', limit: 5, google: true },
  { key: 'nyt', label: 'New York Times', short: 'NYT', url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', limit: 5 },
  { key: 'dw', label: 'Deutsche Welle', short: 'DW', url: 'https://rss.dw.com/rdf/rss-en-world', limit: 5 },
  { key: 'abc', label: 'ABC News', short: 'ABC News', url: 'https://abcnews.com/abcnews/internationalheadlines', limit: 5 },
  { key: 'fox', label: 'Fox News', short: 'Fox News', url: 'https://moxie.foxnews.com/google-publisher/world.xml', limit: 5 },
  { key: 'aljazeera', label: 'Al Jazeera', short: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml', limit: 5 },
  { key: 'france24', label: 'France 24', short: 'France 24', url: 'https://www.france24.com/en/rss', limit: 5 },
  { key: 'sky', label: 'Sky News', short: 'Sky News', url: 'https://feeds.skynews.com/feeds/rss/world.xml', limit: 5 },
  { key: 'cbs', label: 'CBS News', short: 'CBS', url: 'https://www.cbsnews.com/latest/rss/world', limit: 5 },
];

/* FMI sources: open datasets, researcher feeds and the DISARM framework (all keyless). */
const FMI = {
  portal: 'https://fimi-event-dataset.deconspirator.eu/',
  euvsdisinfo: 'https://euvsdisinfo.eu/feed/',
  dfrlab: 'https://dfrlab.org/wp-json/wp/v2/posts?per_page=8&_fields=link,date,title,excerpt',
  chinaobservers: 'https://chinaobservers.eu/wp-json/wp/v2/posts?per_page=8&_fields=link,date,title,excerpt',
  mapinfluence: 'https://mapinfluence.eu/wp-json/wp/v2/posts?per_page=8&_fields=link,date,title,excerpt',
  eudisinfo: 'https://www.disinfo.eu/wp-json/wp/v2/posts?per_page=8&_fields=link,date,title,excerpt',
  bellingcat: 'https://www.bellingcat.com/feed/',
  disarmTactics: 'https://raw.githubusercontent.com/DISARMFoundation/DISARMframeworks/main/generated_pages/tactics_index.md',
  disarmTechniques: 'https://raw.githubusercontent.com/DISARMFoundation/DISARMframeworks/main/generated_pages/techniques_index.md',
  // Real-time FMI wire sources (free, keyless): Google News RSS + GDELT DOC 2.0.
  googleNews: 'https://news.google.com/rss/search?q=' + encodeURIComponent('("disinformation" OR "influence operation" OR "coordinated inauthentic" OR "foreign interference" OR "troll farm" OR "bot network" OR "election interference" OR "information manipulation") when:2d') + '&hl=en-US&gl=US&ceid=US:en',
  gdelt: 'https://api.gdeltproject.org/api/v2/doc/doc?' + new URLSearchParams({
    query: '("disinformation" OR "influence operation" OR "coordinated inauthentic" OR "foreign interference" OR "troll farm" OR "bot network" OR "information manipulation") sourcelang:english',
    mode: 'ArtList', format: 'json', maxrecords: '24', timespan: '2d', sort: 'datedesc',
  }).toString(),
};

const GDACS_TYPES = { EQ: 'Earthquake', TC: 'Tropical cyclone', FL: 'Flood', VO: 'Volcano', DR: 'Drought', WF: 'Wildfire' };
const GDACS_RANK = { Red: 0, Orange: 1, Green: 2 };

/* ── Load the geocoding table straight from data.js so there is one source of truth. ── */
const dataCtx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8'), dataCtx, { filename: 'data.js' });
const countryCoords = (dataCtx.window.ODIN_DATA && dataCtx.window.ODIN_DATA.countryCoords) || {};
const COUNTRY_KEYS = Object.keys(countryCoords).sort((a, b) => b.length - a.length);

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function toMs(v) {
  if (typeof v === 'number') return v;
  if (!v) return NaN;
  let s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(s)) s = s.replace(' ', 'T') + 'Z';
  return Date.parse(s);
}

async function fetchJson(url, timeoutMs = 20000, tries = 2) {
  let lastErr;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { Accept: 'application/json', 'User-Agent': UA, Origin: 'https://odin.local' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt + 1 < tries) await sleep(800);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

function stripHtml(html) {
  if (!html) return '';
  return String(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

function humanCountry(key) {
  return key.split(' ').map((w) => (['of', 'the', 'and'].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
}

function geocodeWho(title) {
  const text = String(title || '').trim();
  for (const key of COUNTRY_KEYS) {
    if (text.length <= key.length) continue;
    if (text.slice(-key.length).toLowerCase() !== key) continue;
    const sep = text[text.length - key.length - 1];
    if (sep && /[a-z0-9]/i.test(sep)) continue;
    return { country: humanCountry(key), coords: countryCoords[key] };
  }
  return { country: '', coords: null };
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
  return { lat: clamp(lat + a * 1.8, -82, 82), lon: clamp(lon + b * 2.4, -179, 179) };
}

/* ── Normalizers — mirror the shapes in app.js ── */
function normalizeQuake(raw) {
  return (raw.features || []).map((x) => {
    const p = x.properties || {};
    const c = (x.geometry && x.geometry.coordinates) || [];
    return {
      id: x.id || String(p.time), mag: Number(p.mag), place: p.place || 'Unknown location', time: Number(p.time),
      url: p.url || 'https://earthquake.usgs.gov/earthquakes/map/', lat: Number(c[1]), lon: Number(c[0]), depth: Number(c[2]),
      tsunami: p.tsunami === 1,
    };
  }).filter((q) => Number.isFinite(q.mag) && Number.isFinite(q.lat) && Number.isFinite(q.lon))
    .sort((a, b) => b.time - a.time);
}

function normalizeEonet(raw) {
  return (raw.events || []).map((ev) => {
    const geo = (ev.geometry || [])[0] || {};
    let c = geo.coordinates || [];
    if (Array.isArray(c[0])) c = c[0];
    const cat = (ev.categories && ev.categories[0] && ev.categories[0].title) || 'Natural event';
    const src = (ev.sources && ev.sources[0]) || {};
    return {
      id: ev.id, title: ev.title || cat, category: cat, date: geo.date || '', url: src.url || 'https://eonet.gsfc.nasa.gov/',
      lon: Number(c[0]), lat: Number(c[1]),
    };
  }).filter((e) => Number.isFinite(e.lat) && Number.isFinite(e.lon)).sort((a, b) => toMs(b.date) - toMs(a.date));
}

function normalizeGdacs(raw) {
  return (raw.features || []).map((f) => {
    const p = f.properties || {};
    const c = (f.geometry && f.geometry.coordinates) || [];
    return {
      id: `${p.eventtype || 'EV'}${p.eventid || f.id || ''}${p.episodeid || ''}`,
      type: p.eventtype || 'EV', typeLabel: GDACS_TYPES[p.eventtype] || 'Event',
      name: String(p.name || p.description || 'Disaster event').replace(/\s+/g, ' ').trim(),
      country: p.country || '', alertLevel: String(p.alertlevel || 'Green'), alertScore: Number(p.alertscore) || 0,
      lat: Number(c[1]), lon: Number(c[0]), fromDate: p.fromdate || p.datemodified || '', toDate: p.todate || '',
      description: stripHtml(p.htmldescription || p.description || '').slice(0, 600),
      url: (p.url && p.url.report) || 'https://www.gdacs.org/', source: p.source || 'GDACS',
    };
  }).filter((e) => Number.isFinite(e.lat) && Number.isFinite(e.lon) && GDACS_RANK[e.alertLevel] != null)
    .sort((a, b) => (GDACS_RANK[a.alertLevel] - GDACS_RANK[b.alertLevel]) || ((toMs(b.fromDate) || 0) - (toMs(a.fromDate) || 0)));
}

function normalizeWho(raw) {
  return (raw.value || []).slice(0, 8).map((item) => {
    const title = stripHtml(item.Title || 'Untitled outbreak notice');
    const geo = geocodeWho(title);
    const urlName = item.UrlName || '';
    const pos = geo.coords ? jitter(geo.coords[0], geo.coords[1], item.Id || title) : null;
    return {
      id: String(item.Id || urlName || title), title, summary: stripHtml(item.Summary || '').slice(0, 420),
      url: urlName ? `https://www.who.int/emergencies/disease-outbreak-news/item/${encodeURIComponent(urlName)}` : (item.ItemDefaultUrl || 'https://www.who.int/emergencies/disease-outbreak-news'),
      publishedAt: item.PublicationDate || item.PublicationDateAndTime || '', country: geo.country,
      lat: pos ? pos.lat : null, lon: pos ? pos.lon : null,
    };
  });
}

function normalizeIss(raw) {
  const iss = { lat: Number(raw.latitude), lon: Number(raw.longitude), alt: Number(raw.altitude), vel: Number(raw.velocity), vis: String(raw.visibility || 'unknown') };
  if (!Number.isFinite(iss.lat) || !Number.isFinite(iss.lon)) throw new Error('ISS payload missing coordinates');
  return iss;
}

function normScalePart(part, probKeys) {
  const obj = part || {};
  const out = { scale: obj.Scale == null ? null : String(obj.Scale), text: obj.Text || 'none' };
  (probKeys || []).forEach((k) => { if (obj[k] != null) out[k] = Number(obj[k]); });
  return out;
}

function normalizeNoaa(scalesRaw, kpRaw, alertsRaw) {
  const curRaw = scalesRaw['0'] || {};
  const current = {
    dateStamp: curRaw.DateStamp || '', timeStamp: curRaw.TimeStamp || '',
    R: normScalePart(curRaw.R, ['MinorProb', 'MajorProb']), S: normScalePart(curRaw.S, ['Prob']), G: normScalePart(curRaw.G),
  };
  const forecast = ['1', '2', '3'].map((k, i) => {
    const d = scalesRaw[k];
    if (!d) return null;
    return {
      day: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `Day ${i + 1}`, dateStamp: d.DateStamp || '',
      R: normScalePart(d.R, ['MinorProb', 'MajorProb']), S: normScalePart(d.S, ['Prob']), G: normScalePart(d.G),
    };
  }).filter(Boolean);
  let kp = null;
  for (let i = (kpRaw || []).length - 1; i >= 0; i -= 1) {
    const row = kpRaw[i];
    const v = Number(row.estimated_kp != null ? row.estimated_kp : row.kp_index);
    if (Number.isFinite(v)) { kp = { value: v, timeTag: row.time_tag || '' }; break; }
  }
  const seen = new Set();
  const alerts = [];
  (Array.isArray(alertsRaw) ? alertsRaw : []).forEach((a) => {
    const lines = String(a.message || '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
    let title = lines.find((l) => /^(ALERT|WARNING|WATCH|SUMMARY|CANCEL|CANCELLATION|EXTENDED|CONTINUED)\b[:\s]/i.test(l));
    if (!title) title = lines.find((l) => !/^(Space Weather Message Code|Serial Number|Issue Time|NOAA Space Weather Scale|Potential Impacts|NOAA Scales|Rationale|Estimated Velocity|Duration|Threshold|Synoptic Period|Active Warning|Continue to monitor)/i.test(l) && l.length > 4);
    if (!title) return;
    const prefix = (title.match(/^([A-Z]+)/) || ['', ''])[1].toUpperCase();
    const key = `${prefix}|${title}`;
    if (seen.has(key)) return;
    seen.add(key);
    const level = prefix === 'ALERT' || prefix === 'WARNING' ? 'alert' : prefix === 'WATCH' ? 'watch' : prefix === 'SUMMARY' ? 'summary' : prefix === 'CANCEL' || prefix === 'CANCELLATION' ? 'cancel' : 'info';
    if (level === 'cancel') return;
    const issued = a.issue_datetime || (lines.find((l) => /^Issue Time/i.test(l)) || '').replace(/^Issue Time:\s*/i, '');
    alerts.push({ id: String(a.product_id || key), title: title.replace(/\s+/g, ' ').slice(0, 170), level, issuedAt: issued, _ms: toMs(issued) || 0 });
  });
  alerts.sort((a, b) => b._ms - a._ms);
  return {
    current, forecast, kp, alerts: alerts.slice(0, 5).map(({ _ms, ...rest }) => rest),
    updatedAt: new Date().toISOString(),
  };
}

function slugifyLaunch(value) {
  return String(value || '').toLowerCase().replace(/[’']/g, '').replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function normalizeLaunches(raw) {
  const rows = Array.isArray(raw) ? raw : raw.results || [];
  const now = Date.now();
  const mapped = rows.map((l) => {
    const loc = (l.pad && l.pad.location) || {};
    const img = l.image || {};
    const name = l.name || 'Unnamed mission';
    const slug = String(l.slug || slugifyLaunch(name));
    return {
      id: String(l.id || l.slug || l.name), slug, name, net: l.net || '',
      status: (l.status && (l.status.abbrev || l.status.name)) || 'TBD',
      provider: (l.launch_service_provider && l.launch_service_provider.name) || 'Unknown provider',
      rocket: (l.rocket && l.rocket.configuration && l.rocket.configuration.full_name) || '',
      pad: (l.pad && l.pad.name) || '', location: loc.name || '', countryCode: (loc.country && loc.country.alpha_2_code) || '',
      image: img.image_url || img.thumbnail_url || '', mission: (l.mission && l.mission.name) || '',
      missionDesc: ((l.mission && l.mission.description) || '').slice(0, 500),
      orbit: (l.mission && l.mission.orbit && l.mission.orbit.abbrev) || '',
      // Human launch pages, never the raw Launch Library API JSON URL.
      url: slug ? `https://spacelaunchnow.app/launch/${slug}/` : 'https://spacelaunchnow.app/launch/upcoming/',
      goUrl: `https://go4liftoff.com/launches?search=${encodeURIComponent(name)}`,
      webcastLive: Boolean(l.webcast_live), _netMs: toMs(l.net),
    };
  }).filter((l) => l.name);
  const live = mapped.filter((l) => Number.isFinite(l._netMs) && l._netMs > now - 3600000 && !/^(Success|Failure)$/i.test(l.status))
    .sort((a, b) => a._netMs - b._netMs);
  const fallback = mapped.filter((l) => Number.isFinite(l._netMs)).sort((a, b) => a._netMs - b._netMs);
  return (live.length ? live : fallback).slice(0, 8).map(({ _netMs, ...rest }) => rest);
}

function normalizeFng(raw) {
  const parsed = (raw.data || []).map((r) => ({
    value: clamp(Math.round(Number(r.value)), 0, 100), classification: r.value_classification || 'Neutral', timestamp: Number(r.timestamp),
  })).filter((r) => Number.isFinite(r.value) && Number.isFinite(r.timestamp)).sort((a, b) => a.timestamp - b.timestamp);
  if (!parsed.length) throw new Error('Fear & Greed payload empty');
  const history = parsed.slice(-8);
  const latest = history[history.length - 1];
  return { value: latest.value, classification: latest.classification, timestamp: latest.timestamp, history };
}

function normalizePoly(raw) {
  return (Array.isArray(raw) ? raw : []).map((m) => {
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
      question: stripHtml(m.question || 'Untitled market'), yes: clamp(yes, 0, 1),
      volume: Number(m.volume24hr || m.volumeNum || m.volume || 0) || 0, endDate: m.endDateIso || m.endDate || '',
      url: m.url || (slug ? `https://polymarket.com/market/${slug}` : 'https://polymarket.com/'),
    };
  }).filter(Boolean).slice(0, 8);
}

function parseHeadlineFeed(xml, src) {
  const blocks = String(xml || '').match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  const out = [];
  blocks.forEach((block) => {
    if (out.length >= (src.limit || 5) + 6) return;
    const pick = (tag) => {
      const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? m[1] : '';
    };
    let title = decodeXml(pick('title')).slice(0, 190);
    const link = decodeXml(pick('link')) || decodeXml(pick('guid'));
    if (!title || !/^https?:\/\//i.test(link)) return;
    if (src.key === 'dw' && title === 'DW') return;
    let publisher = src.label;
    if (src.google) {
      const pub = decodeXml(pick('source'));
      if (pub) publisher = pub;
      if (title.endsWith(` - ${publisher}`)) title = title.slice(0, -(publisher.length + 3)).trim();
      else {
        const cut = title.lastIndexOf(' - ');
        if (cut > 12 && title.length - cut <= 46) { publisher = title.slice(cut + 3).trim() || publisher; title = title.slice(0, cut).trim(); }
      }
    }
    const text = src.google ? '' : decodeXml(decodeXml(pick('description') || pick('content:encoded') || ''));
    out.push({
      title, url: link, publishedAt: isoDate(decodeXml(pick('pubDate')) || decodeXml(pick('dc:date'))),
      source: publisher, outlet: src.label, outletKey: src.key, kind: 'world',
      summary: text.slice(0, 340), excerpt: text.slice(0, 1200),
    });
  });
  return out.slice(0, src.limit || 5);
}

function mergeHeadlines(results) {
  const rows = [];
  (results || []).forEach((r) => {
    if (r && r.status === 'fulfilled' && Array.isArray(r.value)) rows.push(...r.value);
  });
  if (!rows.length) throw new Error('all headline feeds failed or returned no items');
  const seenUrls = new Set();
  const seenTitles = new Set();
  const merged = rows.filter((it) => {
    const urlKey = String(it.url).replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
    const titleKey = String(it.title).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seenUrls.has(urlKey) || (titleKey && seenTitles.has(titleKey))) return false;
    seenUrls.add(urlKey);
    if (titleKey) seenTitles.add(titleKey);
    return true;
  }).sort((a, b) => (toMs(b.publishedAt) || 0) - (toMs(a.publishedAt) || 0)).slice(0, 40);
  return merged;
}

function normalizeSpaceNews(raw) {
  return (raw.results || []).slice(0, 8).map((a) => ({
    title: stripHtml(a.title || ''), url: a.url || 'https://www.spaceflightnewsapi.net/', publishedAt: a.published_at || '',
    source: a.news_site || 'Spaceflight', kind: 'space', summary: stripHtml(a.summary || '').slice(0, 360),
  })).filter((i) => i.title);
}

/* ── FMI: DE-CONSPIRATOR dataset, DISARM framework and researcher feeds ── */
async function fetchText(url, timeoutMs = 30000, tries = 2) {
  let lastErr;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { Accept: 'text/html,application/xhtml+xml,application/xml,text/plain,*/*', 'User-Agent': UA },
        redirect: 'follow',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt + 1 < tries) await sleep(800);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

/* The dataset portal ships the full release inline as `const DATA = {...}` (the CSV link 404s). */
function extractInlineData(html) {
  const marker = 'const DATA = ';
  const at = html.indexOf(marker);
  if (at < 0) throw new Error('inline DATA block not found');
  const start = html.indexOf('{', at + marker.length);
  if (start < 0) throw new Error('inline DATA block malformed');
  let depth = 0;
  let inStr = false;
  let quote = '';
  let esc = false;
  for (let i = start; i < html.length; i += 1) {
    const ch = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === quote) inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; quote = ch; continue; }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return JSON.parse(html.slice(start, i + 1));
    }
  }
  throw new Error('inline DATA block unterminated');
}

function decodeXml(value) {
  return stripHtml(String(value || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

function isoDate(value) {
  const ms = toMs(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : '';
}

function parseRssItems(xml, source, sourceKey, limit = 8) {
  const blocks = String(xml || '').match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  const out = [];
  blocks.forEach((block) => {
    const pick = (tag) => {
      const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? m[1] : '';
    };
    const title = decodeXml(pick('title')).slice(0, 190);
    const url = decodeXml(pick('link')) || decodeXml(pick('guid'));
    if (!title || !/^https?:\/\//i.test(url)) return;
    out.push({
      title, url, publishedAt: isoDate(decodeXml(pick('pubDate')) || decodeXml(pick('dc:date'))),
      source, sourceKey, summary: decodeXml(pick('description')).slice(0, 230),
    });
  });
  return out.slice(0, limit);
}

function normalizeWpItems(payload, source, sourceKey, limit = 8) {
  const rows = Array.isArray(payload) ? payload : [];
  return rows.map((item) => {
    if (!item) return null;
    const rawTitle = typeof item.title === 'string' ? item.title : (item.title && item.title.rendered) || '';
    const rawExcerpt = typeof item.excerpt === 'string' ? item.excerpt : (item.excerpt && item.excerpt.rendered) || '';
    const title = decodeXml(rawTitle).slice(0, 190);
    const url = item.link || item.url || '';
    if (!title || !/^https?:\/\//i.test(url)) return null;
    return {
      title, url, publishedAt: isoDate(item.date_gmt || item.date || item.modified || ''),
      source, sourceKey, summary: decodeXml(rawExcerpt).slice(0, 230),
    };
  }).filter(Boolean).slice(0, limit);
}

function parseGoogleNews(xml, limit = 24) {
  const blocks = String(xml || '').match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  const out = [];
  blocks.forEach((block) => {
    const pick = (tag) => {
      const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? m[1] : '';
    };
    const publisher = decodeXml(pick('source')) || 'Google News';
    let title = decodeXml(pick('title'));
    if (title.endsWith(` - ${publisher}`)) title = title.slice(0, -(publisher.length + 3)).trim();
    title = title.replace(/\s+-\s*$/, '').trim();
    const url = decodeXml(pick('link')) || decodeXml(pick('guid'));
    if (!title || !/^https?:\/\//i.test(url)) return;
    out.push({
      title: title.slice(0, 190), url,
      publishedAt: isoDate(decodeXml(pick('pubDate'))),
      source: publisher, sourceKey: 'googlenews', summary: '',
    });
  });
  return out.slice(0, limit);
}

function parseGdeltDate(value) {
  const m = String(value || '').match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : '';
}

function normalizeGdelt(payload, limit = 24) {
  const rows = payload && Array.isArray(payload.articles) ? payload.articles : [];
  return rows.map((a) => {
    if (!a) return null;
    const urls = String(a.url || '').split(/\s+/).filter((u) => /^https?:\/\//i.test(u));
    const url = urls[0] || '';
    const title = decodeXml(a.title || '').slice(0, 190);
    if (!title || !url) return null;
    return {
      title, url, publishedAt: isoDate(parseGdeltDate(a.seendate)),
      source: a.domain || 'GDELT', sourceKey: 'gdelt',
      summary: [a.sourcecountry, a.language].filter(Boolean).join(' · ').slice(0, 80),
    };
  }).filter(Boolean).slice(0, limit);
}

async function fetchGdelt() {
  // GDELT asks clients to keep requests >= 5 seconds apart. Retry once after a short pause.
  try {
    return await fetchJson(FMI.gdelt, 25000, 1);
  } catch (err) {
    await sleep(6200);
    return fetchJson(FMI.gdelt, 25000, 1);
  }
}

function parseDisarmIndex(md) {
  const rows = [];
  const re = /<tr>\s*<td><a href="[^"]+">([^<]+)<\/a><\/td>\s*<td>([\s\S]*?)<\/td>\s*<td>([\s\S]*?)<\/td>(?:\s*<td>([\s\S]*?)<\/td>)?\s*<\/tr>/g;
  let m;
  while ((m = re.exec(String(md || '')))) {
    rows.push({
      id: stripHtml(m[1]), name: stripHtml(m[2]), summary: stripHtml(m[3]),
      extra: stripHtml(m[4] || ''),
    });
  }
  return rows;
}

const AN_LABELS = {
  state_actor: 'State actor', state_linked_proxy: 'State-linked proxy', unspecified: 'Unspecified',
  non_state_other: 'Non-state (other)', hacker_collective: 'Hacker collective', political_movement: 'Political movement',
  civil_society_organisation: 'Civil-society org', media_outlet: 'Media outlet', commercial_firm: 'Commercial firm',
};

function buildFmi(portal, tacticRows, techniqueRows) {
  const recs = Array.isArray(portal.recs) ? portal.recs : [];
  if (!recs.length) throw new Error('DE-CONSPIRATOR dataset contains no records');
  const M = portal.meta || {};
  const portalDisarm = portal.disarm && typeof portal.disarm === 'object' ? portal.disarm : {};

  const techById = new Map();
  (techniqueRows || []).forEach((t) => techById.set(t.id, { name: t.name, tacticId: String(t.extra || '').split(/[,\s;]+/)[0] || '' }));
  Object.entries(portalDisarm).forEach(([code, val]) => {
    if (!Array.isArray(val)) return;
    const prev = techById.get(code);
    if (!prev || !prev.name) techById.set(code, { name: val[0] || code, tacticId: prev && prev.tacticId ? prev.tacticId : (val[1] || '') });
  });

  const countBy = (fn) => {
    const m = new Map();
    recs.forEach((r) => {
      const keys = fn(r);
      (Array.isArray(keys) ? keys : [keys]).forEach((k) => {
        if (k == null || k === '') return;
        m.set(k, (m.get(k) || 0) + 1);
      });
    });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };

  const states = countBy((r) => r.a).map(([name, count]) => ({ name, count }));
  const years = countBy((r) => Number(r.y || r.p) || null).map(([y, count]) => [Number(y), count]).sort((a, b) => a[0] - b[0]);
  const actorCategories = countBy((r) => r.an).map(([key, count]) => ({ key, label: AN_LABELS[key] || key.replace(/_/g, ' '), count }));
  const actorTypes = countBy((r) => r.at || 'Unspecified').map(([name, count]) => ({ name, count }));
  const targetTypes = countBy((r) => r.it || 'Unspecified').slice(0, 12).map(([name, count]) => ({ name, count }));
  const confidence = countBy((r) => r.cf || 'Unknown').map(([name, count]) => ({ name, count }));
  const scopes = countBy((r) => r.sc || 'Unspecified').slice(0, 6).map(([name, count]) => ({ name, count }));

  const TARGET_ALIASES = {
    "cote d'ivoire": "côte d'ivoire", 'republic of moldova': 'moldova', 'bosnia': 'bosnia and herzegovina',
  };
  const geocodeTarget = (name) => {
    const key = String(name).toLowerCase();
    return countryCoords[TARGET_ALIASES[key] || key] || null;
  };
  const targetsAll = countBy((r) => r.c).map(([name, count]) => {
    const c = geocodeTarget(name);
    return c ? { name, count, lat: c[0], lon: c[1] } : { name, count };
  });

  const ttpCounts = new Map();
  const tacticIncidents = new Map();
  recs.forEach((r) => {
    const seenTactics = new Set();
    (Array.isArray(r.ttp) ? r.ttp : []).forEach((code) => {
      ttpCounts.set(code, (ttpCounts.get(code) || 0) + 1);
      const t = techById.get(code);
      if (t && t.tacticId && !seenTactics.has(t.tacticId)) {
        seenTactics.add(t.tacticId);
        tacticIncidents.set(t.tacticId, (tacticIncidents.get(t.tacticId) || 0) + 1);
      }
    });
  });
  const techniques = [...ttpCounts.entries()].sort((a, b) => b[1] - a[1]).map(([code, count]) => {
    const t = techById.get(code) || {};
    const tacticId = t.tacticId || '';
    return { code, name: t.name || code, tacticId, count };
  });
  let tactics = (tacticRows || []).map((t) => ({
    id: t.id, name: t.name, summary: String(t.summary || '').slice(0, 300), phase: String(t.extra || '').slice(0, 48),
    count: tacticIncidents.get(t.id) || 0,
  }));
  if (!tactics.length) {
    // Fallback if the GitHub index is unreachable: derive tactic ids and phases from the portal's DISARM map.
    const seen = new Map();
    Object.values(portalDisarm).forEach((val) => {
      if (Array.isArray(val) && val[1] && !seen.has(val[1])) seen.set(val[1], val[2] || '');
    });
    tactics = [...seen.entries()].map(([id, phase]) => ({ id, name: id, summary: '', phase, count: tacticIncidents.get(id) || 0 }));
    tactics.sort((a, b) => a.id.localeCompare(b.id));
  }

  const registry = new Map();
  (portal.registry || []).forEach((x) => { if (x && x.id) registry.set(x.id, [x.n || x.id, x.j || '', x.t || '']); });
  const institutions = countBy((r) => (Array.isArray(r.pid) ? r.pid : [])).slice(0, 12).map(([id, count]) => {
    const v = registry.get(id) || [id, '', ''];
    return { name: v[0], jurisdiction: v[1], type: v[2], count };
  });

  const clipText = (value, max) => {
    const str = String(value || '').replace(/\s+/g, ' ').trim();
    if (str.length <= max) return str;
    const cut = str.slice(0, max - 1);
    const sp = cut.lastIndexOf(' ');
    return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.\-–—]+$/, '')}…`;
  };
  const FIELDS = ['id', 't', 'd', 'y', 'p', 'a', 'at', 'an', 'c', 'it', 'si', 'cf', 'sc', 'ttp', 'corr', 'resp', 'dt', 'doc'];
  const yearOf = (r) => Number(r.y || r.p) || 0;
  const incidents = recs.slice().sort((a, b) => (yearOf(b) - yearOf(a)) || ((Number(b.p) || 0) - (Number(a.p) || 0)) || String(a.id).localeCompare(String(b.id)))
    .slice(0, 360).map((r) => [
      r.id, clipText(r.t, 170), clipText(r.d, 230),
      r.y == null ? null : Number(r.y), r.p == null ? null : Number(r.p),
      r.a || '', r.at || '', r.an || '', r.c || '', r.it || '', r.si || '', r.cf || '', r.sc || '',
      Array.isArray(r.ttp) ? r.ttp : [], r.corr ? 1 : 0, r.resp ? 1 : 0, r.dt || '', r.doc || '',
    ]);

  return {
    dataset: {
      name: 'DE-CONSPIRATOR FIMI Attribution Event Dataset', version: M.dataset_version || '2.4.3', release: 'D4.2',
      license: 'CC BY 4.0', url: FMI.portal, total: recs.length,
      attribution: 'DE-CONSPIRATOR Consortium (2026). The DE-CONSPIRATOR FIMI Attribution Event Dataset, release v2.4.3. Deliverable D4.2, Horizon Europe Grant Agreement 101132671. Licensed CC BY 4.0.',
      meta: {
        version: M.dataset_version || '2.4.3', incidents: M.n_events || recs.length, rows: M.n_rows || 0,
        sourceIdentities: M.n_source_identities || 0, institutions: M.n_institutions || registry.size,
        institutionsWithJurisdiction: M.n_institutions_with_jurisdiction || 0, documents: M.n_documents_full_file || 0,
        incidentsWithoutInstitution: M.incidents_without_institution || 0, corroborated: M.corroborated_n || 0,
        corroboratedPct: M.corroborated_pct || 0, corroboratedIndependent: M.corroborated_independent_n || 0,
        multiDocument: M.multi_document_n || 0, latencyN: M.latency_n || 0, latencyMedian: M.latency_median,
        latencyMean: M.latency_mean, latencySameYearPct: M.latency_same_year_pct, latency3plusPct: M.latency_3plus_pct,
        targetAnalysisN: M.target_analysis_n || 0, targetExcludedN: M.target_excluded_n || 0,
        pctOfficialResponse: M.pct_official_response, pctIntlResponse: M.pct_intl_response,
      },
    },
    artifact: { generatedAt: new Date().toISOString(), incidentCount: incidents.length, total: recs.length },
    states, years, actorCategories, actorTypes, targetTypes, confidence, scopes,
    targets: targetsAll.slice(0, 30), targetsAll, techniques, tactics, institutions,
    registry: Object.fromEntries(registry), fields: FIELDS, incidents,
  };
}

/* ── Build ── */
let previous = {};
try { previous = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8')); } catch { previous = {}; }

const results = await Promise.allSettled([
  fetchJson(APIS.quakes), fetchJson(APIS.eonet), fetchJson(APIS.gdacsKey), fetchJson(APIS.gdacsGreen), fetchJson(APIS.who), fetchJson(APIS.iss),
  Promise.all([fetchJson(APIS.noaaScales), fetchJson(APIS.noaaKp), fetchJson(APIS.noaaAlerts)]),
  fetchJson(APIS.launches), fetchJson(APIS.fng), fetchJson(APIS.crypto), fetchJson(APIS.fx),
  Promise.allSettled(HEADLINE_SOURCES.map((src) => fetchText(src.url, 20000, 1).then((xml) => parseHeadlineFeed(xml, src)))),
  fetchJson(APIS.space), fetchJson(APIS.poly),
  // FMI sources
  fetchText(FMI.portal, 60000, 1),
  fetchText(FMI.disarmTactics, 25000, 1),
  fetchText(FMI.disarmTechniques, 25000, 1),
  Promise.allSettled([
    fetchText(FMI.euvsdisinfo, 20000, 1),
    fetchJson(FMI.dfrlab, 20000, 1),
    fetchJson(FMI.eudisinfo, 20000, 1),
    fetchText(FMI.bellingcat, 20000, 1),
    fetchJson(FMI.chinaobservers, 20000, 1),
    fetchJson(FMI.mapinfluence, 20000, 1),
  ]),
  // real-time FMI wire
  fetchText(FMI.googleNews, 25000, 1),
  fetchGdelt(),
]);
const [rQuakes, rEonet, rGdacsKey, rGdacsGreen, rWho, rIss, rNoaa, rLaunches, rFng, rCrypto, rFx, rHeadlines, rSpace, rPoly,
  rFmiPortal, rFmiTactics, rFmiTechniques, rFmiFeeds, rFmiGoogleNews, rFmiGdelt] = results;

const snapshot = {
  generatedAt: new Date().toISOString(),
  quakes: previous.quakes || [],
  natural: previous.natural || [],
  gdacs: previous.gdacs || [],
  who: previous.who || [],
  iss: previous.iss || null,
  spaceWeather: previous.spaceWeather || null,
  launches: previous.launches || [],
  fng: previous.fng || null,
  crypto: previous.crypto || null,
  fx: previous.fx || null,
  news: previous.news || [],
  newsSources: previous.newsSources || [],
  newsUpdatedAt: previous.newsUpdatedAt || null,
  space: previous.space || [],
  poly: previous.poly || [],
  fmi: previous.fmi || null,
};

function attempt(label, result, apply) {
  if (result.status === 'fulfilled') {
    try {
      apply(result.value);
      console.log(`  ✓ ${label}`);
      return;
    } catch (err) {
      console.warn(`  ! ${label}: ${err.message} — kept previous snapshot value`);
    }
  } else {
    console.warn(`  ! ${label}: ${result.reason && result.reason.message} — kept previous snapshot value`);
  }
}

console.log('Refreshing Odin snapshot…');
attempt('USGS quakes', rQuakes, (v) => { snapshot.quakes = normalizeQuake(v); });
attempt('NASA EONET', rEonet, (v) => { snapshot.natural = normalizeEonet(v); });
attempt('GDACS', rGdacsKey, (keyRaw) => {
  const greenRaw = rGdacsGreen.status === 'fulfilled' ? rGdacsGreen.value : { features: [] };
  if (rGdacsGreen.status !== 'fulfilled') console.warn(`  ! GDACS green batch: ${rGdacsGreen.reason && rGdacsGreen.reason.message} — key alerts only`);
  const seen = new Set();
  snapshot.gdacs = [...normalizeGdacs(keyRaw), ...normalizeGdacs(greenRaw)].filter((e) => {
    if (seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });
});
attempt('WHO outbreaks', rWho, (v) => { snapshot.who = normalizeWho(v); });
attempt('ISS orbit', rIss, (v) => { snapshot.iss = normalizeIss(v); });
attempt('NOAA SWPC', rNoaa, (v) => { snapshot.spaceWeather = normalizeNoaa(v[0], v[1], v[2]); });
attempt('Launch Library 2', rLaunches, (v) => { snapshot.launches = normalizeLaunches(v); });
attempt('Fear & Greed', rFng, (v) => { snapshot.fng = normalizeFng(v); });
attempt('CoinGecko', rCrypto, (v) => { if (!v.bitcoin) throw new Error('malformed'); snapshot.crypto = v; });
attempt('Frankfurter FX', rFx, (v) => { if (!v.rates) throw new Error('malformed'); snapshot.fx = v; });
attempt('World Headlines (10 outlets)', rHeadlines, (rows) => {
  const merged = mergeHeadlines(rows);
  snapshot.news = merged;
  const counts = new Map();
  merged.forEach((it) => counts.set(it.outletKey, (counts.get(it.outletKey) || 0) + 1));
  snapshot.newsSources = HEADLINE_SOURCES
    .filter((src) => counts.get(src.key))
    .map((src) => ({ key: src.key, label: src.label, count: counts.get(src.key) }));
  snapshot.newsUpdatedAt = new Date().toISOString();
  const failed = rows.map((r, i) => (r.status === 'rejected' ? HEADLINE_SOURCES[i].short : null)).filter(Boolean);
  console.log(`    ${merged.length} headlines from ${snapshot.newsSources.length}/${HEADLINE_SOURCES.length} outlets${failed.length ? ` (failed: ${failed.join(', ')})` : ''}`);
});
attempt('Spaceflight News', rSpace, (v) => { snapshot.space = normalizeSpaceNews(v); });
attempt('Polymarket', rPoly, (v) => { snapshot.poly = normalizePoly(v); });

/* ── FMI ── */
const fmi = snapshot.fmi && typeof snapshot.fmi === 'object' ? { ...snapshot.fmi } : {};

if (rFmiPortal.status === 'fulfilled') {
  try {
    const portal = extractInlineData(rFmiPortal.value);
    const tacticRows = rFmiTactics.status === 'fulfilled' ? parseDisarmIndex(rFmiTactics.value) : [];
    const techniqueRows = rFmiTechniques.status === 'fulfilled' ? parseDisarmIndex(rFmiTechniques.value) : [];
    if (rFmiTactics.status !== 'fulfilled') console.warn(`  ! DISARM tactics index: ${rFmiTactics.reason && rFmiTactics.reason.message} — using portal fallback`);
    if (rFmiTechniques.status !== 'fulfilled') console.warn(`  ! DISARM techniques index: ${rFmiTechniques.reason && rFmiTechniques.reason.message} — using portal fallback`);
    const built = buildFmi(portal, tacticRows, techniqueRows);
    Object.assign(fmi, built);
    console.log(`  ✓ FMI dataset (DE-CONSPIRATOR v${built.dataset.version}: ${built.dataset.total} incidents, ${built.dataset.meta.documents} documents, ${built.incidents.length} recent in snapshot)`);
  } catch (err) {
    console.warn(`  ! FMI dataset: ${err.message} — kept previous snapshot value`);
  }
} else {
  console.warn(`  ! FMI dataset portal: ${rFmiPortal.reason && rFmiPortal.reason.message} — kept previous snapshot value`);
}

if (rFmiFeeds.status === 'fulfilled') {
  const [eu, dfr, eud, bell, cho, mapi] = rFmiFeeds.value;
  const items = [];
  const status = {};
  if (eu.status === 'fulfilled') { const a = parseRssItems(eu.value, 'EUvsDisinfo', 'euvsdisinfo', 8); items.push(...a); status.euvsdisinfo = a.length; }
  else status.euvsdisinfo = 0;
  if (dfr.status === 'fulfilled') { const a = normalizeWpItems(dfr.value, 'DFRLab', 'dfrlab', 8); items.push(...a); status.dfrlab = a.length; }
  else status.dfrlab = 0;
  if (eud.status === 'fulfilled') { const a = normalizeWpItems(eud.value, 'EU DisinfoLab', 'eudisinfo', 8); items.push(...a); status.eudisinfo = a.length; }
  else status.eudisinfo = 0;
  if (bell.status === 'fulfilled') { const a = parseRssItems(bell.value, 'Bellingcat', 'bellingcat', 8); items.push(...a); status.bellingcat = a.length; }
  else status.bellingcat = 0;
  if (cho.status === 'fulfilled') { const a = normalizeWpItems(cho.value, 'China Observers (CHOICE)', 'chinaobservers', 6); items.push(...a); status.chinaobservers = a.length; }
  else status.chinaobservers = 0;
  if (mapi.status === 'fulfilled') { const a = normalizeWpItems(mapi.value, 'MapInfluenCE (AMO)', 'mapinfluence', 6); items.push(...a); status.mapinfluence = a.length; }
  else status.mapinfluence = 0;
  if (items.length) {
    const seen = new Set();
    const dedup = items.filter((it) => {
      const key = it.url.replace(/[?#].*$/, '').replace(/\/$/, '');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => (toMs(b.publishedAt) || 0) - (toMs(a.publishedAt) || 0));
    fmi.news = dedup.slice(0, 36);
    fmi.newsSources = [
      { key: 'euvsdisinfo', label: 'EUvsDisinfo', count: status.euvsdisinfo },
      { key: 'dfrlab', label: 'DFRLab', count: status.dfrlab },
      { key: 'eudisinfo', label: 'EU DisinfoLab', count: status.eudisinfo },
      { key: 'bellingcat', label: 'Bellingcat', count: status.bellingcat },
      { key: 'chinaobservers', label: 'China Observers (CHOICE)', count: status.chinaobservers },
      { key: 'mapinfluence', label: 'MapInfluenCE (AMO)', count: status.mapinfluence },
    ];
    console.log(`  ✓ FMI news (${fmi.news.length} items: EUvsDisinfo ${status.euvsdisinfo}, DFRLab ${status.dfrlab}, EU DisinfoLab ${status.eudisinfo}, Bellingcat ${status.bellingcat})`);
  } else {
    fmi.news = Array.isArray(fmi.news) ? fmi.news : [];
    console.warn('  ! FMI news: no researcher feed returned items — kept previous snapshot value');
  }
} else {
  fmi.news = Array.isArray(fmi.news) ? fmi.news : [];
  console.warn('  ! FMI news: feeds failed — kept previous snapshot value');
}

/* Real-time FMI wire: Google News RSS + GDELT, merged with the research watch. */
const wireItems = [];
const wireStatus = { googlenews: 0, gdelt: 0 };
if (rFmiGoogleNews.status === 'fulfilled') {
  const a = parseGoogleNews(rFmiGoogleNews.value, 24);
  wireItems.push(...a); wireStatus.googlenews = a.length;
  if (!a.length) console.warn('  ! FMI wire · Google News: feed returned no items');
} else {
  console.warn(`  ! FMI wire · Google News: ${rFmiGoogleNews.reason && rFmiGoogleNews.reason.message} — kept previous snapshot value`);
}
if (rFmiGdelt.status === 'fulfilled') {
  try {
    const a = normalizeGdelt(rFmiGdelt.value, 24);
    wireItems.push(...a); wireStatus.gdelt = a.length;
  } catch (err) {
    console.warn(`  ! FMI wire · GDELT parse: ${err.message}`);
  }
} else {
  console.warn(`  ! FMI wire · GDELT: ${rFmiGdelt.reason && rFmiGdelt.reason.message} — continued with other wire sources`);
}
if (wireItems.length) {
  const seen = new Set();
  const dedup = wireItems.filter((it) => {
    const key = String(it.url).replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
    const titleKey = String(it.title).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seen.has(key) || (titleKey && seen.has(titleKey))) return false;
    seen.add(key); if (titleKey) seen.add(titleKey);
    return true;
  }).sort((a, b) => (toMs(b.publishedAt) || 0) - (toMs(a.publishedAt) || 0));
  const wire = dedup.slice(0, 36);
  const kept = { googlenews: 0, gdelt: 0 };
  wire.forEach((it) => { kept[it.sourceKey] = (kept[it.sourceKey] || 0) + 1; });
  fmi.wire = wire;
  fmi.wireSources = [
    { key: 'googlenews', label: 'Google News', count: kept.googlenews },
    { key: 'gdelt', label: 'GDELT', count: kept.gdelt },
  ].filter((src) => src.count > 0);
  fmi.wireUpdatedAt = new Date().toISOString();
  console.log(`  ✓ FMI realtime wire (${fmi.wire.length} items: Google News ${kept.googlenews}, GDELT ${kept.gdelt})`);
} else {
  // Both realtime wire sources failed or returned nothing: keep the previous wire rather than blanking it.
  const prevWire = previous.fmi && Array.isArray(previous.fmi.wire) ? previous.fmi.wire : [];
  fmi.wire = Array.isArray(fmi.wire) && fmi.wire.length ? fmi.wire : prevWire;
  fmi.wireSources = (previous.fmi && Array.isArray(previous.fmi.wireSources) && previous.fmi.wireSources) || [];
  fmi.wireUpdatedAt = (previous.fmi && previous.fmi.wireUpdatedAt) || null;
  if (fmi.wire.length) console.warn(`  ! FMI realtime wire: sources unavailable — kept ${fmi.wire.length} previous items`);
  else console.warn('  ! FMI realtime wire: sources unavailable and no previous wire to keep');
}

snapshot.fmi = Object.keys(fmi).length ? fmi : (previous.fmi || null);

/* ── Global pulse + local weather (free, keyless) ── */
const DEFAULT_PLACE = { name: 'New York', region: 'New York, United States', cc: 'US', lat: 40.7128, lon: -74.006 };
function nwsList(raw, limit = 40) {
  const rank = { Extreme: 0, Severe: 1, Moderate: 2, Minor: 3 };
  return ((raw && raw.features) || []).map((f) => {
    const p = (f && f.properties) || {};
    if (!p.event) return null;
    return { id: String(p.id || f.id), event: p.event, headline: p.headline || p.event, severity: p.severity || 'Unknown', urgency: p.urgency || '', certainty: p.certainty || '',
      area: String(p.areaDesc || '').slice(0, 500), sent: p.sent || '', expires: p.ends || p.expires || '', sender: p.senderName || 'National Weather Service',
      description: String(p.description || '').slice(0, 2600), instruction: String(p.instruction || '').slice(0, 1500) };
  }).filter(Boolean).sort((a, b) => ((rank[a.severity] ?? 9) - (rank[b.severity] ?? 9)) || ((toMs(b.sent) || 0) - (toMs(a.sent) || 0))).slice(0, limit);
}
function cveRow(v, kind) {
  const c = v && v.cve; if (!c) return null;
  const m = c.metrics || {}; const metric = (m.cvssMetricV31 || m.cvssMetricV40 || m.cvssMetricV30 || m.cvssMetricV2 || [])[0]; const d = (metric && metric.cvssData) || {};
  const cwes = []; (c.weaknesses || []).forEach((w) => (w.description || []).forEach((x) => { if (x.value && !cwes.includes(x.value)) cwes.push(x.value); }));
  return { id: c.id, kind, published: c.published || '', modified: c.lastModified || '', status: c.vulnStatus || '', score: Number(d.baseScore), severity: d.baseSeverity || (metric && metric.baseSeverity) || '',
    vector: d.vectorString || '', description: (((c.descriptions || []).find((x) => x.lang === 'en') || {}).value || '').slice(0, 2200), cwes: cwes.slice(0, 4),
    kevName: c.cisaVulnerabilityName || '', kevAdded: c.cisaExploitAdd || '', kevDue: c.cisaActionDue || '', kevAction: c.cisaRequiredAction || '', refs: (c.references || []).map((r) => r.url).filter(Boolean).slice(0, 6) };
}
async function buildPulse(prev) {
  const out = {};
  const now = Date.now();
  const iso = (ms) => new Date(ms).toISOString().slice(0, 23);
  const job = async (label, key, fn) => {
    try { const v = await fn(); if (!v || (Array.isArray(v) && !v.length)) throw new Error('empty'); out[key] = v; console.log(`  ✓ ${label} (${Array.isArray(v) ? v.length : 'ok'})`); }
    catch (err) { out[key] = prev[key] || (key === 'local' ? null : []); console.warn(`  ! ${label}: ${err.message} — kept previous snapshot value`); }
  };
  await job('NWS severe alerts', 'nws', async () => nwsList(await fetchJson('https://api.weather.gov/alerts/active?status=actual&severity=Extreme,Severe', 25000)));
  await job('IODA outages', 'outages', async () => {
    const u = Math.floor(now / 1000);
    const raw = await fetchJson(`https://api.ioda.inetintel.cc.gatech.edu/v2/outages/summary?from=${u - 86400}&until=${u}&entityType=country&limit=20`, 25000);
    return (raw.data || []).map((x) => ({ code: (x.entity && x.entity.code) || '', name: (x.entity && x.entity.name) || '', events: Number(x.event_cnt) || 0, score: Number(x.scores && x.scores.overall) || 0,
      signals: Object.keys(x.scores || {}).filter((k) => k !== 'overall').map((k) => k.replace(/\.median$/, '')) })).filter((o) => o.name).sort((a, b) => b.score - a.score).slice(0, 15);
  });
  await job('NVD / CISA KEV', 'cyber', async () => {
    const base = 'https://services.nvd.nist.gov/rest/json/cves/2.0?';
    const kevRaw = await fetchJson(base + new URLSearchParams({ kevStartDate: iso(now - 30 * 86400000), kevEndDate: iso(now), resultsPerPage: '120' }), 30000);
    const kev = (kevRaw.vulnerabilities || []).map((v) => cveRow(v, 'kev')).filter(Boolean).sort((a, b) => String(b.kevAdded).localeCompare(String(a.kevAdded))).slice(0, 12);
    await sleep(6500);
    let crit = [];
    try {
      const raw = await fetchJson(base + new URLSearchParams({ pubStartDate: iso(now - 3 * 86400000), pubEndDate: iso(now), cvssV3Severity: 'CRITICAL', resultsPerPage: '200' }), 30000);
      const seen = new Set(kev.map((k) => k.id));
      crit = (raw.vulnerabilities || []).map((v) => cveRow(v, 'critical')).filter((x) => x && !seen.has(x.id)).sort((a, b) => String(b.published).localeCompare(String(a.published))).slice(0, 12);
    } catch { /* kev only */ }
    return [...kev, ...crit];
  });
  await job('Wikipedia trending', 'trending', async () => {
    let data = null;
    for (let back = 1; back <= 3 && !data; back += 1) {
      const d = new Date(now - back * 86400000);
      const ymd = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`;
      try { const raw = await fetchJson(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${ymd}`, 20000); if (raw.items && raw.items[0]) data = { ymd, arts: raw.items[0].articles }; } catch { /* previous day */ }
    }
    if (!data) throw new Error('pageviews unavailable');
    const skip = /^(Main_Page|Special:|Wikipedia:|Portal:|File:|Help:|Talk:|Template:|Category:|User:|Draft:|-$)|xxx|porn|sex|nude|hentai|onlyfans/i;
    const top = data.arts.filter((a) => a && a.article && !skip.test(a.article)).slice(0, 15);
    const sums = await Promise.allSettled(top.map((a) => fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(a.article)}`, 20000, 1)));
    return top.map((a, i) => { const s = sums[i].status === 'fulfilled' ? sums[i].value : {};
      return { article: a.article, title: s.title || a.article.replace(/_/g, ' '), views: Number(a.views) || 0, rank: i + 1, date: data.ymd.replace(/\//g, '-'), description: s.description || '',
        extract: String(s.extract || '').slice(0, 1800), thumb: (s.thumbnail && s.thumbnail.source) || '', url: (s.content_urls && s.content_urls.desktop && s.content_urls.desktop.page) || `https://en.wikipedia.org/wiki/${encodeURIComponent(a.article)}` }; });
  });
  await job('Hacker News', 'tech', async () => {
    const ids = await fetchJson('https://hacker-news.firebaseio.com/v0/topstories.json', 20000);
    const rows = await Promise.allSettled(ids.slice(0, 15).map((id) => fetchJson(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, 20000, 1)));
    return rows.filter((r) => r.status === 'fulfilled' && r.value && r.value.title).map((r, i) => { const it = r.value;
      return { id: it.id, rank: i + 1, title: stripHtml(it.title), url: it.url || `https://news.ycombinator.com/item?id=${it.id}`, hnUrl: `https://news.ycombinator.com/item?id=${it.id}`,
        by: it.by || '', score: Number(it.score) || 0, comments: Number(it.descendants) || 0, time: (Number(it.time) || 0) * 1000, text: stripHtml(it.text || '').slice(0, 1800) }; });
  });
  await job('Local weather (default New York)', 'local', async () => {
    const p = DEFAULT_PLACE; const q = `latitude=${p.lat}&longitude=${p.lon}`;
    const w = await fetchJson(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_speed_10m_max&timezone=auto&forecast_days=7`, 20000);
    let aq = null; try { aq = (await fetchJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,uv_index&timezone=auto`, 20000)).current; } catch { /* optional */ }
    const off = (Number(w.utc_offset_seconds) || 0) * 1000; const h = w.hourly || {}; const d = w.daily || {};
    return { place: { ...p }, timezone: w.timezone, tzAbbr: w.timezone_abbreviation, current: w.current, aq, alerts: [], fetchedAt: new Date().toISOString(),
      hourly: (h.time || []).map((t, i) => ({ ms: Date.parse(`${t}:00Z`) - off, local: String(t).slice(11, 16), temp: h.temperature_2m[i], pop: h.precipitation_probability[i], code: h.weather_code[i] })).filter((x) => x.ms >= now - 3600000).slice(0, 12),
      daily: (d.time || []).map((t, i) => ({ date: t, code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], pop: d.precipitation_probability_max[i], rain: d.precipitation_sum[i],
        sunrise: String(d.sunrise[i]).slice(11, 16), sunset: String(d.sunset[i]).slice(11, 16), uv: d.uv_index_max[i], wind: d.wind_speed_10m_max[i] })) };
  });
  return out;
}
Object.assign(snapshot, await buildPulse(previous));

/* ── Live TV: resolve each channel's current live video ID (keeps in-app playback working) ── */
async function resolveLiveTv(prev) {
  const channels = (dataCtx.window.ODIN_DATA && dataCtx.window.ODIN_DATA.liveTv) || [];
  const out = { ...(prev || {}) };
  let fresh = 0;
  for (const ch of channels) {
    if (!ch.channel) continue;
    try {
      const res = await fetch(`https://www.youtube.com/channel/${ch.channel}/live`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36', 'Accept-Language': 'en-US', Cookie: 'CONSENT=YES+1' },
        redirect: 'follow',
      });
      const html = await res.text();
      const m = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/);
      const embeddable = !/"playableInEmbed":false/.test(html);
      if (m && embeddable) { out[ch.channel] = { name: ch.name, video: m[1], checkedAt: new Date().toISOString() }; fresh += 1; }
    } catch { /* keep previous */ }
  }
  console.log(`  ${fresh ? '✓' : '!'} Live TV video IDs (${fresh}/${channels.length} resolved${fresh < channels.length ? ', others kept' : ''})`);
  return out;
}
snapshot.tv = await resolveLiveTv(previous.tv);


fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot, null, 2) + '\n');
const size = (fs.statSync(SNAPSHOT_PATH).size / 1024).toFixed(0);
console.log(`Wrote snapshot.json (${size} KB) at ${snapshot.generatedAt}`);
console.log(`  quakes ${snapshot.quakes.length} · eonet ${snapshot.natural.length} · gdacs ${snapshot.gdacs.length} · who ${snapshot.who.length} · launches ${snapshot.launches.length} · news ${snapshot.news.length} (${snapshot.newsSources.length} outlets) · space ${snapshot.space.length} · poly ${snapshot.poly.length}`);
if (snapshot.fmi) {
  const fm = snapshot.fmi;
  console.log(`  fmi dataset ${fm.dataset ? fm.dataset.total : 0} · explorer ${fm.incidents ? fm.incidents.length : 0} · techniques ${fm.techniques ? fm.techniques.length : 0} · tactics ${fm.tactics ? fm.tactics.length : 0} · news ${fm.news ? fm.news.length : 0} · wire ${fm.wire ? fm.wire.length : 0}`);
}
