/* Intendentes de la Argentina (Brújula). Vanilla JS, sin build.
   Datos: data/intendentes.json (Actions, datos.mjs), data/ranking.json (opiniones agregadas, opiniones.mjs),
   data/noticias/<provincia>.json (Google News, noticias.mjs) y figuras.json / ejes.json del quiz (mapa político). */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const miles = n => Number(n || 0).toLocaleString('es-AR');
  const CFG = window.BRUJULA || {}, INT = window.INT || {};
  const PAG = 48, DATA = INT.data || 'data/', QUIZ = INT.quiz || '../quiz/';
  const S = { ord: 'mejor', prov: '', esp: '', q: '', n: PAG, lista: [] };
  let D, C, R = { items: {}, minimo: 5, opiniones: 0 }, FIG = [], EJES = [], ITEMS = [];

  // ------------------------------------------------------------ espacios → bloques del mapa político
  // El mapa ubica a cada intendente con la codificación de la Brújula: si el dirigente está codificado, su posición;
  // si no, el promedio de los dirigentes codificados de su bloque. Sin bloque reconocible, no se ubica.
  const BLOQ = [
    ['pu', 'Provincias Unidas', /provincias unidas|unidos para cambiar santa fe|\bFUPS\b|hacemos unidos|\bHUpC\b|somos buenos aires/i, /^Provincias Unidas$/],
    ['lla', 'La Libertad Avanza', /libertad avanza|\bLLA\b/i, /^(La Libertad Avanza|LLA)/],
    ['jxc', 'Juntos por el Cambio (PRO + UCR)', /juntos por el cambio|cambiemos|juntos por entre r[ií]os|cambia mendoza|cambia jujuy|vamos corrientes/i, /^(PRO|UCR)$/],
    ['pj', 'Peronismo', /fuerza patria|justicialis|\bPJ\b|frente de todos|uni[oó]n por la patria|frente para la victoria|m[aá]s para santa fe|santa fe para todos|frente chaque|frente c[ií]vico por santiago|peronis|kirchner/i, /^(Peronismo|Partido Justicialista|Unión por la Patria)$/],
    ['ucr', 'UCR', /\bUCR\b|uni[oó]n c[ií]vica radical|radical/i, /^UCR$/],
    ['pro', 'PRO', /\bPRO\b|propuesta republicana/, /^PRO$/],
    ['izq', 'Frente de Izquierda', /frente de izquierda|\bFIT/i, /^Frente de Izquierda$/],
  ];
  const bloque = e => { if (!e) return null; const b = BLOQ.find(b => b[2].test(e)); return b ? b[0] : 'otro' };
  const BNOM = Object.fromEntries(BLOQ.map(b => [b[0], b[1]]));
  BNOM.otro = 'Vecinalismo y partidos provinciales';
  BNOM.sin = 'Sin dato de espacio';

  // ------------------------------------------------------------ motivos de la opinión (redacción propia)
  const MOT = {
    bueno: [['obras', 'Obras visibles'], ['gestion', 'Buena gestión'], ['escucha', 'Escucha a los vecinos'], ['presente', 'Está presente'], ['limpieza', 'Ciudad limpia'], ['seguridad', 'Cuida la seguridad'], ['cuentas', 'Cuentas claras'], ['salud', 'Salud y educación']],
    regular: [['poco', 'Hace, pero poco'], ['promesas', 'Promete más de lo que hace'], ['comunica', 'Comunica mal'], ['barrios', 'Depende del barrio'], ['lento', 'Todo tarda'], ['tasas', 'Tasas altas para lo que da']],
    malo: [['calles', 'Calles rotas'], ['inseguridad', 'Inseguridad'], ['basura', 'Basura y suciedad'], ['corrupcion', 'Sospechas de corrupción'], ['ausente', 'Ausente'], ['tasas', 'Tasas altas'], ['empleo', 'Empleo público inflado'], ['politica', 'Más política que gestión']],
  };
  const MTXT = Object.fromEntries(Object.entries(MOT).flatMap(([v, l]) => l.map(([k, t]) => [v + ':' + k, t])));
  const VTXT = { bueno: 'Bueno', regular: 'Regular', malo: 'Malo' };

  // ------------------------------------------------------------ carga
  const json = (u, opc) => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject(r.status)).catch(e => opc ? null : Promise.reject(e));
  async function iniciar() {
    try { const t = localStorage.getItem('brujula_tema'); if (t) document.documentElement.dataset.theme = t } catch (e) { }
    $('#tema').onclick = () => { const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; document.documentElement.dataset.theme = t; try { localStorage.setItem('brujula_tema', t) } catch (e) { } };
    try { D = await json(DATA + 'intendentes.json') } catch (e) {
      $('#vacio').hidden = false; $('#vacio').textContent = 'El directorio se está cargando por primera vez. Volvé en un rato.'; return;
    }
    const [rk, fg, ej] = await Promise.all([json(DATA + 'ranking.json', true), json((INT.datos || '../quiz/datos/') + 'figuras.json', true), json((INT.datos || '../quiz/datos/') + 'ejes.json', true)]);
    if (rk) R = rk;
    // las opiniones se habilitan cuando la planilla ya tiene la hoja de intendentes (opiniones.mjs publicó ranking.json)
    S.votar = !!(CFG.endpoint && rk);
    if (fg) FIG = (fg.ar || []).filter(f => !f.hist && f.pos);
    if (ej) EJES = ej.ejes || [];
    C = Object.fromEntries(D.campos.map((c, i) => [c, i]));
    ITEMS = D.items.map(x => {
      const o = Object.fromEntries(D.campos.map((c, i) => [c, x[i]]));
      o.provNom = D.provincias[o.prov]; o.ps = D.slugs[o.prov];
      o.bl = o.espacio ? bloque(o.espacio) : 'sin';
      o.r = R.items[o.id] || null;
      o.ok = !!(o.r && o.r.total >= (R.minimo || 5));
      o.k = norm(o.nombre + ' ' + o.municipio + ' ' + o.provNom);
      return o;
    });
    $('#verif').textContent = D.verificado ? 'verificados al ' + fecha(D.verificado) : '';
    $('#prov').innerHTML += D.provincias.map((p, i) => [p, i]).sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([p, i]) => `<option value="${i}">${esc(p)}</option>`).join('');
    const cuenta = {}; ITEMS.forEach(o => cuenta[o.bl] = (cuenta[o.bl] || 0) + 1);
    $('#esp').innerHTML += [...BLOQ.map(b => b[0]), 'otro', 'sin'].filter(k => cuenta[k]).map(k => `<option value="${k}">${esc(BNOM[k])} (${miles(cuenta[k])})</option>`).join('');
    const conP = ITEMS.filter(o => o.ok).length, bajo = ITEMS.filter(o => o.r && !o.ok).length;
    $('#cont').innerHTML = `<span><b>${miles(ITEMS.length)}</b> gobiernos locales</span><span><b>${miles(conP)}</b> intendentes con puntaje</span><span><b>${miles(R.opiniones || 0)}</b> opiniones</span>${bajo ? `<span><b>${miles(bajo)}</b> todavía debajo del mínimo de ${R.minimo || 5}</span>` : ''}`;
    if (!conP) S.ord = 'todos';
    eventos(); pintar(); ruta();
  }

  function eventos() {
    $$('.tabs button').forEach(b => b.onclick = () => { S.ord = b.dataset.o; S.n = PAG; pintar() });
    $('#prov').onchange = e => { S.prov = e.target.value; S.n = PAG; pintar() };
    $('#esp').onchange = e => { S.esp = e.target.value; S.n = PAG; pintar() };
    let t; $('#q').oninput = e => { clearTimeout(t); t = setTimeout(() => { S.q = norm(e.target.value.trim()); S.n = PAG; pintar() }, 120) };
    document.addEventListener('keydown', e => { if (e.key === '/' && document.activeElement !== $('#q') && !$('#ficha').open) { e.preventDefault(); $('#q').focus() } });
    $('#mas').onclick = () => { S.n += PAG; pintar(true) };
    $('#grid').onclick = e => {
      const c = e.target.closest('.card'); if (!c) return;
      if (e.target.closest('.comp')) { e.stopPropagation(); compartir(ITEMS.find(o => o.id === c.dataset.id), e.target.closest('.comp')); return }
      location.hash = '#/m/' + c.dataset.id;
    };
    window.addEventListener('hashchange', ruta);
    $('#ficha').addEventListener('close', () => { if (location.hash.startsWith('#/m/')) history.replaceState(null, '', location.pathname + location.search + '#/') });
    $('#ficha').addEventListener('click', e => { if (e.target === $('#ficha')) $('#ficha').close() });
  }

  // ------------------------------------------------------------ listado
  const tono = p => p == null ? 'gris' : p >= 60 ? 'ok' : p >= 40 ? 'mid' : 'bad';
  function filtrar() {
    let l = ITEMS.filter(o => (S.prov === '' || String(o.prov) === S.prov) && (!S.esp || o.bl === S.esp) && (!S.q || S.q.split(/\s+/).every(p => o.k.includes(p))));
    if (S.q) return l.sort((a, b) => (b.ok - a.ok) || ((b.ok ? b.r.puntaje : 0) - (a.ok ? a.r.puntaje : 0)) || b.poblacion - a.poblacion);
    if (S.ord === 'todos') return l.sort((a, b) => b.poblacion - a.poblacion || a.municipio.localeCompare(b.municipio, 'es'));
    l = l.filter(o => o.ok);
    const s = S.ord === 'mejor' ? -1 : 1;
    return l.sort((a, b) => s * (a.r.puntaje - b.r.puntaje) || b.r.total - a.r.total);
  }
  function pintar(seguir) {
    $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.o === S.ord));
    const l = S.lista = filtrar();
    const ver = l.slice(0, S.n);
    const ord = { mejor: 'del mejor al peor calificado', peor: 'del peor al mejor calificado', todos: 'por población' }[S.ord];
    $('#cuenta').textContent = S.q ? `${miles(l.length)} ${l.length === 1 ? 'resultado' : 'resultados'}` : `${miles(l.length)} ${S.ord === 'todos' ? 'gobiernos locales' : 'intendentes'} · ordenados ${ord}`;
    $('#grid').innerHTML = ver.map((o, i) => tarjeta(o, !S.q && S.ord !== 'todos' ? i + 1 : null)).join('');
    $('#mas').hidden = l.length <= S.n;
    const v = $('#vacio');
    v.hidden = l.length > 0;
    if (!l.length) v.innerHTML = S.ord !== 'todos' && !S.q ? `Todavía nadie llegó a ${R.minimo || 5} opiniones${S.prov !== '' ? ' en esta provincia' : ''}. <b>¿Tu intendente no está?</b> Buscalo y sé el primero en opinar, o mirá <a href="#/" data-todos>todos</a>.` : 'No encontramos ese intendente o municipio. Probá con otra forma de escribirlo.';
    const a = v.querySelector('[data-todos]'); if (a) a.onclick = e => { e.preventDefault(); S.ord = 'todos'; pintar() };
    fotos($('#grid'));
  }
  const iniciales = n => (n || '?').split(/\s+/).filter(Boolean).map(p => p[0]).slice(0, 2).join('').toUpperCase();
  const avatar = (o, cls = '') => `<span class="av ${cls} ${o.ok ? tono(o.r.puntaje) : ''}" data-f="${esc(o.id)}">${esc(iniciales(o.nombre))}</span>`;
  function puntaje(o) {
    if (o.ok) { const t = tono(o.r.puntaje); return `<div class="sc"><b class="${t}">${o.r.puntaje}</b><div class="bar2"><i class="bg-${t}" style="width:${o.r.puntaje}%"></i><small>${miles(o.r.total)} opiniones</small></div></div>` }
    const n = o.r ? o.r.total : 0;
    return `<div class="sc"><b class="gris">–</b><div><small>${n ? `${n} de ${R.minimo || 5} opiniones` : 'Sin opiniones todavía'}</small></div></div>`;
  }
  const chips = (o, max) => o.ok && o.r.motivos ? `<div class="chips">${o.r.motivos.filter(m => m[2] > 0).slice(0, max).map(([v, k, n]) => `<span class="chip ${v[0]}">${esc(MTXT[v + ':' + k] || k)}<i>${n}</i></span>`).join('')}</div>` : '';
  function tarjeta(o, pos) {
    return `<article class="card" data-id="${esc(o.id)}">${pos ? `<span class="pos">${pos}</span>` : ''}${avatar(o)}
      <h3>${esc(o.nombre || 'Sin dato')}</h3><div class="mu">${esc(o.municipio)} · ${esc(o.provNom)}</div>
      ${puntaje(o)}${chips(o, 4)}
      <div class="bot"><button class="btn sm pri">Ver ficha</button><button class="btn sm comp" aria-label="Compartir">Compartir</button></div></article>`;
  }

  // ------------------------------------------------------------ ficha
  function ruta() {
    const m = /^#\/m\/([a-z0-9-]+)/.exec(location.hash);
    if (!m) { if ($('#ficha').open) $('#ficha').close(); return }
    const o = ITEMS.find(x => x.id === m[1]);
    if (o) ficha(o);
  }
  const fecha = f => { if (!f) return ''; const d = new Date(f + 'T12:00:00'); return isNaN(d) ? f : d.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' }) };
  const TIPO = { municipio: 'Municipio', comuna: 'Comuna', comision: 'Comisión municipal', 'comision-municipal': 'Comisión municipal', 'junta-vecinal': 'Junta vecinal' };
  function ficha(o) {
    const cargo = o.cargo || 'Intendente';
    $('#ficha-c').innerHTML = `<div class="fi"><button class="btn sm cerrar" id="fx">✕ Cerrar</button>
      <div class="cab">${avatar(o, 'lg')}<div><h2>${esc(o.nombre || 'Sin dato')}</h2><p>${esc(cargo)} de ${esc(o.municipio)} · ${esc(o.provNom)}</p>${puntaje(o)}${chips(o, 6)}
        <div style="margin-top:10px"><button class="btn sm comp2">Compartir</button></div></div></div>
      <div class="cols">
        <div>
          <dl class="dl">
            <div><dt>Cargo</dt><dd>${esc(cargo)}${o.situacion && o.situacion !== 'titular' ? ` <small>${esc(o.situacion)}</small>` : ''}</dd></div>
            ${o.partido ? `<div><dt>Partido</dt><dd>${esc(o.partido)}</dd></div>` : ''}
            <div><dt>${o.partido ? 'Frente o espacio' : 'Espacio político'}</dt><dd>${esc(o.espacio && o.espacio !== o.partido ? o.espacio : (o.partido ? '—' : 'Sin dato'))}</dd></div>
            <div><dt>En el cargo desde</dt><dd>${esc(fecha(o.desde) || 'Sin dato')}</dd></div>
            <div><dt>Gobierno local</dt><dd>${esc(o.municipio)}, ${esc(o.provNom)}<small>${esc(TIPO[o.tipo] || o.tipo || '')}</small></dd></div>
            ${o.poblacion ? `<div><dt>Población</dt><dd>${miles(o.poblacion)} habitantes<small>Censo ${esc(o.censo || '')}</small></dd></div>` : ''}
          </dl>
          ${causas(o)}${tribunal(o)}
          <p class="nota">${o.foto_credito ? `Foto: ${esc(o.foto_credito)}<br>` : ''}${o.fuente ? `Verificado${o.verificado ? ' el ' + esc(fecha(o.verificado)) : ''} en <a href="${esc(o.fuente)}" target="_blank" rel="noopener nofollow">${esc(o.fuente_nombre || 'la fuente')}</a><br>` : ''}Datos de <a href="https://municipiosargentinos.net/#${encodeURIComponent(o.id)}" target="_blank" rel="noopener">municipiosargentinos.net</a>: ver la ficha completa del municipio.</p>
        </div>
        <div class="box" id="opinar"></div>
      </div>
      <div class="sec" id="muni"></div>
      <div class="sec mapa" id="mapa"></div>
      <div class="sec" id="nots"><h3>Noticias</h3><p class="meta">Cargando…</p></div>
    </div>`;
    const dlg = $('#ficha');
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    $('#fx').onclick = () => dlg.close();
    $('.comp2').onclick = e => compartir(o, e.target);
    opinar(o); municipio(o); mapa(o); noticias(o); fotos($('#ficha-c'));
  }

  // ------------------------------------------------------------ causas judiciales y Tribunal de Cuentas (tal como las publica la fuente)
  const ESTADO = { denuncia: 'Denuncia', investigacion: 'En investigación', imputacion: 'Imputación', procesamiento: 'Procesamiento', elevacion_juicio: 'Elevada a juicio',
    condena_no_firme: 'Condena no firme', condena_firme: 'Condena firme', sobreseimiento: 'Sobreseimiento', absolucion: 'Absolución', absolucion_no_firme: 'Absolución no firme',
    archivo: 'Archivada', falta_merito: 'Falta de mérito' };
  const tonoE = e => /condena/.test(e) ? 'bad' : /procesamiento|elevacion/.test(e) ? 'mid' : /sobresei|absolu|archivo|falta_merito/.test(e) ? 'ok' : 'gris';
  const fuentes = (l, txt) => l.length ? `<small>${l.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener nofollow">${txt || 'Fuente'} ${l.length > 1 || !txt ? i + 1 : ''}</a>`).join(' · ')}</small>` : '';
  function causas(o) {
    let h = '<div class="sec"><h3>Causas judiciales</h3>';
    const l = o.causas || [];
    if (!o.relevado) return h + '<p class="meta">Sin relevar todavía.</p></div>';
    if (!l.length) return h + `<p class="meta">Sin causas registradas${o.busqueda ? ` (búsqueda del ${esc(fecha(o.busqueda))})` : ''}.</p></div>`;
    const ape = norm(o.nombre).split(' ').pop();
    h += `<ul class="causas">${l.map(([e, c, d, j, f, p, noAdm, u]) => `<li><span class="est ${tonoE(e)}">${esc(ESTADO[e] || (e ? e[0].toUpperCase() + e.slice(1) : 'Sin dato'))}</span>
      <b>${esc(c)}</b>${[d, j, f && /^\d{4}-\d\d-\d\d$/.test(f) ? fecha(f) : f].filter(Boolean).length ? `<small>${esc([d, j, /^\d{4}-\d\d-\d\d$/.test(f) ? fecha(f) : f].filter(Boolean).join(' · '))}</small>` : ''}
      ${p && !norm(p).includes(ape) ? `<small>${esc(p)}</small>` : ''}${noAdm ? '<small>No es un delito contra la administración pública.</small>' : ''}${fuentes(u || [])}</li>`).join('')}</ul>
      <p class="nota">Una denuncia o una imputación no implican culpabilidad: rige la presunción de inocencia hasta una condena firme.</p>`;
    return h + '</div>';
  }
  function tribunal(o) {
    if (!Array.isArray(o.tc)) return '';
    if (!o.tc.length) return '<div class="sec"><h3>Tribunal de Cuentas</h3><p class="meta">Sin cargos ni multas registrados.</p></div>';
    return `<div class="sec"><h3>Tribunal de Cuentas</h3><ul class="causas">${o.tc.map(([t, , u]) => `<li>${esc(t)}.${u ? ` <a href="${esc(u)}" target="_blank" rel="noopener nofollow">Ver el fallo</a>` : ''}</li>`).join('')}</ul>
      <p class="nota">Un cargo obliga a reintegrar un gasto observado; una multa es una sanción administrativa. No son condenas penales y pueden recurrirse.</p></div>`;
  }

  // ------------------------------------------------------------ opinión
  const votos = () => { try { return JSON.parse(localStorage.getItem('int_votos') || '{}') } catch (e) { return {} } };
  function cid() {
    try { let c = localStorage.getItem('brujula_cid'); if (!c) { c = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem('brujula_cid', c) } return c } catch (e) { return '' }
  }
  function opinar(o) {
    const el = $('#opinar'), prev = votos()[o.id], cargo = (o.cargo || 'intendente').toLowerCase();
    let voto = null, mots = new Set();
    const pinta = () => {
      el.innerHTML = `<p class="k">Opinión de los vecinos</p><h3>¿Cómo evaluás a ${esc(o.nombre)} como ${esc(cargo)}?</h3>
        ${prev ? `<p class="nota">Ya opinaste: <b>${esc(VTXT[prev.v] || prev.v)}</b>. Si cambiás, vale la última.</p>` : ''}
        <div class="votar">${['bueno', 'regular', 'malo'].map(v => `<button data-v="${v}" class="${voto === v ? 'on' : ''}">${VTXT[v]}</button>`).join('')}</div>
        ${voto ? `<p class="nota">¿Por qué? Elegí hasta 3 (opcional).</p><div class="mot">${MOT[voto].map(([k, t]) => `<button data-k="${k}" class="${mots.has(k) ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>
          <button class="btn pri" id="env"${S.votar ? '' : ' disabled'}>Enviar opinión</button>` : ''}
        <p class="nota" id="op-msg">${S.votar ? 'Anónima, una por dispositivo. El puntaje aparece con 5 opiniones y se actualiza cada 4 horas.' : 'Las opiniones se habilitan pronto.'}</p>`;
      el.querySelectorAll('.votar button').forEach(b => b.onclick = () => { voto = b.dataset.v; mots = new Set(); pinta() });
      el.querySelectorAll('.mot button').forEach(b => b.onclick = () => { const k = b.dataset.k; if (mots.has(k)) mots.delete(k); else if (mots.size < 3) mots.add(k); pinta() });
      const env = el.querySelector('#env');
      if (env) env.onclick = async () => {
        env.disabled = true;
        try {
          await fetch(CFG.endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ tipo: 'intendente', gl: o.id, voto, motivos: [...mots].join(','), cid: cid() }) });
          const v = votos(); v[o.id] = { v: voto, t: Date.now() }; try { localStorage.setItem('int_votos', JSON.stringify(v)) } catch (e) { }
          el.innerHTML = `<p class="k">Opinión de los vecinos</p><h3>¡Gracias!</h3><p>Tu opinión (<b>${esc(VTXT[voto])}</b>) entra al ranking en la próxima actualización.</p>`;
        } catch (e) { env.disabled = false; $('#op-msg').textContent = 'No se pudo enviar. Probá de nuevo en un rato.' }
      };
    };
    pinta();
  }

  // ------------------------------------------------------------ mapa político
  const prom = l => { const p = {}; EJES.forEach(e => { const v = l.map(f => f.pos[e.id]).filter(x => x != null); p[e.id] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 50 }); return p };
  function posicion(o) {
    const n = norm(o.nombre);
    const f = FIG.find(f => norm(f.nombre) === n);
    if (f) return { pos: f.pos, como: 'Codificación de la Brújula para este dirigente (a revisar).' };
    const b = BLOQ.find(b => b[0] === o.bl);
    if (!b) return null;
    const l = FIG.filter(f => b[3].test(f.espacio || ''));
    if (!l.length) return null;
    return { pos: prom(l), como: `Estimado por su espacio: promedio de ${l.length} dirigentes de ${b[1]} codificados en la Brújula (a revisar).` };
  }
  const apellido = n => { const p = n.split(' '); return p.length > 1 ? p[p.length - 1] : n };
  function mapa(o) {
    const el = $('#mapa');
    if (!EJES.length || !FIG.length) { el.innerHTML = ''; return }
    const P = posicion(o);
    if (!P) {
      el.innerHTML = `<h3>Mapa político</h3><p class="meta">Todavía no hay base para ubicarlo: ${o.espacio ? `su espacio (${esc(o.espacio)}) no tiene dirigentes codificados en la Brújula` : 'no tenemos su espacio político'}. <a href="${QUIZ}">Hacé el test</a> para ver dónde estás vos.</p>`;
      return;
    }
    const xk = 'pla', yk = 'pro', ex = EJES.find(e => e.id === xk), ey = EJES.find(e => e.id === yk);
    const W = 420, H = 340, M = 30, X = v => M + (W - 2 * M) * v / 100, Y = v => M + (H - 2 * M) * (1 - v / 100), U = s => esc(String(s).toUpperCase());
    let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa político: ${esc(ex.nombre)} y ${esc(ey.nombre)}">`;
    for (let t = 0; t <= 100; t += 25) g += `<line class="gl" x1="${X(t)}" x2="${X(t)}" y1="${M}" y2="${H - M}"/><line class="gl" x1="${M}" x2="${W - M}" y1="${Y(t)}" y2="${Y(t)}"/>`;
    g += `<line class="ax" x1="${X(50)}" x2="${X(50)}" y1="${M}" y2="${H - M}"/><line class="ax" x1="${M}" x2="${W - M}" y1="${Y(50)}" y2="${Y(50)}"/>`;
    g += `<text class="q" x="${X(50)}" y="${M - 10}" text-anchor="middle">▲ ${U(ey.b)}</text><text class="q" x="${X(50)}" y="${H - 8}" text-anchor="middle">▼ ${U(ey.a)}</text>`;
    g += `<text class="q" x="${M + 3}" y="${Y(50) - 6}">◀ ${U(ex.a)}</text><text class="q" x="${W - M - 3}" y="${Y(50) - 6}" text-anchor="end">${U(ex.b)} ▶</text>`;
    const cx = X(P.pos[xk]), cy = Y(P.pos[yk]);
    const usados = [[cx, cy - 9]];  // etiquetas: se omiten las que se pisarían con otra
    FIG.filter(f => f.nivel === 1 && norm(f.nombre) !== norm(o.nombre)).forEach(f => {
      const fx = X(f.pos[xk]), fy = Y(f.pos[yk]), libre = !usados.some(([a, b]) => Math.abs(a - fx) < 48 && Math.abs(b - fy) < 11);
      if (libre) usados.push([fx, fy]);
      g += `<g class="ref"><title>${esc(f.nombre)}</title><circle cx="${fx}" cy="${fy}" r="3.5"/>${libre ? `<text x="${fx + 6}" y="${fy + 3}">${esc(apellido(f.nombre))}</text>` : ''}</g>`;
    });
    g += `<g class="yo"><circle cx="${cx}" cy="${cy}" r="8"/><text x="${cx + 11}" y="${cy - 9}">${esc(apellido(o.nombre))}</text></g></svg>`;
    el.innerHTML = `<h3>Mapa político</h3><div class="cols" style="margin-top:6px"><div>${g}</div>
      <div><div class="ejes">${EJES.map(e => `<div class="eje"><div>${esc(e.nombre)}<small>${esc(e.a)} ↔ ${esc(e.b)}</small></div><div class="tr" title="${Math.round(P.pos[e.id])}"><i style="left:${P.pos[e.id]}%"></i></div></div>`).join('')}</div></div></div>
      <p class="nota">${esc(P.como)} Puntos grises: referentes nacionales. <a href="${QUIZ}">Hacé el test</a> y comparate.</p>`;
  }

  // ------------------------------------------------------------ ficha del municipio (índice, transparencia, servicios, finanzas, personal)
  const num = (v, u) => {
    if (typeof v !== 'number') return esc(v);
    if (/pesos|ARS/i.test(u || '')) return '$ ' + Math.round(v).toLocaleString('es-AR');
    return v.toLocaleString('es-AR', { maximumFractionDigits: Math.abs(v) < 100 ? 1 : 0 });
  };
  const ftes = f => f && f[1] ? ` <a href="${esc(f[1])}" target="_blank" rel="noopener nofollow" title="${esc(f[2] || f[0])}">fuente</a>` : f && f[0] ? ` <span class="gris">${esc(f[0])}</span>` : '';
  const SEM = { verde: 'ok', amarillo: 'mid', rojo: 'bad' };
  const EST = { si: ['ok', 'Publica'], parcial: ['mid', 'Parcial'], no: ['bad', 'No publica'] };
  async function municipio(o) {
    const el = $('#muni');
    const m = await json(DATA + 'municipios/' + o.id + '.json', true);
    if (!el.isConnected) return;
    if (!m) { el.innerHTML = ''; return }
    let h = `<h3>Datos del municipio</h3>`;
    if (m.ix) {
      const t = SEM[m.ix.sem] || tono(m.ix.v);
      h += `<div class="ixm"><div><b class="${t}">${num(m.ix.v)}</b><span>/100</span><small>Índice municipal${m.ix.r ? ` · puesto ${m.ix.r}${m.ix.n ? ' de ' + m.ix.n : ''} en ${esc(o.provNom)}` : ''}${m.ix.rg && m.grupo ? ` · ${m.ix.rg} de ${m.ix.ng} en ${esc(m.grupo)}` : ''}</small></div>
        <div class="pil">${[['T', 'Transparencia'], ['R', 'Servicios y seguridad'], ['C', 'Control']].filter(([k]) => m.ix[k] != null).map(([k, n]) => `<div><small>${n}</small><b>${num(m.ix[k])}</b><div class="bar2"><i class="bg-${tono(m.ix[k])}" style="width:${m.ix[k]}%"></i></div></div>`).join('')}</div></div>`;
    }
    if (m.emp) h += `<p><b>Empleados municipales: ${num(m.emp.v)}</b> <small class="gris">${esc(m.emp.per)} · ${esc(m.emp.tipo)}${m.emp.k ? ` · ${num(m.emp.k)} cada 1.000 habitantes` : ''}${m.emp.cat && m.emp.cat.length ? ' · ' + m.emp.cat.map(([c, n]) => `${esc(c)} ${num(n)}`).join(' · ') : ''}</small></p>`;
    const tabla = (tit, l) => l && l.length ? `<h4>${tit}</h4><table class="tb">${l.map(([n, v, u, p, f]) => `<tr><td>${esc(n)}</td><td class="v">${num(v, u)}${u && !/pesos|ARS/i.test(u) ? ` <small>${esc(u)}</small>` : ''}</td><td><small>${esc(p)}${ftes(f)}</small></td></tr>`).join('')}</table>` : '';
    h += tabla('Indicadores', m.ind) + tabla('Finanzas', m.fin) + tabla('Personal', m.per);
    if (m.tcrit && m.tcrit.length) h += `<h4>Transparencia: qué publica</h4><ul class="tcrit">${m.tcrit.map(([c, e, u, n]) => { const [t, tx2] = EST[e] || ['gris', e || 'Sin dato']; return `<li><span class="est ${t}">${esc(tx2)}</span> ${u ? `<a href="${esc(u)}" target="_blank" rel="noopener nofollow">${esc(c)}</a>` : esc(c)}${n ? `<small>${esc(n)}</small>` : ''}</li>` }).join('')}</ul>`;
    if (m.jud && m.jud.length) h += `<h4>Causas que involucran al municipio</h4><ul class="causas">${m.jud.map(j => `<li><span class="est ${tonoE(j.etapa)}">${esc(ESTADO[j.etapa] || j.etapa || 'Sin dato')}</span><b>${esc(j.causa)}</b><small>${esc([j.persona, j.rol].filter(Boolean).join(' · '))}</small><small>${esc([j.delitos, j.fuero, j.fecha].filter(Boolean).join(' · '))}</small>${j.url ? `<small><a href="${esc(j.url)}" target="_blank" rel="noopener nofollow">Fuente</a></small>` : ''}</li>`).join('')}</ul>`;
    if (m.web) h += `<p class="nota">Sitio oficial: <a href="${esc(m.web)}" target="_blank" rel="noopener">${esc(m.web.replace(/^https?:\/\//, ''))}</a></p>`;
    el.innerHTML = h;
  }

  // ------------------------------------------------------------ noticias
  const NOT = {};
  async function noticias(o) {
    const el = $('#nots');
    if (!(o.ps in NOT)) NOT[o.ps] = json(DATA + 'noticias/' + o.ps + '.json', true);
    const d = await NOT[o.ps];
    if (!el.isConnected || $('#ficha').open === false) return;
    const e = d && d[o.id];
    const gn = `https://news.google.com/search?q=${encodeURIComponent(`"${o.nombre}" ${o.municipio}`)}&hl=es-419&gl=AR&ceid=AR:es-419`;
    if (!e || !e.n || !e.n.length) {
      el.innerHTML = `<h3>Noticias</h3><p class="meta">${e ? 'No encontramos notas recientes sobre este intendente.' : 'Todavía no cargamos noticias de este intendente.'} <a href="${esc(gn)}" target="_blank" rel="noopener">Buscar en Google News</a></p>`;
      return;
    }
    el.innerHTML = `<h3>Noticias</h3><ul class="nots">${e.n.map(([t, m, f, l]) => `<li><a href="${esc(l)}" target="_blank" rel="noopener nofollow">${esc(t)}</a><small>${esc(m)}${f ? ' · ' + esc(fecha(f)) : ''}</small></li>`).join('')}</ul>
      <p class="nota">Desde Google News, actualizado el ${esc(fecha(e.t))}. <a href="${esc(gn)}" target="_blank" rel="noopener">Ver más</a></p>`;
  }

  // ------------------------------------------------------------ compartir
  async function compartir(o, btn) {
    if (!o) return;
    const url = location.href.split('#')[0] + '#/m/' + o.id, title = `${o.nombre} · ${o.municipio}`;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return }
      await navigator.clipboard.writeText(url);
      const t = btn.textContent; btn.textContent = 'Link copiado'; setTimeout(() => btn.textContent = t, 1600);
    } catch (e) { }
  }

  // ------------------------------------------------------------ fotos
  // La foto de la fuente (con su crédito en la ficha); si no tiene, Wikipedia en el navegador, solo si el artículo es de un político y nombra el municipio: evita fotos de homónimos. Si no, quedan las iniciales.
  let FC = {}; try { FC = JSON.parse(sessionStorage.getItem('int_fotos') || '{}') } catch (e) { }
  const PEND = new Map(); let act = 0; const cola = [];
  const turno = () => act < 3 ? (act++, Promise.resolve()) : new Promise(ok => cola.push(ok));
  const libre = () => { const s = cola.shift(); if (s) s(); else act-- };
  const CARGO = /intendent|alcalde|pol[ií]tic|jef[ea] comunal|president[ea] (de la )?(junta|comisi[oó]n|comuna)|concejal|diputad|senador|municip/i;
  function foto(o) {
    if (o.foto) return Promise.resolve(o.foto);
    if (o.id in FC) return Promise.resolve(FC[o.id]);
    if (PEND.has(o.id)) return PEND.get(o.id);
    const p = (async () => {
      await turno();
      try {
        const r = await fetch(`https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(o.nombre.replace(/ /g, '_'))}`);
        if (!r.ok) return r.status === 404 ? null : undefined;
        const j = await r.json(), txt = (j.description || '') + ' ' + (j.extract || '');
        if (j.type === 'disambiguation' || !j.thumbnail || !CARGO.test(txt) || !norm(txt).includes(norm(o.municipio))) return null;
        return j.thumbnail.source;
      } catch (e) { return undefined } finally { libre() }
    })().then(u => { if (u !== undefined) { FC[o.id] = u; try { sessionStorage.setItem('int_fotos', JSON.stringify(FC)) } catch (e) { } } return u || null });
    PEND.set(o.id, p);
    return p;
  }
  function fotos(root) {
    root.querySelectorAll('.av[data-f]:not([data-ok])').forEach(el => {
      el.dataset.ok = '1';
      const o = ITEMS.find(x => x.id === el.dataset.f);
      if (o && o.nombre) foto(o).then(u => { if (u) { const im = new Image(); im.alt = ''; im.onload = () => el.appendChild(im); im.src = u } });
    });
  }

  iniciar();
})();
