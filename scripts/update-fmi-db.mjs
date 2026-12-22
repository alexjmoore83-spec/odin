#!/usr/bin/env node
/**
 * Odin — build fmi-db.json: every FMI database Odin uses, merged into one searchable case index.
 *
 * Usage:  node scripts/update-fmi-db.mjs
 * Node 18+ (built-in fetch). No dependencies, no keys, no accounts.
 *
 * Live sources (re-fetched on every run):
 *   - DE-CONSPIRATOR FIMI Attribution Event Dataset (all incidents, CC BY 4.0)
 *   - DISARM Foundation incident list (CC BY-SA 4.0)
 *   - China Index 2024 by Doublethink Lab (CC BY-SA 4.0)
 * Curated sources (data/fmi-curated.json, refreshed by re-running the harvest):
 *   report-derived cases (EEAS, Meta, OpenAI, Microsoft, Google, Graphika, ISD, VIGINUM, …) stored as
 *   short own-words summaries + at most one short quote + link, plus reference lists.
 *
 * If a live source fails, its previous records in fmi-db.json are kept. The file is only rewritten
 * when its content changes, so the 2-hourly workflow does not commit identical data.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_PATH = path.join(ROOT, 'fmi-db.json');
const CURATED_PATH = path.join(ROOT, 'data', 'fmi-curated.json');
const UA = 'Odin-Global-Watch/2.0 (+fmi database builder)';

const SRC = {
  deconspirator: 'https://fimi-event-dataset.deconspirator.eu/',
  disarmIncidents: 'https://raw.githubusercontent.com/DISARMFoundation/DISARMframeworks/main/generated_pages/incidents_index.md',
  disarmIncidentPage: 'https://github.com/DISARMFoundation/DISARMframeworks/blob/main/generated_pages/incidents/',
  chinaIndexList: 'https://raw.githubusercontent.com/doublethinklab/China-Index-raw-data/main/2024/website_json_file/country_list.json',
  chinaIndexScores: 'https://raw.githubusercontent.com/doublethinklab/China-Index-raw-data/main/2024/website_json_file/country_score.json',
};

/* Case tuple layout shared with app.js. */
const FIELDS = ['id', 'src', 't', 'd', 'q', 'dt', 'a', 'an', 'at', 'tg', 'eu', 'k', 'ttp', 'pl', 'u', 'rt', 'pg', 'cf', 'sc', 'attr', 'nr', 'tt'];

const EUROPE = new Set([
  'Albania', 'Andorra', 'Armenia', 'Austria', 'Azerbaijan', 'Belarus', 'Belgium', 'Bosnia and Herzegovina', 'Bulgaria', 'Croatia',
  'Cyprus', 'Czech Republic', 'Czechia', 'Denmark', 'Estonia', 'Finland', 'France', 'Georgia', 'Germany', 'Greece', 'Hungary',
  'Iceland', 'Ireland', 'Italy', 'Kosovo', 'Latvia', 'Liechtenstein', 'Lithuania', 'Luxembourg', 'Malta', 'Moldova', 'Monaco',
  'Montenegro', 'Netherlands', 'North Macedonia', 'Macedonia', 'Norway', 'Poland', 'Portugal', 'Romania', 'Russia', 'San Marino',
  'Serbia', 'Slovakia', 'Slovenia', 'Spain', 'Sweden', 'Switzerland', 'Turkey', 'Türkiye', 'Ukraine', 'United Kingdom', 'Vatican City',
  'European Union', 'EU', 'NATO', 'Europe', 'European Parliament', 'European Commission', 'EEAS', 'Council of the EU', 'OSCE', 'Council of Europe',
]);
const COUNTRY_ALIASES = {
  UK: 'United Kingdom', 'U.K.': 'United Kingdom', Britain: 'United Kingdom', 'Great Britain': 'United Kingdom',
  USA: 'United States', US: 'United States', 'U.S.': 'United States', 'United States of America': 'United States',
  Czechia: 'Czech Republic', 'Republic of Moldova': 'Moldova', Macedonia: 'North Macedonia', Türkiye: 'Turkey', EU: 'European Union',
};
const normCountry = (c) => {
  const s = String(c || '').trim();
  return COUNTRY_ALIASES[s] || s;
};
const isEurope = (targets) => targets.some((t) => EUROPE.has(t) || /\b(Europe|European|NATO|Baltic|Balkan|Nordic)\b/.test(t));

const clip = (value, max) => {
  const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.\-–—]+$/, '')}…`;
};

async function fetchText(url, timeoutMs = 60000, tries = 2) {
  let lastErr;
  for (let i = 0; i < tries; i += 1) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  throw lastErr;
}
const fetchJson = async (url, ms) => JSON.parse(await fetchText(url, ms));

function extractInlineData(html) {
  const at = html.indexOf('const DATA = ');
  if (at < 0) throw new Error('DATA block not found');
  const start = html.indexOf('{', at);
  let depth = 0; let inStr = false; let esc = false;
  for (let i = start; i < html.length; i += 1) {
    const ch = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return JSON.parse(html.slice(start, i + 1));
    }
  }
  throw new Error('DATA block not terminated');
}

const row = (o) => FIELDS.map((k) => (o[k] === undefined ? null : o[k]));

/* ── DE-CONSPIRATOR: every incident ── */
function buildDeconspirator(portal) {
  const recs = Array.isArray(portal.recs) ? portal.recs : [];
  if (!recs.length) throw new Error('no records');
  const cases = recs.map((r) => {
    const tg = r.c ? [normCountry(r.c)] : [];
    const eu = isEurope(tg) || r.sc === 'EU-wide';
    return row({
      id: r.id, src: 'deconspirator', t: clip(r.t, 180), d: clip(r.d, 320), q: clip(r.q, 260),
      dt: r.y ? String(r.y) : (r.p ? String(r.p) : null), a: r.a || null, an: r.an || null, at: r.at || null, tg,
      eu: eu ? 1 : 0, k: 'attributed incident', ttp: Array.isArray(r.ttp) ? r.ttp : [], pl: r.pl ? [r.pl] : [],
      u: SRC.deconspirator, rt: r.doc || null, pg: r.pg || null, cf: r.cf || null, sc: r.sc || null, attr: r.si || null,
    });
  });
  const M = portal.meta || {};
  return {
    source: {
      id: 'deconspirator', short: 'DE-CONSPIRATOR', name: 'DE-CONSPIRATOR FIMI Attribution Event Dataset', publisher: 'DE-CONSPIRATOR Consortium (Horizon Europe)',
      url: SRC.deconspirator, licence: 'CC BY 4.0', policy: 'open-licence', mode: 'live',
      note: `Release v${M.dataset_version || '2.4.3'} · publicly attributed historical research records; attribution is the reporting institution's finding.`,
      citation: `DE-CONSPIRATOR Consortium (2026). The DE-CONSPIRATOR FIMI Attribution Event Dataset, release v${M.dataset_version || '2.4.3'}. Deliverable D4.2, Horizon Europe Grant Agreement 101132671. Licensed CC BY 4.0.`,
    },
    cases,
  };
}

/* ── DISARM incident list ── */
function buildDisarm(md) {
  const cells = [...md.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) => c[1].trim()));
  const cases = cells.filter((c) => c.length >= 5).map((c) => {
    const idm = c[0].match(/>(I\d+)</);
    const id = idm ? idm[1] : c[0].replace(/<[^>]+>/g, '');
    const countries = String(c[4] || '').split(/[,;/]/).map((x) => normCountry(x)).filter((x) => x && x !== 'World' && x !== 'nan');
    const yr = String(c[3] || '').replace(/\.0$/, '');
    return row({
      id: `disarm-${id}`, src: 'disarm', t: clip(c[1].replace(/<[^>]+>/g, ''), 180), d: null, q: null,
      dt: /^\d{4}$/.test(yr) ? yr : null, a: null, an: null, at: null, tg: countries.length ? countries : (c[4] === 'World' ? ['Global'] : []),
      eu: isEurope(countries) ? 1 : 0, k: c[2] || 'incident', ttp: [], pl: [], u: `${SRC.disarmIncidentPage}${id}.md`,
      rt: 'DISARM incident list', pg: null, cf: null, sc: null, attr: c[5] ? clip(c[5].replace(/<[^>]+>/g, ''), 120) : null,
    });
  });
  if (!cases.length) throw new Error('no incidents parsed');
  return {
    source: {
      id: 'disarm', short: 'DISARM', name: 'DISARM Foundation incident list', publisher: 'DISARM Foundation', url: 'https://github.com/DISARMFoundation/DISARMframeworks',
      licence: 'CC BY-SA 4.0', policy: 'open-licence', mode: 'live',
      note: 'Historical influence incidents used to build the DISARM framework (name, type, start year, country). Open the record for techniques and sources.',
    },
    cases,
  };
}

/* ── China Index 2024 (Doublethink Lab) ── */
const CI_DOMAINS = ['Media', 'Academia', 'Economy', 'Society', 'Military', 'Law Enforcement', 'Technology', 'Domestic Politics', 'Foreign Policy'];
function buildChinaIndex(list, scores) {
  const rows = [];
  Object.entries(list || {}).forEach(([region, countries]) => {
    Object.entries(countries || {}).forEach(([iso, c]) => {
      const s = (scores && scores[iso]) || {};
      const pct = (s.percentage && s.percentage.domain) || [];
      rows.push({
        iso, country: c.country, region, overall: parseFloat(c.overall) || 0, rank: Number(c.ranking) || null,
        raw: `${c.original}/${c.total}`, top: c.domains || [],
        domains: Object.fromEntries(CI_DOMAINS.map((d, i) => [d, parseFloat(pct[i]) || 0])),
        eu: region === 'Europe' || EUROPE.has(c.country) ? 1 : 0,
        url: `https://china-index.io/country/${String(c.country).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
      });
    });
  });
  if (!rows.length) throw new Error('no countries');
  rows.sort((a, b) => b.overall - a.overall);
  return {
    source: {
      id: 'china_index', short: 'China Index', name: 'China Index 2024', publisher: 'Doublethink Lab', url: 'https://china-index.io/',
      licence: 'CC BY-SA 4.0', policy: 'open-licence', mode: 'live',
      note: 'Measures PRC influence in 101 countries across 9 domains (higher = more exposure to/alignment with PRC influence). A survey-based index, not an incident record.',
    },
    table: { domains: CI_DOMAINS, rows },
  };
}

/* ── Curated report-derived cases (data/fmi-curated.json) ── */
function loadCurated() {
  try {
    const cur = JSON.parse(fs.readFileSync(CURATED_PATH, 'utf8'));
    return cur && typeof cur === 'object' ? cur : null;
  } catch {
    return null;
  }
}

/* ── Build ── */
let previous = null;
try { previous = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8')); } catch { previous = null; }
const prevSource = (id) => (previous && Array.isArray(previous.sources) ? previous.sources.find((s) => s.id === id) : null);
const prevCases = (id) => {
  if (!previous || !Array.isArray(previous.cases)) return [];
  const srcIx = (previous.fields || FIELDS).indexOf('src');
  return previous.cases.filter((c) => c[srcIx] === id);
};

console.log('Building fmi-db.json…');
const [rDec, rDisarm, rCiList, rCiScores] = await Promise.allSettled([
  fetchText(SRC.deconspirator, 90000), fetchText(SRC.disarmIncidents, 30000),
  fetchJson(SRC.chinaIndexList, 30000), fetchJson(SRC.chinaIndexScores, 30000),
]);

const sources = [];
let cases = [];
const reference = {};

function liveSource(label, id, attemptFn) {
  try {
    const built = attemptFn();
    sources.push({ ...built.source, status: 'ok', count: built.cases ? built.cases.length : built.table.rows.length });
    console.log(`  ✓ ${label} (${built.cases ? built.cases.length : built.table.rows.length})`);
    return built;
  } catch (err) {
    const prev = prevSource(id);
    console.warn(`  ! ${label}: ${err.message} — kept previous data`);
    if (prev) sources.push({ ...prev, status: 'stale' });
    return null;
  }
}

const dec = liveSource('DE-CONSPIRATOR (all incidents)', 'deconspirator', () => {
  if (rDec.status !== 'fulfilled') throw rDec.reason;
  return buildDeconspirator(extractInlineData(rDec.value));
});
cases.push(...(dec ? dec.cases : prevCases('deconspirator')));

const disarm = liveSource('DISARM incident list', 'disarm', () => {
  if (rDisarm.status !== 'fulfilled') throw rDisarm.reason;
  return buildDisarm(rDisarm.value);
});
cases.push(...(disarm ? disarm.cases : prevCases('disarm')));

const ci = liveSource('China Index 2024', 'china_index', () => {
  if (rCiList.status !== 'fulfilled') throw rCiList.reason;
  return buildChinaIndex(rCiList.value, rCiScores.status === 'fulfilled' ? rCiScores.value : {});
});
reference.chinaIndex = ci ? ci.table : (previous && previous.reference && previous.reference.chinaIndex) || null;

const curated = loadCurated();
if (curated) {
  (curated.sources || []).forEach((s) => sources.push({ ...s, mode: 'curated', status: 'ok' }));
  const cf = curated.fields || FIELDS;
  const ix = Object.fromEntries(cf.map((k, i) => [k, i]));
  (curated.cases || []).forEach((c) => cases.push(FIELDS.map((k) => (ix[k] === undefined ? null : c[ix[k]]))));
  Object.assign(reference, curated.reference || {});
  console.log(`  ✓ curated sources (${(curated.sources || []).length} sources, ${(curated.cases || []).length} cases)`);
} else {
  console.warn('  ! data/fmi-curated.json not found — live sources only');
}

/* Per-source counts and Europe-relevant counts. */
const srcIx = FIELDS.indexOf('src');
const euIx = FIELDS.indexOf('eu');
sources.forEach((s) => {
  const mine = cases.filter((c) => c[srcIx] === s.id);
  if (mine.length) {
    s.count = mine.length;
    s.europe = mine.filter((c) => c[euIx]).length;
  }
});

const body = { fields: FIELDS, sources, cases, reference };
const hash = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 16);
if (previous && previous.hash === hash) {
  console.log(`  = no content change (${cases.length} cases, ${sources.length} sources) — fmi-db.json left untouched`);
} else {
  const out = { builtAt: new Date().toISOString(), hash, ...body };
  fs.writeFileSync(OUT_PATH, JSON.stringify(out));
  console.log(`  → wrote fmi-db.json (${cases.length} cases, ${sources.length} sources, ${Math.round(fs.statSync(OUT_PATH).size / 1024)} KB)`);
}
