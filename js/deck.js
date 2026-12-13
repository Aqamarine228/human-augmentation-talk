/* Deck 2 · runtime: one WebGL renderer, one 3D model per slide (built lazily from DECK.models, cached),
 * camera per slide, transitions, leader-line tags, "where are we" map, navigation, notes, presenter window, overview.
 * Classic script. Needs three.js, fat lines, kit.js, kit-tissue.js, models/*.js, scenes.js, content.js.
 * Debug: ?still=1 (finished state, no motion), ?still=1&p=0.5#/N (incoming transition of slide N frozen at 50 %),
 * ?debug=1 (on-screen error log + stats), ?presenter=1 (presenter view, opened with S), ?overview=1, ?notes=1.
 * Step reveal (scene key `steps`): ?still=1 shows the final state (all steps), ?still=1&step=K step K (0 = calm, no tags).
 */
(function () {
  'use strict';
  var Q = location.search;
  var DEBUG = /[?&]debug=1/.test(Q), PRESENTER = /[?&]presenter=1/.test(Q);
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STILL = reduced || /[?&]still=1/.test(Q);
  var fpm = /[?&]p=([0-9.]+)/.exec(Q), FORCEP = fpm ? Math.min(1, Math.max(0, parseFloat(fpm[1]))) : null;
  var W = 1920, H = 1080;
  var logBox = document.getElementById('debug-log');
  function logError(msg) {
    if (window.console) console.error(msg);
    if (logBox && DEBUG) { logBox.hidden = false; logBox.textContent += String(msg) + '\n'; }
  }
  window.addEventListener('error', function (e) { logError('Error: ' + e.message + ' (' + (e.filename || '').split('/').pop() + ':' + e.lineno + ')'); });
  if (STILL) document.documentElement.classList.add('still');

  var DECK = window.DECK, CONTENT = window.DECK_CONTENT || [];
  var SLIDES = CONTENT.filter(function (s) { return !s.backup; }).concat(CONTENT.filter(function (s) { return s.backup; }));
  var TALK_END = 0;
  SLIDES.forEach(function (s, i) { if (!s.backup && /^Thank you/.test(s.title)) TALK_END = i + 1; });
  if (!TALK_END) TALK_END = SLIDES.filter(function (s) { return !s.backup; }).length;
  var ACT_COL = { scene: '#04316A', open: '#04316A', muscle: '#A32E42', vein: '#2B4C9F', cortex: '#69478E', beyond: '#17705F' };
  function slideCol(s) {   // act colour of the bar; a slide about all five places is FAU blue whatever its act (slides 2, 24)
    return s.place && s.place.kind === 'all' ? '#04316A' : (ACT_COL[s.act] || '#04316A');
  }
  function sceneOf(s) { return (DECK.SCENES && DECK.SCENES[s.n]) || { model: null }; }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function escNb(t) {   // slide text: line breaks that read badly from the back of the room are not allowed
    t = String(t)
      .replace(/(\d) (to|or|and|-|–) (?=\d)/g, '$1\u00a0$2\u00a0')                          // ranges: "3 to 7 years" stays on one line
      .replace(/(\d) (?=[A-Za-z%])/g, '$1\u00a0')                                            // a number keeps the word after it: "1 mm", "85 %", "56 words"
      .replace(/\b([A-Za-z]{1,3}|[Pp]aper) (?=\d)/g, '$1\u00a0')                            // short word and number: "of 108", "in 15", "paper 1"
      .replace(/\b([Uu]p) to\u00a0(?=\d)/g, '$1\u00a0to\u00a0')                               // "up to 3,072"
      .replace(/(^|[\s(])([A-Za-z]) (?=\S)/g, '$1$2\u00a0');                                 // a one-letter word never ends a line: "A healthy"
    return esc(t).replace(/\b([A-Za-z]{1,2}-[A-Za-z]+|\d+-[A-Za-z]+)\b/g, '<span class="nb">$1</span>');   // "E-mail", "100-needle" never break at the hyphen
  }
  function subNb(t) {   // subtitle "Authors, Journal, year (place)": the year and "(place)" stay with the journal (the whole name when
    // short, "Nature Medicine, 2026 (UC Davis)", else its last word), never a lone "(UC Davis)" or year on a line
    return escNb(String(t).replace(/(^|, )([^,]+), (\d{4})( \([^)]*\))?\s*$/, function (m, pre, jn, y, p) {
      var tail = ', ' + y + (p || ''), nb = function (x) { return x.replace(/ /g, '\u00a0'); };
      if ((jn + tail).length <= 34) return pre + nb(jn + tail);
      var k = jn.lastIndexOf(' ');
      return pre + jn.slice(0, k + 1) + nb(jn.slice(k + 1) + tail);
    }));
  }
  function quietNb(t) {   // seminar line: short comma parts ("FAU Erlangen-Nürnberg", "winter term 2026/27") never break inside
    var parts = String(t).split(', ').map(function (p) { return p.length <= 26 ? p.replace(/ /g, '\u00a0') : p; });
    return escNb(parts.join(', ')).replace(/([A-Za-z\u00c0-\u017f]+-[A-Za-z\u00c0-\u017f]+)/g, '<span class="nb">$1</span>');
  }
  function splitQuiet(s) {   // a seminar line (in the subtitle after a full stop, or as a bullet starting with "Seminar") is shown apart, small
    var sub = s.sub || '', pts = (s.points || []).slice(), quiet = '', m = /^(.*?[.!?])\s+(Seminar\b.*)$/.exec(sub);
    if (m) { sub = m[1].replace(/\.$/, ''); quiet = m[2]; }
    else if (/^Seminar\b/.test(sub)) { quiet = sub; sub = ''; }
    pts = pts.filter(function (p) { if (!/^Seminar\b/.test(p)) return true; if (!quiet) quiet = p; return false; });
    return { sub: sub, points: pts, quiet: quiet };
  }
  function clamp01(x) { return Math.min(1, Math.max(0, x)); }
  function ease(t) { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }   // weighty in-out cubic
  function seg(p, a, b) { return clamp01((p - a) / (b - a)); }
  function idxFromHash() {
    var m = /#\/(\d+)/.exec(location.hash); if (!m) return 0;
    var n = +m[1];
    for (var i = 0; i < SLIDES.length; i++) if (SLIDES[i].n === n) return i;
    return Math.min(SLIDES.length - 1, Math.max(0, n - 1));
  }
  function counterText(i) { return i < TALK_END ? (i + 1) + ' / ' + TALK_END : ''; }

  /* ---------- "where are we": which of the five places, as plain text ----------
   * A short label beside the act bar above the title ("in a muscle", "all five places"); no drawing. Its colour is the
   * place's colour (the last place named; neutral blue for all five). Nothing on slides without a place (title,
   * thank-you, references, the slides after the map). Also shown in the presenter view's "now" card. */
  var PLACE_COLS = ['#04316A', '#A32E42', '#2B4C9F', '#2B4C9F', '#69478E'];
  function placeOf(s, sc) {
    var pl = s.place || { kind: 'none' };
    if (pl.kind === 'none' || (sc && sc.noMap) || /^Thank you/.test(s.title || '')) return null;
    var lit = pl.places || [], all = pl.kind === 'all';
    return { text: all ? 'all five places' : (pl.label || ''), col: all || !lit.length ? '#04316A' : PLACE_COLS[lit[lit.length - 1]] };
  }
  function placeMarkup(s, sc, cls) {
    var p = placeOf(s, sc);
    return p && p.text ? '<span class="' + cls + '" style="color:' + p.col + '">' + esc(p.text) + '</span>' : '';
  }

  /* ---------- link between the main deck and the presenter view ----------
   * One message format over every transport that exists, so the S popup and a presenter tab opened by URL
   * (index.html?presenter=1) behave the same: BroadcastChannel 'deck2-presenter' (same origin; in Chrome also between
   * file:// pages), localStorage 'storage' events (fallback where a browser gives pages no shared channel) and
   * window.postMessage to a known peer window (popup <-> opener). A message can arrive by several of them: each carries
   * an id and is applied once. Messages: main -> presenter {t:'state', i, step, steps}; presenter -> main {t:'hello'}
   * (every 2 s; answered with a state), {t:'nav', to:'next'|'prev'|index}. */
  var LINK_NAME = 'deck2-presenter';
  function makeLink(role) {
    var me = role + '-' + Math.random().toString(36).slice(2, 10), seq = 0, seen = [], bc = null, ls = false;
    var L = { channel: null, role: role, on: null, peers: function () { return []; }, via: {}, bc: false, ls: false, lastSource: null };
    try { if (window.BroadcastChannel) { bc = new BroadcastChannel(LINK_NAME); bc.onmessage = function (e) { L.recv(e.data, 'channel'); }; L.bc = true; L.channel = bc; } } catch (e) { bc = null; }
    try { localStorage.setItem(LINK_NAME + '-probe', '1'); localStorage.removeItem(LINK_NAME + '-probe'); ls = L.ls = true; } catch (e) { ls = false; }
    function onStorage(e) { if (e.key !== LINK_NAME || !e.newValue) return; var m = null; try { m = JSON.parse(e.newValue); } catch (x) { return; } L.recv(m, 'storage'); }
    function onMessage(e) { var d = e.data; if (!d || d.deck2 !== 1) return; if (e.source && e.source !== window) L.lastSource = e.source; L.recv(d, 'window'); }
    window.addEventListener('storage', onStorage);
    window.addEventListener('message', onMessage);
    L.recv = function (m, via) {
      if (!m || m.deck2 !== 1 || m.role === role || m.from === me) return false;
      L.via[via] = (L.via[via] || 0) + 1;
      if (seen.indexOf(m.id) >= 0) return false;   // same message by a second transport
      seen.push(m.id); if (seen.length > 100) seen.shift();
      if (L.on) L.on(m, via);
      return true;
    };
    L.post = function (m) {
      m.deck2 = 1; m.role = role; m.from = me; m.id = me + ':' + (++seq);
      if (bc) try { bc.postMessage(m); } catch (e) { /* ignore */ }
      if (ls) try { localStorage.setItem(LINK_NAME, JSON.stringify(m)); } catch (e) { /* ignore */ }
      L.peers().forEach(function (w) { if (w && w !== window && !w.closed) try { w.postMessage(m, '*'); } catch (e) { /* ignore */ } });
      return m;
    };
    L.close = function () { if (bc) try { bc.close(); } catch (e) { /* ignore */ } window.removeEventListener('storage', onStorage); window.removeEventListener('message', onMessage); L.on = null; };
    return L;
  }

  if (PRESENTER) { presenterView(); return; }

  /* ================= main deck ================= */
  var T = THREE, KIT = DECK.KIT;
  var stage = document.getElementById('stage'), canvas = document.getElementById('gl');
  var panelEl = document.getElementById('panel'), slotEl = document.getElementById('slot');
  var labelsEl = document.getElementById('labels'), counterEl = document.getElementById('counter');
  var notesEl = document.getElementById('notes'), overviewEl = document.getElementById('overview'), barEl = document.getElementById('progress');
  var SX = 0.21;                         // projection shift: model area centre at x = 960 + 0.21 * 1920 ≈ 1363 px
  var AREA = { x0: 830, x1: 1890, y0: 150, y1: 1000 };

  var renderer = null, bufW = 0, bufH = 0;
  try {
    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!renderer.getContext()) renderer = null;
  } catch (e) { renderer = null; logError('WebGL unavailable: ' + e.message); }
  if (renderer) {
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0xffffff, 0); renderer.autoClear = false;
    DECK.makeEnv(renderer);
  } else stage.classList.add('no-gl');

  /* ---------- model instances ---------- */
  var cache = {};
  function makeLights(sc) {
    var rig = { hemi: new T.HemisphereLight(0xffffff, 0x8e9bb6, 0.42), key: new T.DirectionalLight(0xfffaf2, 1.25), fill: new T.DirectionalLight(0xdfe8ff, 0.3), rim: new T.DirectionalLight(0xffffff, 0.75) };
    Object.keys(rig).forEach(function (k) { sc.add(rig[k]); if (rig[k].target) sc.add(rig[k].target); });
    return rig;
  }
  /* ink calls made while a model is built in idle time (getModel(id, true)) are queued and run later as separate idle
   * tasks (inst.inkQ), so one task stays short; any other use of the model runs what is left first (flushInk) */
  var inkQ = null, inkNow = KIT.ink;
  /* long geometry helpers that can pause (DSKIN skin() in nervous-system.js) work for BUILD_SLICE ms per idle build
   * attempt, then throw YIELD; their progress is kept in buildMemo[id] and the build is simply run again */
  var BUILD_SLICE = 14, YIELD = { yield: true }, buildMemo = {};
  /* the meshes (and their geometries) are taken at the time of the call, exactly as ink() would collect them, so meshes
   * added to the sub-assembly after the call are not inked later; only the ink objects' creation order moves to the end */
  KIT.ink = function (root, o) {
    if (!inkQ) return inkNow(root, o);
    var list = [];
    root.traverse(function (m) { if (m.isMesh && !m.userData.noInk && !m.userData.inkOf) list.push([m, m.geometry, m.children.length]); });
    inkQ.push({ list: list, o: o, k: 0, jobs: null });
    return root;
  };
  /* one queued ink call, mesh by mesh (ink treats each mesh on its own); a mesh's long parts (smooth normals for the
   * hull, crease edges) run first as resumable jobs (KIT.smoothNormalsJob / edgesJob), then ink() itself is quick */
  function inkStep(c, until) {
    var o = c.o || {}, hull = o.hull === undefined ? 2.2 : o.hull, deg = o.edges === undefined ? 32 : o.edges;
    while (c.k < c.list.length) {
      var m = c.list[c.k][0], g = c.list[c.k][1];
      if (!c.jobs) {
        if (!g.attributes.normal) g.computeVertexNormals();
        c.jobs = [];
        if (hull && !g.attributes.sNormal) c.jobs.push(KIT.smoothNormalsJob(g));
        if (deg && !m.isInstancedMesh) c.jobs.push(KIT.edgesJob(g, deg));
      }
      while (c.jobs.length) { if (!c.jobs[0].step(until)) return false; c.jobs.shift(); }
      var now = m.geometry, n0 = m.children.length; m.geometry = g;
      try { inkNow({ traverse: function (f) { f(m); } }, c.o); } finally { m.geometry = now; }
      if (n0 > c.list[c.k][2]) {   // put the ink children where an immediate ink() would have put them (before later children)
        var added = m.children.splice(n0, m.children.length - n0);
        Array.prototype.splice.apply(m.children, [Math.min(c.list[c.k][2], m.children.length), 0].concat(added));
      }
      c.k++; c.jobs = null;
      if (c.k < c.list.length && performance.now() > until) return false;
    }
    return true;
  }
  function runInk(c) { inkStep(c, Infinity); }
  function flushInk(inst, budget) {
    var q = inst.inkQ, until = budget ? performance.now() + budget : Infinity;
    while (q && q.length) { if (!inkStep(q[0], until)) break; q.shift(); if (performance.now() > until) break; }
    if (q && !q.length) inst.inkQ = null;
    return !inst.inkQ;
  }
  function getModel(id, idle) {
    if (!id || !renderer) return null;
    if (cache[id]) { cache[id].used = performance.now(); if (!idle && cache[id].inkQ) flushInk(cache[id]); return cache[id]; }
    var build = DECK.models[id]; if (!build) { logError('no model registered: ' + id); return null; }
    var t0 = performance.now(), def, sh = DECK.kitShared, nl = sh.lineMats.length, nh = sh.hullMats.length;
    inkQ = idle ? [] : null;
    if (idle) DECK.buildSlice = { until: t0 + BUILD_SLICE, seq: 0, memo: buildMemo[id] || (buildMemo[id] = {}), YIELD: YIELD };
    try { def = build(KIT); } catch (e) {
      inkQ = null; DECK.buildSlice = null;
      if (e === YIELD) { sh.lineMats.length = nl; sh.hullMats.length = nh; return YIELD; }   // resumable helper ran out of time: build again later
      delete buildMemo[id]; logError('model ' + id + ': ' + (e.stack || e)); return null;
    }
    var deferred = inkQ; inkQ = null; DECK.buildSlice = null; delete buildMemo[id];
    var scene = new T.Scene(), holder = new T.Group(), pivot = new T.Group();
    scene.add(holder); holder.add(pivot); pivot.add(def.group);
    def.group.updateMatrixWorld(true);
    var box = new T.Box3();
    def.group.traverse(function (o) { if (o.isMesh && !o.userData.inkOf && o.geometry && !o.userData.noBounds) { o.geometry.computeBoundingBox(); var b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); box.union(b); } });
    var c = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
    var R = def.radius || size.length() / 2;
    def.group.position.sub(c);
    var gnd = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: contactTex(), transparent: true, depthWrite: false, toneMapped: false }));
    gnd.rotation.x = -Math.PI / 2; gnd.renderOrder = -1; gnd.userData.noInk = true; gnd.userData.noBounds = true;
    gnd.position.y = box.min.y - c.y - R * 0.015; gnd.scale.set(Math.max(size.x, R * 0.3) * 1.25, Math.max(size.z, R * 0.3) * 1.25, 1); holder.add(gnd);
    var inst = { id: id, def: def, scene: scene, holder: holder, pivot: pivot, R: R, gnd: gnd, fits: {}, box: box.clone().translate(c.clone().negate()), lights: makeLights(scene), used: performance.now(),
      camera: new T.PerspectiveCamera(30, W / H, R * 0.05, R * 30) };
    scene.environment = DECK.kitShared.env;
    cache[id] = inst;
    if (deferred && deferred.length) inst.inkQ = deferred;
    if (DEBUG) { var tri = 0; scene.traverse(function (o) { if (o.isMesh && o.geometry) { var n = o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; tri += n * (o.isInstancedMesh ? o.count : 1); } }); if (window.console) console.info('[info] built ' + id + ' in ' + Math.round(performance.now() - t0) + ' ms, ~' + Math.round(tri / 1000) + 'k triangles' + (inst.inkQ ? ' before ink (built in idle time)' : '')); if (logBox) { logBox.hidden = false; logBox.textContent += '[info] built ' + id + '\n'; } }
    trimCache();
    return inst;
  }
  function disposeModel(inst) {
    var sh = DECK.kitShared;
    inst.scene.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      var ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      ms.forEach(function (m) {
        ['map', 'bumpMap'].forEach(function (k) { if (m[k] && m[k] !== KIT.tex.radial() && m[k] !== KIT.tex.shadow()) m[k].dispose(); });
        var i = sh.lineMats.indexOf(m); if (i >= 0) sh.lineMats.splice(i, 1);
        i = sh.hullMats.indexOf(m); if (i >= 0) sh.hullMats.splice(i, 1);
        m.dispose();
      });
    });
    delete cache[inst.id];
  }
  function trimCache() {
    var ids = Object.keys(cache); if (ids.length <= 4) return;
    var keep = {}; [cur - 1, cur, cur + 1].forEach(function (i) { var s = SLIDES[i]; if (s) keep[sceneOf(s).model] = 1; });
    ids.filter(function (k) { return !keep[k]; }).sort(function (a, b) { return cache[a].used - cache[b].used; }).slice(0, ids.length - 4).forEach(function (k) { disposeModel(cache[k]); });
  }

  /* soft contact shadow: gaussian-like falloff, faint (replaces the radial blob under each model) */
  var _ctex = null;
  function contactTex() {
    if (_ctex) return _ctex;
    var cv = document.createElement('canvas'); cv.width = cv.height = 256; var g = cv.getContext('2d'), d = g.createImageData(256, 256);
    for (var i = 0; i < 256 * 256; i++) { var x = (i % 256) / 128 - 1, y = Math.floor(i / 256) / 128 - 1, r2 = x * x + y * y;
      var a = Math.max(0, Math.exp(-r2 * 4.2) - Math.exp(-4.2)) / (1 - Math.exp(-4.2));
      d.data[i * 4] = 4; d.data[i * 4 + 1] = 30; d.data[i * 4 + 2] = 66; d.data[i * 4 + 3] = Math.round(255 * 0.2 * a); }
    g.putImageData(d, 0, 0); _ctex = new T.CanvasTexture(cv); return _ctex;
  }

  /* ---------- silhouette mask: the model rendered flat into a small target (no ink, no pulses, no shadow) ---------- */
  var MW = 480, MH = 270, maskRT = null, maskMat = null, maskBuf = new Uint8Array(MW * MH * 4);
  function renderMask(inst) {
    if (!maskRT) { maskRT = new T.WebGLRenderTarget(MW, MH); maskMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }); }
    var saved = [], def = inst.def, pulseGroups = Object.keys(def.pulses || {}).map(function (k) { return def.pulses[k].group; });
    inst.scene.traverse(function (o) {
      if (o === inst.scene || o.isLight) return;
      var hide = o.userData.inkOf || o.isSprite || o.isLine || o.isLineSegments || o.userData.noBounds || o === inst.gnd || pulseGroups.indexOf(o) >= 0 || (o.isMesh && o.material && o.material.isShaderMaterial);
      saved.push([o, o.visible, o.material]);
      if (hide) o.visible = false; else if (o.isMesh && o.visible) o.material = maskMat;
    });
    var cc = renderer.getClearColor(new T.Color()), ca = renderer.getClearAlpha();
    renderer.setRenderTarget(maskRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(inst.scene, inst.camera);
    renderer.readRenderTargetPixels(maskRT, 0, 0, MW, MH, maskBuf);
    renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
    saved.forEach(function (r) { r[0].visible = r[1]; if (r[0].isMesh) r[0].material = r[2]; });
    var occ = new Uint8Array(MW * MH), x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (var y = 0; y < MH; y++) for (var x = 0; x < MW; x++) {
      if (maskBuf[((MH - 1 - y) * MW + x) * 4 + 3] > 20) { occ[y * MW + x] = 1; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    var k = W / MW;
    return { occ: occ, box: x1 < 0 ? null : { x0: x0 * k, x1: (x1 + 1) * k, y0: y0 * k, y1: (y1 + 1) * k } };
  }
  /* bring the model to its rest pose for slide i (parts, assembled, no sway) so it can be measured */
  function restPose(inst, parts) {
    var def = inst.def;
    inst.holder.position.set(0, 0, 0); inst.holder.scale.setScalar(1); inst.pivot.rotation.y = 0;
    Object.keys(def.parts || {}).forEach(function (k) { def.parts[k].userData.fade = parts[k] !== undefined ? parts[k] : 1; });
    if (def.update) def.update(0, { still: true, slide: 0, assemble: 1 });
    if (def.assemble) def.assemble(1);
    applyFade(inst.holder, 1);
  }
  /* free stage rectangle for the model: right of the panel, below the top margin, minus bands kept for tags */
  var FIT = { x0: 850, x1: 1885, y0: 168, y1: 1012 }, FILL = 0.92, EDGE = { x0: 836, x1: 1900, y0: 160, y1: 1020 };
  function tagSize(t, k) {
    var els = labelsEl.querySelectorAll('.tag'), el = els[k];
    if (el && el.offsetWidth) return { w: el.offsetWidth, h: el.offsetHeight };
    return { w: 60 + 14 * (t.text || '').length, h: t.sub ? 76 : 46 };
  }
  /* tag sizes for slide i: from the live tag elements if they belong to slide i, otherwise measured from the same markup
   * in a hidden box (so a slide prepared in advance, or reached by a jump, is framed exactly as when loaded directly) */
  var labelsFor = -1, tagMeasure = null;
  function tagDims(sc, i) {
    var tags = sc.tags || [];
    if (i === labelsFor) return tags.map(function (t, k) { return tagSize(t, k); });
    if (!tags.length) return [];
    if (!tagMeasure) {
      tagMeasure = document.createElement('div'); tagMeasure.setAttribute('aria-hidden', 'true');
      tagMeasure.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:0;overflow:hidden;visibility:hidden;pointer-events:none';
      stage.appendChild(tagMeasure);
    }
    tagMeasure.innerHTML = tags.map(function (t) { return tagMarkup(t, '#04316A'); }).join('');
    var els = tagMeasure.children, out = tags.map(function (t, k) { var el = els[k]; return el && el.offsetWidth ? { w: el.offsetWidth, h: el.offsetHeight } : { w: 60 + 14 * (t.text || '').length, h: t.sub ? 76 : 46 }; });
    tagMeasure.innerHTML = '';
    return out;
  }
  function freeRect(sc, i) {
    var r = { x0: FIT.x0, x1: FIT.x1, y0: FIT.y0, y1: FIT.y1 }, m = { l: 0, r: 0, t: 0, b: 0 }, dims = tagDims(sc, i);
    (sc.tags || []).forEach(function (t, k) {
      var z = dims[k], side = t.side || 'r';
      // tags find free spots in the silhouette's gaps, so only part of their size is kept free beside the model
      if (side === 'l' || side === 'r') m[side] = Math.max(m[side], Math.min(220, z.w * 0.5)); else m[side] = Math.max(m[side], z.h * 0.75);
    });
    r.x0 += m.l; r.x1 -= m.r; r.y0 += m.t; r.y1 -= m.b;
    if (r.x1 - r.x0 < 360) { var mid = (r.x0 + r.x1) / 2; r.x0 = mid - 180; r.x1 = mid + 180; }
    if (r.y1 - r.y0 < 300) { var mv = (r.y0 + r.y1) / 2; r.y0 = mv - 150; r.y1 = mv + 150; }
    return r;
  }
  /* auto framing: camera distance and screen offset so the model's silhouette fills FILL of the free rectangle */
  function fitView(inst, sc, v, i, parts) {
    var key = i + '|' + v.az + '|' + v.el + '|' + v.zoom + '|' + (v.fill || '') + '|' + v.tx + '|' + v.ty + '|' + v.tz;
    if (inst.fits[key]) return inst.fits[key];
    var fr = freeRect(sc, i), fw = (fr.x1 - fr.x0) * FILL, fh = (fr.y1 - fr.y0) * FILL;
    var vv = Object.assign({}, v, { dist: inst.R * 4.4, ox: 0, oy: 0 }), res = null;
    restPose(inst, parts);
    for (var it = 0; it < 3; it++) {
      placeCamera(inst, vv);
      var mk = renderMask(inst); if (!mk.box) break;
      var b = mk.box, bw = b.x1 - b.x0, bh = b.y1 - b.y0;
      if (it < 2) {
        var s = Math.min(fw / bw, fh / bh) * v.zoom * (v.fill || FILL) / FILL;
        s = Math.min(s, (EDGE.x1 - EDGE.x0) / bw, (EDGE.y1 - EDGE.y0) / bh);   // zoom > 1 grows the model up to the stage edge, never past it
        vv.dist /= s; continue;
      }
      var cxp = (b.x0 + b.x1) / 2, cyp = (b.y0 + b.y1) / 2, fx = (fr.x0 + fr.x1) / 2, fy = (fr.y0 + fr.y1) / 2;
      // centre in the free rectangle, then slide back inside the stage edge if the model is larger than that rectangle
      var hw = (b.x1 - b.x0) / 2, hh = (b.y1 - b.y0) / 2;
      fx = Math.min(EDGE.x1 - hw, Math.max(EDGE.x0 + hw, fx)); fy = Math.min(EDGE.y1 - hh, Math.max(EDGE.y0 + hh, fy));
      vv.ox += (fx - cxp) / W * 2; vv.oy -= (fy - cyp) / H * 2;
      res = { dist: vv.dist, ox: vv.ox, oy: vv.oy };
    }
    res = res || { dist: inst.R * 4.4 / v.zoom, ox: 0, oy: 0 };
    inst.fits[key] = res;
    return res;
  }

  /* ---------- per-slide state ---------- */
  function viewOf(inst, sc, i, parts) {
    var v = Object.assign({ az: 0, el: 12, zoom: 1, target: [0, 0, 0] }, inst.def.view || {}, sc.camera || {});
    var o = { az: v.az, el: v.el, zoom: v.zoom, tx: v.target[0], ty: v.target[1], tz: v.target[2] };
    if (v.fill) o.fill = v.fill;
    var auto = v.fit !== false && i !== undefined;
    var f = auto ? fitView(inst, sc, o, i, parts || {}) : { dist: inst.R * 4.4 / v.zoom, ox: 0, oy: 0 };
    o.dist = f.dist; o.ox = f.ox; o.oy = f.oy;
    return o;
  }
  function stateOf(i) {
    var s = SLIDES[i], sc = sceneOf(s), inst = getModel(sc.model);
    var parts = inst ? partsOf(inst, sc) : {}, pulses = {};
    if (inst) (sc.pulses || []).forEach(function (k) { pulses[k] = 1; });
    var segs = null, focus = null;
    if (inst && i === cur && sc.steps && sc.steps.length && !stepAll) {   // step reveal: the current step's pulses and focus
      pulses = {}; segs = {};
      var stp = stepI > 0 ? sc.steps[stepI - 1] : null, sp = stp && stp.pulses;
      if (Array.isArray(sp)) sp.forEach(function (k) { pulses[k] = 1; });
      else if (sp) Object.keys(sp).forEach(function (k) { pulses[k] = 1; if (Array.isArray(sp[k])) segs[k] = sp[k]; });
      if (stp && stp.focus && stp.focus.length) focus = resolveFocus(inst, stp.focus);
    }
    return { i: i, s: s, sc: sc, inst: inst, view: inst ? viewOf(inst, sc, i, parts) : null, parts: parts, pulses: pulses, seg: segs, focus: focus,
      sway: sc.motion === 'still' ? 0 : (sc.motion === 'sway' ? 20 : (sc.tags && sc.tags.length ? 5 : 12)) };
  }
  function partsOf(inst, sc) {
    var parts = {};
    Object.keys(inst.def.parts || {}).forEach(function (k) { parts[k] = 1; });
    Object.keys(sc.parts || {}).forEach(function (k) { parts[k] = sc.parts[k] ? 1 : 0; });
    return parts;
  }
  function lerpView(a, b, e) { var o = {}; Object.keys(a).forEach(function (k) { o[k] = a[k] + (b[k] - a[k]) * e; }); return o; }

  /* ---------- camera, lights, fades ---------- */
  function placeCamera(inst, v) {
    var cam = inst.camera, d = v.dist !== undefined ? v.dist : inst.R * 4.4 / v.zoom, az = v.az * Math.PI / 180, el = v.el * Math.PI / 180;
    var tgt = new T.Vector3(v.tx * inst.R, v.ty * inst.R, v.tz * inst.R);
    cam.position.set(tgt.x + d * Math.sin(az) * Math.cos(el), tgt.y + d * Math.sin(el), tgt.z + d * Math.cos(az) * Math.cos(el));
    cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.aspect = W / H; cam.updateProjectionMatrix();
    cam.near = Math.max(inst.R * 0.02, d - inst.R * 3); cam.far = d + inst.R * 6; cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] -= v.ox !== undefined ? v.ox : 2 * SX; cam.projectionMatrix.elements[9] -= v.oy || 0;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
    var L = inst.lights, q = cam.quaternion;
    function put(light, x, y, z) { light.position.set(x, y, z).multiplyScalar(inst.R * 6).applyQuaternion(q).add(tgt); light.target.position.copy(tgt); }
    put(L.key, -0.6, 0.5, 0.65); put(L.fill, 0.8, 0.15, 0.55); put(L.rim, 0.2, 0.6, -0.9);
  }
  function applyFade(root, f) {
    root.userData._f = f;
    root.traverse(function (o) {
      if (o === root) return;
      var pf = o.parent && o.parent.userData._f !== undefined ? o.parent.userData._f : f;
      var own = o.userData.fade !== undefined ? o.userData.fade : 1, k = pf * own;
      o.userData._f = k;
      if (!o.material) return;
      o.visible = k > 0.004 && o.userData.hidden !== true;
      var ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(function (m) {
        if (m.userData.baseOpacity === undefined) m.userData.baseOpacity = m.uniforms && m.uniforms.uOpacity ? m.uniforms.uOpacity.value : m.opacity;
        var v = m.userData.baseOpacity * k;
        if (m.uniforms && m.uniforms.uOpacity) m.uniforms.uOpacity.value = v; else m.opacity = v;
      });
    });
    root.userData._f = f;
  }

  function fit() {
    var vw = window.innerWidth, vh = window.innerHeight, k = Math.min(vw / W, vh / H);
    stage.style.transform = 'translate(' + ((vw - W * k) / 2).toFixed(1) + 'px,' + ((vh - H * k) / 2).toFixed(1) + 'px) scale(' + k + ')';
    var dpr = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));   // at least 1.5x supersampling for clean edges
    var bw = Math.min(3840, Math.max(320, Math.round(W * k * dpr))), bh = Math.round(bw * H / W);
    if (renderer && (bw !== bufW || bh !== bufH)) { bufW = bw; bufH = bh; renderer.setSize(bw, bh, false); DECK.setResolution(bw, bh); }
    kick();
  }

  /* ---------- navigation state and frame ---------- */
  var cur = idxFromHash(), trans = null, tagsOn = false, tagLayout = null, notesOn = false, overviewOn = false, presenterWin = null, t0 = performance.now() / 1000;
  var stm = /[?&]step=(\d+)/.exec(Q), STEPK = stm ? +stm[1] : null;
  var stepI = 0, stepAll = true, tagA = [], curAppear = [], dimA = 0, lastFocus = null, lastNow = null;
  var stepsEl = document.createElement('span'); stepsEl.id = 'stepdots'; stepsEl.hidden = true; stepsEl.setAttribute('aria-hidden', 'true'); counterEl.parentNode.insertBefore(stepsEl, counterEl);

  function drawModel(st, opt, t) {
    var inst = st.inst; if (!inst) return;
    var def = inst.def;
    inst.holder.position.set(opt.dx * inst.R, 0, 0); inst.holder.scale.setScalar(opt.scale);
    var swayT = STILL ? 0 : t;
    inst.pivot.rotation.y = (opt.sway * Math.PI / 180) * Math.sin(swayT * 0.32);
    Object.keys(def.parts || {}).forEach(function (k) { def.parts[k].userData.fade = opt.parts[k] !== undefined ? opt.parts[k] : 1; });
    Object.keys(def.pulses || {}).forEach(function (k) { var r = def.pulses[k], on = opt.pulses[k] || 0; r.group.visible = on > 0.01; r.setOn(on); if (on > 0.01) { r.update(STILL ? 0.37 : t); if (opt.seg && opt.seg[k]) runSegment(inst, r, opt.seg[k], on, STILL ? 0 : t); } });
    if (def.update) def.update(STILL ? 0 : t, { still: STILL, slide: st.s.n, assemble: opt.assemble });
    if (def.assemble) def.assemble(opt.assemble);
    applyFade(inst.holder, opt.fade);
    placeCamera(inst, opt.view);
    renderer.clearDepth();
    renderer.render(inst.scene, inst.camera);
    if (opt.dim > 0.003 && opt.focus && opt.focus.length) focusPass(inst, opt.focus, opt.dim, opt.accent, t);
  }

  /* ---------- step reveal helpers: emphasis (the rest washed out, the focus drawn again on top) and pulse segments ---------- */
  var dimScene = null, dimCam = null, dimMat = null;
  function focusPass(inst, focus, k, accent, t) {
    if (!dimScene) {
      // white wash only where the model is (dst alpha), alpha channel kept: works on the transparent canvas
      dimMat = new T.MeshBasicMaterial({ color: 0xF6F8FC, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, premultipliedAlpha: true,
        blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.DstAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
      var q = new T.Mesh(new T.PlaneGeometry(2, 2), dimMat); q.position.z = -0.5; q.frustumCulled = false;
      dimScene = new T.Scene(); dimScene.add(q); dimCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    dimMat.opacity = k;
    renderer.render(dimScene, dimCam);
    var keep = focus.concat(Object.keys(inst.def.pulses || {}).map(function (n) { return inst.def.pulses[n].group; }));
    function under(x) { while (x) { if (keep.indexOf(x) >= 0) return true; x = x.parent; } return false; }
    var hidden = [];
    inst.scene.traverse(function (o) {
      if (!(o.isMesh || o.isLine || o.isSprite || o.isPoints) || !o.visible) return;
      if (!under(o) && !(o.userData.inkOf && under(o.userData.inkOf))) { o.visible = false; hidden.push(o); }
    });
    renderer.render(inst.scene, inst.camera);   // same depth buffer: the focus redraws only where it was visible
    hidden.forEach(function (o) { o.visible = true; });
    haloPass(inst, focus, accent || '#04316A', Math.min(1, k / DIM) * (STILL ? 0.9 : 0.8 + 0.2 * Math.sin(t * 2.4)));
  }
  /* soft halo in the slide's accent colour around the focus silhouette (whole silhouette, also where it is hidden) */
  var haloRT = null, haloMat = null, haloScene = null, haloWhite = null, haloSize = new T.Vector2();
  function haloPass(inst, focus, col, amt) {
    if (!haloRT) {
      haloRT = new T.WebGLRenderTarget(4, 4); haloWhite = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });
      haloMat = new T.ShaderMaterial({ uniforms: { tMask: { value: haloRT.texture }, px: { value: new T.Vector2() }, col: { value: new T.Color() }, amt: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D tMask; uniform vec2 px; uniform vec3 col; uniform float amt; varying vec2 vUv;\n' +
          'void main() { float c = texture2D(tMask, vUv).a, m = 0.0;\n' +
          '  for (int i = 0; i < 16; i++) { float a = float(i) * 0.3927; vec2 d = vec2(cos(a), sin(a)) * px;\n' +
          '    m = max(m, texture2D(tMask, vUv + d * 2.5).a); m = max(m, texture2D(tMask, vUv + d * 5.0).a * 0.55); m = max(m, texture2D(tMask, vUv + d * 8.0).a * 0.22); }\n' +
          '  float r = clamp(m - c, 0.0, 1.0) * amt; gl_FragColor = vec4(col * r, r); }',
        transparent: true, depthTest: false, depthWrite: false,
        blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor });
      var q = new T.Mesh(new T.PlaneGeometry(2, 2), haloMat); q.frustumCulled = false; haloScene = new T.Scene(); haloScene.add(q);
    }
    renderer.getDrawingBufferSize(haloSize);
    var w = Math.max(2, Math.round(haloSize.x / 2)), h = Math.max(2, Math.round(haloSize.y / 2));
    if (haloRT.width !== w || haloRT.height !== h) haloRT.setSize(w, h);
    function under(x) { while (x) { if (focus.indexOf(x) >= 0) return true; x = x.parent; } return false; }
    var saved = [];
    inst.scene.traverse(function (o) {
      if (!(o.isMesh || o.isLine || o.isSprite || o.isPoints)) return;
      saved.push([o, o.visible]);
      o.visible = o.visible && o.isMesh && !o.isLineSegments2 && !o.userData.inkOf && !(o.material && o.material.isShaderMaterial) && under(o);
    });
    var cc = renderer.getClearColor(new T.Color()), ca = renderer.getClearAlpha();
    inst.scene.overrideMaterial = haloWhite;
    renderer.setRenderTarget(haloRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(inst.scene, inst.camera);
    renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
    inst.scene.overrideMaterial = null;
    saved.forEach(function (r) { r[0].visible = r[1]; });
    haloMat.uniforms.px.value.set(1 / w, 1 / h); haloMat.uniforms.col.value.set(col); haloMat.uniforms.amt.value = amt;
    renderer.render(haloScene, dimCam);
  }
  function resolveFocus(inst, names) {
    var key = names.join('|'); inst.focusCache = inst.focusCache || {};
    if (inst.focusCache[key]) return inst.focusCache[key];
    var def = inst.def, out = [];
    names.forEach(function (nm) {
      var o = (def.focus && def.focus[nm]) || (def.parts && def.parts[nm]);
      if (!o) { logError('step focus missing: ' + nm + ' in ' + inst.id); return; }
      (Array.isArray(o) ? o : [o]).forEach(function (x) { if (x) out.push(x); });
    });
    return (inst.focusCache[key] = out);
  }
  /* a mark on a pulse curve: a number 0..1, or an anchor name (nearest point of the curve to that anchor) */
  function markU(inst, r, m) {
    if (typeof m === 'number') return clamp01(m);
    r.marks = r.marks || {};
    if (r.marks[m] !== undefined) return r.marks[m];
    var an = inst.def.anchors && inst.def.anchors[m];
    if (!an) { logError('pulse mark: no anchor ' + m + ' in ' + inst.id); r.marks[m] = 0; return 0; }
    var p = new T.Vector3(), q = new T.Vector3(), best = 0, bd = 1e18;
    an.getWorldPosition(p); r.group.updateWorldMatrix(true, false); r.group.worldToLocal(p);
    for (var j = 0; j <= 400; j++) { r.curve.getPointAt(j / 400, q); var d = q.distanceToSquared(p); if (d < bd) { bd = d; best = j / 400; } }
    if (!trans) { r.marks[m] = best; if (DEBUG && window.console) console.info('[info] pulse mark ' + inst.id + ' ' + m + ' = ' + best.toFixed(3)); }
    return best;
  }
  /* run a pulse runner's dots only between two marks (from > to runs backwards) */
  function runSegment(inst, r, sg, on, t) {
    var a = markU(inst, r, sg[0]), b = markU(inst, r, sg[1]), items = r.group.children, n = items.length;
    var span = Math.max(0.02, Math.abs(b - a)), m = Math.max(2, Math.min(n, Math.round(n * span) + 1)), dur = 0.9 + 2.4 * span;
    for (var i = 0; i < n; i++) {
      var it = items[i];
      if (i >= m) { it.scale.setScalar(0.0001); continue; }   // (visibility is reset by applyFade; scale hides it)
      var f = ((t / dur) + i / m + (STILL ? 0.37 : 0)) % 1;
      it.position.copy(r.curve.getPointAt(clamp01(a + (b - a) * f)));
      var sc = Math.max(0.001, Math.min(1, Math.min(f, 1 - f) / 0.15) * on); it.scale.setScalar(sc);
    }
  }

  function renderAt(now) {
    var b = stateOf(cur), p = 1, a = null;
    if (trans) {
      p = FORCEP !== null ? FORCEP : (trans.D > 0 ? (now - trans.t0) / trans.D : 1);
      if (p >= 1 && FORCEP === null) { trans = null; p = 1; tagLayout = null; } else a = stateOf(trans.from);
    }
    var t = now - t0, dt = lastNow === null ? 1 : Math.max(0, now - lastNow); lastNow = now;
    var wantTags = !trans && !!(b.sc.tags && b.sc.tags.length) && !!b.inst && fontsReady();   // tag sizes only count once the fonts are in
    if (wantTags !== tagsOn) { tagsOn = wantTags; labelsEl.classList.toggle('on', tagsOn); }
    slotEl.classList.toggle('on', !b.inst && !(a && a.inst && p < 0.5));
    if (!renderer) return false;
    renderer.clear();
    if (a && a.inst !== b.inst) {
      var eo = ease(seg(p, 0, 0.62)), ei = ease(seg(p, 0.32, 1));
      if (a.inst) drawModel(a, { dx: -0.32 * eo, scale: 1 - 0.07 * eo, fade: 1 - eo, sway: a.sway, view: a.view, parts: a.parts, pulses: {}, assemble: 1 }, t);
      if (b.inst) drawModel(b, { dx: 0.32 * (1 - ei), scale: 0.93 + 0.07 * ei, fade: ei, sway: b.sway, view: b.view, parts: b.parts, pulses: scaleMap(b.pulses, seg(p, 0.8, 1)), seg: b.seg,
        assemble: b.sc.assemble && trans && trans.forward ? seg(p, 0.25, 1) : 1 }, t);
    } else if (a && a.inst) {
      var e = ease(p), parts = {};
      Object.keys(Object.assign({}, a.parts, b.parts)).forEach(function (k) { var x = a.parts[k] === undefined ? 1 : a.parts[k], y = b.parts[k] === undefined ? 1 : b.parts[k]; parts[k] = x + (y - x) * e; });
      drawModel(b, { dx: 0, scale: 1, fade: 1, sway: a.sway + (b.sway - a.sway) * e, view: lerpView(a.view, b.view, e), parts: parts, pulses: scaleMap(b.pulses, seg(p, 0.7, 1)), seg: b.seg,
        assemble: b.sc.assemble && trans && trans.forward ? seg(p, 0.15, 1) : 1 }, t);
    } else if (b.inst) {
      if (wantTags && !tagLayout) restLayout(b);
      if (b.focus) lastFocus = b.focus;
      var dimT = b.focus ? DIM : 0; dimA = STILL ? dimT : dimA + (dimT - dimA) * Math.min(1, dt * 6);
      if (dimA < 0.004 && !b.focus) lastFocus = null;
      drawModel(b, { dx: 0, scale: 1, fade: 1, sway: b.sway, view: b.view, parts: b.parts, pulses: b.pulses, seg: b.seg, assemble: 1, focus: lastFocus, dim: dimA, accent: b.sc.focusColor || slideCol(b.s) }, t);
      settledN++; maybeThumb();
    }
    updateTagAlpha(dt);
    if (tagsOn) placeTags(b);
    return (!!trans && FORCEP === null) || (!STILL && !!b.inst);
  }
  function scaleMap(m, k) { var o = {}; Object.keys(m).forEach(function (x) { o[x] = m[x] * k; }); return o; }

  var raf = 0;
  var frames = 0;
  function frame() {
    raf = 0; frames++; var again = false;
    try { again = renderAt(performance.now() / 1000); } catch (e) { logError(e && e.stack || e); }
    if (again) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  /* ---------- DOM per slide ---------- */
  function fitPanel() {
    var fs = 30; panelEl.style.setProperty('--fs', fs + 'px');
    while (panelEl.scrollHeight > 900 && fs > 28 && !panelEl.classList.contains('refs-slide')) { fs -= 1; panelEl.style.setProperty('--fs', fs + 'px'); }
  }
  function enter(el) {
    el.classList.remove('shown'); void el.offsetWidth;
    if (STILL) { el.classList.add('shown'); return; }
    requestAnimationFrame(function () { el.classList.add('shown'); });
  }
  function buildSlide() {
    var s = SLIDES[cur], sc = sceneOf(s), col = slideCol(s), q = splitQuiet(s);
    panelEl.innerHTML = (s.backup ? '<p class="backup">backup</p>' : '') + '<div class="bar" style="background:' + col + '">' + placeMarkup(s, sc, 'where') + '</div>' +
      '<h1>' + escNb(s.title) + '</h1>' + (q.sub ? '<p class="sub">' + subNb(q.sub) + '</p>' : '') + (q.quiet ? '<p class="quiet">' + quietNb(q.quiet) + '</p>' : '') +
      (s.reflist && s.reflist.length ? refMarkup(s.reflist) : '<ul>' + q.points.map(function (p) { return '<li>' + escNb(p) + '</li>'; }).join('') + '</ul>');
    panelEl.classList.toggle('title-slide', !!sc.titleSlide);
    panelEl.classList.toggle('refs-slide', !!(s.reflist && s.reflist.length));
    fitPanel(); enter(panelEl);
    var tags = sc.tags || [];
    labelsEl.innerHTML = '<svg viewBox="0 0 1920 1080" aria-hidden="true"></svg>' + tags.map(function (t) { return tagMarkup(t, col); }).join('');
    labelsFor = cur;
    tagsOn = false; tagLayout = null; labelsEl.classList.remove('on');
    curAppear = tagAppear(sc); tagA = []; dimA = 0; lastFocus = null; settledN = 0; updateTagAlpha(0); updateStepUI();
    counterEl.textContent = counterText(cur);
    barEl.style.width = (cur < TALK_END ? (cur + 1) / TALK_END * 100 : 100).toFixed(2) + '%';
    barEl.parentNode.hidden = cur >= TALK_END;
    notesEl.innerHTML = '<h2>' + esc(s.title) + '</h2><p>' + esc(s.notes || '(no spoken text)') + '</p>';
    document.title = s.title + ' · Human Augmentation and Biohacking';
    sendState();
    markOverview();
    schedulePrep((trans && FORCEP === null ? trans.D * 1000 : 0) + PREP_DELAY);
  }
  function tagMarkup(t, col) {
    return '<div class="tag"><i style="background:' + (t.color || col) + '"></i><span>' + esc(t.text) + (t.sub ? '<small' + (t.wrap ? ' class="wrap" style="max-width:' + (+t.wrap) + 'px"' : '') + '>' + esc(t.sub) + '</small>' : '') + '</span></div>';
  }
  /* reference list: groups of author-year items, set in two columns */
  function refMarkup(groups) {
    return '<div class="reflist">' + groups.map(function (g) {
      return '<section><h3>' + esc(g.group) + '</h3><ol>' + g.items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol></section>';
    }).join('') + '</div>';
  }

  /* ---------- preparing the neighbours in idle time ----------
   * Without this, the first frame of a slide change built the next model, compiled its shaders, uploaded its buffers and
   * textures and measured its framing (100-400 ms frozen). Now, PREP_DELAY ms after a slide has settled, the next and
   * then the previous slide are prepared in idle callbacks, a few ms of work per callback:
   *   1 build the model (getModel(id, true): its ink calls are queued), 2 run the queued ink calls,
   *   3 compile every material's program (renderer.compile with the synchronous error check off, so linking runs in the
   *     GPU process), 4 wait until the programs report complete (KHR_parallel_shader_compile, else a short pause),
   *   5 draw the model in batches into one scissored pixel of the canvas (uploads geometry, textures, uniforms; the
   *     pixel is cleared in the same task), 6 compute its auto-fit for that slide (cached in inst.fits).
   * Any navigation cancels the queue; work already done stays valid. The cache keeps at most 4 models (trimCache),
   * always including the current, next and previous slide's. Not in ?still=1 or with ?p=. */
  var PREP_DELAY = 600, PREP_BUDGET = 6, prepQ = [], prepGen = 0, prepTimer = 0, prepIdle = 0;
  var ric = window.requestIdleCallback ? function (f) { return window.requestIdleCallback(f, { timeout: 500 }); } : function (f) { return setTimeout(function () { f(null); }, 20); };
  var cic = window.cancelIdleCallback ? function (h) { window.cancelIdleCallback(h); } : clearTimeout;
  var pscExt = null;
  try { pscExt = renderer ? renderer.getContext().getExtension('KHR_parallel_shader_compile') : null; } catch (e) { pscExt = null; }
  function prepCancel() { prepGen++; prepQ = []; clearTimeout(prepTimer); prepTimer = 0; if (prepIdle) { cic(prepIdle); prepIdle = 0; } }
  function prepLater(ms) { var g = prepGen; clearTimeout(prepTimer); prepTimer = setTimeout(function () { prepTimer = 0; if (g === prepGen) prepPump(); }, ms); }
  function schedulePrep(ms) {
    prepCancel();
    Object.keys(buildMemo).forEach(function (id) { var a = SLIDES[cur + 1], b = SLIDES[cur - 1]; if (!(a && sceneOf(a).model === id) && !(b && sceneOf(b).model === id)) delete buildMemo[id]; });
    if (STILL || !renderer || FORCEP !== null) return;
    [cur + 1, cur - 1].forEach(function (i) {
      var s = SLIDES[i], id = s && sceneOf(s).model, inst = null;
      if (!id || !DECK.models[id]) return;
      var tasks = [
        function build() { var r = getModel(id, true); if (r === YIELD) return false; inst = r; return true; },
        function ink() { return !inst || cache[id] !== inst || flushInk(inst, PREP_BUDGET); },
        function warm() { return !inst || cache[id] !== inst || warmStep(inst); },
        function fit() { if (inst && cache[id] === inst) viewOf(inst, sceneOf(SLIDES[i]), i, partsOf(inst, sceneOf(SLIDES[i]))); return true; }];
      tasks.forEach(function (f) { f.label = id + ' ' + f.name; prepQ.push(f); });
    });
    if (prepQ.length) prepLater(ms);
  }
  function prepPump() { if (!prepIdle && !prepTimer && prepQ.length) prepIdle = ric(prepRun); }
  /* task protocol: true = done, false = call again, a number = call again after that many ms */
  function prepRun(dl) {
    prepIdle = 0;
    var g = prepGen, t0 = performance.now();
    while (prepQ.length && g === prepGen) {
      if (trans && FORCEP === null) { prepLater(Math.max(0, transLeft()) * 1000 + PREP_DELAY); return; }
      var r = true, ts = performance.now(), lbl = prepQ[0].label;
      try { r = prepQ[0](); } catch (e) { logError('prepare: ' + (e && e.stack || e)); r = true; }
      if ((DEBUG || window.DECK_PREPLOG) && window.console && performance.now() - ts > 30) console.info('[info] prepare task ' + (lbl || '') + ' took ' + Math.round(performance.now() - ts) + ' ms');
      if (r === true) prepQ.shift();
      else if (typeof r === 'number') { prepLater(r); return; }
      if (performance.now() - t0 > PREP_BUDGET || (dl && !dl.didTimeout && dl.timeRemaining() < 1)) break;
    }
    prepPump();
  }
  function warmStep(inst) {
    if (inst.warm) return true;
    var w = inst.warmS || (inst.warmS = { phase: 0, items: null, k: 0, t: 0 });
    if (w.phase === 0) {
      var chk = renderer.debug.checkShaderErrors; renderer.debug.checkShaderErrors = DEBUG;
      try { renderer.compile(inst.scene, inst.camera); } finally { renderer.debug.checkShaderErrors = chk; }
      w.phase = 1; w.t = performance.now(); return 30;
    }
    if (w.phase === 1) {
      var waited = performance.now() - w.t;
      if (pscExt && waited < 4000) {
        var gl = renderer.getContext(), progs = renderer.info.programs || [];
        for (var j = 0; j < progs.length; j++) if (!gl.getProgramParameter(progs[j].program, pscExt.COMPLETION_STATUS_KHR)) return 40;
      } else if (!pscExt && waited < 200) return 60;
      w.phase = 2; return false;
    }
    if (!w.items) { w.items = []; inst.scene.traverse(function (o) { if (o.material && (o.isMesh || o.isLine || o.isPoints || o.isSprite)) w.items.push(o); }); }
    var batch = [], n = 0;
    while (w.k < w.items.length && (n < 30000 || !batch.length)) { var o = w.items[w.k++], pa = o.geometry && o.geometry.attributes.position; batch.push(o); n += pa ? pa.count : 1; }
    drawHidden(inst, batch);
    if (w.k < w.items.length) return false;
    inst.warm = true; inst.warmS = null;
    return true;
  }
  /* draw some of a model's objects into the canvas' bottom-left pixel only (scissor), then clear that pixel again */
  function drawHidden(inst, list) {
    var saved = [], cam = inst.camera, cm = cam.layers.mask;
    inst.scene.traverse(function (o) { saved.push([o, o.visible, o.frustumCulled, o.layers.mask]); o.visible = true; o.frustumCulled = false; if (o.isLight) o.layers.enable(31); });
    list.forEach(function (o) { o.layers.enable(31); });
    cam.layers.set(31);
    renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true);
    try { renderer.render(inst.scene, cam); renderer.clear(); }
    finally {
      renderer.setScissorTest(false); renderer.setScissor(0, 0, bufW, bufH); cam.layers.mask = cm;
      saved.forEach(function (r) { r[0].visible = r[1]; r[0].frustumCulled = r[2]; r[0].layers.mask = r[3]; });
    }
  }

  function durationOf(a, b, forward) {
    if (a.inst !== b.inst) return (a.inst || b.inst) ? 1.1 : 0;
    if (!b.inst) return 0;
    return forward && b.sc.assemble ? 2.2 : 1.0;
  }
  function go(i, opts) {
    i = Math.max(0, Math.min(SLIDES.length - 1, i));
    if (i === cur && !(opts && opts.force)) return;
    var from = cur, forward = i === from + 1;
    cur = i;
    enterSteps(i, opts && opts.how ? opts.how : (forward ? 'fwd' : (i === from - 1 ? 'back' : 'jump')));
    var a = stateOf(from), b = stateOf(i), D = (Math.abs(i - from) <= 1 && !STILL) ? durationOf(a, b, forward) : 0;
    trans = D > 0 ? { from: from, t0: performance.now() / 1000, D: D, forward: forward } : null;
    pendingNav = 0; clearTimeout(transTimer); transTimer = 0;
    if (trans && FORCEP === null) transTimer = setTimeout(settle, D * 1000 + 20);   // ends by time, also when rAF is throttled
    if (!(opts && opts.fromHash)) { try { history.replaceState(null, '', '#/' + SLIDES[cur].n); } catch (e) { location.hash = '#/' + SLIDES[cur].n; } }
    buildSlide(); kick();
  }

  /* ---------- step reveal (scene key `steps`) ----------
   * stepI 0 = calm (model complete, no step tags, no pulses), 1..N = step k shown (its tags full, earlier tags quieter,
   * its focus emphasised, its pulses running). stepAll = final state (every tag full, no emphasis, the scene's pulses):
   * entering backwards, ?still=1 without step=K, slides without steps. Next after step N goes to the next slide. */
  var QUIET = 0.6, DIM = 0.28;
  function stepsOf(i) { var s = SLIDES[i], sc = s ? sceneOf(s) : null; return sc && sc.steps && sc.steps.length ? sc.steps : null; }
  function enterSteps(i, how) {
    var st = stepsOf(i);
    if (!st) { stepI = 0; stepAll = true; return; }
    if (how === 'load' && STEPK !== null) { stepI = Math.min(st.length, STEPK); stepAll = false; }
    else if (how === 'back' || STILL) { stepI = st.length; stepAll = true; }
    else { stepI = 0; stepAll = false; }
  }
  function setStep(k) { stepI = k; stepAll = false; updateStepUI(); sendState(); kick(); }
  function next() { var st = stepsOf(cur); if (st && !stepAll && stepI < st.length) setStep(stepI + 1); else go(cur + 1); }
  function prev() { var st = stepsOf(cur); if (st && stepAll) setStep(st.length - 1); else if (st && stepI > 0) setStep(stepI - 1); else go(cur - 1); }
  /* ---------- input during transitions ----------
   * Every next / previous from the speaker (keys, clicks, swipes, presenter window) goes through nav(dir).
   * While a slide transition runs, the press is remembered (at most one; the opposite direction cancels it) and applied
   * exactly once when the transition ends. The end is timed (setTimeout), not tied to a drawn frame, so it also happens
   * when the browser throttles requestAnimationFrame. Key auto-repeat is ignored, and a click within 300 ms of a
   * navigation key is ignored, so one physical press never counts twice (e.g. into a step slide's first step). */
  var pendingNav = 0, transTimer = 0, lastKeyNav = -1e9;
  function transLeft() { return trans && FORCEP === null ? trans.t0 + trans.D - performance.now() / 1000 : 0; }
  function settle() {
    clearTimeout(transTimer); transTimer = 0;
    if (trans && FORCEP === null) {
      var left = transLeft();
      if (left > 0) { transTimer = setTimeout(settle, left * 1000 + 20); return; }
      trans = null; tagLayout = null; kick();
    }
    if (pendingNav) { var d = pendingNav; pendingNav = 0; if (d > 0) next(); else prev(); }
  }
  function nav(dir) {
    if (trans && FORCEP === null && transLeft() > 0) {
      pendingNav = !pendingNav ? dir : (pendingNav === dir ? dir : 0);
      if (!transTimer) settle();   // (re)arms the end timer
      return;
    }
    if (trans && FORCEP === null) { trans = null; tagLayout = null; }   // time is up but no frame has ended it yet
    if (dir > 0) next(); else prev();
  }
  function tagAppear(sc) {   // per tag: the step (1-based) that first names its anchor; 0 = not in any step (always shown)
    var tags = sc.tags || [], ap = tags.map(function () { return 0; });
    (sc.steps || []).forEach(function (stp, j) { (stp.tags || []).forEach(function (nm) { tags.forEach(function (t, k) { if (t.at === nm && !ap[k]) ap[k] = j + 1; }); }); });
    return ap;
  }
  function tagTarget(sc, k) {
    if (!sc.steps || !sc.steps.length || stepAll) return 1;
    var ap = curAppear[k] || 0;
    return !ap ? 1 : (ap > stepI ? 0 : (ap === stepI ? 1 : QUIET));
  }
  function updateTagAlpha(dt) {
    var sc = sceneOf(SLIDES[cur]), els = labelsEl.querySelectorAll('.tag');
    (sc.tags || []).forEach(function (t, k) {
      var tg = tagTarget(sc, k), a = tagA[k];
      a = (a === undefined || STILL) ? tg : a + (tg - a) * Math.min(1, dt * 7);
      if (Math.abs(a - tg) < 0.004) a = tg;
      tagA[k] = a;
      if (els[k]) { els[k].style.opacity = a.toFixed(3); els[k].style.visibility = a < 0.01 ? 'hidden' : ''; }
    });
  }
  function updateStepUI() {
    var st = stepsOf(cur);
    stepsEl.hidden = !st;
    if (!st) { stepsEl.innerHTML = ''; return; }
    var h = '';
    for (var j = 1; j <= st.length; j++) h += '<i class="' + (stepAll ? 'on' : (j === stepI ? 'cur' : (j < stepI ? 'on' : ''))) + '"></i>';
    stepsEl.innerHTML = h;
  }
  function sendState() {   // to every presenter view (popup or tab), over the link
    if (!link) return;
    var st = stepsOf(cur);
    link.post({ t: 'state', i: cur, step: st && !stepAll ? stepI : -1, steps: st ? st.length : 0 });
  }

  /* ---------- leader-line tags ----------
   * Tag boxes are laid out once per slide (columns left / right of the model's screen box, or rows above / below);
   * leader lines follow their anchors every frame. */
  function project(inst, obj) {
    var v = new T.Vector3(); obj.getWorldPosition(v); v.project(inst.camera);
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H };
  }
  function screenBox(inst) {
    var b = inst.box, xs = [], ys = [], v = new T.Vector3();
    inst.pivot.updateMatrixWorld(true);
    // union of every visible mesh's own projected box: much tighter than one box around the whole model
    inst.def.group.traverse(function (o) {
      if (!(o.isMesh && !o.userData.inkOf && o.geometry && !o.userData.noBounds && o.visible !== false && o.userData._f > 0.5) || o.isInstancedMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      var gb = o.geometry.boundingBox;
      for (var i = 0; i < 8; i++) {
        v.set(i & 1 ? gb.max.x : gb.min.x, i & 2 ? gb.max.y : gb.min.y, i & 4 ? gb.max.z : gb.min.z).applyMatrix4(o.matrixWorld).project(inst.camera);
        xs.push((v.x * 0.5 + 0.5) * W); ys.push((-v.y * 0.5 + 0.5) * H);
      }
    });
    if (!xs.length) { xs = [AREA.x0 + 200, AREA.x1 - 200]; ys = [AREA.y0 + 100, AREA.y1 - 100]; }
    return { x0: Math.min.apply(null, xs), x1: Math.max.apply(null, xs), y0: Math.min.apply(null, ys), y1: Math.max.apply(null, ys) };
  }
  /* Tag placement: the model's silhouette is rendered into a small mask; each tag box is placed (greedy, in the
   * scene's order) at the free spot that minimises leader length + 3 x the length of leader running over the model,
   * never overlapping the model, the panel, the bottom bar or another tag, and never crossing another leader.
   * An explicit side ('l' tag left of its anchor, 'r', 't' above, 'b' below) is a strong preference. */
  function segHit(a, b, c, d) {
    function o(p, q, r) { return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); }
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  }
  var DOTM = 16;   // clearance in px between a leader and any other tag's anchor dot (placer and self-test)
  function segBox(a, b, r, m) {   // does the segment a-b pass through the box r grown by m px on every side (Liang-Barsky clip)
    var dx = b.x - a.x, dy = b.y - a.y, t0 = 0, t1 = 1, P = [-dx, dx, -dy, dy], Qs = [a.x - (r.x - m), r.x + r.w + m - a.x, a.y - (r.y - m), r.y + r.h + m - a.y];
    for (var i = 0; i < 4; i++) {
      if (P[i] === 0) { if (Qs[i] < 0) return false; continue; }
      var u = Qs[i] / P[i];
      if (P[i] < 0) { if (u > t1) return false; if (u > t0) t0 = u; } else { if (u < t0) return false; if (u < t1) t1 = u; }
    }
    return t1 - t0 > 1e-4;
  }
  function rectPoint(r, p) {   // leader end on the tag box: closest point of the (slightly inset) box to the anchor
    var x = Math.min(r.x + r.w - 14, Math.max(r.x + 14, p.x)), y = Math.min(r.y + r.h - 12, Math.max(r.y + 12, p.y));
    if (p.x < r.x) x = r.x - 3; else if (p.x > r.x + r.w) x = r.x + r.w + 3;
    else if (p.y < r.y) y = r.y - 3; else if (p.y > r.y + r.h) y = r.y + r.h + 3;
    return { x: x, y: y };
  }
  function layoutTags(st) {
    var inst = st.inst, defs = st.sc.tags, els = labelsEl.querySelectorAll('.tag');
    var mk = renderMask(inst), CS = 8, GW = W / CS, GH = H / CS, k4 = MW / W;
    var g = new Uint8Array(GW * GH);
    for (var y = 0; y < MH; y++) for (var x = 0; x < MW; x++) if (mk.occ[y * MW + x]) g[Math.floor(y / k4 / CS) * GW + Math.floor(x / k4 / CS)] = 1;
    function inModel(px, py) { var cx = px / CS | 0, cy = py / CS | 0; return cx >= 0 && cy >= 0 && cx < GW && cy < GH && g[cy * GW + cx] === 1; }
    var sat = new Int32Array((GW + 1) * (GH + 1));   // summed-area table of the model cells, dilated by one cell
    for (y = 0; y < GH; y++) for (x = 0; x < GW; x++) {
      var occ = 0;
      for (var dy = -1; dy <= 1 && !occ; dy++) for (var dx = -1; dx <= 1; dx++) { var xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < GW && yy < GH && g[yy * GW + xx]) { occ = 1; break; } }
      sat[(y + 1) * (GW + 1) + x + 1] = occ + sat[y * (GW + 1) + x + 1] + sat[(y + 1) * (GW + 1) + x] - sat[y * (GW + 1) + x];
    }
    function rectBusy(r) {
      var x0 = Math.max(0, Math.floor(r.x / CS)), y0 = Math.max(0, Math.floor(r.y / CS)), x1 = Math.min(GW, Math.ceil((r.x + r.w) / CS)), y1 = Math.min(GH, Math.ceil((r.y + r.h) / CS));
      return sat[y1 * (GW + 1) + x1] - sat[y0 * (GW + 1) + x1] - sat[y1 * (GW + 1) + x0] + sat[y0 * (GW + 1) + x0];
    }
    var blocks = [{ x: 0, y: 0, w: 826, h: H }, { x: 0, y: H - 62, w: W, h: 62 }];
    function overlaps(a, b, m) { return a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m; }
    var placed = [], items = [], swayR = (st.sway || 0) * Math.PI / 180, rot0 = inst.pivot.rotation.y;
    function projAt(an, ry) { inst.pivot.rotation.y = ry; inst.pivot.updateMatrixWorld(true); var p = project(inst, an); inst.pivot.rotation.y = rot0; inst.pivot.updateMatrixWorld(true); return p; }
    /* every tag's anchor dot (rest pose and both sway extremes): no leader may pass within DOTM px of another tag's dot */
    var dots = defs.map(function (d) { var an = inst.def.anchors && inst.def.anchors[d.at]; if (!an || d.free) return [];   /* a free tag draws no dot */ var p = project(inst, an); return swayR ? [p, projAt(an, rot0 + swayR), projAt(an, rot0 - swayR)] : [p]; });
    defs.forEach(function (d, i) {
      var an = inst.def.anchors && inst.def.anchors[d.at], A = an ? project(inst, an) : null;
      /* the live deck sways the model by +-sway degrees, so the leader moves: it must stay clear of the other boxes at both extremes */
      var As = an && swayR ? [A, projAt(an, rot0 + swayR), projAt(an, rot0 - swayR)] : null;
      if (!an) logError('tag anchor missing: ' + d.at);
      var w = els[i].offsetWidth || 220, h = els[i].offsetHeight || 46;
      if (!A) { var bx = mk.box || { x0: 1100, x1: 1600, y0: 300, y1: 800 }; A = { x: (bx.x0 + bx.x1) / 2, y: (bx.y0 + bx.y1) / 2 }; }
      if (!As) As = [A];
      /* free: true draws the tag without leader and dot; its anchor only steers where it goes, and no leader rule applies to it */
      var free = !!d.free, ownAs = free ? [] : As;
      var best = null, bestC = 1e12;
      for (var pass = 0; pass < 2 && !best; pass++) {
        for (var ty = 32; ty + h <= H - 64; ty += 8) for (var tx = 830; tx + w <= W - 36; tx += 10) {   // (a clear margin to the frame's top and right edge)
          var r = { x: tx, y: ty, w: w, h: h }, E = rectPoint(r, A), L = Math.hypot(E.x - A.x, E.y - A.y);
          if (L >= bestC) continue;
          if (pass === 0 && rectBusy(r)) continue;
          var bad = false;
          for (var q = 0; q < blocks.length && !bad; q++) if (overlaps(r, blocks[q], 0)) bad = true;
          for (q = 0; q < placed.length && !bad; q++) if (overlaps(r, placed[q].r, 14)) bad = true;
          if (bad) continue;
          var side = d.side, sidePen = 0;
          if (side === 'l' && r.x + r.w > A.x) sidePen = 300; else if (side === 'r' && r.x < A.x) sidePen = 300;
          else if (side === 't' && r.y + r.h > A.y) sidePen = 300; else if (side === 'b' && r.y < A.y) sidePen = 300;
          var c = L + sidePen + (L < 36 ? (36 - L) * 4 : 0) + (pass ? rectBusy(r) * 40 : 0);
          if (c >= bestC) continue;
          var n = Math.max(1, Math.round(L / 6)), inside = 0, seen = false;
          for (var sI = 1; sI < n && !free; sI++) { var u = sI / n, px = A.x + (E.x - A.x) * u, py = A.y + (E.y - A.y) * u; if (inModel(px, py)) { inside++; if (seen) inside += 2; } else seen = true; }
          c += inside * 6 * 3;
          for (q = 0; q < placed.length && c < bestC; q++) {
            if (!free && !placed[q].free && segHit(A, E, placed[q].A, placed[q].E)) c += 2000;
            var pq = placed[q], hit = false;   // no leader through another tag: this leader through a placed box, or a placed leader through this box
            for (var v = 0; v < ownAs.length && !hit; v++) hit = segBox(ownAs[v], rectPoint(r, ownAs[v]), pq.r, 8);
            for (v = 0; v < pq.As.length && !hit; v++) hit = segBox(pq.As[v], rectPoint(pq.r, pq.As[v]), r, 8);
            if (hit) c += 5000;
          }
          for (q = 0; q < dots.length && c < bestC; q++) {
            if (q === i) continue;
            for (v = 0; v < ownAs.length; v++) { var o = dots[q][v] || dots[q][0]; if (o && (Math.abs(o.x - ownAs[v].x) > DOTM || Math.abs(o.y - ownAs[v].y) > DOTM) && segBox(ownAs[v], rectPoint(r, ownAs[v]), { x: o.x - DOTM, y: o.y - DOTM, w: 2 * DOTM, h: 2 * DOTM }, 0)) { c += 5000; break; } }
          }
          if (c < bestC) { bestC = c; best = r; }
        }
      }
      if (!best) best = { x: W - 36 - w, y: 200 + i * 60, w: w, h: h };
      placed.push({ r: best, A: A, As: ownAs, E: rectPoint(best, A), free: free });
      items.push({ d: d, el: els[i], w: w, h: h, tx: best.x, ty: best.y, ax: A.x, ay: A.y });
    });
    /* tags with the same `align` key share one top edge: try each member's placed top, keep the one that moves the
     * boxes least while staying clear of the other boxes, the blocks, other leaders and other dots (else leave them) */
    var groups = {};
    items.forEach(function (it, i) { if (it.d.align) (groups[it.d.align] = groups[it.d.align] || []).push(i); });
    Object.keys(groups).forEach(function (key) {
      var mem = groups[key]; if (mem.length < 2) return;
      var bestY = null, bestD = 1e12;
      mem.forEach(function (m0) {
        var y = items[m0].ty, d = 0, ok = true;
        var R = items.map(function (it, i) { return mem.indexOf(i) >= 0 ? { x: it.tx, y: y, w: it.w, h: it.h } : placed[i].r; });
        mem.forEach(function (i) {
          var r = R[i]; d += Math.abs(items[i].ty - y);
          if (r.y < 32 || r.y + r.h > H - 64) ok = false;
          blocks.forEach(function (bk) { if (overlaps(r, bk, 0)) ok = false; });
          R.forEach(function (o, j) {
            if (j === i || !ok) return;
            if (overlaps(r, o, 8)) ok = false;
            placed[i].As.forEach(function (Av, v) {
              if (segBox(Av, rectPoint(r, Av), o, 8)) ok = false;
              var od = dots[j] && (dots[j][v] || dots[j][0]);
              if (od && (Math.abs(od.x - Av.x) > DOTM || Math.abs(od.y - Av.y) > DOTM) && segBox(Av, rectPoint(r, Av), { x: od.x - DOTM, y: od.y - DOTM, w: 2 * DOTM, h: 2 * DOTM }, 0)) ok = false;
            });
            placed[j].As.forEach(function (Aj) { if (segBox(Aj, rectPoint(o, Aj), r, 8)) ok = false; });
            if (!placed[i].free && !placed[j].free && segHit(placed[i].A, rectPoint(r, placed[i].A), placed[j].A, rectPoint(o, placed[j].A))) ok = false;
          });
        });
        if (ok && d < bestD) { bestD = d; bestY = y; }
      });
      if (bestY !== null) mem.forEach(function (i) { items[i].ty = bestY; placed[i].r = { x: items[i].tx, y: bestY, w: items[i].w, h: items[i].h }; });
      else logError('tags with align "' + key + '" could not share a top edge');
    });
    items.forEach(function (it) { it.el.style.transform = 'translate(' + it.tx.toFixed(1) + 'px,' + it.ty.toFixed(1) + 'px)'; });
    return items;
  }
  /* the tag layout is computed once per slide in the rest pose, exactly as ?still=1 draws the model (no sway, idle motion
   * at t = 0, assembled, the slide's parts and camera), so the live deck places the tags where the still does, whatever
   * the sway phase at the moment the slide settles; the frame's drawModel then poses the model live again */
  var fontsIn = !(document.fonts && document.fonts.ready);
  function fontsReady() { return fontsIn && (tagsOn || !document.fonts || document.fonts.status === 'loaded'); }   // (shown tags are not hidden for a later font load)
  function restLayout(st) {
    var inst = st.inst, def = inst.def;
    inst.holder.position.set(0, 0, 0); inst.holder.scale.setScalar(1); inst.pivot.rotation.y = 0;
    Object.keys(def.parts || {}).forEach(function (k) { def.parts[k].userData.fade = st.parts[k] !== undefined ? st.parts[k] : 1; });
    if (def.update) def.update(0, { still: true, slide: st.s.n, assemble: 1 });
    if (def.assemble) def.assemble(1);
    applyFade(inst.holder, 1);
    placeCamera(inst, st.view);
    tagLayout = layoutTags(st);
  }
  function placeTags(st) {
    if (!tagLayout) tagLayout = layoutTags(st);
    var svg = labelsEl.querySelector('svg'), lines = '';
    tagLayout.forEach(function (it, k) {
      var a = st.inst.def.anchors && st.inst.def.anchors[it.d.at], p = a ? project(st.inst, a) : { x: it.ax, y: it.ay };
      var e = rectPoint({ x: it.tx, y: it.ty, w: it.w, h: it.h }, p);
      if (it.d.free) { lines += '<g class="free" style="display:none"><line x1="' + p.x.toFixed(1) + '" y1="' + p.y.toFixed(1) + '" x2="' + p.x.toFixed(1) + '" y2="' + p.y.toFixed(1) + '"/></g>'; return; }   // placeholder keeps line k = tag k
      lines += '<g opacity="' + (tagA[k] === undefined ? 1 : tagA[k]).toFixed(3) + '"><line x1="' + p.x.toFixed(1) + '" y1="' + p.y.toFixed(1) + '" x2="' + e.x.toFixed(1) + '" y2="' + e.y.toFixed(1) + '"/><circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="5.5"/></g>';
    });
    svg.innerHTML = lines;
  }

  /* ---------- notes, overview, presenter ---------- */
  function toggleNotes(v) { notesOn = v === undefined ? !notesOn : v; notesEl.hidden = !notesOn; }
  /* overview cards: slide number, colour bar (the slide's act colour, as the panel bar), "backup" mark, title as the main
   * text, and a thumbnail of the 3D stage once the slide has been shown (captured from the canvas, cached per slide).
   * No model ids on screen: the audience may see this. */
  var thumbs = {}, settledN = 0, CROP = { x0: 830, x1: 1890, y0: 150, y1: 1012 }, TW = 246, TH = 200;
  function maybeThumb() {
    if (thumbs[cur] || settledN < 2 || dimA > 0.004 || FORCEP !== null || !canvas.width) return;
    var cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    try {
      var kx = canvas.width / W, ky = canvas.height / H;
      cv.getContext('2d').drawImage(canvas, CROP.x0 * kx, CROP.y0 * ky, (CROP.x1 - CROP.x0) * kx, (CROP.y1 - CROP.y0) * ky, 0, 0, TW, TH);
    } catch (e) { cv = null; }
    thumbs[cur] = cv || 'none';
    if (cv) setThumb(cur);
  }
  function setThumb(i) {
    var card = overviewEl.querySelector('.ov-card[data-i="' + i + '"]'), cv = thumbs[i];
    if (!card || !cv || cv === 'none' || card.classList.contains('has-pic')) return;
    card.querySelector('.ov-pic').appendChild(cv); card.classList.add('has-pic');
  }
  function buildOverview() {
    overviewEl.innerHTML = '<div class="ov-grid">' + SLIDES.map(function (s, i) {
      return '<button type="button" class="ov-card" data-i="' + i + '" aria-label="' + esc('Slide ' + (i + 1) + (s.backup ? ', backup' : '') + ': ' + s.title) + '">' +
        '<span class="ov-head"><i class="ov-bar" style="background:' + slideCol(s) + '"></i><span class="ov-n">' + (i + 1) + '</span>' +
        (s.backup ? '<span class="ov-b">backup</span>' : '') + '</span><span class="ov-t">' + esc(s.title) + '</span><span class="ov-pic"></span></button>';
    }).join('') + '</div>';
    overviewEl.addEventListener('click', function (e) { var b = e.target.closest('.ov-card'); if (!b) return; toggleOverview(false); go(+b.dataset.i); });
    Object.keys(thumbs).forEach(function (i) { setThumb(+i); });
  }
  function markOverview() { var cards = overviewEl.querySelectorAll('.ov-card'); for (var i = 0; i < cards.length; i++) cards[i].classList.toggle('cur', i === cur); }
  function toggleOverview(v) { overviewOn = v === undefined ? !overviewOn : v; if (overviewOn && !overviewEl.firstChild) buildOverview(); markOverview(); overviewEl.hidden = !overviewOn; }

  /* short on-screen hint (e.g. popup blocked); fixed to the window, gone after a few seconds */
  var hintEl = document.createElement('div'), hintT = 0;
  hintEl.id = 'hint'; hintEl.hidden = true; hintEl.setAttribute('role', 'status'); document.body.appendChild(hintEl);
  function showHint(msg, ms) { hintEl.textContent = msg; hintEl.hidden = false; clearTimeout(hintT); hintT = setTimeout(function () { hintEl.hidden = true; }, ms || 6000); }
  /* presenter view: either the S popup (opened synchronously inside the key handler, a user gesture) or any tab opened
   * by URL as index.html?presenter=1. Both talk to this window over the same link (makeLink): no DOM access, no need
   * for window.opener, works from file:// and http. A presenter view pings every 2 s, so it is found again after either
   * window reloads; pvSeen is the time of its last message. */
  var link = makeLink('main'), pvSeen = 0;
  link.peers = function () { return [presenterWin]; };
  link.on = function (m, via) {
    if (m.t === 'shown') { if (link.onShown) link.onShown(m); return; }   // presenter page reports what it shows (?test=1 only)
    if (m.t !== 'nav' && m.t !== 'hello') return;
    pvSeen = performance.now();
    if (via === 'window' && link.lastSource && (!presenterWin || presenterWin.closed)) presenterWin = link.lastSource;   // re-adopt the popup after a reload
    if (m.t === 'hello') { sendState(); return; }
    if (m.to === 'next') nav(1); else if (m.to === 'prev') nav(-1); else if (typeof m.to === 'number') go(m.to);
  };
  function openPresenter() {
    if (presenterWin && !presenterWin.closed) { try { presenterWin.focus(); } catch (e) { /* ignore */ } sendState(); return; }
    var url = location.href.split('#')[0].split('?')[0] + '?presenter=1#/' + SLIDES[cur].n, w = null;
    try { w = window.open(url, 'deck-presenter', 'width=1400,height=880'); } catch (e) { w = null; }
    if (!w || w.closed) {
      presenterWin = null;
      showHint('Presenter window was blocked. Allow pop-ups for this page (icon at the right of the address bar) and press S again, or open index.html?presenter=1 in a second window.', 9000);
      return;
    }
    presenterWin = w; setTimeout(sendState, 600); setTimeout(sendState, 1600);
    var watch = setInterval(function () {   // popup closed: take the keyboard back, so F and the arrows work on the first press
      if (presenterWin === w && !w.closed) return;
      clearInterval(watch); if (w.closed) try { window.focus(); } catch (e) { /* ignore */ }
    }, 400);
  }
  /* fullscreen: requested synchronously inside the key handler (the user gesture). A refusal is caught (no console
   * error) and shown as a hint. Esc that leaves fullscreen belongs to the browser: it does not also close notes or
   * overview (keydown while fullscreen, or within 600 ms after leaving it, is ignored for Esc). */
  var fsLeftAt = -1e9, fsLog = [];   // fsLog: which branch each F press took (DECK_DEBUG.fsLog, for checks)
  function fsNote(t) { fsLog.push(Math.round(performance.now()) + ' ' + t); if (fsLog.length > 20) fsLog.shift(); }
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function onFsChange() { if (!fsElement()) fsLeftAt = performance.now(); }
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);
  function fullscreen() {
    var d = document, el = d.documentElement, p = null;
    function refused(why) { fsNote('refused: ' + (why && why.name ? why.name : why || '?')); showHint('Fullscreen was refused by the browser. Press F again, or use the browser menu (View, Full Screen).', 5000); }
    try {
      if (!fsElement()) {
        var r = el.requestFullscreen || el.webkitRequestFullscreen;
        if (!r) { refused('no fullscreen API'); return; }
        if (navigator.userActivation && !navigator.userActivation.isActive) { refused('no user activation'); return; }   // no gesture (e.g. a synthetic key): asking would only log a refusal
        fsNote('request (focus ' + document.hasFocus() + ')');
        p = r.call(el);
        if (p && p.then) p.then(function () { fsNote('granted'); }, refused);
      } else {
        var x = d.exitFullscreen || d.webkitExitFullscreen;
        fsNote('exit'); p = x ? x.call(d) : null;
        if (p && p.catch) p.catch(function () { /* already left */ });
      }
    } catch (e) { refused(); }
  }
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key, fwd = k === 'ArrowRight' || k === ' ' || k === 'PageDown' || k === 'Enter', back = k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace';
    if (fwd || back) {
      e.preventDefault();
      if (e.repeat) return;   // a held key is one press
      lastKeyNav = performance.now();
      if (overviewOn) toggleOverview(false);
      nav(fwd ? 1 : -1);
    }
    else if (k === 'Home') { e.preventDefault(); go(0); }
    else if (k === 'End') { e.preventDefault(); go(TALK_END - 1); }
    else if (k === 'f' || k === 'F') fullscreen();
    else if (k === 'n' || k === 'N') toggleNotes();
    else if (k === 's' || k === 'S') openPresenter();
    else if (k === 'o' || k === 'O') toggleOverview();
    else if (k === 'Escape') { if (fsElement() || performance.now() - fsLeftAt < 600) return; toggleOverview(false); toggleNotes(false); }
  });
  document.addEventListener('click', function (e) {
    var tg = e.target && e.target.closest ? e.target : document.body;
    if (overviewOn || tg.closest('#notes') || tg.closest('#overview')) return;
    if (performance.now() - lastKeyNav < 300) return;   // same press as a key just handled (clickers, focused buttons)
    nav(e.clientX < window.innerWidth / 3 ? -1 : 1);
  });
  var tx0 = null, ty0 = null;
  document.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; tx0 = t.clientX; ty0 = t.clientY; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (tx0 === null) return; var t = e.changedTouches[0], dx = t.clientX - tx0, dy = t.clientY - ty0; tx0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { e.preventDefault(); nav(dx < 0 ? 1 : -1); }
  });
  window.addEventListener('hashchange', function () { var i = idxFromHash(); if (i !== cur) go(i, { fromHash: true }); });
  window.addEventListener('resize', fit);

  /* ---------- start ---------- */
  if (FORCEP !== null && cur > 0) trans = { from: cur - 1, t0: 0, D: 1, forward: true };
  enterSteps(cur, 'load');
  buildSlide();
  fit();
  if (/[?&]overview=1/.test(Q)) toggleOverview(true);
  if (/[?&]notes=1/.test(Q)) toggleNotes(true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fontsIn = true; fitPanel(); tagLayout = null; Object.keys(cache).forEach(function (k) { cache[k].fits = {}; }); kick(); if (!trans) schedulePrep(PREP_DELAY); });
  function layoutInfo() {   // for checks: the current slide's tag boxes (stage px) and camera fit, once laid out
    var st = SLIDES[cur], sc = sceneOf(st), v = null;
    try { var s0 = stateOf(cur); v = s0.view ? [s0.view.dist / s0.inst.R, s0.view.ox, s0.view.oy] : null; } catch (e) { v = null; }
    return { n: st.n, settled: !trans, tags: (sc.tags || []).length, laid: !!tagLayout,
      boxes: tagLayout ? tagLayout.map(function (it) { return [it.d.at, Math.round(it.tx), Math.round(it.ty), it.w, it.h, Math.round(it.ax), Math.round(it.ay)]; }) : null, view: v };
  }
  window.DECK_DEBUG = { fsLog: fsLog, stateOf: stateOf, cache: cache, go: go, layout: layoutInfo, step: function () { return { i: stepI, all: stepAll }; },
    inkHooks: { begin: function () { inkQ = []; }, end: function (ms) { var q = inkQ || []; inkQ = null; q.forEach(function (c) { while (!inkStep(c, ms ? performance.now() + ms : Infinity)); }); } } };   // (deferred-ink check)
  if (/[?&]test=1/.test(Q)) setTimeout(selfTest, 300);
  /* ?layoutprobe=1 (used by the self-test inside an iframe): report this page's tag layout to the parent once it is laid out */
  if (/[?&]layoutprobe=1/.test(Q) && window.parent !== window) (function probe() {
    var L = layoutInfo();
    if (fontsReady() && !trans && (L.laid || !L.tags)) { try { window.parent.postMessage({ deck2probe: 1, info: L }, '*'); } catch (e) { /* ignore */ } return; }
    setTimeout(probe, 150);
  })();
  function selfTest() {
    var log = [], steps = [];
    function ok(name, cond, extra) { log.push((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' (' + extra + ')' : '')); }
    function key(k) { document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); }
    function click(x) { stage.dispatchEvent(new MouseEvent('click', { clientX: x, clientY: 300, bubbles: true })); }
    function n() { return SLIDES[cur].n; }
    function step(f, wait) { steps.push([f, wait || 50]); }
    step(function () { go(0, { force: true }); finish(); });
    step(function () { key('ArrowRight'); ok('ArrowRight -> slide 2', n() === 2, 'n=' + n()); ok('transition started', !!trans, trans ? 'D=' + trans.D : 'none'); });
    step(function () { ok('transition mid-way (p 0..1)', !!trans && performance.now() / 1000 - trans.t0 < trans.D, trans ? 'p=' + ((performance.now() / 1000 - trans.t0) / trans.D).toFixed(2) : 'ended'); }, 400);
    step(function () { ok('transition finished', !trans, 'frames drawn so far: ' + frames); }, 1600);
    function finish() { if (trans) trans.t0 = -1e9; settle(); }   // let a running transition end now (key-mapping checks)
    step(function () { key(' '); ok('Space -> next', n() === 3, 'n=' + n()); finish(); key('PageDown'); ok('PageDown -> next', n() === 4); finish(); key('Enter'); ok('Enter -> next', n() === 5); finish(); });
    step(function () { key('ArrowLeft'); ok('ArrowLeft -> previous', n() === 4); finish(); key('Backspace'); ok('Backspace -> previous', n() === 3); finish(); key('PageUp'); ok('PageUp -> previous', n() === 2); finish(); });
    step(function () { key('End'); ok('End -> last talk slide', cur === TALK_END - 1, 'n=' + n()); key('Home'); ok('Home -> first slide', cur === 0); });
    function panelFor() { var t = ((panelEl.querySelector('h1') || {}).textContent || '').replace(/\u00a0/g, ' '); for (var i = 0; i < SLIDES.length; i++) if (SLIDES[i].title === t) return i; return cur; }
    step(function () {   // the place is plain text only (no pictogram), on every slide with a place and on no other
      var bad = SLIDES.filter(function (s) { var p = placeOf(s, sceneOf(s)), want = !!(s.place && s.place.kind !== 'none' && !sceneOf(s).noMap && !/^Thank you/.test(s.title)); return !!(p && p.text) !== want; });
      ok('place label: plain text, none on title / thank-you / references', !bad.length && !document.getElementById('indicator') && !document.querySelector('#stage svg:not(#labels svg)') && !panelEl.querySelector('.where svg') && !!panelEl.querySelector('.where') === !!placeOf(SLIDES[panelFor()], sceneOf(SLIDES[panelFor()])),
        bad.length ? 'wrong on ' + bad.map(function (s) { return s.n; }).join(',') : 'ok on all ' + SLIDES.length);
    });
    step(function () { click(window.innerWidth * 0.8); ok('click right two thirds -> next', n() === 2); finish(); click(window.innerWidth * 0.1); ok('click left third -> previous', n() === 1); finish(); }, 350);
    step(function () { key('n'); ok('N opens notes', !notesEl.hidden); key('N'); ok('N closes notes', notesEl.hidden); });
    step(function () {
      key('o'); ok('O opens overview', !overviewEl.hidden && overviewEl.querySelectorAll('.ov-card').length === SLIDES.length, overviewEl.querySelectorAll('.ov-card').length + ' cards');
      var txt = overviewEl.textContent, ids = SLIDES.map(function (s) { return sceneOf(s).model; }).filter(function (m) { return m && txt.indexOf(m) >= 0; });
      ok('overview shows no model ids', !ids.length, ids.join(', '));
      ok('overview cards: number, colour bar, title', overviewEl.querySelectorAll('.ov-card .ov-n').length === SLIDES.length && overviewEl.querySelectorAll('.ov-card .ov-bar').length === SLIDES.length && overviewEl.querySelector('.ov-card .ov-t').textContent === SLIDES[0].title);
      ok('overview marks backup slides', overviewEl.querySelectorAll('.ov-b').length === SLIDES.filter(function (s) { return s.backup; }).length, overviewEl.querySelectorAll('.ov-b').length + ' marked');
      var nPic = overviewEl.querySelectorAll('.ov-card.has-pic').length;
      ok('overview: thumbnails only for slides already shown', nPic >= 1 && nPic <= Object.keys(thumbs).length, nPic + ' thumbnails');
      key('Escape'); ok('Escape closes overview', overviewEl.hidden);
    });
    var rejections = 0; window.addEventListener('unhandledrejection', function () { rejections++; });
    step(function () { var err = null; try { key('f'); } catch (e) { err = e; } ok('F handled without error (fullscreen itself needs a real user gesture)', !err); });
    step(function () {
      ok('F: a refused fullscreen request leaves no unhandled error and shows a hint', rejections === 0 && (fsElement() || /Fullscreen was refused/.test(hintEl.textContent)), fsElement() ? 'granted here' : 'refused or pending, hint: ' + (!hintEl.hidden));
      if (fsElement()) { var x = document.exitFullscreen || document.webkitExitFullscreen; try { var p = x.call(document); if (p && p.catch) p.catch(function () {}); } catch (e) { /* ignore */ } }
    }, 300);
    step(function () {
      toggleNotes(true); fsLeftAt = performance.now(); key('Escape'); var kept = !notesEl.hidden;
      fsLeftAt = -1e9; key('Escape');
      ok('Esc that leaves fullscreen does not also close notes; the next Esc does', kept && notesEl.hidden, 'kept=' + kept);
    }, 300);
    var blocked = false;
    step(function () {
      key('s'); blocked = !presenterWin;
      ok('S opens the presenter window, or shows the allow-pop-ups hint when blocked', (!!presenterWin && !presenterWin.closed) || (!hintEl.hidden && /pop-ups/.test(hintEl.textContent)), presenterWin ? 'opened' : 'blocked, hint: ' + !hintEl.hidden);
      if (blocked) ok('blocked-popup hint names the alternative (index.html?presenter=1 in a second window)', /index\.html\?presenter=1/.test(hintEl.textContent) && /second window/.test(hintEl.textContent));
    });
    step(function () { key('ArrowRight'); }, 900);
    step(function () {
      if (blocked) { log.push('SKIP presenter follows main window (popup blocked here: needs a real key press)'); return; }
      var txt = null; try { txt = presenterWin && presenterWin.document && presenterWin.document.querySelector('.pv-card h2'); txt = txt && txt.textContent; } catch (e) { txt = 'unreadable: ' + e.message; }
      ok('presenter follows main window', txt === SLIDES[cur].title, 'presenter shows: ' + txt);
    }, 1500);
    step(function () { ok('popup hint disappears after a few seconds', !blocked || hintEl.hidden); }, 7000);
    var i5 = -1; SLIDES.forEach(function (s, j) { if (s.n === 5) i5 = j; });
    var N5 = i5 > 0 && stepsOf(i5) ? stepsOf(i5).length : 0;
    function tagsAt(j) { var sc = sceneOf(SLIDES[cur]), good = true; (sc.tags || []).forEach(function (t, k) { var ap = curAppear[k], want = !ap ? 1 : (ap > j ? 0 : (ap === j ? 1 : QUIET)); if (Math.abs(tagTarget(sc, k) - want) > 1e-6) good = false; }); return good; }
    function tagsAll() { var sc = sceneOf(SLIDES[cur]); return (sc.tags || []).every(function (t, k) { return tagTarget(sc, k) === 1; }); }
    if (N5) {
      step(function () { toggleOverview(false); go(i5 - 1, { force: true }); finish(); }, 300);
      step(function () { key('ArrowRight'); ok('steps: slide 5 entered forwards starts calm (step 0, no step tags, no emphasis)', n() === 5 && stepI === 0 && !stepAll && tagsAt(0) && !stateOf(cur).focus, 'n=' + n() + ' step=' + stepI); }, 1300);
      step(function () {
        var good = true; for (var j = 1; j <= N5; j++) { key('ArrowRight'); if (n() !== 5 || stepI !== j || !tagsAt(j)) good = false; }
        ok('steps: next reveals steps 1..' + N5 + ' on the same slide, tags follow', good, 'step=' + stepI);
        ok('steps: one dot per step, current dot marked', stepsEl.querySelectorAll('i').length === N5 && stepsEl.querySelectorAll('i.cur').length === 1 && !stepsEl.hidden);
        ok('steps: emphasis set on the last step', !!stateOf(cur).focus);
      }, 1500);
      step(function () { key('ArrowRight'); ok('steps: next after the last step -> slide 6', n() === 6, 'n=' + n()); }, 600);
      step(function () { key('ArrowLeft'); ok('steps: entering slide 5 backwards shows all steps, no emphasis', n() === 5 && stepAll && tagsAll() && !stateOf(cur).focus, 'n=' + n()); }, 1300);
      step(function () {
        var good = true; for (var j = N5 - 1; j >= 0; j--) { key('ArrowLeft'); if (n() !== 5 || stepI !== j || stepAll || !tagsAt(j)) good = false; }
        ok('steps: previous steps back ' + (N5 - 1) + '..0', good, 'step=' + stepI);
        key('ArrowLeft'); ok('steps: previous at step 0 -> slide 4', n() === 4, 'n=' + n());
      }, 1300);
      step(function () { key('ArrowRight'); }, 1300);
      step(function () { click(window.innerWidth * 0.8); ok('steps: click in the right zone reveals the next step', n() === 5 && stepI === 1, 'step=' + stepI); click(window.innerWidth * 0.1); ok('steps: click in the left zone steps back', n() === 5 && stepI === 0, 'step=' + stepI); }, 1500);
      step(function () { go(i5 + 1); ok('slide without steps: no step dots, final state', stepsEl.hidden && stepAll); finish(); key('ArrowRight'); ok('slide without steps: next goes straight on', n() === SLIDES[i5 + 2].n, 'n=' + n()); }, 300);
      /* input during a running transition (slide 4 -> 5, the heavy model): kept, applied once at the end, never lost */
      step(function () { go(i5 - 1, { force: true }); finish(); }, 300);
      step(function () { key('ArrowRight'); }, 300);
      step(function () { key('ArrowRight'); ok('pending: next during the 4 -> 5 transition is kept, not applied yet', n() === 5 && stepI === 0 && !!trans && pendingNav === 1, 'n=' + n() + ' step=' + stepI + ' pending=' + pendingNav); }, 150);
      step(function () { ok('pending: applied exactly once when the transition ends (step 1, not 2)', n() === 5 && stepI === 1 && !trans && pendingNav === 0, 'n=' + n() + ' step=' + stepI); }, 1400);
      step(function () { go(i5 - 1, { force: true }); finish(); }, 300);
      step(function () { key('ArrowRight'); }, 300);
      step(function () { key('ArrowRight'); key('ArrowRight'); key('ArrowRight'); ok('pending: several presses during one transition keep at most one', pendingNav === 1); }, 150);
      step(function () { ok('pending: at most one applied (step 1)', n() === 5 && stepI === 1, 'n=' + n() + ' step=' + stepI); }, 1400);
      step(function () { go(i5 - 1, { force: true }); finish(); }, 300);
      step(function () { key('ArrowRight'); }, 300);
      step(function () { key('ArrowRight'); key('ArrowLeft'); ok('pending: opposite press cancels the pending one', pendingNav === 0); }, 150);
      step(function () { ok('pending: after cancel the slide arrives calm (step 0)', n() === 5 && stepI === 0, 'n=' + n() + ' step=' + stepI); }, 1400);
      step(function () { go(i5 - 1, { force: true }); finish(); }, 300);
      step(function () { key('ArrowRight'); }, 300);
      step(function () { key('ArrowLeft'); }, 150);
      step(function () { ok('pending: previous during the transition is applied at its end (back to slide 4)', n() === 4, 'n=' + n()); }, 1400);
      step(function () { finish(); go(i5 - 1, { force: true }); finish(); }, 1400);
      step(function () {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', repeat: true, bubbles: true }));
        ok('key auto-repeat is ignored', n() === 4 && !pendingNav, 'n=' + n());
        key('ArrowRight'); click(window.innerWidth * 0.8);
        ok('one press = one action: a click right after a nav key is not counted again', n() === 5 && !pendingNav, 'n=' + n() + ' pending=' + pendingNav);
      }, 300);
      step(function () { ok('...and slide 5 still arrives calm (step 0)', n() === 5 && stepI === 0, 'step=' + stepI); }, 1400);
    }
    /* presenter view without a popup. (a) The ?presenter=1 view rendered into this page with a real second link;
     * (b) a real ?presenter=1 page in an iframe: no opener, so only BroadcastChannel / storage events connect it. */
    var pv = null, pvBox = null, pvLink = null, expect = null, pvMsg = null, viaBefore = '';
    function pq(s) { var e = pvBox && pvBox.querySelector(s); return e ? e.textContent : null; }
    function expectNext() { var st = stepsOf(cur); return st && !stepAll && stepI < st.length ? { i: cur, s: stepI + 1 } : { i: cur + 1, s: 0 }; }
    step(function () {
      toggleNotes(false); toggleOverview(false); go(i5 > 0 ? i5 : 1, { force: true }); finish();
      pvBox = document.createElement('div'); pvBox.style.cssText = 'position:fixed;left:0;top:0;width:1200px;visibility:hidden'; document.body.appendChild(pvBox);
      pvLink = makeLink('pv');
      var s = SLIDES[cur], st = stepsOf(cur), sTxt = st ? (stepAll ? 'all ' + st.length + ' steps' : 'step ' + stepI + ' / ' + st.length) : null;
      pv = presenterView(pvBox, { embedded: true, link: pvLink, i: cur, step: st && !stepAll ? stepI : -1, steps: st ? st.length : 0 });
      ok('presenter view (?presenter=1): title', pq('.pv-card h2') === s.title, pq('.pv-card h2'));
      ok('presenter view: notes', (pq('.pv-notes') || '').indexOf(String(s.notes || '(no spoken text)').slice(0, 60)) >= 0);
      ok('presenter view: step badge', pq('.pv-step') === sTxt, pq('.pv-step') + ' want ' + sTxt);
      ok('presenter view: next label and next title', /^(Next slide|Next key: step)/.test(pq('.pv-next .pv-lab') || '') && pq('.pv-next h3') === (SLIDES[cur + 1] ? SLIDES[cur + 1].title : '(end)'), pq('.pv-next .pv-lab'));
      ok('presenter view: clock and idle timer', /^\d\d:\d\d$/.test(pq('.pv-clock') || '') && /^00:00/.test(pq('.pv-timer') || '') && /idle/.test(pvBox.querySelector('.pv-timer').className), pq('.pv-clock') + ' | ' + pq('.pv-timer'));
      ok('presenter view: shows "not connected" before any state arrives', pq('.pv-link') === 'not connected');
      pv.receive({ t: 'state', i: cur, step: st && !stepAll ? stepI : -1, steps: st ? st.length : 0 });   // first reply = what it shows: no advance
      var to = Math.min(SLIDES.length - 1, cur + 1);
      pvLink.recv({ deck2: 1, role: 'main', from: 'test', id: 'test:1', t: 'state', i: to, step: -1, steps: 0 }, 'test');
      ok('presenter view: a state message updates title, step badge, next, and starts the timer', pq('.pv-card h2') === SLIDES[to].title && !pvBox.querySelector('.pv-step') && !/idle/.test(pvBox.querySelector('.pv-timer').className) && pq('.pv-link') === 'connected', pq('.pv-card h2') + ' | ' + pq('.pv-timer'));
    });
    /* The BroadcastChannel inside one page. Not timed: under headless Chrome's --virtual-time-budget a same-page channel
     * message is held by the browser's scheduler (it arrived after 2.75 s of page clock, or not within 20 s when the
     * machine was busy), so a timed check passed only sometimes. Instead: the exact message the main link posts on its
     * channel is handed to the presenter link's channel handler, the code the browser calls on delivery. Real delivery
     * between two pages is checked end to end below (the ?presenter=1 frame). */
    step(function () {
      var mbc = link.channel, pbc = pvLink.channel, posted = null, err = null;
      if (!mbc || !pbc) { log.push('SKIP presenter view over BroadcastChannel inside one page (no BroadcastChannel in this browser)'); return; }
      mbc.postMessage = function (m) { posted = m; return BroadcastChannel.prototype.postMessage.call(this, m); };   // spy, still posts
      try { sendState(); } catch (e) { err = e; }
      delete mbc.postMessage;
      if (posted && !err) try { pbc.onmessage(new MessageEvent('message', { data: JSON.parse(JSON.stringify(posted)) })); } catch (e) { err = e; }
      var bcOk = !!posted && !err && posted.t === 'state' && posted.i === cur && (pvLink.via.channel || 0) > 0 && pq('.pv-card h2') === SLIDES[cur].title && pv.connected();
      ok('presenter view follows the main window: the state posted on the BroadcastChannel is applied by the presenter link', bcOk,
        err ? String(err) : posted ? 'posted state ' + posted.i + ', presenter shows ' + pq('.pv-card h2') : 'nothing posted on the channel');
      expect = expectNext(); viaBefore = JSON.stringify(link.via); pv.key('ArrowRight'); pvMsg = pv.lastSent();
      link.recv(pvMsg, 'test');   // same-page channel delivery is not timed (see above): hand the message over directly
    }, 50);
    step(function () { link.recv(JSON.parse(JSON.stringify(pvMsg)), 'window'); }, 300);   // the same message by a second transport
    step(function () {
      ok('"next" from the presenter view advances the main deck exactly once (duplicate delivery ignored)', cur === expect.i && stepI === expect.s && !pendingNav, 'n=' + n() + ' step=' + stepI + ' want i=' + expect.i + ' step=' + expect.s + ' via ' + viaBefore + ' -> ' + JSON.stringify(link.via));
      pv.destroy(); pvLink.close(); pvBox.remove();
    }, 1500);
    var fr = null, frShown = null, t1 = 0, e2e = false;
    step(function () {
      finish(); go(0, { force: true }); finish(); t1 = performance.now();
      link.onShown = function (m) { frShown = m; };
      fr = document.createElement('iframe');
      fr.src = location.href.split('#')[0].split('?')[0] + '?presenter=1&test=1#/' + SLIDES[cur].n;
      fr.style.cssText = 'position:fixed;right:0;bottom:0;width:960px;height:600px;border:0;opacity:0.02;pointer-events:none;z-index:99';
      document.body.appendChild(fr);
    });
    step(function () {
      var via = JSON.stringify(link.via).replace(/"/g, '');
      e2e = pvSeen > t1;
      if (!e2e) { log.push('SKIP end to end: a ?presenter=1 page in a frame never reached this window (no shared channel between these pages here; ' + via + ')'); return; }
      ok('end to end: a ?presenter=1 page finds the main window without opener', true, 'messages by ' + via);
      ok('end to end: presenter page shows the current slide and "connected"', !!frShown && frShown.i === cur && frShown.title === SLIDES[cur].title && frShown.connected, frShown ? frShown.title + ' connected=' + frShown.connected : 'no report');
      key('ArrowRight');
    }, 3000);
    step(function () {
      if (!e2e) return;
      finish();
      ok('end to end: presenter page follows the main window', !!frShown && frShown.i === cur && frShown.title === SLIDES[cur].title, frShown ? 'shows ' + frShown.title : 'no report');
      expect = expectNext(); link.post({ t: 'test-key', key: 'ArrowRight' });   // presses → inside the presenter page
    }, 1000);
    step(function () {
      if (!e2e) return;
      ok('end to end: → in the presenter page advances the main deck exactly once', cur === expect.i && stepI === expect.s && !pendingNav, 'n=' + n() + ' step=' + stepI + ' want i=' + expect.i + ' step=' + expect.s);
    }, 1800);
    step(function () {
      if (e2e) ok('end to end: presenter page follows that step', !!frShown && frShown.i === cur, frShown ? 'shows ' + frShown.title : '');
      link.onShown = null; if (fr) fr.remove();
    }, 600);
    /* live vs ?still=1: after arriving on slide 12 by "next" and on slide 24 by "previous", the tag boxes and the camera
     * fit equal those of a ?still=1 page of the same slide (loaded in an iframe that reports its layout by postMessage) */
    [[12, 11, 'ArrowRight', 'next'], [24, 25, 'ArrowLeft', 'previous']].forEach(function (cfg) {
      var got = null, fr2 = null, live = null;
      function idx(nn) { for (var q = 0; q < SLIDES.length; q++) if (SLIDES[q].n === nn) return q; return -1; }
      function onMsg(e) { if (e.data && e.data.deck2probe && e.data.info && e.data.info.n === cfg[0]) got = e.data.info; }
      step(function () { go(idx(cfg[1]), { force: true }); finish(); });
      step(function () { key(cfg[2]); }, 900);
      step(function () {
        if (!tagLayout) try { renderAt(performance.now() / 1000); } catch (e) { /* reported below */ }   // (headless may not have drawn a frame since the slide settled)
        live = layoutInfo();
        window.addEventListener('message', onMsg);
        fr2 = document.createElement('iframe'); fr2.style.cssText = 'position:fixed;left:0;top:0;width:' + window.innerWidth + 'px;height:' + window.innerHeight + 'px;opacity:0;pointer-events:none;border:0';
        fr2.src = location.href.split('#')[0].split('?')[0] + '?still=1&layoutprobe=1#/' + cfg[0]; document.body.appendChild(fr2);
      }, 2200);
      step(function () {
        window.removeEventListener('message', onMsg); if (fr2) fr2.remove();
        var bad = [];
        if (!got) bad.push('no layout from the ?still=1 page');
        else {
          if (live.n !== cfg[0] || !live.boxes || !got.boxes || live.boxes.length !== got.boxes.length) bad.push('boxes ' + JSON.stringify(live.boxes) + ' vs ' + JSON.stringify(got.boxes));
          else live.boxes.forEach(function (b, q) { var g2 = got.boxes[q]; if (Math.max(Math.abs(b[1] - g2[1]), Math.abs(b[2] - g2[2]), Math.abs(b[3] - g2[3]), Math.abs(b[4] - g2[4])) > 6) bad.push(b[0] + ' ' + b.slice(1) + ' vs ' + g2.slice(1)); });
          if (live.view && got.view && (Math.abs(live.view[0] - got.view[0]) > 2e-3 * got.view[0] || Math.abs(live.view[1] - got.view[1]) > 2e-3 || Math.abs(live.view[2] - got.view[2]) > 2e-3)) bad.push('fit ' + live.view + ' vs ' + got.view);
        }
        ok('live tags and fit on slide ' + cfg[0] + ' (arrived by ' + cfg[3] + ') equal ?still=1', !bad.length, bad.join('; ').slice(0, 300));
      }, 7000);
    });
    /* no leader through another tag's box, on every slide: the drawn leaders (anchor reprojected each frame) at the sway
     * phases 0, +max and -max, against the laid-out boxes of all the slide's tags (step tags included) */
    var lbBad = [], lbN = 0, lbSkip = [];
    SLIDES.forEach(function (s, i) {
      if (!(sceneOf(s).tags || []).length) return;
      step(function () { go(i, { force: true }); finish(); }, 30);
      step(function () {
        var st = stateOf(cur);
        if (!st.inst || !renderer) { lbSkip.push(s.n); return; }
        [0, Math.PI / 2 / 0.32, 3 * Math.PI / 2 / 0.32].forEach(function (ph, pi) {
          renderAt(t0 + ph);
          if (!tagLayout) { lbSkip.push(s.n); return; }
          var lines = labelsEl.querySelectorAll('svg line');
          tagLayout.forEach(function (it, k) {
            var ln = lines[k]; if (!ln || it.d.free) return;   // a free tag has no leader
            var a = { x: +ln.getAttribute('x1'), y: +ln.getAttribute('y1') }, b = { x: +ln.getAttribute('x2'), y: +ln.getAttribute('y2') };
            tagLayout.forEach(function (o, j) {
              if (j !== k && segBox(a, b, { x: o.tx, y: o.ty, w: o.w, h: o.h }, 0)) lbBad.push(s.n + ': "' + it.d.text + '" through "' + o.d.text + '"' + (pi ? (pi === 1 ? ' (sway +)' : ' (sway -)') : ''));
              /* ...nor within DOTM px of another tag's anchor dot (unless the two anchors themselves are that close) */
              var lo = lines[j], ox = lo ? +lo.getAttribute('x1') : NaN, oy = lo ? +lo.getAttribute('y1') : NaN;
              if (j !== k && lo && !o.d.free && (Math.abs(ox - a.x) > DOTM || Math.abs(oy - a.y) > DOTM) && segBox(a, b, { x: ox - DOTM, y: oy - DOTM, w: 2 * DOTM, h: 2 * DOTM }, 0)) lbBad.push(s.n + ': "' + it.d.text + '" within ' + DOTM + ' px of the dot of "' + o.d.text + '"' + (pi ? (pi === 1 ? ' (sway +)' : ' (sway -)') : ''));
            });
          });
        });
        lbN++;
      }, 30);
    });
    step(function () {
      var uniq = lbBad.filter(function (x, q) { return lbBad.indexOf(x) === q; });
      ok('no leader passes through another tag or within ' + DOTM + ' px of its anchor dot on any slide (' + lbN + ' slides with tags, rest pose and both sway extremes)', !uniq.length && !lbSkip.length, (uniq.join('; ') + (lbSkip.length ? ' not laid out: ' + lbSkip.join(',') : '')).slice(0, 600));
      go(0, { force: true }); finish();
    });
    step(function () { console.info('[test] ' + log.join(' | ')); document.title = 'TEST ' + (log.join(' | ').indexOf('FAIL') < 0 && log.join('').indexOf('ERROR') < 0 ? 'ALL PASS' : 'SOME FAIL'); });
    var k = 0;
    (function run() { if (k >= steps.length) return; var st = steps[k++]; setTimeout(function () { try { st[0](); } catch (e) { log.push('ERROR ' + e.message); } run(); }, st[1]); })();
  }

  /* ================= presenter view =================
   * presenterView() takes over the page (index.html?presenter=1, from the S popup or opened by hand in any tab).
   * presenterView(root, {embedded, link, i, step, steps}) renders into root without page-wide key handlers or
   * sessionStorage (used by the self-test). It follows the main window over the link and drives it with
   * → / Space / PageDown / Enter (next), ← / PageUp / Backspace (previous), Home / End. */
  function presenterView(root, opt) {
    opt = opt || {};
    var embedded = !!opt.embedded, TEST = /[?&]test=1/.test(Q) && !embedded;
    if (!root) { document.body.classList.add('presenter'); root = document.getElementById('presenter'); root.hidden = false; document.title = 'Presenter view'; }
    function stepsAt(j) { var sc = SLIDES[j] ? sceneOf(SLIDES[j]) : null; return sc && sc.steps ? sc.steps.length : 0; }
    var i = typeof opt.i === 'number' ? opt.i : idxFromHash(), shown = null, LIMIT = 25 * 60;   // talk limit: amber from 22:00 (LIMIT - 3 min), red from 25:00
    var pn = typeof opt.steps === 'number' ? opt.steps : stepsAt(i), ps = typeof opt.step === 'number' ? opt.step : (pn ? 0 : -1);   // before the first state: a step slide as entered forwards
    var link = opt.link || makeLink('pv'), lastSeen = 0, lastVia = '', born = Date.now(), timers = [], lastSent = null;
    if (!opt.link) link.peers = function () { return [window.opener]; };
    var canLink = link.bc || link.ls || !!window.opener;
    /* elapsed timer: starts on the first advance (slide or step change after the window opened), click resets it to
     * waiting; kept in sessionStorage so reloading this window does not lose it. Wall clock beside it. */
    var start = null;
    if (!embedded) try { start = +sessionStorage.getItem('deck-pv-start') || null; } catch (e) { start = null; }
    function saveStart() { if (embedded) return; try { if (start) sessionStorage.setItem('deck-pv-start', String(start)); else sessionStorage.removeItem('deck-pv-start'); } catch (e) { /* ignore */ } }
    function advanced() { if (!start) { start = Date.now(); saveStart(); tick(); } }
    function pad(x) { return ('0' + x).slice(-2); }
    function connected() { return !!lastSeen && Date.now() - lastSeen < 6500; }
    function nextLabel() { return pn && ps >= 0 && ps < pn ? 'Next key: step ' + (ps + 1) + ' / ' + pn + ' · then slide' : 'Next slide'; }
    function nowCard(s) {
      return '<div class="pv-card"><p class="pv-lab">Now' + (s.backup ? ' · backup' : '') + '</p><h2>' + esc(s.title) + '</h2>' +
        (s.sub ? '<p class="pv-sub">' + esc(s.sub) + '</p>' : '') + '<ul>' + s.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
        placeMarkup(s, sceneOf(s), 'pv-place') + '</div>';
    }
    function nextCard(s) {
      var lab = nextLabel();
      if (!s) return '<div class="pv-card pv-next"><p class="pv-lab">' + lab + '</p><h3>(end)</h3></div>';
      return '<div class="pv-card pv-next"><p class="pv-lab">' + lab + (s.backup ? ' · backup' : '') + '</p><h3>' + esc(s.title) + '</h3></div>';
    }
    function stepText() { return pn ? (ps < 0 ? 'all ' + pn + ' steps' : 'step ' + ps + ' / ' + pn) : ''; }
    function draw() {
      var s = SLIDES[i]; if (!s) return;
      shown = i + ':' + ps + ':' + pn;
      var stepTxt = stepText();
      root.innerHTML = '<div class="pv-top"><span class="pv-count">' + (i < TALK_END ? 'slide ' + (i + 1) + ' / ' + TALK_END : (s.backup ? 'backup' : 'after the talk')) + '</span>' +
        (stepTxt ? '<span class="pv-step">' + stepTxt + '</span>' : '') +
        '<span class="pv-link off">not connected</span>' +
        '<span class="pv-clock" title="time of day"></span><button type="button" class="pv-timer" title="elapsed talk time: starts on the first advance, click to reset"></button></div>' +
        '<p class="pv-warn" hidden>not connected to the slides: open both from the same folder</p>' +
        '<div class="pv-main"><div class="pv-col">' + nowCard(s) + nextCard(SLIDES[i + 1]) + '</div>' +
        '<div class="pv-notes">' + notesInner(s) + '</div></div>' +
        '<p class="pv-keys">→ / Space / PageDown / Enter next · ← / PageUp / Backspace previous (steps first) · Home / End · click the timer to reset it</p>';
      root.querySelector('.pv-timer').addEventListener('click', function () { start = null; saveStart(); tick(); });
      tick(); fitType();
    }
    function notesInner(s) {
      return '<div class="pv-txt"><p class="pv-lab">Notes</p><p>' + esc(s.notes || '(no spoken text)') + '</p>' + (s.trans ? '<p class="pv-trans"><b>Transition:</b> ' + esc(s.trans) + '</p>' : '') + '</div>';
    }
    /* type fitted to the window (full-window view only; the embedded test view has no fixed height): the notes get one
     * size for the whole deck, the largest (22-44 px) at which the deck's longest note fits the panel without
     * scrolling, so the size does not jump between slides; a current note that still overflows is fitted on its own.
     * The now card gets the largest size (15 px up to a cap of 16-24 px that grows with the window height, so short
     * slides do not jump far above the others) at which it fits above the next card. Re-run on resize, when the
     * "not connected" line appears or goes, and once the web fonts have loaded. */
    var longest = SLIDES.reduce(function (a, s) { return (s.notes || '').length + (s.trans || '').length > (a.notes || '').length + (a.trans || '').length ? s : a; }, SLIDES[0]);
    var notesFit = { key: '', px: 30 };
    function fitBox(el, lo, hi) {   // largest whole px in [lo, hi] at which el's content does not overflow it
      function fits(px) { el.style.fontSize = px + 'px'; return el.scrollHeight <= el.clientHeight + 1; }
      if (fits(hi)) return hi;
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (fits(mid)) lo = mid; else hi = mid; }
      fits(lo); return lo;
    }
    function fitType() {
      if (embedded) return;
      var nb = root.querySelector('.pv-notes'), now = root.querySelector('.pv-col > .pv-card');
      if (now && now.clientHeight) fitBox(now, 15, Math.max(16, Math.min(24, Math.round(window.innerHeight / 42))));
      if (!nb || !nb.clientHeight) return;
      var key = nb.clientWidth + 'x' + nb.clientHeight;
      if (key !== notesFit.key) {
        var html = nb.innerHTML; nb.innerHTML = notesInner(longest);
        notesFit = { key: key, px: fitBox(nb, 22, 44) };
        nb.innerHTML = html;
      }
      nb.style.fontSize = notesFit.px + 'px';
      if (nb.scrollHeight > nb.clientHeight + 1) fitBox(nb, 22, notesFit.px);
    }
    if (!embedded) {
      window.addEventListener('resize', fitType);
      var refit = function () { notesFit.key = ''; fitType(); };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
      if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', refit);   // ready can resolve before the fonts start loading
    }
    function report() {   // ?presenter=1&test=1 only: tells the main window's self-test what is on screen
      if (!TEST || !SLIDES[i]) return;
      link.post({ t: 'shown', i: i, title: SLIDES[i].title, step: stepText(), next: nextLabel(), connected: connected() });
    }
    function tick() {
      var d = new Date(), ck = root.querySelector('.pv-clock'), el = root.querySelector('.pv-timer'), lk = root.querySelector('.pv-link'), wn = root.querySelector('.pv-warn');
      if (ck) ck.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes());
      if (lk) {
        var on = connected();
        lk.className = 'pv-link ' + (on ? 'on' : 'off'); lk.textContent = on ? 'connected' : 'not connected';
        lk.title = on ? 'linked to the slides (' + lastVia + ')' : 'no message from the slides window yet';
        if (wn) {
          var wasHidden = wn.hidden;
          wn.hidden = on || (canLink && Date.now() - born < 3500);   // short grace while the first reply is on its way
          if (wn.hidden !== wasHidden) fitType();   // the line takes height from the columns
        }
      }
      if (!el) return;
      if (!start) { el.className = 'pv-timer idle'; el.innerHTML = '00:00 <small>starts on first advance</small>'; return; }
      var sec = Math.max(0, Math.floor((Date.now() - start) / 1000));
      el.className = 'pv-timer' + (sec >= LIMIT ? ' over' : (sec >= LIMIT - 180 ? ' warn' : ''));
      el.innerHTML = pad(Math.floor(sec / 60)) + ':' + pad(sec % 60) + ' <small>/ 25:00</small>';
    }
    timers.push(setInterval(tick, 500));
    function send(to) { lastSent = link.post({ t: 'nav', to: to }); return connected(); }   // not connected: also move this view locally
    var first = true;
    function receive(d) {
      var key = d.i + ':' + (typeof d.step === 'number' ? d.step : -1) + ':' + (d.steps || 0);
      if (key === shown) { first = false; tick(); return; }   // periodic reply, nothing changed: keep the notes' scroll position
      if (!first) advanced();
      first = false;
      i = d.i; ps = typeof d.step === 'number' ? d.step : -1; pn = d.steps || 0; draw();
    }
    function onKey(k) {
      if (k === 'ArrowRight' || k === ' ' || k === 'PageDown' || k === 'Enter') { if (!send('next')) { i = Math.min(SLIDES.length - 1, i + 1); ps = -1; pn = 0; advanced(); draw(); } return true; }
      if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') { if (!send('prev')) { i = Math.max(0, i - 1); ps = -1; pn = 0; draw(); } return true; }
      if (k === 'Home') { send(0); return true; }
      if (k === 'End') { send(TALK_END - 1); return true; }
      return false;
    }
    link.on = function (m, via) {
      if (m.t === 'test-key' && TEST) { onKey(m.key); return; }
      if (m.t !== 'state' || typeof m.i !== 'number' || !SLIDES[m.i]) return;
      lastSeen = Date.now(); lastVia = via;
      receive(m); report();
    };
    if (!embedded) {
      document.addEventListener('keydown', function (e) {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.repeat && /^(Arrow|Page| |Enter|Backspace)/.test(e.key)) { e.preventDefault(); return; }   // a held key is one press
        if (onKey(e.key)) e.preventDefault();
      });
      timers.push(setInterval(function () { link.post({ t: 'hello' }); }, 2000));   // finds the main window (again, after a reload)
    }
    draw(); report();
    if (!embedded) {   // ask at once, then every 250 ms until the first state arrives (the 2 s ping keeps going after that)
      link.post({ t: 'hello' });
      var askN = 0, ask = setInterval(function () { if (lastSeen || ++askN > 40) { clearInterval(ask); return; } link.post({ t: 'hello' }); }, 250);
      timers.push(ask);
    }
    return {
      root: root, receive: receive, key: onKey, connected: connected, lastSent: function () { return lastSent; },
      destroy: function () { timers.forEach(clearInterval); if (!opt.link) link.close(); }
    };
  }
})();
