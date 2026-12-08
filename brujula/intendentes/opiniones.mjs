// Ranking de intendentes: lee las opiniones de la planilla privada (Apps Script, hoja "intendentes") y publica
// solo agregados en data/ranking.json. Bueno = 100, Regular = 50, Malo = 0; el puntaje es el promedio.
// Una opinión por dispositivo y municipio (si alguien cambió de opinión, vale la última).
// Sin QUIZ_ENDPOINT / QUIZ_TOKEN no hace nada.
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SALIDA = join(AQUI, 'data', 'ranking.json');
const MINIMO = 5;
const { QUIZ_ENDPOINT: ep, QUIZ_TOKEN: tok } = process.env;
if (!ep || !tok) { console.log('Sin QUIZ_ENDPOINT/QUIZ_TOKEN: no se actualiza el ranking'); process.exit(0) }

let j;
try {
  const r = await fetch(`${ep}?token=${encodeURIComponent(tok)}&hoja=intendentes`, { redirect: 'follow' });
  j = await r.json();
} catch (e) { console.log('No se pudo leer la planilla:', e.message); process.exit(0) }
if (!j || !j.ok || !Array.isArray(j.rows)) { console.log('La planilla no devolvió opiniones (¿falta actualizar Code.gs?)'); process.exit(0) }
const col = Object.fromEntries((j.cols || []).map((c, i) => [c, i]));
if (!('gl' in col) || !('voto' in col)) { console.log('La hoja leída no es la de intendentes (¿falta actualizar Code.gs?)'); process.exit(0) }

const ultima = new Map();
j.rows.forEach((r, i) => {
  const gl = String(r[col.gl] || ''), voto = String(r[col.voto] || ''), cid = String(r[col.cid_hash] || '') || 'fila' + i;
  if (!/^[a-z0-9-]{2,80}$/.test(gl) || !['bueno', 'regular', 'malo'].includes(voto)) return;
  ultima.set(gl + '|' + cid, { gl, voto, motivos: String(r[col.motivos] || '').split(',').filter(Boolean) });
});

const por = {};
for (const { gl, voto, motivos } of ultima.values()) {
  const a = por[gl] || (por[gl] = { total: 0, bueno: 0, regular: 0, malo: 0, m: {} });
  a.total++; a[voto]++;
  motivos.forEach(m => { const k = voto + ':' + m; a.m[k] = (a.m[k] || 0) + 1 });
}
const items = {};
for (const [gl, a] of Object.entries(por)) {
  items[gl] = {
    total: a.total, bueno: a.bueno, regular: a.regular, malo: a.malo,
    puntaje: Math.round((a.bueno * 100 + a.regular * 50) / a.total),
    motivos: Object.entries(a.m).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, n]) => [...k.split(':'), n]),
  };
}
await mkdir(dirname(SALIDA), { recursive: true });
await writeFile(SALIDA, JSON.stringify({ generado: new Date().toISOString().slice(0, 16) + 'Z', minimo: MINIMO, opiniones: ultima.size, items }));
console.log(`ranking.json: ${ultima.size} opiniones, ${Object.keys(items).length} intendentes`);
