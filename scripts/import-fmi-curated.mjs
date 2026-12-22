#!/usr/bin/env node
/**
 * Odin — import curated FMI case files into data/fmi-curated.json.
 *
 * Usage:  node scripts/import-fmi-curated.mjs [casesDir] [referenceDir]
 *   casesDir      folder of normalised case files (<source_id>.json, see SCHEMA.md in that folder)
 *                 default: ../CN-EU/sources-all next to this repository
 *   referenceDir  folder holding reference lists (Confucius Institutes, overseas police stations)
 *                 default: ../CN-EU/sources
 *
 * Copyright policy enforced here for the public app: own-words summaries are capped at ~60 words,
 * at most one short quote (~40 words) per record, a direct link is required, and sources marked
 * "title+link-only" keep only their titles and links. Run scripts/update-fmi-db.mjs afterwards.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CASES_DIR = path.resolve(process.argv[2] || path.join(ROOT, '..', 'CN-EU', 'sources-all'));
const REF_DIR = path.resolve(process.argv[3] || path.join(ROOT, '..', 'CN-EU', 'sources'));
const OUT = path.join(ROOT, 'data', 'fmi-curated.json');

const FIELDS = ['id', 'src', 't', 'd', 'q', 'dt', 'a', 'an', 'at', 'tg', 'eu', 'k', 'ttp', 'pl', 'u', 'rt', 'pg', 'cf', 'sc', 'attr', 'nr', 'tt'];
const MAX_SUMMARY_WORDS = 60;
const MAX_QUOTE_WORDS = 40;

const EUROPE = new Set(['Albania', 'Andorra', 'Armenia', 'Austria', 'Azerbaijan', 'Belarus', 'Belgium', 'Bosnia and Herzegovina', 'Bulgaria',
  'Croatia', 'Cyprus', 'Czech Republic', 'Czechia', 'Denmark', 'Estonia', 'Finland', 'France', 'Georgia', 'Germany', 'Greece', 'Hungary',
  'Iceland', 'Ireland', 'Italy', 'Kosovo', 'Latvia', 'Liechtenstein', 'Lithuania', 'Luxembourg', 'Malta', 'Moldova', 'Monaco', 'Montenegro',
  'Netherlands', 'North Macedonia', 'Norway', 'Poland', 'Portugal', 'Romania', 'Russia', 'San Marino', 'Serbia', 'Slovakia', 'Slovenia',
  'Spain', 'Sweden', 'Switzerland', 'Turkey', 'Ukraine', 'United Kingdom', 'Vatican City', 'European Union', 'NATO', 'Europe']);
const ALIASES = { UK: 'United Kingdom', Britain: 'United Kingdom', USA: 'United States', US: 'United States', 'U.S.': 'United States',
  Czechia: 'Czech Republic', Türkiye: 'Turkey', EU: 'European Union', 'Republic of Moldova': 'Moldova', Macedonia: 'North Macedonia' };
const norm = (c) => { const s = String(c || '').trim(); return ALIASES[s] || s; };
const isEurope = (tg) => tg.some((t) => EUROPE.has(t) || /\b(Europe|European|NATO|Baltic|Balkan|Nordic)\b/.test(t));

const words = (s, max) => {
  const w = String(s || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  return w.length <= max ? w.join(' ') : `${w.slice(0, max).join(' ').replace(/[,;:.\-–—]+$/, '')}…`;
};
const arr = (v) => (Array.isArray(v) ? v.filter(Boolean).map(String) : v ? [String(v)] : []);
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

// Sources shown only as a link card in the public app (entries kept out until the publisher grants permission).
const LINK_ONLY_SOURCES = {
  isd_ait: 'ISD\'s terms do not allow re-publishing a substantial copy of the tracker without written permission, so Odin links to it instead of mirroring its entries. Entries there are allegations as reported, not proven facts.',
};
const EXTRA_NOTES = {
  euvsdisinfo_links: 'Titles and links only. Links point to the official euvsdisinfo.eu pages; a few may have moved since the list was compiled.',
};

const sources = [];
const cases = [];
const seen = new Set();
const skipped = [];

for (const file of fs.existsSync(CASES_DIR) ? fs.readdirSync(CASES_DIR).filter((f) => f.endsWith('.json')).sort() : []) {
  let obj;
  try { obj = readJson(path.join(CASES_DIR, file)); } catch (err) { skipped.push(`${file}: ${err.message}`); continue; }
  const id = obj.source_id || path.basename(file, '.json');
  const recs = Array.isArray(obj.records) ? obj.records : [];
  const policy = obj.display_policy || 'facts+short-quote+link';
  if (LINK_ONLY_SOURCES[id]) {
    sources.push({ id, kind: 'link', short: obj.publisher || obj.source, name: obj.source || id, publisher: obj.publisher || '',
      url: obj.homepage || obj.url || '', licence: words(obj.licence_or_terms || 'not stated', 40), policy: 'link-only',
      note: LINK_ONLY_SOURCES[id], retrieved: obj.retrieved_utc || null, count: 0 });
    continue;
  }
  let n = 0;
  recs.forEach((r) => {
    if (!r || typeof r !== 'object' || !r.url) return;
    const rid = String(r.id || `${id}-${n}`);
    if (seen.has(rid)) return;
    seen.add(rid);
    const tg = arr(r.targets).map(norm);
    const linkOnly = policy === 'title+link-only';
    // ASD's own toolkit labels are more precise than the generic schema kind for coercion / subversion / sabotage.
    const tools = arr(r.asd_tools);
    if (tools.length && r.kind === 'covert funding / elite capture') {
      r.kind = tools.includes('Malign Finance') ? 'covert funding / elite capture'
        : tools.includes('Economic Coercion') ? 'economic coercion'
          : tools.includes('Kinetic Operations') ? 'sabotage / kinetic operation'
            : tools.includes('Civil Society Subversion') ? 'civil society subversion' : r.kind;
    }
    cases.push(FIELDS.map((k) => ({
      id: rid, src: id, t: words(r.title, 30) || '(untitled)',
      d: linkOnly ? null : words(r.summary, MAX_SUMMARY_WORDS) || null,
      q: linkOnly ? null : words(r.quote, MAX_QUOTE_WORDS) || null,
      dt: r.date ? String(r.date) : (r.report_date ? String(r.report_date) : null),
      a: r.actor_state || null, an: r.actor || null, at: r.actor_type || null, tg,
      eu: r.europe_relevant || isEurope(tg) ? 1 : 0, k: r.kind || (linkOnly ? 'article (title + link)' : 'other hybrid activity'),
      ttp: arr(r.techniques).filter((c) => /^T\d{4}/.test(c)), pl: arr(r.platforms), u: r.url,
      rt: r.report_title ? `${r.report_title}${r.report_date ? ` (${r.report_date})` : ''}` : null,
      pg: r.page ? String(r.page) : null, cf: r.confidence || null, sc: r.scale || null,
      attr: r.attribution ? words(r.attribution, 30) : null,
      nr: linkOnly ? [] : arr(r.narratives).slice(0, 8), tt: linkOnly ? null : (r.ttp_text ? words(r.ttp_text, 45) : null),
    })[k] ?? null));
    n += 1;
  });
  if (!n) { skipped.push(`${file}: no usable records`); continue; }
  sources.push({
    id, short: obj.publisher || obj.source, name: obj.source || id, publisher: obj.publisher || '', url: obj.homepage || obj.url || '',
    licence: words(obj.licence_or_terms || 'not stated', 40), policy, note: [EXTRA_NOTES[id], obj.notes ? words(obj.notes, 70) : ''].filter(Boolean).join(' '),
    retrieved: obj.retrieved_utc || null, count: n,
  });
}

/* Reference lists (context data, not incidents). */
const tables = [];
const refSources = [];
const ciFile = path.join(REF_DIR, 'confucius_institutes_dewiki_list.json');
if (fs.existsSync(ciFile)) {
  const o = readJson(ciFile);
  const rows = (o.records || []).map((r) => [r.country, r.host_institution, r.chinese_partner_institution || '', r.marked_closed_on_page ? 'marked closed' : 'listed',
    EUROPE.has(norm(r.country)) ? 1 : 0, r.item_url || o.url]);
  tables.push({ id: 'confucius_institutes', title: 'Confucius Institutes by country', publisher: 'Wikipedia (de) contributors', licence: 'CC BY-SA 4.0',
    url: o.url, columns: ['country', 'host_institution', 'chinese_partner', 'status', 'europe', 'url'], countBy: 'country', rows,
    note: 'Context data, not FMI incidents. Crowd-sourced list from German Wikipedia ("Liste von Konfuzius-Instituten"); many European institutes have since closed, so treat it as historical. CC BY-SA 4.0, Wikipedia contributors.' });
  refSources.push({ id: 'confucius_institutes', kind: 'reference', short: 'Wikipedia', name: 'Confucius Institutes list', publisher: 'Wikipedia (de) contributors',
    url: o.url, licence: 'CC BY-SA 4.0', policy: 'open-licence', note: 'Context list of Confucius Institutes by country (not incidents).', count: rows.length });
}
const sdFile = path.join(REF_DIR, 'safeguard_defenders_overseas_police_stations.json');
if (fs.existsSync(sdFile)) {
  const o = readJson(sdFile);
  const rows = (o.records || []).map((r) => [r.country, r.city || '', r.operating_prc_jurisdiction || '', r.jurisdiction_province || '',
    r.government_response_as_of_2022_11_07 ? words(r.government_response_as_of_2022_11_07, 25) : '', EUROPE.has(norm(r.country)) ? 1 : 0, r.item_url || o.url]);
  tables.push({ id: 'overseas_police_stations', title: 'Alleged PRC overseas police "service stations"', publisher: 'Safeguard Defenders', licence: 'Facts with attribution',
    url: 'https://safeguarddefenders.com/en/blog/patrol-and-persuade-follow-110-overseas-investigation',
    columns: ['country', 'city', 'operating_prc_jurisdiction', 'province', 'government_response_2022', 'europe', 'url'], countBy: 'country', rows,
    note: 'Alleged stations as listed by Safeguard Defenders ("Patrol and Persuade", v2, Dec 2022), based on PRC authorities\' own announcements. Many were reported closed after host-government investigations. Facts reproduced with attribution; read the report for context.' });
  refSources.push({ id: 'overseas_police_stations', kind: 'reference', short: 'Safeguard Defenders', name: 'Overseas police stations (alleged)', publisher: 'Safeguard Defenders',
    url: 'https://safeguarddefenders.com/', licence: 'Facts with attribution', policy: 'facts+short-quote+link', note: 'Alleged PRC overseas police service stations by country (transnational repression context).', count: rows.length });
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ importedAt: new Date().toISOString(), fields: FIELDS, sources: [...sources, ...refSources], cases, reference: { tables } }));
console.log(`Imported ${cases.length} curated cases from ${sources.length} sources + ${tables.length} reference tables → ${path.relative(ROOT, OUT)} (${Math.round(fs.statSync(OUT).size / 1024)} KB)`);
sources.forEach((s) => console.log(`  · ${s.id}: ${s.count}`));
if (skipped.length) console.log(`Skipped:\n  ${skipped.join('\n  ')}`);
