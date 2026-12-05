/* Módulo territorial del formato único: Radar vecinal, Intendentes y Cubo político.
   Uso (lo agrega publicar_sitio.py en los tableros de intendentes):
     <script src="../assets/territorio.js"></script>
     <script>Territorio.init({data:'territorio/territorio.json', textos:'territorio/textos.json', positions:'positions.json'})</script>
   territorio.json lo arma publicar_sitio.py a partir de los datos del módulo (roca, sanmartin, sanisidro).
   Agrega cada pestaña solo si hay datos, después de "Mapa de poder". */
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = n => n == null ? '–' : Number(n).toLocaleString('es-AR');
  const ini = n => n.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 3).join('').toUpperCase();
  const css = getComputedStyle(document.documentElement);
  const C = { s1: '#13161d', grid: '#1f2430', line: '#272c38', txt: '#eef0f4', muted: '#a6adbb', dim: '#717887', neg: '#e66767', neu: '#5d6470', pos: '#3987e5', foco: (css.getPropertyValue('--foco') || '#f2b705').trim() };
  const PAL = ['#3987e5', '#199e70', '#c98500', '#d55181', '#9085e9', '#5fb3c9', '#e66767', '#8aa1c1', '#b38f3e', '#5c9e5c', '#c47fb0', '#6f7fd6', '#d9a05b', '#a6adbb'];
  const CFG = { displayModeBar: false, responsive: true };
  const base = x => Object.assign({ paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', font: { color: C.muted, family: 'Inter,system-ui,sans-serif', size: 12 },
    margin: { l: 40, r: 10, t: 10, b: 40 }, hoverlabel: { bgcolor: '#0b0d12', bordercolor: C.line, font: { color: C.txt } }, xaxis: { gridcolor: C.grid, zerolinecolor: C.line }, yaxis: { gridcolor: C.grid, zerolinecolor: C.line }, legend: { orientation: 'h', y: -.15 } }, x || {});
  const toneBar = t => !t ? '–' : `<div class="tone">${[['NEG', C.neg], ['NEU', C.neu], ['POS', C.pos]].map(([k, c]) => `<i style="width:${t[k] || 0}%;background:${c}" title="${k} ${t[k] || 0}%"></i>`).join('')}</div>`;
  const bars = rows => { const mx = Math.max(1, ...rows.map(r => r[1])); return rows.length ? rows.map(([n, v, c]) => `<div class="r"><span>${esc(n)}</span><i style="width:${Math.max(3, v / mx * 100)}%;background:${c || C.foco}"></i><b>${fmt(v)}</b></div>`).join('') : '<div class="empty" style="padding:8px 0">Sin datos todavía.</div>' };
  let D = null, nat = null, TX = null, cfg = {}, drawn = new Set(), colorOf = {};
  const LUGAR = () => (D && D.lugar) || 'barrio';

  // ---------------------------------------------------------------- pestañas
  function addTab(id, label, html, draw, after) {
    const nav = $('#tabs'), main = $('main');
    const btn = document.createElement('button'); btn.dataset.t = id; btn.textContent = label;
    const ref = after ? $(`#tabs button[data-t="${after}"]`) : null;
    nav.insertBefore(btn, ref ? ref.nextSibling : $('#tabs button[data-t="medios"]'));
    const sec = document.createElement('section'); sec.className = 'tab'; sec.id = 't-' + id; sec.innerHTML = html; main.appendChild(sec);
    const open = () => {
      $$('#tabs button').forEach(x => x.classList.toggle('on', x === btn)); $$('.tab').forEach(t => t.classList.toggle('on', t === sec));
      if (!drawn.has(id)) { drawn.add(id); draw() } setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
      document.dispatchEvent(new CustomEvent('tablero:tab', { detail: id }));
      try { history.replaceState(null, '', location.search + '#' + id) } catch (e) { }
    };
    btn.addEventListener('click', open);
    if (location.hash === '#' + id) setTimeout(open, 50);
    return btn;
  }

  // ---------------------------------------------------------------- cubo
  function points(withNat) {
    const loc = Object.entries(D.cubo.puntos).map(([k, v]) => ({ name: k, ...v, g: 'local' }));
    if (withNat && nat && nat.positions) Object.entries(nat.positions).forEach(([k, v]) => { if (!D.cubo.puntos[k]) loc.push({ name: k, ...v, g: 'nacional' }) });
    return loc;
  }
  function nearest(name, withNat) {
    const pts = points(withNat), me = pts.find(p => p.name === name); if (!me) return [];
    return pts.filter(p => p !== me).map(p => ({ ...p, d: Math.hypot(p.eco - me.eco, p.soc - me.soc, p.pol - me.pol) })).sort((a, b) => a.d - b.d);
  }
  function cubo() {
    const FO = D.foco, wn = $('#cnac').checked, pts = points(wn); $('#cnac').onchange = cubo;
    const corto = FO.split(' ').pop();
    const tr = [], grp = {};
    pts.forEach(p => { const k = p.name === FO ? corto : p.g === 'nacional' ? 'Referentes nacionales' : 'Competidores'; (grp[k] = grp[k] || []).push(p) });
    Object.entries(grp).forEach(([g, ps]) => tr.push({
      type: 'scatter3d', mode: g === 'Referentes nacionales' ? 'markers' : 'markers+text', name: g, x: ps.map(p => p.eco), y: ps.map(p => p.soc), z: ps.map(p => p.pol), text: ps.map(p => p.name), textposition: 'top center',
      textfont: { color: g === corto ? C.foco : C.txt, size: g === corto ? 13 : 11 },
      marker: { size: g === corto ? 11 : g === 'Referentes nacionales' ? 4 : 7, color: g === corto ? C.foco : g === 'Referentes nacionales' ? '#5d6470' : ps.map(p => colorOf[p.name] || C.pos), line: { color: '#0b0d12', width: 1 }, opacity: g === 'Referentes nacionales' ? .75 : 1 },
      hovertext: ps.map(p => `<b>${esc(p.name)}</b><br>Economía ${p.eco} · Sociedad ${p.soc} · Política ${p.pol}<br>${esc(p.nota || '')}`), hoverinfo: 'text'
    }));
    const me = pts.find(p => p.name === FO);
    if (me) nearest(FO, wn).slice(0, 3).forEach(p => tr.push({ type: 'scatter3d', mode: 'lines', x: [me.eco, p.eco], y: [me.soc, p.soc], z: [me.pol, p.pol], line: { color: C.foco, width: 3, dash: 'dot' }, hoverinfo: 'skip', showlegend: false }));
    const ax = t => ({ title: { text: t, font: { size: 11 } }, range: [0, 100], gridcolor: '#2a303d', zerolinecolor: '#2a303d', backgroundcolor: C.s1, showbackground: true, color: C.muted });
    Plotly.newPlot('cube', tr, base({ margin: { l: 0, r: 0, t: 0, b: 0 }, legend: { orientation: 'h', y: 0 }, scene: { xaxis: ax('Economía: Estado → mercado'), yaxis: ax('Sociedad: progresista → conservador'), zaxis: ax('Política: antisistema → institucional'), camera: { eye: { x: 1.6, y: -1.6, z: .9 } } } }), CFG);
    $('#near').innerHTML = '<thead><tr><th>Dirigente</th><th class="n">Distancia</th></tr></thead><tbody>' + nearest(FO, wn).slice(0, 10).map(p => `<tr><td><b style="color:var(--txt)">${esc(p.name)}</b>${p.g === 'nacional' ? ' <span class="tag2">nacional</span>' : ''}<br><span style="font-size:11.5px">${esc(p.nota || '')}</span></td><td class="n">${p.d.toFixed(0)}</td></tr>`).join('') + '</tbody>';
    $('#cube-m').textContent = (D.cubo.metodo || '') + ' Distancia en los tres ejes (0 = misma posición).';
  }

  // ---------------------------------------------------------------- intendentes
  function intendentes() {
    const I = D.intendentes || [], W = D.wiki || {}, col = {};
    I.forEach((x, i) => col[x.name] = x.foco ? C.foco : PAL[(i + 1) % PAL.length]);
    const r = [...I].sort((a, b) => b.n - a.n);
    $('#i-table').innerHTML = '<thead><tr><th>Intendente</th><th>Ciudad</th><th class="n">Menciones</th><th class="n">Esta semana</th><th class="n">Medios</th><th>Tono</th><th class="n">Wikipedia 90 d</th><th>Último titular</th></tr></thead><tbody>' +
      r.map(x => `<tr class="${x.foco ? 'sel' : ''}"><td style="color:var(--txt);white-space:nowrap"><span class="av sm" style="background:${col[x.name]};display:inline-grid;vertical-align:middle;margin-right:6px;color:#0b0d12" data-foto="${esc(x.name)}">${ini(x.name)}</span>${esc(x.name)}<br><span style="font-size:11.5px;color:var(--dim)">${esc(x.espacio)}</span></td><td>${esc(x.ciudad)}</td><td class="n">${fmt(x.n)}</td><td class="n">${fmt(x.last7)}</td><td class="n">${fmt(x.medios)}</td><td style="min-width:120px">${toneBar(x.tone)}</td><td class="n">${W.total_90 && W.total_90[x.name] != null ? fmt(W.total_90[x.name]) : '–'}</td><td style="font-size:12.5px">${x.titular ? `<a href="${esc(x.titular.u)}" target="_blank" rel="noopener">${esc(x.titular.t)}</a> <span style="color:var(--dim)">${esc(x.titular.o)}</span>` : '–'}</td></tr>`).join('') + '</tbody>';
    Plotly.newPlot('i-weekly', r.map(x => ({ x: D.semanas, y: x.weekly, name: x.name, type: 'scatter', mode: 'lines', line: { color: col[x.name], width: x.foco ? 3 : 1.6, shape: 'spline' } })), base({ hovermode: 'x unified', margin: { l: 40, r: 10, t: 10, b: 50 } }), CFG);
    const wv = r.filter(x => W.total_90 && W.total_90[x.name] != null).reverse();
    if (wv.length) Plotly.newPlot('i-wiki', [{ type: 'bar', orientation: 'h', y: wv.map(x => x.name), x: wv.map(x => W.total_90[x.name]), marker: { color: wv.map(x => col[x.name]) }, text: wv.map(x => fmt(W.total_90[x.name])), textposition: 'outside', cliponaxis: false, hovertemplate: '%{y}: %{x}<extra></extra>' }], base({ margin: { l: 130, r: 50, t: 10, b: 30 } }), CFG);
    else $('#i-wiki').innerHTML = '<div class="empty">Sin datos de Wikipedia todavía.</div>';
    const tn = r.filter(x => x.tone).reverse();
    Plotly.newPlot('i-tone', [['NEG', 'Negativo', C.neg], ['NEU', 'Neutro', C.neu], ['POS', 'Positivo', C.pos]].map(([k, n, c]) => ({ type: 'bar', orientation: 'h', name: n, y: tn.map(x => x.name), x: tn.map(x => x.tone[k]), marker: { color: c }, hovertemplate: '%{y}: %{x}%<extra>' + n + '</extra>' })), base({ barmode: 'stack', margin: { l: 130, r: 10, t: 10, b: 50 }, xaxis: { gridcolor: C.grid, ticksuffix: '%', range: [0, 100] } }), CFG);
    const tem = [...new Set(r.flatMap(x => (x.temas || []).map(t => t[0])))];
    if (!tem.length) { $('#i-temas').innerHTML = '<div class="empty">Sin temas de gestión todavía.</div>'; return }
    Plotly.newPlot('i-temas', tem.map((t, i) => ({ type: 'bar', orientation: 'h', name: t, y: r.map(x => x.name).reverse(), x: r.map(x => ((x.temas || []).find(z => z[0] === t) || [0, 0])[1]).reverse(), marker: { color: PAL[i % PAL.length] } })), base({ barmode: 'stack', margin: { l: 130, r: 10, t: 10, b: 60 } }), CFG);
  }

  // ---------------------------------------------------------------- radar vecinal
  let vMetric = 'reclamos', vSel = null, vT = null, layersOn = new Set(['salud', 'seguridad']);
  const LAYERS = { salud: ['Salud', '#e66767'], educacion: ['Educación', '#3987e5'], seguridad: ['Policía/bomberos', '#c98500'], verdes: ['Plazas', '#199e70'], paradas: ['Paradas', '#5fb3c9'], camaras: ['Cámaras', '#9085e9'], estaciones: ['Estaciones', '#5fb3c9'] };
  const MAPSTYLE = { version: 8, sources: { base: { type: 'raster', tileSize: 256, maxzoom: 16, attribution: 'Esri, HERE, Garmin, © colaboradores de OpenStreetMap',
    tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'] } },
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#0f1218' } }, { id: 'base', type: 'raster', source: 'base' }] };
  function vecinal() {
    const V = D.vecinal, T = D.totales || {}, L = V.localidades, lmax = [...L].sort((a, b) => b.reclamos - a.reclamos)[0] || {}, top = [...V.temas].sort((a, b) => b.reclamos - a.reclamos)[0] || {};
    const Lg = LUGAR(), Lgs = Lg === 'localidad' ? 'localidades' : 'barrios';
    $('#v-kpis').innerHTML = [['Reclamos detectados', fmt(T.reclamos)], [`Con ${Lg} identificado/a`.replace('identificado/a', Lg === 'localidad' ? 'identificada' : 'identificado'), T.reclamos ? Math.round(T.reclamos_con_lugar / T.reclamos * 100) + '%' : '–'], ['Textos sobre el distrito', fmt(T.vecinales)], ['Comentarios de YouTube', fmt(T.comentarios)], ['Tema más reclamado', esc(top.tema || '–')], [`${Lg[0].toUpperCase() + Lg.slice(1)} con más reclamos`, lmax.reclamos ? esc(lmax.nombre) : '–']]
      .map(k => `<div class="kpi"><div class="l">${k[0]}</div><div class="v ${/^[\d.,%–]+$/.test(k[1]) ? '' : 't'}">${k[1]}</div></div>`).join('');
    $('#v-metric').innerHTML = [['reclamos', 'Reclamos'], ['menciones', `Textos que nombran ${Lg === 'localidad' ? 'la localidad' : 'el barrio'}`], ...V.matriz.temas.map(t => [t, 'Tema: ' + t])].map(o => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join('');
    $('#v-metric').onchange = e => { vMetric = e.target.value; vMap() };
    $('#v-layers').innerHTML = Object.entries(LAYERS).filter(([k]) => ((V.equipamiento_puntos || {})[k] || []).length).map(([k, v]) => `<button class="chip ${layersOn.has(k) ? 'on' : ''}" data-k="${k}"><span style="color:${v[1]}">●</span> ${v[0]}</button>`).join('');
    $$('#v-layers button').forEach(b => b.onclick = () => { const k = b.dataset.k; layersOn.has(k) ? layersOn.delete(k) : layersOn.add(k); b.classList.toggle('on'); vMap() });
    vMap(); vFicha(lmax.nombre || (L[0] || {}).nombre); vTemas(); vFrases(); vRank(); vMuni();
    $('#v-vid').innerHTML = (V.videos || []).length ? '<table><thead><tr><th>Video</th><th class="n">Reclamos</th><th class="n">Coment.</th></tr></thead><tbody>' + V.videos.map(v => `<tr><td><a href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.titulo)}</a><br><span style="font-size:11.5px">${esc(v.canal)} · ${esc(v.fecha)}</span></td><td class="n">${v.reclamos ?? '–'}</td><td class="n">${v.comentarios}</td></tr>`).join('') + '</tbody></table>' : '<div class="empty">Sin videos con reclamos todavía.</div>';
    $('#v-pol').innerHTML = bars((D.politicos_reclamo || []).map(([n, v]) => [n, v, n === D.foco ? C.foco : '#8aa1c1']));
  }
  function vVal(l) {
    const M = D.vecinal.matriz; if (vMetric === 'reclamos') return l.reclamos; if (vMetric === 'menciones') return l.menciones;
    const r = M.localidades.indexOf(l.nombre); return r < 0 ? 0 : M.valores[r][M.temas.indexOf(vMetric)];
  }
  function vMap() {
    const V = D.vecinal, L = V.localidades.filter(l => l.centro), vs = L.map(vVal), mx = Math.max(1, ...vs), tr = [];
    const col = t => t <= 0 ? '#3a4150' : t < .35 ? '#3987e5' : t < .7 ? '#c98500' : '#e66767';
    (V.ejido_poligono || []).forEach(r => tr.push({ type: 'scattermap', lon: r.map(p => p[0]), lat: r.map(p => p[1]), mode: 'lines', line: { color: '#eef0f4', width: 1.5 }, hoverinfo: 'skip', showlegend: false }));
    L.forEach(l => (l.poligono || []).forEach(r => tr.push({ type: 'scattermap', lon: r.map(p => p[0]), lat: r.map(p => p[1]), mode: 'lines', fill: 'toself', fillcolor: 'rgba(242,183,5,.08)', line: { color: C.foco, width: 1 }, hoverinfo: 'skip', showlegend: false })));
    layersOn.forEach(k => { const p = (V.equipamiento_puntos || {})[k] || []; if (p.length) tr.push({ type: 'scattermap', lon: p.map(q => q[0]), lat: p.map(q => q[1]), mode: 'markers', marker: { size: k === 'paradas' ? 4 : 6, color: LAYERS[k][1] }, name: LAYERS[k][0], hoverinfo: 'name' }) });
    tr.push({ type: 'scattermap', lon: L.map(l => l.centro[1]), lat: L.map(l => l.centro[0]), mode: 'markers', marker: { size: vs.map(v => 12 + 38 * Math.sqrt(v / mx)), color: vs.map(v => col(v / mx)), opacity: .85 }, customdata: L.map(l => l.nombre),
      hovertext: L.map((l, i) => `<b>${esc(l.nombre)}</b><br>Reclamos: ${fmt(l.reclamos)} · textos que lo nombran: ${fmt(l.menciones)}${vMetric !== 'reclamos' && vMetric !== 'menciones' ? '<br>' + esc(vMetric) + ': ' + fmt(vs[i]) : ''}<br><i>tocá para ver los textos</i>`), hoverinfo: 'text', showlegend: false });
    const c = V.centro;
    Plotly.newPlot('v-map', tr, base({ margin: { l: 0, r: 0, t: 0, b: 0 }, map: { style: MAPSTYLE, center: { lat: c[0], lon: c[1] }, zoom: V.zoom || 11.3 }, legend: { orientation: 'h', y: 0, x: 0, bgcolor: 'rgba(11,13,18,.8)' } }), CFG);
    $('#v-map').on('plotly_click', e => { const n = e.points[0] && e.points[0].customdata; if (n && typeof n === 'string') { vFicha(n); showTexts(n, `notas y comentarios que nombran ${LUGAR() === 'localidad' ? 'la localidad' : 'el barrio'}`, r => r.loc === n, []) } });
    const sin = V.localidades.filter(l => !l.centro && l.reclamos).map(l => l.nombre);
    $('#v-mapnote').textContent = 'Tamaño y color según el valor elegido. Ubicaciones: OpenStreetMap. Mapa base: Esri World Dark Gray.' + (sin.length ? ' Sin ubicación en el mapa: ' + sin.join(', ') + '.' : '');
  }
  function vFicha(n) {
    const V = D.vecinal, l = V.localidades.find(x => x.nombre === n);
    if (!l) { $('#v-ficha').innerHTML = `<div class="empty">Elegí ${LUGAR() === 'localidad' ? 'una localidad' : 'un barrio'} en el mapa.</div>`; return }
    vSel = n; const M = V.matriz, r = M.localidades.indexOf(n), row = r < 0 ? [] : M.valores[r], tot = row.reduce((a, b) => a + b, 0) || 1;
    const tops = M.temas.map((t, i) => [t, row[i] || 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const fr = ((V.frases_localidad || {})[n] || []).slice(0, 10);
    $('#v-ficha').innerHTML = `<h4>${esc(l.nombre)}</h4><div class="s">${l.centro ? `${l.centro[0].toFixed(3)}, ${l.centro[1].toFixed(3)}` : 'sin ubicación en OSM'}${l.area_km2 ? ' · ' + l.area_km2 + ' km²' : ''}${l.cp ? ' · CP ' + esc(l.cp) : ''}</div>
    <div class="kpis" style="grid-template-columns:1fr 1fr;margin-bottom:10px"><div class="kpi"><div class="l">Reclamos</div><div class="v">${fmt(l.reclamos)}</div><div class="d">${l.inferidos ? l.inferidos + ' inferidos' : ''}</div></div><div class="kpi"><div class="l">Textos que lo nombran</div><div class="v">${fmt(l.menciones)}</div><div class="d">${l.tono_neg != null ? l.tono_neg + '% tono negativo' : ''}</div></div></div>
    <div class="sect" style="margin-top:6px">Qué reclaman</div><div class="bars">${tops.length ? tops.map(x => `<div class="r"><span>${esc(x[0])}</span><i style="width:${Math.max(4, x[1] / tops[0][1] * 100)}%;background:${PAL[M.temas.indexOf(x[0]) % PAL.length]}"></i><b>${Math.round(x[1] / tot * 100)}%</b></div>`).join('') : '<div class="empty" style="padding:8px 0">Sin reclamos ubicados acá todavía.</div>'}</div>
    <div class="sect">De dónde sale</div><div id="v-ftx"><div class="empty" style="padding:8px 0">Cargando textos…</div></div>
    ${fr.length ? '<div class="sect">Frases repetidas</div>' + fr.map(([g, k]) => `<span class="tag2" data-vfr="${esc(g)}">${esc(g)} · ${k}</span>`).join('') : ''}`;
    loadTx().then(T => {
      if (vSel !== n) return; const el = $('#v-ftx'); if (!el) return; const R = T.filter(r => r.loc === n).sort((a, b) => b.d.localeCompare(a.d));
      el.innerHTML = R.length ? R.slice(0, 3).map(r => txHTML(r, [])).join('<div style="height:6px"></div>') + `<button class="chip on" id="v-ftx-all" style="margin-top:8px">Ver los ${fmt(R.length)} textos de ${esc(n)} →</button>` : '<div class="empty" style="padding:8px 0">Sin textos publicados que lo nombren.</div>';
      const b = $('#v-ftx-all'); if (b) b.onclick = () => showTexts(n, 'notas y comentarios que lo nombran', r => r.loc === n, []);
    });
  }
  function vTemas() {
    const V = D.vecinal, t = [...V.temas].filter(x => x.reclamos || x.agenda_medios).sort((a, b) => a.reclamos - b.reclamos);
    Plotly.newPlot('v-temas', [{ type: 'bar', orientation: 'h', y: t.map(x => x.tema), x: t.map(x => x.reclamos), name: 'Reclamos', marker: { color: '#c98500' } }, { type: 'bar', orientation: 'h', y: t.map(x => x.tema), x: t.map(x => x.agenda_medios), name: 'Notas de medios', marker: { color: C.pos } }], base({ barmode: 'group', margin: { l: 180, r: 10, t: 10, b: 40 } }), CFG);
    const M = V.matriz, ri = M.localidades.map((l, i) => i).filter(i => M.valores[i].some(v => v)), ci = M.temas.map((t, j) => j).filter(j => ri.some(i => M.valores[i][j]));
    const z = ri.map(i => { const s = M.valores[i].reduce((a, b) => a + b, 0) || 1; return ci.map(j => Math.round(M.valores[i][j] / s * 1000) / 10) });
    Plotly.newPlot('v-matriz', ri.length ? [{ type: 'heatmap', z, x: ci.map(j => M.temas[j]), y: ri.map(i => M.localidades[i]), text: ri.map(i => ci.map(j => M.valores[i][j] ? String(M.valores[i][j]) : '')), texttemplate: '%{text}',
      colorscale: [[0, '#13161d'], [.3, '#21548f'], [.6, '#3987e5'], [.8, '#c98500'], [1, '#e66767']], hovertemplate: '%{y} · %{x}<br>%{z}% de sus reclamos<extra></extra>', showscale: false }] : [], base({ margin: { l: 120, r: 10, t: 10, b: 140 }, xaxis: { tickangle: -40 }, yaxis: { autorange: 'reversed' } }), CFG);
    const S = V.serie, top = [...V.temas].sort((a, b) => b.reclamos - a.reclamos).filter(x => x.reclamos).slice(0, 6).map(x => x.tema);
    Plotly.newPlot('v-serie', top.map(t => ({ x: S.semanas, y: S.temas[t], name: t, type: 'scatter', mode: 'lines', stackgroup: 'a', line: { width: 1, color: PAL[M.temas.indexOf(t) % PAL.length] } })), base(), CFG);
  }
  function vFrases() {
    const V = D.vecinal, FT = V.frases_tema || {}, ts = V.matriz.temas.filter(t => (FT[t] || []).length || (V.ejemplos || []).some(e => e.temas.includes(t)));
    $('#v-ft').innerHTML = `<button class="chip ${vT ? '' : 'on'}" data-v="">Todos</button>` + ts.map(t => `<button class="chip ${vT === t ? 'on' : ''}" data-v="${esc(t)}">${esc(t)}</button>`).join('');
    $$('#v-ft button').forEach(b => b.onclick = () => { vT = b.dataset.v || null; vFrases() });
    let fr; if (vT) fr = FT[vT] || []; else { const c = {}; Object.values(FT).flat().forEach(([g, k]) => c[g] = Math.max(c[g] || 0, k)); fr = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 30) }
    const mx = fr.length ? fr[0][1] : 1;
    $('#v-frases').innerHTML = fr.length ? fr.map(([g, k]) => `<span class="chip" data-vfr="${esc(g)}" style="font-size:${12 + Math.round(k / mx * 8)}px;border-color:${k / mx > .6 ? 'var(--foco)' : 'var(--line)'}">${esc(g)} <span style="color:var(--dim);font-family:var(--mono)">${k}</span></span>`).join('') : '<div class="empty" style="padding:8px 0">Todavía no hay frases repetidas suficientes.</div>';
    const ev = (V.ejemplos || []).filter(e => !vT || e.temas.includes(vT)).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 30);
    $('#v-ej').innerHTML = ev.length ? ev.map(e => `<a class="it NEG" href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.texto)}<div class="m">${esc(e.fuente)} · ${esc(e.fecha)}${e.localidad && !/^Sin /.test(e.localidad) ? ' · ' + esc(e.localidad) : ''} · ${e.temas.map(esc).join(' · ')}</div></a>`).join('') : '<div class="empty">Sin titulares de reclamo para este filtro.</div>';
  }
  function vRank() {
    const L = [...D.vecinal.localidades].filter(l => l.menciones || l.reclamos).sort((a, b) => b.reclamos - a.reclamos || b.menciones - a.menciones), mx = Math.max(1, ...L.map(l => l.reclamos));
    $('#v-rank').innerHTML = L.length ? `<thead><tr><th>#</th><th>${LUGAR() === 'localidad' ? 'Localidad' : 'Barrio'}</th><th class="n">Reclamos</th><th></th><th class="n">Textos</th><th class="n">% neg.</th><th>Temas principales</th></tr></thead><tbody>` +
      L.map((l, i) => `<tr data-n="${esc(l.nombre)}"><td class="n" style="color:var(--dim)">${i + 1}</td><td style="color:var(--txt)">${esc(l.nombre)}${l.centro ? '' : ' <span style="color:var(--dim);font-size:11px">(sin ubicación)</span>'}</td><td class="n">${fmt(l.reclamos)}</td><td style="width:22%"><div class="sl-gr" style="height:8px;background:#c98500;width:${l.reclamos / mx * 100}%"></div></td><td class="n">${fmt(l.menciones)}</td><td class="n">${l.tono_neg != null ? l.tono_neg + '%' : '–'}</td><td>${(l.tema_top || []).map(t => `<span class="tag2">${esc(t[0])} ${t[1]}</span>`).join('')}</td></tr>`).join('') + '</tbody>' : '<tr><td class="empty">Sin lugares nombrados todavía.</td></tr>';
    $$('#v-rank tbody tr').forEach(tr => tr.onclick = () => { vFicha(tr.dataset.n); showTexts(tr.dataset.n, 'notas y comentarios que lo nombran', r => r.loc === tr.dataset.n, []) });
  }
  function vMuni() {
    const M = (D.wiki || {}).municipio, el = $('#v-muni'), f = [], T = D.totales || {};
    const d = (M && M.datos) || {};
    if (d.poblacion) f.push([fmt(Math.round(d.poblacion.v)), 'habitantes' + (d.poblacion.anio ? ' (' + d.poblacion.anio + ')' : '')]);
    else if (D.poblacion) f.push([fmt(D.poblacion.valor), 'habitantes (' + esc(D.poblacion.fuente || 'INDEC') + ')']);
    if (d.superficie_km2) f.push([fmt(Math.round(d.superficie_km2.v)) + ' km²', 'superficie']);
    if (d.fundacion) f.push([d.fundacion.v.slice(0, 4), 'fundación']);
    const pob = d.poblacion ? d.poblacion.v : D.poblacion ? D.poblacion.valor : null;
    if (pob && T.reclamos) f.push([(T.reclamos / pob * 1e4).toFixed(1), 'reclamos detectados cada 10.000 hab.']);
    f.push([fmt(D.vecinal.localidades.filter(l => l.centro).length), (LUGAR() === 'localidad' ? 'localidades' : 'barrios') + ' en el mapa']);
    el.innerHTML = `<div class="facts">${f.map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>` + (M && M.extract ? `<p class="wk" style="margin:0 0 8px">${esc(M.extract)}</p>` : '') + (M && M.url ? `<a href="${esc(M.url)}" target="_blank" rel="noopener">Wikipedia ↗</a>` : '');
  }

  // ---------------------------------------------------------------- textos (mismo panel lateral del tablero)
  const foldJS = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function loadTx() { if (!TX) TX = fetch(cfg.textos, { cache: 'no-store' }).then(r => r.ok ? r.json() : { items: [] }).then(d => d.items || []).catch(() => []); return TX }
  function hl(text, terms) {
    let h = esc(text); if (!terms || !terms.length) return h;
    const f = foldJS(text), marks = []; terms.forEach(t => { const re = new RegExp('(^|[^a-z0-9])(' + foldJS(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ +/g, '[^a-z0-9]+') + ')(?=[^a-z0-9]|$)', 'g'); let m; while ((m = re.exec(f))) marks.push([m.index + m[1].length, m.index + m[1].length + m[2].length]) });
    if (!marks.length) return h; marks.sort((a, b) => a[0] - b[0]); let out = '', i = 0; marks.forEach(([a, b]) => { if (a < i) return; out += esc(text.slice(i, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>'; i = b }); return out + esc(text.slice(i));
  }
  function txHTML(r, terms) {
    const com = r.k === 'c';
    return `<div class="tx ${esc(r.tono || '')}"><div class="m"><span class="k">${com ? 'Comentario YouTube' : 'Nota'}</span><span>${esc(r.d)}</span>${r.loc && !/^Sin /.test(r.loc) ? `<span>${esc(r.loc)}</span>` : ''}${r.rec ? '<span style="color:#e0a64a">reclamo</span>' : ''}${(r.temas || []).slice(0, 2).map(t => `<span>${esc(t)}</span>`).join('')}</div>
      <div class="t">${r.t ? hl(r.t, terms) : '<span style="color:var(--dim)">Texto no publicado.</span>'}</div>
      <div class="m" style="margin:5px 0 0">${esc(com ? 'en: ' + r.o : r.o)}${r.u ? ` · <a class="o" href="${esc(r.u)}" target="_blank" rel="noopener">${com ? 'ver en YouTube' : 'abrir nota'} ↗</a>` : ''}</div></div>`;
  }
  let DW = { rows: [], terms: [], k: 'all' };
  function dwRender() {
    const R = DW.rows.filter(r => DW.k === 'all' || r.k === DW.k), nc = DW.rows.filter(r => r.k === 'c').length, nn = DW.rows.length - nc;
    $('#dw-c').innerHTML = [['all', 'Todos', DW.rows.length], ['c', 'Comentarios', nc], ['n', 'Notas', nn]].map(([k, l, n]) => `<button class="chip ${DW.k === k ? 'on' : ''}" data-tk="${k}">${l} · ${n}</button>`).join('');
    $$('#dw-c button').forEach(b => b.onclick = () => { DW.k = b.dataset.tk; dwRender() });
    $('#dw-l').innerHTML = R.length ? R.slice(0, 300).map(r => txHTML(r, DW.terms)).join('') + (R.length > 300 ? `<p class="note">Se muestran los 300 más recientes de ${fmt(R.length)}.</p>` : '') : '<div class="empty">No hay textos publicados para esto todavía.</div>';
    $('#dw-l').scrollTop = 0;
  }
  function showTexts(title, sub, sel, terms) {
    $('#dw-t').textContent = title; $('#dw-s').textContent = sub || ''; $('#dw-l').innerHTML = '<div class="empty">Cargando…</div>'; $('#dw-c').innerHTML = '';
    $('#dw').classList.add('on'); $('#dw').setAttribute('aria-hidden', 'false');
    loadTx().then(T => { DW = { rows: (typeof sel === 'function' ? T.filter(sel) : sel.map(i => T[i]).filter(Boolean)).sort((a, b) => b.d.localeCompare(a.d)), terms: terms || [], k: 'all' }; dwRender() });
  }
  document.addEventListener('click', e => {
    const f = e.target.closest && e.target.closest('[data-vfr]'); if (!f || !D) return;
    const g = f.dataset.vfr, ids = (D.vecinal.frases_ids || {})[g];
    showTexts(`«${g}»`, 'comentarios de vecinos que repiten esta frase', ids || (r => r.k === 'c' && foldJS(r.t).includes(g)), [g]);
  });

  // ---------------------------------------------------------------- arranque
  function init(c) {
    cfg = c;
    fetch(c.data, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => {
      if (!d) return; D = d; window.Territorio.D = d;
      (d.figuras_color || []).forEach(([n, c]) => colorOf[n] = c);
      const nombreL = d.lugar === 'localidad' ? 'localidad' : 'barrio';
      let after = 'poder';
      if (d.cubo && Object.keys(d.cubo.puntos || {}).length) {
        fetch(c.positions || 'positions.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(p => { nat = p; if (drawn.has('cubo')) cubo() }).catch(() => { });
        addTab('cubo', 'Cubo político', `<div class="g">
          <div class="card c8"><h3>Cubo político <span class="tag">economía · sociedad · política</span></h3>
            <div class="ctrl"><label><input type="checkbox" id="cnac"> Sumar referentes nacionales</label></div><div id="cube" style="height:600px"></div></div>
          <div class="card c4"><h3>Quiénes están más cerca</h3><table id="near"></table><p class="note" id="cube-m"></p></div></div>`, cubo, after);
        after = 'cubo';
      }
      if (d.vecinal && (d.vecinal.localidades || []).length) {
        addTab('vecinal', 'Radar vecinal', `<div class="kpis" id="v-kpis"></div><div class="g">
          <div class="card c8 geo"><h3>Mapa de reclamos por ${nombreL}</h3><div class="ctrl"><label>Ver <select id="v-metric"></select></label><span id="v-layers"></span></div>
            <div id="v-map" style="height:560px"></div><p class="note" id="v-mapnote"></p></div>
          <div class="card c4 ficha" id="v-ficha"></div>
          <div class="card c8"><h3>Ranking por ${nombreL} <span class="tag">tocá para ver los textos</span></h3><div style="overflow-x:auto;max-height:420px"><table id="v-rank"></table></div></div>
          <div class="card c4"><h3>${esc(d.municipio || 'El distrito')} en datos</h3><div id="v-muni"></div></div>
          <div class="card c6"><h3>Reclamos vs. agenda de medios</h3><div id="v-temas" style="height:480px"></div></div>
          <div class="card c6"><h3>Qué se reclama en cada ${nombreL} <span class="tag">% de cada fila</span></h3><div id="v-matriz" style="height:480px"></div></div>
          <div class="card c12"><h3>Reclamos por semana</h3><div id="v-serie" style="height:320px"></div></div>
          <div class="card c12"><h3>Qué dicen los vecinos <span class="tag">frases repetidas · tocá para ver los comentarios</span></h3>
            <div class="ctrl" id="v-ft"></div><div id="v-frases"></div><div class="sect">Titulares con tono de reclamo</div><div class="hl" id="v-ej" style="max-height:420px"></div></div>
          <div class="card c6"><h3>Videos con más reclamos en comentarios</h3><div id="v-vid"></div></div>
          <div class="card c6"><h3>Dirigentes nombrados en los reclamos</h3><div class="bars" id="v-pol"></div></div></div>`, vecinal, after);
        after = 'vecinal';
      }
      if ((d.intendentes || []).length > 1) {
        addTab('intendentes', 'Intendentes', `<div class="g">
          <div class="card c12"><h3>Frente a otros intendentes de la región</h3><div style="overflow-x:auto"><table id="i-table"></table></div></div>
          <div class="card c6"><h3>Menciones por semana</h3><div id="i-weekly" style="height:340px"></div></div>
          <div class="card c6"><h3>Interés en Wikipedia <span class="tag">visitas, últimos 90 días</span></h3><div id="i-wiki" style="height:340px"></div></div>
          <div class="card c6"><h3>Tono de la cobertura</h3><div id="i-tone" style="height:300px"></div></div>
          <div class="card c6"><h3>De qué se habla en cada ciudad <span class="tag">temas de gestión</span></h3><div id="i-temas" style="height:300px"></div></div></div>`, intendentes, after);
      }
      document.dispatchEvent(new CustomEvent('tablero:modulo', { detail: 'territorio' }));
    }).catch(e => console.warn('territorio', e));
  }
  window.Territorio = { init, D: null };
})();
