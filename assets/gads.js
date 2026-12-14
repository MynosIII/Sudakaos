/* Pauta política en Google (Search, YouTube, Display) para los tableros del módulo dirigentes.
   Uso: <script src="../assets/gads.js"></script><script>GAds.init({data:'data/gads.json'})</script>
   Agrega la pestaña "Pauta en Google" (después de "Pauta en Meta") solo si el tablero tiene data/gads.json,
   que arma gads/collect.py con el informe de transparencia de anuncios políticos de Google. */
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ars = n => !n ? '—' : n >= 1e9 ? '$ ' + (n / 1e9).toLocaleString('es-AR', { maximumFractionDigits: 2 }) + ' mil M' : n >= 1e6 ? '$ ' + (n / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' M' : '$ ' + Math.round(n).toLocaleString('es-AR');
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const mes = k => MES[+k.slice(5, 7) - 1] + ' ' + k.slice(2, 4);
  const sem = d => d ? d.split('-').reverse().join('/') : '—';
  const CSS = `
.ga{color:var(--txt,#eef0f4)}.ga *{box-sizing:border-box}
.ga-g{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:14px}.ga-c6{grid-column:span 6}.ga-c12{grid-column:span 12}
@media(max-width:900px){.ga-c6{grid-column:span 12}}
.ga-card{background:var(--s1,#13161d);border:1px solid var(--line,#272c38);padding:14px 16px;min-width:0}
.ga-card h3{margin:0 0 12px;font-size:14px;font-weight:600}.ga-card h3 small{font-weight:500;color:var(--dim,#717887);margin-left:6px}
.ga-k{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}@media(max-width:700px){.ga-k{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ga-k div{border:1px solid var(--line,#272c38);background:var(--s2,#1a1e27);padding:10px 12px}.ga-k b{display:block;font:600 20px var(--mono,ui-monospace,monospace)}.ga-k span{font-size:11.5px;color:var(--dim,#717887)}
.ga-w{overflow-x:auto}.ga-t{width:100%;border-collapse:collapse;font-size:12.5px}.ga-t th{text-align:left;font-weight:500;color:var(--dim,#717887);border-bottom:1px solid var(--line,#272c38);padding:6px 8px}
.ga-t td{border-bottom:1px solid var(--line,#272c38);padding:7px 8px;color:var(--muted,#a6adbb)}.ga-t td.n,.ga-t th.n{text-align:right;font-family:var(--mono,ui-monospace,monospace);white-space:nowrap}.ga-t tr.me td{color:var(--txt,#eef0f4);background:var(--s2,#1a1e27)}
.ga-t a{color:inherit;text-decoration:underline dotted}
.ga-b .r{display:grid;grid-template-columns:minmax(110px,190px) 1fr 92px;gap:8px;align-items:center;font-size:12.5px;color:var(--muted,#a6adbb);margin:6px 0}
.ga-b .r i{display:block;height:10px;background:var(--dim,#717887)}.ga-b .r.me i{background:var(--foco,#3987e5)}.ga-b .r b{font:600 12px var(--mono,ui-monospace,monospace);text-align:right}
.ga-m{display:flex;align-items:flex-end;gap:3px;height:120px;border-bottom:1px solid var(--line,#272c38);padding-top:6px}
.ga-m i{flex:1;background:var(--foco,#3987e5);min-height:1px;position:relative}.ga-m i[data-z]{background:var(--line,#272c38)}
.ga-ml{display:flex;gap:3px;font-size:10px;color:var(--dim,#717887);margin-top:4px}.ga-ml span{flex:1;text-align:center;overflow:hidden;white-space:nowrap}
.ga-a{display:block;border:1px solid var(--line,#272c38);border-left:3px solid var(--foco,#3987e5);padding:8px 10px;margin:0 0 8px;background:var(--s2,#1a1e27);color:var(--txt,#eef0f4);font-size:12.5px;text-decoration:none}
.ga-a small{display:block;color:var(--dim,#717887);font-size:11px;margin-top:3px}.ga-e{color:var(--dim,#717887);font-size:12.5px;padding:6px 0}.ga-n{font-size:12px;color:var(--dim,#717887);margin-top:10px}`;
  const S = { D: null, drawn: false };

  function bars(rows, key) {
    const mx = Math.max(...rows.map(e => e[key] || 0), 1);
    return '<div class="ga-b">' + rows.map(e => `<div class="r ${e.propio ? 'me' : ''}"><span>${esc(e.nombre)}</span><i style="width:${(100 * (e[key] || 0) / mx).toFixed(1)}%"></i><b>${ars(e[key])}</b></div>`).join('') + '</div>';
  }

  function draw() {
    const D = S.D, sec = $('#t-gads'), E = D.espacios || [];
    const me = E.find(e => e.propio) || E[0];
    const rows = [...E].sort((a, b) => (b.total_ars || 0) - (a.total_ars || 0));
    const m = (me.meses || []).slice(-24), mx = Math.max(...m.map(x => x[1]), 1);
    const fig = e => (e.figuras || []).length ? esc(e.figuras.join(', ')) : '—';
    sec.innerHTML = `<div class="ga"><div class="ga-g">
      <div class="ga-card ga-c12"><h3>Pauta política de ${esc(me.nombre)} en Google<small>Search, YouTube y Display · ${esc(D.fuente || '')} · datos de Google al ${esc(sem((D.google_actualizado || '').slice(0, 10)))}</small></h3>
        <div class="ga-k"><div><b>${ars(me.ars_90d)}</b><span>gasto en los últimos 90 días</span></div><div><b>${ars(me.ars_2026)}</b><span>gasto en 2026</span></div>
        <div><b>${ars(me.ars_2025)}</b><span>gasto en 2025 (año electoral)</span></div><div><b>${(me.creatividades || 0).toLocaleString('es-AR')}</b><span>avisos distintos desde que se registró</span></div></div>
        <p class="ga-n">${esc(D.nota || '')} Última semana con gasto: ${esc(sem(me.ultima_semana))}.</p></div>
      <div class="ga-card ga-c12"><h3>Gasto por mes<small>${esc(me.nombre)} · pesos</small></h3>
        <div class="ga-m">${m.map(x => `<i ${x[1] ? '' : 'data-z'} style="height:${Math.max(1, 100 * x[1] / mx).toFixed(1)}%" title="${mes(x[0])}: ${ars(x[1])}"></i>`).join('')}</div>
        <div class="ga-ml">${m.map((x, i) => `<span>${i % 3 === 0 ? mes(x[0]) : ''}</span>`).join('')}</div></div>
      <div class="ga-card ga-c12"><h3>Frente a la competencia<small>quién pauta en Google y cuánto</small></h3><div class="ga-w">
        <table class="ga-t"><thead><tr><th>Espacio</th><th>Figuras</th><th class="n">Últimos 90 días</th><th class="n">2026</th><th class="n">2025</th><th class="n">Total histórico</th><th class="n">Última semana</th></tr></thead><tbody>
        ${rows.map(e => `<tr class="${e.propio ? 'me' : ''}"><td>${esc(e.nombre)}</td><td>${fig(e)}</td><td class="n">${ars(e.ars_90d)}</td><td class="n">${ars(e.ars_2026)}</td><td class="n">${ars(e.ars_2025)}</td><td class="n">${ars(e.total_ars)}</td><td class="n">${esc(sem(e.ultima_semana))}</td></tr>`).join('')}
        </tbody></table></div><p class="ga-n">Google informa el gasto en tramos: las cifras son aproximadas. En Argentina solo se registran partidos y alianzas verificadas, por eso se agrupa por espacio y no por persona.</p></div>
      <div class="ga-card ga-c6"><h3>Gasto en 2025<small>año electoral</small></h3>${bars(rows, 'ars_2025')}</div>
      <div class="ga-card ga-c6"><h3>Gasto en 2026</h3>${rows.some(e => e.ars_2026) ? bars(rows, 'ars_2026') : '<div class="ga-e">Ningún espacio pautó en 2026: Google solo habilita avisos políticos verificados en período de campaña.</div>'}</div>
      <div class="ga-card ga-c6"><h3>Ver los avisos<small>Centro de Transparencia de Anuncios de Google</small></h3>
        ${(me.anunciantes || []).slice(0, 6).map(a => `<a class="ga-a" href="${esc(a.link)}" target="_blank" rel="noopener">${esc(a.nombre)}<small>${(a.creatividades || 0).toLocaleString('es-AR')} avisos · ${ars(a.total_ars)} en total · ver avisos</small></a>`).join('') || '<div class="ga-e">Sin anunciantes verificados.</div>'}</div>
      <div class="ga-card ga-c6"><h3>Quién más pauta política en Google<small>Argentina · últimos 12 meses</small></h3>
        <div class="ga-w"><table class="ga-t"><tbody>${(D.top_argentina_12m || []).map((t, i) => `<tr><td>${i + 1}</td><td><a href="${esc(t.link)}" target="_blank" rel="noopener">${esc(t.nombre)}</a></td><td class="n">${ars(t.ars_12m)}</td></tr>`).join('')}</tbody></table></div>
        <p class="ga-n">Incluye medios y productoras que contratan avisos políticos para terceros.</p></div>
    </div></div>`;
    S.drawn = true;
  }

  function init(cfg) {
    fetch(cfg.data, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => {
      if (!d || !(d.espacios || []).length) return;
      S.D = d;
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      const nav = $('#tabs'), main = $('main'); if (!nav || !main) return;
      const btn = document.createElement('button'); btn.dataset.t = 'gads'; btn.textContent = cfg.etiqueta || 'Pauta en Google';
      const before = ['instagram', 'metodo'].map(t => $(`#tabs button[data-t="${t}"]`)).find(Boolean);
      nav.insertBefore(btn, before || null);
      const sec = document.createElement('section'); sec.className = 'tab'; sec.id = 't-gads'; main.appendChild(sec);
      const open = () => { $$('#tabs button').forEach(x => x.classList.toggle('on', x === btn)); $$('.tab').forEach(t => t.classList.toggle('on', t === sec)); if (!S.drawn) draw(); try { history.replaceState(null, '', location.search + '#gads') } catch (e) { } };
      btn.addEventListener('click', open);
      if (location.hash === '#gads') open();
    }).catch(e => console.warn('gads', e));
  }
  window.GAds = { init, _S: S };
})();
