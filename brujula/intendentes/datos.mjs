// Directorio de intendentes: baja los datos públicos de autoridades (nombre, cargo, espacio, desde cuándo, población)
// de municipiosargentinos.net y escribe data/intendentes.json. Corre en GitHub Actions (node 20+).
//   node brujula/intendentes/datos.mjs            -> baja y escribe
//   node brujula/intendentes/datos.mjs --local D  -> lee autoridades.js y ficha/*.js desde la carpeta D (pruebas)
// Solo se toman hechos públicos. No se copian fotos, causas judiciales, fallos ni textos editoriales del sitio.
// Se lee como datos (literal.mjs), nunca se ejecuta el JavaScript descargado.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asignado } from './literal.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const BASE = 'https://municipiosargentinos.net/intendentes/';
const SALIDA = join(AQUI, 'data', 'intendentes.json');
const UA = 'Mozilla/5.0 (compatible; SudakaosBrujula/1.0; +https://github.com/MynosIII/Sudakaos)';
const local = process.argv.includes('--local') ? process.argv[process.argv.indexOf('--local') + 1] : null;

async function bajar(rel) {
  if (local) return readFile(join(local, rel), 'utf8').catch(() => null);
  for (let n = 1; n <= 3; n++) {
    try {
      const r = await fetch(BASE + rel, { headers: { 'User-Agent': UA } });
      if (r.ok) return await r.text();
      console.log(`  ${rel}: HTTP ${r.status}`);
    } catch (e) { console.log(`  ${rel}: ${e.message}`) }
    await new Promise(ok => setTimeout(ok, 2000 * n));
  }
  return null;
}

const aut = await bajar('autoridades.js');
if (!aut) { console.log('No se pudo bajar autoridades.js: queda el archivo anterior'); process.exit(0) }
const A = asignado(aut, 'MA_AUT=');
const fichas = {};
for (const ps of A.ps) {
  const t = await bajar(`ficha/${ps}.js`);
  if (!t) continue;
  // el sitio usa MA_FICHA["buenos-aires"]= o MA_FICHA.catamarca= según el nombre
  const marca = [`MA_FICHA["${ps}"]=`, `MA_FICHA.${ps}=`, `MA_FICHA['${ps}']=`].find(m => t.includes(m));
  try { fichas[ps] = asignado(t, marca || `MA_FICHA["${ps}"]=`) } catch (e) { console.log(`  ficha ${ps}: ${e.message}`) }
  if (!local) await new Promise(ok => setTimeout(ok, 400));
}

const tx = s => String(s || '').replace(/\s+/g, ' ').trim();
const url = u => typeof u === 'string' && /^https?:\/\//.test(u) ? u : '';
const items = A.g.map(([id, municipio, pi, nombre, , cargo]) => {
  const ps = A.ps[pi], f = (fichas[ps] && fichas[ps].g && fichas[ps].g[id]) || {};
  const h = Array.isArray(f.h) ? f.h : [];
  const fv = Array.isArray(f.fv) ? f.fv : [];
  // [id, municipio, provincia (índice), nombre, cargo, espacio, situación, desde, tipo de gobierno local, población, censo, fuente de verificación, fecha de verificación]
  return [id, tx(municipio), pi, tx(nombre), tx(f.c || cargo), tx(f.e), tx(f.s), tx(f.d), tx(f.t), Number(h[0]) || 0, h[1] || '', url(fv[2]), fv[3] || ''];
});

const nombres = items.filter(x => x[3]).length;
if (items.length < 1500 || nombres < 1200) { console.log(`Datos incompletos (${items.length} gobiernos, ${nombres} con nombre): queda el archivo anterior`); process.exit(0) }

const out = {
  generado: new Date().toISOString().slice(0, 10),
  fuente: 'municipiosargentinos.net (autoridades verificadas con la Junta Electoral PBA, boletines oficiales y sitios municipales)',
  verificado: Object.values(fichas).map(f => f.jf).filter(Boolean).sort().pop() || '',
  provincias: A.p, slugs: A.ps,
  campos: ['id', 'municipio', 'prov', 'nombre', 'cargo', 'espacio', 'situacion', 'desde', 'tipo', 'poblacion', 'censo', 'fuente', 'verificado'],
  items,
};
await mkdir(dirname(SALIDA), { recursive: true });
await writeFile(SALIDA, JSON.stringify(out).replace(/\],\[/g, '],\n['));
console.log(`intendentes.json: ${items.length} gobiernos locales, ${nombres} con nombre, ${Object.keys(fichas).length}/${A.ps.length} provincias con ficha`);
