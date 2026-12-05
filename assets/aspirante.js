/* Módulo "aspirante" del formato único (Boca: Walter Klix como posible vice).
   Uso: <script src="../assets/aspirante.js"></script><script>Aspirante.init({data:'aspirante.json'})</script>
   aspirante.json = bloque "aspirante" de boca/data/boca.json (lo copia publicar_sitio.py).
   Agrega la pestaña después de "Hacia 2027". */
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = n => n == null ? '–' : Number(n).toLocaleString('es-AR');
  const sgn = v => v == null ? '–' : (v > 0 ? '+' : '') + v;
  const ini = n => n.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 3).join('').toUpperCase();
  const foco = () => (getComputedStyle(document.documentElement).getPropertyValue('--foco') || '#f2b705').trim();
  const PAL = ['#3987e5', '#199e70', '#c98500', '#d55181', '#9085e9', '#5fb3c9', '#e66767'];
  const IN = { quiere: ['Quiere', '#3987e5'], espera: ['Espera', '#f2b705'], critica: ['Critica', '#e66767'], apoya: ['Apoya', '#199e70'] };
  const base = x => Object.assign({ paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', font: { color: '#a6adbb', family: 'Inter,system-ui,sans-serif', size: 12 },
    margin: { l: 36, r: 10, t: 10, b: 50 }, hoverlabel: { bgcolor: '#0b0d12', bordercolor: '#272c38', font: { color: '#eef0f4' } }, xaxis: { gridcolor: '#1f2430' }, yaxis: { gridcolor: '#1f2430' }, legend: { orientation: 'h', y: -.18 } }, x || {});
  const bal = v => v == null ? '<span style="color:var(--dim)">–</span>' : `<span class="bal ${v > 0 ? 'p' : v < 0 ? 'n' : ''}">${sgn(v)}</span>`;
  const heads = H => (H || []).length ? H.map(h => `<a class="it ${esc(h.tono || '')}" href="${esc(h.u)}" target="_blank" rel="noopener">${esc(h.t)}<div class="m">${esc(h.o)} · ${esc(h.d)}</div></a>`).join('') : '<div class="empty">Sin titulares todavía.</div>';
  let A = null, drawn = false;

  function draw() {
    const ro = A.rank_oposicion || {};
    $('#a-name').textContent = A.name; $('#a-av').textContent = ini(A.name); $('#a-av').dataset.foto = A.name;
    $('#a-cargo').textContent = 'Se lo mide como posible ' + A.rol;
    $('#a-lect').innerHTML = (A.lectura || []).map(t => `<li>${esc(t)}</li>`).join('');
    $('#a-kpis').innerHTML = [
      ['Menciones', fmt(A.n), `${A.dias} días · ${fmt(A.n_news)} notas · ${fmt(A.n_comments)} comentarios`],
      ['Asociado a candidatura', A.rol_pct == null ? '–' : String(A.rol_pct).replace('.', ',') + '%', `${fmt(A.rol_n)} textos hablan de fórmula, lista o vice`],
      ['Balance apoyo − crítica', sgn(A.balance), 'en comentarios que lo nombran'],
      ['Balance como candidato', sgn(A.balance_rol), `${fmt(A.rol_comments)} comentarios sobre su candidatura`],
      ['Puesto en la oposición', ro.pos ? ro.pos + 'º de ' + ro.de : '–', 'por volumen de menciones'],
      ['En la charla electoral', fmt(A.elecciones_n), A.rank_elecciones ? `textos · ${A.rank_elecciones}º opositor más nombrado` : 'textos sobre elecciones del club'],
    ].map(k => `<div class="kpi"><div class="l">${k[0]}</div><div class="v">${k[1]}</div><div class="d">${k[2]}</div></div>`).join('');
    Plotly.newPlot('a-weekly', [{ x: A.semanas, y: A.weekly, name: 'Todas las menciones', type: 'bar', marker: { color: '#3987e5' } },
      { x: A.semanas, y: A.rol_weekly, name: 'Vinculadas a candidatura / vice', type: 'scatter', mode: 'lines+markers', line: { color: foco(), width: 2.4 } }],
      base({ hovermode: 'x unified' }), { displayModeBar: false, responsive: true });
    const E = A.encuadres || [];
    $('#a-enc').innerHTML = E.length ? E.map((e, i) => `<div class="r"><span>${esc(e.n)}</span><i style="width:${Math.max(3, e.pct)}%;background:${PAL[i % PAL.length]}"></i><b>${String(e.pct).replace('.', ',')}%</b></div>`).join('') : '<div class="empty">Sin textos todavía.</div>';
    const O = A.oposicion || [];
    $('#a-opo').innerHTML = O.length ? '<thead><tr><th>Figura</th><th class="n">Menciones</th><th class="n">Part.</th><th class="n">Elecciones</th><th class="n">% neg.</th><th class="n">Balance</th></tr></thead><tbody>' +
      O.map(o => `<tr class="${o.name === A.name ? 'sel' : ''}"><td style="color:var(--txt)">${o.name === A.name ? '<b>' + esc(o.name) + '</b>' : esc(o.name)}</td><td class="n">${fmt(o.n)}</td><td class="n">${o.share ?? '–'}%</td><td class="n">${fmt(o.elecciones)}</td><td class="n">${o.neg ?? '–'}</td><td class="n">${bal(o.balance)}</td></tr>`).join('') + '</tbody>' : '<tr><td class="empty">Sin datos todavía.</td></tr>';
    const co = A.co_rol || [], mx = Math.max(1, ...co.map(c => c.n));
    $('#a-co').innerHTML = co.length ? co.map(c => `<div class="r"><span>${esc(c.a)}</span><i style="width:${c.n / mx * 100}%;background:#8aa1c1"></i><b>${fmt(c.n)}</b></div>`).join('') : '<div class="empty" style="padding:6px 0">Sin datos todavía.</div>';
    const I = A.int_rol;
    $('#a-int').innerHTML = I ? Object.keys(IN).map(k => `<div class="r"><span>${IN[k][0]}</span><i style="width:${Math.max(2, I[k])}%;background:${IN[k][1]}"></i><b>${I[k]}%</b></div>`).join('') : '<div class="empty" style="padding:6px 0">Todavía hay menos de 5 comentarios sobre su candidatura.</div>';
    const fr = (A.frases_critica || []).slice(0, 8).map(f => ['critica', f]).concat((A.frases_apoya || []).slice(0, 8).map(f => ['apoya', f]));
    $('#a-fr').innerHTML = fr.length ? fr.map(([k, [g, n]]) => `<span class="tag2" style="border-color:${IN[k][1]}">${esc(g)} · ${n}</span>`).join('') : '<div class="empty" style="padding:6px 0">Todavía no hay frases repetidas.</div>';
    $('#a-heads').innerHTML = heads((A.titulares_rol || []).length ? A.titulares_rol.concat((A.titulares || []).filter(t => !A.titulares_rol.some(x => x.u === t.u))) : A.titulares);
  }

  function init(cfg) {
    fetch(cfg.data, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => {
      if (!d || !d.name) return; A = d;
      const nav = $('#tabs'), main = $('main'), ref = $('#tabs button[data-t="elecciones"]');
      const btn = document.createElement('button'); btn.dataset.t = 'aspirante';
      btn.textContent = d.name.split(' ').pop() + ' · ' + (d.rol === 'vicepresidente' ? 'vice' : d.rol);
      nav.insertBefore(btn, ref ? ref.nextSibling : null);
      const sec = document.createElement('section'); sec.className = 'tab'; sec.id = 't-aspirante';
      sec.innerHTML = `<div class="hero"><div class="av" id="a-av" style="background:#3987e5;color:#fff"></div><div><h1 id="a-name"></h1><div class="k" id="a-cargo"></div><ul class="find" id="a-lect"></ul></div></div>
        <div class="kpis" id="a-kpis"></div><div class="g">
        <div class="card c8"><h3>Menciones por semana <span class="tag">total y vinculadas a candidatura</span></h3><div id="a-weekly" style="height:300px"></div></div>
        <div class="card c4"><h3>Con qué se lo asocia</h3><div class="bars" id="a-enc"></div></div>
        <div class="card c6"><h3>Frente al resto de la oposición</h3><div style="overflow-x:auto"><table id="a-opo"></table></div></div>
        <div class="card c6"><h3>Cuando se habla de él como candidato</h3><div class="sect" style="margin-top:0">Con quién aparece</div><div class="bars" id="a-co"></div>
          <div class="sect">Qué hace la gente</div><div class="bars" id="a-int"></div><div class="sect">Frases que se repiten</div><div id="a-fr"></div></div>
        <div class="card c12"><h3>Titulares que lo nombran</h3><div class="hl" id="a-heads" style="max-height:380px"></div></div></div>`;
      main.appendChild(sec);
      btn.addEventListener('click', () => {
        $$('#tabs button').forEach(x => x.classList.toggle('on', x === btn)); $$('.tab').forEach(t => t.classList.toggle('on', t === sec));
        if (!drawn) { drawn = true; draw() } setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
        document.dispatchEvent(new CustomEvent('tablero:tab', { detail: 'aspirante' }));
      });
      window.Aspirante.A = d;
      document.dispatchEvent(new CustomEvent('tablero:modulo', { detail: 'aspirante' }));
    }).catch(e => console.warn('aspirante', e));
  }
  window.Aspirante = { init, A: null };
})();
