// Noticias por intendente desde el RSS de búsqueda de Google News (gratis, sin clave).
// Google News no permite leer el RSS desde el navegador (CORS), así que se arma acá, en Actions, por tandas:
// cada corrida actualiza los LOTE intendentes con noticias más viejas. Escribe data/noticias/<provincia>.json:
//   { "<id>": { "t": "2026-12-08", "q": "consulta", "n": [[título, medio, fecha ISO, link], ...] } }
//   node brujula/intendentes/noticias.mjs [LOTE]   (por defecto 350)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const DIR = join(AQUI, 'data', 'noticias');
const LOTE = Number(process.argv[2]) || 350;
const MAX = 8, DIAS = 365;
const PAUSA = 1100;
const UA = 'Mozilla/5.0 (compatible; SudakaosBrujula/1.0; +https://github.com/MynosIII/Sudakaos)';

const D = JSON.parse(await readFile(join(AQUI, 'data', 'intendentes.json'), 'utf8'));
const C = Object.fromEntries(D.campos.map((c, i) => [c, i]));
await mkdir(DIR, { recursive: true });
const est = {};
for (const ps of D.slugs) {
  try { est[ps] = JSON.parse(await readFile(join(DIR, ps + '.json'), 'utf8')) } catch (e) { est[ps] = {} }
}

const sinAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ent = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).trim();
const tag = (x, t) => { const m = new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`).exec(x); return m ? ent(m[1]) : '' };

async function rss(q) {
  const u = `${process.env.GNEWS_BASE || 'https://news.google.com'}/rss/search?q=${encodeURIComponent(q)}&hl=es-419&gl=AR&ceid=AR:es-419`;
  for (let n = 1; n <= 3; n++) {
    const r = await fetch(u, { headers: { 'User-Agent': UA } }).catch(() => null);
    if (r && r.ok) return r.text();
    if (r && r.status !== 429 && r.status < 500) return '';
    await new Promise(ok => setTimeout(ok, 15000 * n));
  }
  throw new Error('Google News no responde');
}

// nombres de pila frecuentes: solos no alcanzan para decir que una nota habla del intendente
const PILA = new Set(('juan jose jorge carlos luis miguel javier daniel pablo diego martin sergio mario ricardo roberto raul ruben oscar hector '
  + 'gustavo fernando alejandro andres eduardo gabriel marcelo claudio hugo walter julio victor alberto antonio francisco manuel '
  + 'maria ana laura silvia claudia mariana gabriela andrea patricia monica marcela susana alejandra natalia veronica cecilia '
  + 'lorena paula carolina adrian ariel cristian norberto rodrigo nicolas sebastian matias facundo leonardo maximiliano federico').split(' '));

function items(xml, nombre, municipio) {
  const ape = sinAcento(nombre).split(/\s+/).filter(p => p.length > 3 && !PILA.has(p));
  const mun = sinAcento(municipio);
  const lim = Date.now() - DIAS * 864e5;
  const vistos = new Set();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => {
    const x = m[1], medio = tag(x, 'source');
    let t = tag(x, 'title');
    if (medio && t.endsWith(' - ' + medio)) t = t.slice(0, -(medio.length + 3));
    const f = new Date(tag(x, 'pubDate'));
    return [t, medio, isNaN(f) ? '' : f.toISOString().slice(0, 10), tag(x, 'link')];
  }).filter(([t, , f, l]) => {
    if (!t || !/^https:\/\//.test(l) || (f && Date.parse(f) < lim)) return false;
    const k = sinAcento(t).slice(0, 60);
    if (vistos.has(k)) return false;
    vistos.add(k);
    // que la nota hable de la persona o del municipio (Google a veces trae ruido)
    const s = sinAcento(t);
    return ape.some(p => s.includes(p)) || s.includes(mun);
  }).sort((a, b) => b[2].localeCompare(a[2])).slice(0, MAX);
}

const todos = D.items.filter(x => x[C.nombre]).map(x => ({ x, ps: D.slugs[x[C.prov]] }))
  .map(o => ({ ...o, t: (est[o.ps][o.x[C.id]] || {}).t || '' }))
  .sort((a, b) => a.t.localeCompare(b.t));
const hoy = new Date().toISOString().slice(0, 10);
let hechos = 0, con = 0;
try {
  for (const { x, ps } of todos.slice(0, LOTE)) {
    const nombre = x[C.nombre], municipio = x[C.municipio];
    let q = `"${nombre}" ${municipio}`;
    let n = items(await rss(q), nombre, municipio);
    if (!n.length) {
      // nombres cargados al revés o con segundo nombre: sin comillas, Google busca cada palabra
      await new Promise(ok => setTimeout(ok, PAUSA));
      q = `${nombre} intendente ${municipio}`;
      n = items(await rss(q), nombre, municipio);
    }
    est[ps][x[C.id]] = { t: hoy, q, n };
    hechos++; if (n.length) con++;
    await new Promise(ok => setTimeout(ok, PAUSA));
  }
} catch (e) { console.log('Corte:', e.message) }

// limpiar intendentes que ya no están en el directorio
const vivos = new Set(D.items.map(x => x[C.id]));
for (const ps of D.slugs) {
  for (const id of Object.keys(est[ps])) if (!vivos.has(id)) delete est[ps][id];
  await writeFile(join(DIR, ps + '.json'), JSON.stringify(est[ps]).replace(/\},"/g, '},\n"'));
}
console.log(`noticias: ${hechos} intendentes consultados, ${con} con notas`);
