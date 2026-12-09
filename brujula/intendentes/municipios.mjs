// Ficha completa de cada municipio (índice municipal, transparencia, servicios, seguridad, finanzas, personal,
// causas del municipio) desde municipiosargentinos.net. Escribe data/municipios/<id>.json, uno por gobierno local.
//   Buenos Aires: /js/data.js  (window.MUNI=JSON.parse("..."))
//   Resto:        /js/data/<provincia>.js  (window.MUNI_PROV["x"]={...})
// Se leen como datos con literal.mjs / JSON.parse, sin ejecutar nada.
//   node brujula/intendentes/municipios.mjs [--local D]
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { literal } from './literal.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const DIR = join(AQUI, 'data', 'municipios');
const BASE = 'https://municipiosargentinos.net/js/';
const UA = 'Mozilla/5.0 (compatible; SudakaosBrujula/1.0; +https://github.com/MynosIII/Sudakaos)';
const local = process.argv.includes('--local') ? process.argv[process.argv.indexOf('--local') + 1] : null;

async function bajar(rel) {
  if (local) return readFile(join(local, rel), 'utf8').catch(() => null);
  for (let n = 1; n <= 3; n++) {
    const r = await fetch(BASE + rel, { headers: { 'User-Agent': UA } }).catch(() => null);
    if (r && r.ok) return r.text();
    if (r && r.status === 404) return null;
    await new Promise(ok => setTimeout(ok, 2000 * n));
  }
  return null;
}
// valor de `marca` en adelante: JSON.parse("...") o un literal
function valor(t, marca) {
  const k = t.indexOf(marca);
  if (k < 0) return null;
  let i = k + marca.length;
  while (/\s/.test(t[i])) i++;
  if (t.startsWith('JSON.parse(', i)) return JSON.parse(literal(t, i + 11).v);
  return literal(t, i).v;
}

const D = JSON.parse(await readFile(join(AQUI, 'data', 'intendentes.json'), 'utf8'));
const tx = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const url = u => typeof u === 'string' && /^https?:\/\//.test(u) ? u : '';
const humano = k => { const s = tx(String(k).replace(/_/g, ' ').replace(/\bpct\b/g, '%').replace(/\bprom3\b/, '(promedio 3 años)')); return s.charAt(0).toUpperCase() + s.slice(1) };
const unidad = k => /^pct_|^porcentaje_/.test(k) ? '%' : /^tasa_/.test(k) ? 'cada 100.000 hab.' : '';

function ficha(m, F, labels, meta, grupos, nProv) {
  const fte = i => { const f = Array.isArray(F) ? F[i] : null; return Array.isArray(f) ? [tx(f[0]), url(f[2]), tx(f[1])] : null };
  const ix = m.ix || {};
  const ind = Object.entries(m.d || {}).filter(([, v]) => Array.isArray(v) && v[0] != null).map(([k, v]) => {
    const mt = meta && meta[k];
    return [tx((mt && mt[0]) || labels[k] || (k === 'pob' ? 'Población' : humano(k))), v[0], tx((mt && mt[1]) || unidad(k)), tx(v[1]), fte(v[2])];
  });
  const filas = l => Array.isArray(l) ? l.filter(Array.isArray).map(r => [humano(String(r[0]).replace(/ · /g, ', ')), r[1], tx(r[2]), tx(r[3]), fte(r[4])]) : [];
  const g = grupos && grupos[m.grupo];
  return {
    nombre: tx(m.nombre), tipo: tx(m.cat), depto: tx(m.dep), web: url(m.web),
    grupo: tx(typeof g === 'string' ? g : (g && g.n) || m.grupoNombre || ''),
    ix: ix.v == null ? null : { v: ix.v, r: ix.r, n: ix.n || nProv, rg: ix.rg, ng: ix.ng, T: ix.T, R: ix.R, C: ix.C, sem: ix.sem, pun: ix.pun },
    ind,
    tcrit: Array.isArray(m.tcrit) ? m.tcrit.filter(Array.isArray).map(c => [tx(c[0]), tx(c[1]), url(c[2]), tx(c[3])]) : [],
    fin: filas(m.fin), per: filas(m.per),
    emp: m.emp && m.emp.v != null ? { v: m.emp.v, per: tx(m.emp.per), tipo: m.emp.t === 'c' ? 'cargos presupuestados' : 'empleados ocupados', cat: (m.emp.cat || []).map(c => [tx(c[0]), c[1]]), k: m.emp.k } : null,
    jud: Array.isArray(m.jud) ? m.jud.filter(j => j && typeof j === 'object').map(j => ({ persona: tx(j.persona), causa: tx(j.causa), etapa: tx(j.etapa), delitos: tx(j.delitos), fuero: tx(j.fuero), rol: tx(j.rol), fecha: tx(j.fecha), url: url(j.url) })) : [],
  };
}

const salida = {};
let ok = 0;
// Buenos Aires
const ba = await bajar('data.js');
if (ba) {
  try {
    const M = valor(ba, 'window.MUNI=');
    const n = (M.list || []).length;
    for (const m of M.list || []) salida[m.id] = ficha(m, M.F, {}, M.meta, M.grupos, n);
    ok++;
  } catch (e) { console.log('data.js:', e.message) }
}
// resto del país
for (const ps of D.slugs.filter(p => p !== 'buenos-aires')) {
  const t = await bajar(`data/${ps}.js`);
  if (!t) { console.log(`  ${ps}: sin archivo`); continue }
  try {
    const O = valor(t, `window.MUNI_PROV["${ps}"]=`) || valor(t, `window.MUNI_PROV.${ps}=`);
    for (const m of O.list || []) salida[m.id] = ficha(m, O.F, O.srv || {}, null, O.grupos, (O.list || []).length);
    ok++;
  } catch (e) { console.log(`  ${ps}: ${e.message}`) }
  if (!local) await new Promise(r => setTimeout(r, 500));
}
const ids = Object.keys(salida);
if (ids.length < (+process.env.MUNI_MIN || 1500)) { console.log(`Fichas de municipios incompletas (${ids.length}): quedan las anteriores`); process.exit(0) }
await mkdir(DIR, { recursive: true });
const vivos = new Set(ids.map(id => id + '.json'));
for (const f of await readdir(DIR)) if (f.endsWith('.json') && !vivos.has(f)) await unlink(join(DIR, f));
for (const id of ids) await writeFile(join(DIR, id + '.json'), JSON.stringify(salida[id]));
console.log(`municipios: ${ids.length} fichas de ${ok} archivos provinciales`);
