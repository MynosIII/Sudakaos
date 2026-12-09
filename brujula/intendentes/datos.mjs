// Directorio de intendentes: baja los datos de autoridades de municipiosargentinos.net y escribe data/intendentes.json. Corre en GitHub Actions (node 20+).
//   node brujula/intendentes/datos.mjs            -> baja y escribe
//   node brujula/intendentes/datos.mjs --local D  -> lee autoridades.js y ficha/*.js desde la carpeta D (pruebas)
// Toma todos los datos de la ficha del intendente: cargo, partido y frente, población, causas judiciales con su estado
// y fuentes, Tribunal de Cuentas, foto (enlazada, con su crédito) y verificación.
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
const lista = x => Array.isArray(x) ? x : [];
const items = A.g.map(([id, municipio, pi, nombre, foto, cargo]) => {
  const ps = A.ps[pi], F = fichas[ps] || {}, f = (F.g && F.g[id]) || {};
  const h = lista(f.h), fv = lista(f.fv);
  // causas: [estado, caso, delito, juzgado o fuero, fecha, persona, no es contra la administración (1), fuentes[]]
  const causas = lista(f.j).map(c => [tx(c.e), tx(c.c), tx(c.d), tx(c.j), tx(c.f), tx(c.p), c.k === false ? 1 : 0, lista(c.u).filter(url)]);
  // Tribunal de Cuentas: [texto, ejercicio, fallo]
  const tc = Array.isArray(f.sg) ? f.sg.map(x => [tx(x[0]), tx(x[1]), url(x[2])]) : null;
  const fotoUrl = foto ? `https://municipiosargentinos.net/img/intendentes/${id}.webp?v=${foto}` : '';
  return [id, tx(municipio), pi, tx(nombre), tx(f.c || cargo), tx(f.e), tx(f.s), tx(f.d), tx(f.t), Number(h[0]) || 0, tx(h[1]), url(fv[2]), tx(fv[3]),
    tx(f.p), 'r' in f && f.r !== 0 ? 1 : 0, tx(F.jf), causas, tc, fotoUrl, tx(f.fc).replace(/^foto:\s*/i, ''), tx(fv[0] || fv[1])];
});

const nombres = items.filter(x => x[3]).length;
if (items.length < 1500 || nombres < 1200) { console.log(`Datos incompletos (${items.length} gobiernos, ${nombres} con nombre): queda el archivo anterior`); process.exit(0) }

const out = {
  generado: new Date().toISOString().slice(0, 10),
  fuente: 'municipiosargentinos.net (autoridades verificadas con la Junta Electoral PBA, boletines oficiales y sitios municipales)',
  verificado: Object.values(fichas).map(f => f.jf).filter(Boolean).sort().pop() || '',
  provincias: A.p, slugs: A.ps,
  campos: ['id', 'municipio', 'prov', 'nombre', 'cargo', 'espacio', 'situacion', 'desde', 'tipo', 'poblacion', 'censo', 'fuente', 'verificado',
    'partido', 'relevado', 'busqueda', 'causas', 'tc', 'foto', 'foto_credito', 'fuente_nombre'],
  items,
};
await mkdir(dirname(SALIDA), { recursive: true });
await writeFile(SALIDA, JSON.stringify(out).replace(/\],\[/g, '],\n['));
console.log(`intendentes.json: ${items.length} gobiernos locales, ${nombres} con nombre, ${Object.keys(fichas).length}/${A.ps.length} provincias con ficha`);
