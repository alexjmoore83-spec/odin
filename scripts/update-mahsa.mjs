#!/usr/bin/env node
/**
 * Odin — build mahsa-ir.json from Mahsa Alert's open GeoJSON layers (CC BY 4.0).
 *
 * Source: https://github.com/mahsanet/mahsa-alert-layers (published daily from mahsaalert.app).
 * Usage:  node scripts/update-mahsa.mjs [--force]
 * No dependencies (Node 18+). The file is rewritten only when the source layers change.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'mahsa-ir.json');
const RAW = 'https://raw.githubusercontent.com/mahsanet/mahsa-alert-layers/main/';
const STATE = RAW + 'state.json';
const UA = 'Odin-Global-Watch/2.0 (+mahsa builder)';
const FORCE = process.argv.includes('--force');

/* Selected layers (key = repo file name). Caps keep the static map layer compact; counts are noted. */
const LAYERS = [
  { key: 'FieldReport', label: 'Field report', group: 'alert' },
  { key: 'citizenReport', label: 'Citizen report', group: 'alert' },
  { key: 'strikePoint', label: 'Strike', group: 'strike' },
  { key: 'newTargets', label: 'Confirmed attack', group: 'strike' },
  { key: 'protestPoint', label: 'Protest', group: 'civic' },
  { key: 'javidnam', label: 'Remembered name', group: 'civic' },
  { key: 'chelom', label: 'Mourning ceremony', group: 'civic' },
  { key: 'salgard', label: 'Anniversary ceremony', group: 'civic' },
  { key: 'regimeGathering', label: 'Regime gathering', group: 'notice', cap: 200, newest: true },
  { key: 'Checkpoint', label: 'Checkpoint', group: 'notice', cap: 200, newest: true },
  { key: 'MaritimeEvents', label: 'Maritime event', group: 'notice' },
  { key: 'notam', label: 'Airspace notice', group: 'notice' },
  { key: 'evacArea', label: 'Evacuation warning', group: 'notice' },
  { key: 'evacAreaII', label: 'Evacuation warning', group: 'notice' },
  { key: 'nuclearPrograms', label: 'Nuclear programme site', group: 'site' },
  { key: 'missilePrograms', label: 'Missile programme site', group: 'site' },
  { key: 'antiAirBase', label: 'Air-defence site', group: 'site' },
  { key: 'radarBase', label: 'Radar site', group: 'site' },
  { key: 'areowayBase', label: 'Airbase / airfield', group: 'site' },
  { key: 'militaryBase', label: 'Military area', group: 'site' },
  { key: 'prisonPoly', label: 'Prison', group: 'site' },
  { key: 'intelligence', label: 'Intelligence facility', group: 'site', cap: 180 },
  { key: 'marakezGhazayi', label: 'Judicial centre', group: 'site', cap: 180 },
  { key: 'basijBase', label: 'Basij centre', group: 'site', cap: 220 },
  { key: 'marakezEntezami', label: 'Police centre', group: 'site', cap: 220 },
  { key: 'unknownBase', label: 'Unconfirmed military area', group: 'site', cap: 140 },
];

/* All Mahsa Alert layer names (for live feed items whose layer is not in the static sample). */
const LAYER_NAMES = {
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

const clean = (s, max = 400) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
function parseDate(v) {
  if (v == null) return null;
  const m = String(v).match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  let n = Number(m[0]);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n > 1e12) n = n / 1000;
  return Math.round(n);
}
function pointOf(geom) {
  if (!geom) return null;
  if (geom.type === 'Point' && Array.isArray(geom.coordinates)) return geom.coordinates;
  const rings = geom.type === 'Polygon' ? geom.coordinates : geom.type === 'MultiPolygon' ? geom.coordinates.flat() : null;
  if (!rings || !rings.length) return null;
  const ring = rings[0];
  if (!Array.isArray(ring) || !ring.length) return null;
  let x = 0, y = 0, n = 0;
  ring.forEach(([lon, lat]) => { if (Number.isFinite(lon) && Number.isFinite(lat)) { x += lon; y += lat; n += 1; } });
  return n ? [x / n, y / n] : null;
}
function urlsOf(v) {
  if (!v) return [];
  const s = Array.isArray(v) ? v.join(' ') : String(v);
  return [...new Set((s.match(/https?:\/\/[^\s,"'\]]+/g) || []).map((u) => u.replace(/[),.]+$/, '')))];
}
const isSocial = (u) => /^https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/[A-Za-z0-9_]{1,20}\/status\/\d+/i.test(u)
  || /^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me)\/[A-Za-z][A-Za-z0-9_]{3,31}\/\d+/i.test(u);

function personNames(p) {
  let people = p.people;
  if (typeof people === 'string') { try { people = JSON.parse(people); } catch { people = []; } }
  if (!Array.isArray(people)) return [];
  return people.map((x) => clean(x && (x['name:en'] || x['name:fa'] || x.name), 60)).filter(Boolean);
}

function convert(cfg, f) {
  const p = f.properties || {};
  const pt = pointOf(f.geometry);
  if (!pt) return null;
  const lon = Number(pt[0]), lat = Number(pt[1]);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;

  let nameEn = clean(p['name:en'] || p['unofficial_name:en'], 140);
  let nameFa = clean(p['name:fa'] || p['unofficial_name:fa'], 140);
  let desc = clean(p['description:en'] || '', 420);
  const descFa = clean(p.description || '', 420);
  let city = clean(p['city:en'] || p.city || '', 80);
  let province = clean(p['province:en'] || p.province || '', 80);
  let date = parseDate(p.date) || parseDate(p.createdAt);

  if (cfg.key === 'javidnam') {
    const names = personNames(p);
    const count = Number(p.count) || names.length;
    if (names.length) {
      nameEn = names.slice(0, 2).join(' · ') + (names.length > 2 ? ` +${names.length - 2}` : '');
      desc = names.join(', ');
    } else if (count) {
      nameEn = `${count} ${count === 1 ? 'person' : 'people'} remembered`;
    }
    if (!desc && count) desc = `${count} ${count === 1 ? 'person' : 'people'} commemorated${city ? ` in ${city}` : ''}.`;
  }
  if (!nameEn && nameFa) nameEn = nameFa;
  if (!nameEn) {
    const place = city || province;
    nameEn = place ? `${cfg.label} · ${place}` : cfg.label;
  }
  if (!desc && descFa && !/[\u0600-\u06FF]/.test(descFa)) desc = descFa;

  const allUrls = [...urlsOf(p.sources), ...urlsOf(p.geolocates), ...urlsOf(p.notamSource)];
  const sm = [...new Set(allUrls.filter(isSocial))].slice(0, 6);
  const ns = new Set(allUrls.filter((u) => !isSocial(u))).size;
  const rec = {
    l: cfg.key,
    lat: Math.round(lat * 1e5) / 1e5,
    lon: Math.round(lon * 1e5) / 1e5,
    n: nameEn,
  };
  if (nameFa && nameFa !== nameEn) rec.nf = nameFa;
  if (desc) rec.d = desc;
  if (descFa && /[\u0600-\u06FF]/.test(descFa) && descFa !== desc) rec.df = descFa;
  if (city) rec.c = city;
  if (province) rec.pv = province;
  if (date) rec.t = date;
  if (sm.length) rec.sm = sm;
  if (ns) rec.ns = Math.min(ns, 9);
  const v = clean(p.verificationTag, 24);
  if (v && v !== 'null') rec.v = v;
  if (p.publicId) rec.u = String(p.publicId);
  return rec;
}

async function getText(url, tries = 2) {
  let last;
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json, */*' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) { last = e; }
  }
  throw last;
}

async function main() {
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { /* none */ }
  const state = JSON.parse(await getText(STATE));
  const srcLayers = (state && state.layers) || {};
  const hashes = {};
  LAYERS.forEach((l) => { hashes[l.key] = srcLayers[l.key] || null; });
  if (!FORCE && prev && prev.meta && prev.meta.serial === state.serial && JSON.stringify(prev.meta.hashes) === JSON.stringify(hashes)) {
    console.log(`mahsa-ir.json unchanged (serial ${state.serial})`);
    return;
  }

  const results = await Promise.allSettled(LAYERS.map(async (cfg) => {
    const text = await getText(`${RAW}${cfg.key}.geojson`);
    const fc = JSON.parse(text);
    return { cfg, features: Array.isArray(fc.features) ? fc.features : [] };
  }));
  const failed = results.filter((r) => r.status === 'rejected');
  if (failed.length) {
    if (prev && prev.meta) {
      console.warn(`Mahsa Alert: ${failed.length} layer(s) failed — keeping previous mahsa-ir.json`);
      return;
    }
    throw failed[0].reason;
  }

  const features = [];
  const layers = [];
  results.forEach((r) => {
    const { cfg, features: src } = r.value;
    let chosen = src;
    if (cfg.cap && src.length > cfg.cap) {
      if (cfg.newest) {
        chosen = src.slice().sort((a, b) => {
          const pa = a.properties || {}, pb = b.properties || {};
          return (parseDate(pb.date) || parseDate(pb.createdAt) || 0) - (parseDate(pa.date) || parseDate(pa.createdAt) || 0);
        }).slice(0, cfg.cap);
      } else {
        // Evenly spread across the source so the sample covers the whole country.
        const step = src.length / cfg.cap;
        chosen = Array.from({ length: cfg.cap }, (_, i) => src[Math.floor(i * step + step / 2)]);
      }
    }
    let shown = 0;
    chosen.forEach((f) => {
      const rec = convert(cfg, f);
      if (rec) { features.push(rec); shown += 1; }
    });
    layers.push({ key: cfg.key, label: cfg.label, group: cfg.group, total: src.length, shown });
  });

  const payload = {
    meta: {
      source: 'Mahsa Alert',
      homepage: 'https://mahsaalert.app/',
      repo: 'https://github.com/mahsanet/mahsa-alert-layers',
      licence: 'CC BY 4.0',
      licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
      note: 'Open snapshots of Mahsa Alert map layers, republished in compact form with attribution. Field and citizen reports are unverified user submissions, not Odin findings.',
      serial: state.serial || null,
      sourceUpdated: state.lastUpdated || null,
      builtAt: new Date().toISOString(),
      hashes,
      layerNames: LAYER_NAMES,
      layers,
      counts: { total: features.length, selectedLayers: layers.length },
    },
    features,
  };
  fs.writeFileSync(OUT, JSON.stringify(payload));
  const kb = Math.round(fs.statSync(OUT).size / 1024);
  console.log(`mahsa-ir.json: ${features.length} places from ${layers.length} layers (source serial ${payload.meta.serial}) — ${kb} KB`);
}

main().catch((err) => { console.error('Mahsa Alert builder failed:', err.message || err); process.exitCode = 1; });
