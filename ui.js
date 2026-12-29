// Everything around the game: panels, chart, HUD.
{
  const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const panel = $('panel'), chart = $('chart');
  // Once this folder sits on shyamukorwa.in, media/ resolves locally.
  const own = /(^|\.)shyamukorwa\.in$/.test(location.hostname), src = u => u.startsWith('media/') && !own ? SITE + u : u;
  const KIND = { visual: 'Visual design', textile: 'Textile and research', ux: 'UI/UX design' };
  const chips = a => `<ul class="chips">${a.map(s => `<li${Game.found.has(s) ? ' class="got"' : ''}>${esc(s)}</li>`).join('')}</ul>`;
  const ext = (h, t) => `<a href="${esc(h)}" target="_blank" rel="noopener">${esc(t)}</a>`;

  function project(p) {
    const strip = p.gallery.length && /case-study\/0/.test(p.gallery[0][0]);
    const facts = p.meta ? p.meta.split('|').map(m => m.split('=')) : [['Type', p.role], ['Client', p.where]].filter(f => f[1]);
    const remote = p.gallery.filter(g => g[0].startsWith('media/')).length + (p.video ? 1 : 0);
    return `<p class="kind">${KIND[p.cat]}</p>
      <figure class="cover"><img src="img/${p.id}.jpg" alt="${esc(p.title)}" loading="lazy"></figure>
      ${(p.desc || '').split('\n\n').filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}
      ${facts.length ? `<dl>${facts.map(f => `<div><dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl>` : ''}
      <h3>What I did</h3>${chips(p.skills)}
      ${p.link ? `<p>${ext(p.link, (p.linklabel || 'Visit the live website').replace(/ ?↗/, ''))}</p>` : ''}${p.youtube ? `<p>${ext(p.youtube, 'Watch the video I edited')}</p>` : ''}
      ${p.gallery.length || p.video ? `<div class="gallery${strip ? ' strip' : ''}">${p.gallery.map(g => `<img src="${esc(src(g[0]))}" alt="${esc(g[1])}" loading="lazy">`).join('')}${p.video ? `<video src="${esc(src(p.video))}" controls muted loop playsinline preload="metadata" aria-label="SAMUL storefront walkthrough"></video>` : ''}</div>` : ''}
      ${remote ? `<p class="more" hidden>The full case study is on ${ext(SITE + '#work', 'shyamukorwa.in')}.</p>` : ''}`;
  }
  const BODY = {
    about: () => `<div class="who"><img src="img/mascot.png" alt="Felt mascot of Shyamu Korwa with curly hair, round glasses and a rust jacket"><div>${ABOUT.map(t => `<p>${t}</p>`).join('')}</div></div>
      <dl><div><dt>Years of design study</dt><dd>4</dd></div><div><dt>Internships and projects</dt><dd>7+</dd></div><div><dt>Countries</dt><dd>India and France</dd></div></dl>`,
    experience: () => `<ol class="line">${JOBS.map(j => `<li><h3>${esc(j[0])}</h3><p class="when">${esc(j[1])}<br>${esc(j[2])}</p><p>${esc(j[3])}</p></li>`).join('')}</ol><h3>Also interned at</h3><dl>${EARLIER.map(e => `<div><dt>${esc(e[1])}</dt><dd>${esc(e[0])}</dd></div>`).join('')}</dl>`,
    education: () => `<ol class="line">${SCHOOLS.map(j => `<li><h3>${j[4] ? ext(j[4], j[0]) : esc(j[0])}</h3><p class="when">${esc(j[1])}<br>${esc(j[2])}</p><p>${esc(j[3])}</p></li>`).join('')}</ol>`,
    skills: () => { const n = Object.values(SKILLS).flat().length; return `<p>Here is the full set. Each one is also a star out in the water, and you have picked up ${Game.found.size} of ${n} so far.</p>${Object.entries(SKILLS).map(([k, v]) => `<h3>${k}</h3>${chips(v)}`).join('')}`; },
    contact: () => `<p class="run">You surfed ${Math.round(Game.P.best / Game.PPM)} m, visited ${Game.visited.size} of ${STOPS.length} stops and landed ${Game.P.tricks} ${Game.P.tricks == 1 ? 'trick' : 'tricks'}.</p>
      <p>If you have a project, an internship or just an idea you want to talk through, write to me and I’ll get back to you soon.</p>
      <p class="mail"><a href="mailto:Korwashyamu@gmail.com">Korwashyamu@gmail.com</a></p>
      <p class="go"><button class="btn" type="button" data-copy="Korwashyamu@gmail.com">Copy email address</button><a class="btn plain" href="${CV}" target="_blank" rel="noopener">Open my CV (PDF)</a></p>
      <dl><div><dt>Student email</dt><dd><a href="mailto:shyamu_k@nid.edu">shyamu_k@nid.edu</a></dd></div><div><dt>Phone</dt><dd><a href="tel:+919289132703">+91 92891 32703</a></dd></div><div><dt>Based in</dt><dd>Ahmedabad, India</dd></div><div><dt>LinkedIn</dt><dd>${ext('https://www.linkedin.com/in/shyamu-korwa-8a854121a/', 'Shyamu Korwa')}</dd></div></dl>
      <p>Open to internships, freelance work and collaborations.</p><p><button class="btn plain" type="button" data-again>Surf it again</button></p>`
  };
  const pics = {}; const pic = id => pics[id] ||= ART['L_' + id].toDataURL();
  const title = s => { const p = PROJECTS.find(p => p.id == s.id); return p ? p.title : s.name; };
  const block = s => { const p = PROJECTS.find(p => p.id == s.id); return `<header class="band" style="--band:${s.band}"><h2 id="p-title">${esc(title(s))}</h2><img class="px" src="${pic(s.id)}" alt=""></header><div class="copy">${p ? project(p) : BODY[s.id]()}</div>`; };
  function wire(root) {
    root.querySelectorAll('.gallery img,.gallery video').forEach(m => m.addEventListener('error', () => { const g = m.parentElement, more = g.parentElement.querySelector('.more'); m.remove(); if (more) more.hidden = false; if (!g.children.length) g.remove(); }));
  }

  /* panels */
  let quiet = false;
  function show(s) {
    $('p-body').innerHTML = block(s); wire($('p-body')); if (!panel.open) panel.showModal(); $('p-body').scrollTop = 0; $('p-body').focus({ preventScroll: true });
    const n = STOPS[STOPS.indexOf(s) + Game.P.dir]; $('p-next').hidden = !n; if (n) $('p-next').textContent = 'Next: ' + n.name; // next in the direction of travel
    $('p-close').textContent = s == Game.END ? 'Back to the beach' : 'Keep surfing';
    document.body.classList.remove('is-start'); history.replaceState(null, '', '#' + s.id); hud();
  }
  Game.on.open = show;
  panel.addEventListener('close', () => { if (quiet) { quiet = false; return; } Game.leave(); history.replaceState(null, '', location.pathname + location.search); hud(); });
  $('p-close').onclick = () => panel.close(); panel.addEventListener('click', e => { if (e.target == panel) panel.close(); });
  const sail = (s, dir) => { if (panel.open) { quiet = true; panel.close(); } if (chart.open) chart.close(); Game.paused = false; document.body.classList.remove('is-start'); Game.sail(s, dir); };
  $('p-next').onclick = () => { const d = Game.P.dir, s = STOPS[STOPS.indexOf(Game.focus) + d]; if (s) sail(s, d); };
  document.addEventListener('click', async e => {
    const c = e.target.closest('[data-copy]'); if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = 'Copied'; } catch { c.textContent = 'Select the address above to copy it'; } }
    if (e.target.closest('[data-again]')) again();
  });
  function again(fresh) { if (panel.open) { quiet = true; panel.close(); } if (chart.open) chart.close(); Game.paused = false; history.replaceState(null, '', location.pathname + location.search); Game.again(fresh); }
  // R starts the whole run over (Cmd+R and Ctrl+R still reload the page)
  addEventListener('keydown', e => { if (/^r$/i.test(e.key) && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !document.body.classList.contains('is-start')) again(true); });

  /* chart */
  $('b-chart').onclick = () => { $('c-list').innerHTML = STOPS.map((s, i) => `<li><button type="button" data-i="${i}"><img class="px" src="${pic(s.id)}" alt=""><span>${esc(s.name)}</span>${Game.visited.has(s.id) ? '<em>Visited</em>' : ''}</button></li>`).join(''); chart.showModal(); Game.paused = true; };
  chart.addEventListener('close', () => Game.paused = false);
  $('c-list').onclick = e => { const b = e.target.closest('button'); if (b) sail(STOPS[b.dataset.i]); };
  $('c-close').onclick = () => chart.close(); chart.addEventListener('click', e => { if (e.target == chart) chart.close(); });

  /* HUD */
  const icons = {}; const icon = n => icons[n] ||= ART[n].toDataURL();
  function hud() {
    const P = Game.P, row = (n, a, b) => [0, 1, 2].map(i => `<img class="px" alt="" src="${icon(i < n ? a : b)}">`).join('');
    $('hp').innerHTML = row(P.hp, 'heart', 'heart0'); $('hp').setAttribute('aria-label', P.hp + ' of 3 hearts'); $('en').innerHTML = row(P.en, 'bolt', 'bolt0'); $('en').setAttribute('aria-label', P.en + ' of 3 boosts');
    $('seen').textContent = Game.visited.size + '/' + STOPS.length;
  }
  let shown = -1; Game.on.hud = hud; Game.on.tick = P => { const m = Math.max(0, Math.round(P.y / Game.PPM)); if (m != shown) $('dist').textContent = (shown = m) + ' m'; };
  $('b-sound').onclick = e => { const v = Sound.toggle(); e.target.textContent = v ? 'Sound on' : 'Sound off'; e.target.setAttribute('aria-pressed', v); };
  $('b-boost').onclick = Game.boost; $('b-turn').onclick = Game.flip;
  $('b-go').onclick = () => { document.body.classList.remove('is-start'); Game.start(); $('b-go').blur(); };

  /* boards */
  const KEY = 'surf-portfolio'; let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ board: Game.P.board })); } catch { } };

  const boot = () => {
    buildArt(); Game.build(); Game.P.board = BOARDS[mem.board] ? mem.board : 0;
    document.querySelector('#boards div').innerHTML = BOARDS.map((b, i) => { const s = new Px(20, 62); board(s, 10, 30, 180, i, 28, 7.6, 1); s.outline(); return `<label><input type="radio" name="board" value="${i}"${i == Game.P.board ? ' checked' : ''}><img class="px" alt="" src="${s.c.toDataURL()}"><span>${b.name}</span></label>`; }).join('');
    $('boards').onchange = e => { Game.P.board = +e.target.value; save(); };
    hud(); Game.run();
    const s = STOPS.find(s => '#' + s.id == location.hash); if (s) { document.body.classList.remove('is-start'); Game.sail(s); }
    document.body.classList.add('ready');
  };
  addEventListener('hashchange', () => { const s = STOPS.find(s => '#' + s.id == location.hash); if (s && Game.focus != s) sail(s); });
  Promise.race([document.fonts.load('40px "Jersey 15"', 'SHYAMU'), new Promise(r => setTimeout(r, 2500))]).then(boot, boot);
}
