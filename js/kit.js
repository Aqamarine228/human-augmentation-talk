/* Deck 2 · model kit, part 1: registry, palette, materials, ink (outlines), geometry builders.
 * Classic script, needs vendor/three.min.js and vendor/lines/*. Read KIT.md for the API; this file is the engine.
 */
(function () {
  'use strict';
  var T = THREE;
  if (T.ColorManagement) { if ('enabled' in T.ColorManagement) T.ColorManagement.enabled = true; else T.ColorManagement.legacyMode = false; }

  var DECK = window.DECK = window.DECK || {};
  DECK.models = DECK.models || {};
  /* register a model: DECK.model('id', function (kit) { return { group, ... }; }) */
  DECK.model = function (id, build) { DECK.models[id] = build; };

  var C = {
    blue: '#04316A', dark: '#041E42', light: '#D3DCF2', light2: '#A0B1C6',
    muscle: '#A32E42', vein: '#2B4C9F', brain: '#69478E', healthy: '#17705F',
    text: '#1A1A1A', grey: '#5E5E5E', stage: '#F7F9FC'
  };

  /* ---------- shared state the runtime updates ---------- */
  var SHARED = DECK.kitShared = { res: new T.Vector2(1920, 1080), lineScale: 1, lineMats: [], hullMats: [], env: null };
  DECK.setResolution = function (w, h) {
    SHARED.res.set(w, h); SHARED.lineScale = w / 1920;
    SHARED.lineMats.forEach(function (m) { m.resolution.set(w, h); m.linewidth = m.userData.px * SHARED.lineScale; });
    SHARED.hullMats.forEach(function (m) { m.uniforms.uRes.value.set(w, h); m.uniforms.uWidth.value = m.userData.px * SHARED.lineScale; });
  };

  /* ---------- environment map for metals (built once per renderer) ---------- */
  DECK.makeEnv = function (renderer) {
    var s = new T.Scene();
    var g = new T.SphereGeometry(10, 32, 16), col = [], p = g.attributes.position, c = new T.Color();
    for (var i = 0; i < p.count; i++) {
      var y = p.getY(i) / 10;
      c.set('#e9eef6').lerp(new T.Color(y > 0 ? '#ffffff' : '#8f9bb0'), Math.min(1, Math.abs(y) * 1.3));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    s.add(new T.Mesh(g, new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true })));
    function panel(x, y, z, w, h, k) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    }
    panel(-5, 6, 4, 6, 3, 3.2); panel(6, 3, 2, 2, 5, 1.8); panel(0, 4, -7, 8, 1.5, 1.5); panel(2, -2, 7, 5, 1, 0.9);
    var pm = new T.PMREMGenerator(renderer);
    SHARED.env = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return SHARED.env;
  };

  /* ---------- deterministic noise ---------- */
  function hash(x, y, z) { var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function noise3(x, y, z) {
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = smooth(x - xi), yf = smooth(y - yi), zf = smooth(z - zi);
    function l(a, b, t) { return a + (b - a) * t; }
    return l(l(l(hash(xi, yi, zi), hash(xi + 1, yi, zi), xf), l(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), xf), yf),
             l(l(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), xf), l(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), xf), yf), zf) * 2 - 1;
  }
  function fbm(x, y, z, oct) { var a = 0, f = 1, w = 0.5; for (var i = 0; i < (oct || 4); i++) { a += w * noise3(x * f, y * f, z * f); f *= 2.03; w *= 0.5; } return a; }
  /* ridged noise: 1 on thin crests, 0 in wide valleys; inverted it gives gyri (wide) separated by thin sulci */
  function gyri(x, y, z) {
    var n = Math.abs(noise3(x, y, z) + 0.45 * noise3(x * 2.1 + 5, y * 2.1, z * 2.1 - 3));
    return Math.min(1, n * 1.6);   // 0 at the sulcus line, 1 on the gyrus crown
  }
  var rnd = (function () { var s = 12345; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();

  /* ---------- procedural textures (cached) ---------- */
  var TEX = {};
  function canvasTex(key, w, h, draw, srgb) {
    if (TEX[key]) return TEX[key];
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    var t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
    if (srgb) { if ('colorSpace' in t) t.colorSpace = 'srgb'; else t.encoding = T.sRGBEncoding; }
    TEX[key] = t; return t;
  }
  function fibreTex() {   // fine fibres running along v (texture y)
    return canvasTex('fibre', 256, 256, function (g, w, h) {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 150; i++) {
        var x = rnd() * w, k = 90 + rnd() * 120 | 0;
        g.strokeStyle = 'rgb(' + k + ',' + k + ',' + k + ')'; g.lineWidth = 1 + rnd() * 2.5;
        g.beginPath(); g.moveTo(x, -10); g.bezierCurveTo(x + (rnd() - .5) * 8, h * .33, x + (rnd() - .5) * 8, h * .66, x, h + 10); g.stroke();
      }
    });
  }
  function grainTex() {
    return canvasTex('grain', 256, 256, function (g, w, h) {
      var d = g.createImageData(w, h);
      for (var i = 0; i < w * h; i++) { var v = 110 + fbm((i % w) / 18, Math.floor(i / w) / 18, 0.5, 3) * 90 + (rnd() - .5) * 30; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
      g.putImageData(d, 0, 0);
    });
  }
  function radialTex() {
    return canvasTex('radial', 256, 256, function (g, w, h) {
      var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
  }
  function shadowTex() {
    return canvasTex('shadow', 256, 256, function (g, w, h) {
      var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(4,30,66,0.30)'); gr.addColorStop(0.45, 'rgba(4,30,66,0.13)'); gr.addColorStop(1, 'rgba(4,30,66,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
  }

  /* ---------- materials ---------- */
  var MATS = {
    metal:     { color: '#c9cfd8', metalness: 1, roughness: 0.28 },
    steel:     { color: '#aeb6c2', metalness: 1, roughness: 0.38 },
    titanium:  { color: '#b7b2aa', metalness: 0.9, roughness: 0.42 },
    platinum:  { color: '#dfe3ea', metalness: 1, roughness: 0.18 },
    gold:      { color: '#d8b46a', metalness: 1, roughness: 0.3 },
    copper:    { color: '#c47a4a', metalness: 1, roughness: 0.32 },
    ceramic:   { color: '#f4f2ee', metalness: 0, roughness: 0.38, physical: { clearcoat: 0.6, clearcoatRoughness: 0.25 } },
    silicone:  { color: '#dfe6ef', metalness: 0, roughness: 0.62 },
    silicon:   { color: '#59647a', metalness: 0.35, roughness: 0.35 },
    polymer:   { color: '#2c3a52', metalness: 0, roughness: 0.42, physical: { clearcoat: 0.3, clearcoatRoughness: 0.4 } },
    shell:     { color: '#eef1f6', metalness: 0, roughness: 0.34, physical: { clearcoat: 0.5, clearcoatRoughness: 0.3 } },
    carbon:    { color: '#3a4250', metalness: 0.2, roughness: 0.36, physical: { clearcoat: 0.7, clearcoatRoughness: 0.15 } },
    rubber:    { color: '#3b4049', metalness: 0, roughness: 0.85 },
    bone:      { color: '#efe7d6', metalness: 0, roughness: 0.7 },
    muscle:    { color: '#dcaab2', metalness: 0, roughness: 0.6, fibre: true },
    tissueCut: { color: '#f1dfe1', metalness: 0, roughness: 0.85 },
    brain:     { color: '#e6dcec', metalness: 0, roughness: 0.72, physical: { sheen: 0.4, sheenRoughness: 0.6, sheenColor: '#ffffff' } },
    greyMatter:{ color: '#d9cde2', metalness: 0, roughness: 0.85 },
    whiteMatter:{ color: '#f6f2f7', metalness: 0, roughness: 0.85 },
    nerve:     { color: '#f1e6c9', metalness: 0, roughness: 0.55, fibre: true },
    veinWall:  { color: '#b9c5e4', metalness: 0, roughness: 0.5 },
    ink:       { color: C.blue, metalness: 0, roughness: 0.6 }
  };
  function mat(name, o) {
    var d = MATS[name] || MATS.shell; o = o || {};
    var phys = d.physical || o.physical;
    var p = { color: new T.Color(o.color || d.color), metalness: o.metalness !== undefined ? o.metalness : d.metalness, roughness: o.roughness !== undefined ? o.roughness : d.roughness, transparent: true, opacity: 1 };
    if (SHARED.env) p.envMap = SHARED.env;
    p.envMapIntensity = o.envMapIntensity !== undefined ? o.envMapIntensity : (p.metalness > 0.5 ? 1.0 : 0.55);
    if (phys) { var q = Object.assign({}, d.physical || {}, o.physical || {}); Object.keys(q).forEach(function (k) { p[k] = k === 'sheenColor' ? new T.Color(q[k]) : q[k]; }); }
    if (d.fibre || o.fibre) { var ft = fibreTex().clone(); ft.needsUpdate = true; ft.repeat.set(o.fibreRepeat ? o.fibreRepeat[0] : 3, o.fibreRepeat ? o.fibreRepeat[1] : 1); p.bumpMap = ft; p.bumpScale = o.bumpScale || 1.2; }
    if (o.grain) { var gt = grainTex().clone(); gt.needsUpdate = true; gt.repeat.set(o.grain, o.grain); p.bumpMap = gt; p.bumpScale = o.bumpScale || 0.6; }
    if (o.emissive) { p.emissive = new T.Color(o.emissive); p.emissiveIntensity = o.emissiveIntensity || 0.35; }
    if (o.vertexColors) p.vertexColors = true;
    if (o.side) p.side = o.side;
    if (o.flatShading) p.flatShading = true;
    var m = phys ? new T.MeshPhysicalMaterial(p) : new T.MeshStandardMaterial(p);
    m.userData.kind = name;
    return m;
  }
  /* accent material: a device part or tissue in a place colour, lit */
  function accent(color, o) { o = o || {}; return mat('shell', Object.assign({ color: color, roughness: 0.4, emissive: color, emissiveIntensity: 0.18 }, o)); }
  /* tinted glass with a fresnel rim: transparent in the middle, denser at grazing angles */
  function glass(color, o) {
    o = o || {};
    var m = new T.MeshPhysicalMaterial({ color: new T.Color(color || '#dfe6f2'), metalness: 0, roughness: o.roughness !== undefined ? o.roughness : 0.18,
      transparent: true, opacity: o.opacity !== undefined ? o.opacity : 0.22, depthWrite: true, side: T.FrontSide, clearcoat: 1, clearcoatRoughness: 0.12,
      envMap: SHARED.env, envMapIntensity: 0.9 });
    var rim = o.rim !== undefined ? o.rim : 2.4;
    m.onBeforeCompile = function (sh) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <output_fragment>',
        '#include <output_fragment>\n float frK = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);\n gl_FragColor.a = clamp(opacity * (0.55 + ' + rim.toFixed(2) + ' * frK), 0.0, 1.0);')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n float frK = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);\n gl_FragColor.a = clamp(opacity * (0.55 + ' + rim.toFixed(2) + ' * frK), 0.0, 1.0);');
    };
    m.userData.kind = 'glass'; m.userData.glass = true;
    return m;
  }
  /* body skin: ONE shared look for every head, neck, torso, arm and hand in the deck (calm, slightly cool, translucent
   * with real body; density = opacity * (0.55 + rim * fresnel): ~0.55 at the centre, 1 at grazing angles). Change it here only. */
  var SKIN = { color: '#8a9ec1', opacity: 1.0, rim: 1.6, clearcoat: 0.35, env: 0.55, ink: { hull: 1.8, edges: false, opacity: 0.9 } };
  /* the skin TINTS what lies behind it (multiplies) instead of covering it: the body reads as a cool grey-blue volume on the
   * white stage while organs, devices and pulses inside keep their full saturation. Over empty canvas it acts as if the stage
   * were white (src * (1 - dstAlpha)), so no dark fill; the faint end of the tint is the stage colour, so fades do not glow. */
  function skin(o) {
    o = o || {};
    var m = glass(o.color || SKIN.color, { opacity: o.opacity != null ? o.opacity : SKIN.opacity, rim: o.rim != null ? o.rim : SKIN.rim }), prev = m.onBeforeCompile;
    m.clearcoat = SKIN.clearcoat; m.envMapIntensity = SKIN.env;
    m.onBeforeCompile = function (sh, r) {
      prev.call(this, sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <premultiplied_alpha_fragment>', 'gl_FragColor = vec4(mix(vec3(0.975, 0.98, 0.99), clamp(gl_FragColor.rgb, 0.0, 1.0), clamp(gl_FragColor.a, 0.0, 1.0)), 1.0);');
    };
    m.premultipliedAlpha = false; m.blending = T.CustomBlending; m.blendEquation = T.AddEquation;
    m.blendSrc = T.OneMinusDstAlphaFactor; m.blendDst = T.SrcColorFactor; m.blendSrcAlpha = T.OneMinusDstAlphaFactor; m.blendDstAlpha = T.OneFactor;
    m.userData.skin = true; return m;
  }
  function basic(color, o) { o = o || {}; return new T.MeshBasicMaterial({ toneMapped: false, color: new T.Color(color), transparent: true, opacity: o.opacity !== undefined ? o.opacity : 1, depthWrite: o.depthWrite !== undefined ? o.depthWrite : true }); }

  /* ---------- ink: inverted-hull silhouettes + fat-line crease edges ---------- */
  var HULL_VS = [
    'attribute vec3 sNormal;', 'uniform float uWidth; uniform vec2 uRes;',
    'void main() {',
    '  mat4 mv = modelViewMatrix;',
    '  #ifdef USE_INSTANCING', '  mv = modelViewMatrix * instanceMatrix;', '  #endif',
    '  vec4 clip = projectionMatrix * mv * vec4(position, 1.0);',
    '  vec3 n = normalize(mat3(mv) * sNormal);',
    '  vec2 sn = (projectionMatrix * vec4(n, 0.0)).xy;',
    '  float L = length(sn); if (L > 1e-5) sn /= L;',
    '  clip.xy += sn * uWidth * clip.w * 2.0 / uRes;',
    '  clip.z += 0.00002 * clip.w;',
    '  gl_Position = clip;', '}'].join('\n');
  var HULL_FS = 'uniform vec3 uColor; uniform float uOpacity; void main(){ gl_FragColor = vec4(uColor, uOpacity); }';
  function hullMat(color, px, opacity) {
    px = Math.min(2.0, Math.max(1.2, px));   // one outline weight band across all models
    var m = new T.ShaderMaterial({ vertexShader: HULL_VS, fragmentShader: HULL_FS, side: T.BackSide, transparent: true,
      uniforms: { uWidth: { value: px * SHARED.lineScale }, uRes: { value: SHARED.res.clone() }, uColor: { value: new T.Color(color) }, uOpacity: { value: opacity } } });
    m.userData.px = px; m.userData.hull = true; m.userData.baseOpacity = opacity;
    if (m.uniforms.uColor.value.convertLinearToSRGB) m.uniforms.uColor.value.convertLinearToSRGB();   // shader writes raw values: store display colour
    SHARED.hullMats.push(m);
    return m;
  }
  function lineMat(color, px, opacity) {
    var m = new T.LineMaterial({ color: new T.Color(color).getHex(), linewidth: px * SHARED.lineScale, transparent: true, opacity: opacity, depthWrite: false });
    m.toneMapped = false; m.resolution.copy(SHARED.res); m.userData.px = px; m.userData.baseOpacity = opacity; m.userData.line = true;
    SHARED.lineMats.push(m);
    return m;
  }
  function smoothNormals(geo) {
    if (geo.attributes.sNormal) return;
    var p = geo.attributes.position, n = geo.attributes.normal, map = {}, keys = new Array(p.count), q = 1e4;
    for (var i = 0; i < p.count; i++) {
      var k = Math.round(p.getX(i) * q) + '_' + Math.round(p.getY(i) * q) + '_' + Math.round(p.getZ(i) * q);
      keys[i] = k; var a = map[k] || (map[k] = [0, 0, 0]);
      a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i);
    }
    var out = new Float32Array(p.count * 3);
    for (i = 0; i < p.count; i++) { var s = map[keys[i]], l = Math.hypot(s[0], s[1], s[2]) || 1; out[i * 3] = s[0] / l; out[i * 3 + 1] = s[1] / l; out[i * 3 + 2] = s[2] / l; }
    geo.setAttribute('sNormal', new T.BufferAttribute(out, 3));
  }
  /* ---------- resumable work (deck.js prepares the next slide in idle time; see KIT.md) ----------
   * Same loops and arithmetic as smoothNormals() and THREE.EdgesGeometry (r147), cut into slices: step(until) works until
   * performance.now() > until (after at least one slice) and returns true when finished. smoothNormalsJob sets the
   * sNormal attribute (ink then skips smoothNormals); edgesJob leaves its segments in SHARED.edgesPre for the next ink of
   * that geometry with the same angle (ink then skips EdgesGeometry). */
  SHARED.edgesPre = typeof WeakMap === 'function' ? new WeakMap() : null;
  function smoothNormalsJob(geo) {
    var p = geo.attributes.position, n = geo.attributes.normal, map = {}, keys = new Array(p.count), q = 1e4, i = 0, ph = 0, out = null;
    return { step: function (until) {
      if (geo.attributes.sNormal) return true;
      for (var c = 0; ; c++) {
        if (c >= 2048 && (c & 2047) === 0 && performance.now() > until) return false;
        if (ph === 0) {
          if (i >= p.count) { ph = 1; i = 0; out = new Float32Array(p.count * 3); continue; }
          var k = Math.round(p.getX(i) * q) + '_' + Math.round(p.getY(i) * q) + '_' + Math.round(p.getZ(i) * q);
          keys[i] = k; var a = map[k] || (map[k] = [0, 0, 0]);
          a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); i++;
        } else {
          if (i >= p.count) { geo.setAttribute('sNormal', new T.BufferAttribute(out, 3)); return true; }
          var s = map[keys[i]], l = Math.hypot(s[0], s[1], s[2]) || 1; out[i * 3] = s[0] / l; out[i * 3 + 1] = s[1] / l; out[i * 3 + 2] = s[2] / l; i++;
        }
      }
    } };
  }
  function edgesJob(geo, deg) {
    var precision = Math.pow(10, 4), thresholdDot = Math.cos(T.MathUtils.DEG2RAD * deg), indexAttr = geo.getIndex(), pa = geo.getAttribute('position');
    var indexCount = indexAttr ? indexAttr.count : pa.count, indexArr = [0, 0, 0], vertKeys = ['a', 'b', 'c'], hashes = new Array(3), edgeData = {}, vertices = [];
    var tri = new T.Triangle(), nrm = new T.Vector3(), v0 = new T.Vector3(), v1 = new T.Vector3(), t = 0, done = false;
    function hash(v) { return Math.round(v.x * precision) + ',' + Math.round(v.y * precision) + ',' + Math.round(v.z * precision); }
    return { step: function (until) {
      if (done) return true;
      for (var c = 0; t < indexCount; t += 3, c++) {
        if (c >= 512 && (c & 511) === 0 && performance.now() > until) return false;
        if (indexAttr) { indexArr[0] = indexAttr.getX(t); indexArr[1] = indexAttr.getX(t + 1); indexArr[2] = indexAttr.getX(t + 2); }
        else { indexArr[0] = t; indexArr[1] = t + 1; indexArr[2] = t + 2; }
        tri.a.fromBufferAttribute(pa, indexArr[0]); tri.b.fromBufferAttribute(pa, indexArr[1]); tri.c.fromBufferAttribute(pa, indexArr[2]);
        tri.getNormal(nrm);
        hashes[0] = hash(tri.a); hashes[1] = hash(tri.b); hashes[2] = hash(tri.c);
        if (hashes[0] === hashes[1] || hashes[1] === hashes[2] || hashes[2] === hashes[0]) continue;
        for (var j = 0; j < 3; j++) {
          var jn = (j + 1) % 3, h0 = hashes[j], h1 = hashes[jn], a = tri[vertKeys[j]], b = tri[vertKeys[jn]], hk = h0 + '_' + h1, rk = h1 + '_' + h0;
          if (rk in edgeData && edgeData[rk]) {
            if (nrm.dot(edgeData[rk].normal) <= thresholdDot) { vertices.push(a.x, a.y, a.z); vertices.push(b.x, b.y, b.z); }
            edgeData[rk] = null;
          } else if (!(hk in edgeData)) edgeData[hk] = { index0: indexArr[j], index1: indexArr[jn], normal: nrm.clone() };
        }
      }
      for (var key in edgeData) if (edgeData[key]) {
        v0.fromBufferAttribute(pa, edgeData[key].index0); v1.fromBufferAttribute(pa, edgeData[key].index1);
        vertices.push(v0.x, v0.y, v0.z); vertices.push(v1.x, v1.y, v1.z);
      }
      if (SHARED.edgesPre) SHARED.edgesPre.set(geo, { deg: deg, v: vertices });
      done = true; edgeData = null;
      return true;
    } };
  }
  function edgesOf(g, deg) {
    var pre = SHARED.edgesPre && SHARED.edgesPre.get(g);
    if (!pre || pre.deg !== deg) return new T.EdgesGeometry(g, deg);
    SHARED.edgesPre.delete(g);
    var eg = new T.BufferGeometry(); eg.setAttribute('position', new T.Float32BufferAttribute(pre.v, 3));
    return eg;
  }
  /* step(name, fn): fn() returns a geometry or an array and has no side effects. In an idle build its result is kept
   * (keyed by call order) so a resumed build gets a copy instead of computing it again; the build may pause before it.
   * job(name): {S, tick()}: S is an object kept across the attempts of one idle build (fresh otherwise); a long loop
   * keeps its progress in S and calls tick() once per iteration, which pauses the build when the slice is used up. */
  function step(name, fn) {
    var Y = DECK.buildSlice;
    if (!Y) return fn();
    var key = name + (Y.seq++), M = Y.memo[key];
    if (M) { Y.seq += M.n; return M.v.clone ? M.v.clone() : M.v.slice(); }   // (skip the keys fn used, so later keys stay the same)
    if (Y.busy && performance.now() > Y.until) throw Y.YIELD;
    if (!Y.started) { Y.started = true; Y.until = Math.max(Y.until, performance.now() + 8); }   // at least 8 ms of new work per attempt
    var s0 = Y.seq, v = fn(); Y.memo[key] = { v: v.clone ? v.clone() : v.slice(), n: Y.seq - s0 }; Y.busy = true;
    return v;
  }
  function job(name) {
    var Y = DECK.buildSlice, n = 0;
    if (!Y) return { S: {}, tick: function () {}, idle: false };
    var key = name + (Y.seq++), S = Y.memo[key] || (Y.memo[key] = {});
    return { S: S, idle: true, tick: function () {
      if (!Y.started) { Y.started = true; Y.until = Math.max(Y.until, performance.now() + 8); }   // at least 8 ms of new work per attempt
      if (++n >= 256 && (n & 255) === 0 && performance.now() > Y.until) { Y.busy = true; throw Y.YIELD; } } };
  }
  /* ink(object, {hull: px|false, edges: degrees|false, color, opacity, edgePx})
   * hull: silhouette width in px at 1080p (default 2.2), edges: crease threshold angle (default 32; false for organic shapes). */
  function ink(root, o) {
    o = o || {};
    var hullPx = o.hull === undefined ? 2.2 : o.hull, edgeDeg = o.edges === undefined ? 32 : o.edges;
    var color = o.color || C.blue, op = o.opacity !== undefined ? o.opacity : 1, edgePx = o.edgePx || 1.3;
    var list = [];
    root.traverse(function (m) { if (m.isMesh && !m.userData.noInk && !m.userData.inkOf) list.push(m); });
    list.forEach(function (m) {
      var g = m.geometry; if (!g.attributes.normal) g.computeVertexNormals();
      if (hullPx) {
        smoothNormals(g);
        var hm = hullMat(color, hullPx, op), h;
        if (m.isInstancedMesh) { h = new T.InstancedMesh(g, hm, m.count); h.instanceMatrix = m.instanceMatrix; }
        else h = new T.Mesh(g, hm);
        h.userData.inkOf = m; h.renderOrder = (m.renderOrder || 0) + 1; h.frustumCulled = false; h.raycast = function () {};
        m.add(h);
      }
      if (edgeDeg && !m.isInstancedMesh) {
        var eg = edgesOf(g, edgeDeg);
        if (eg.attributes.position.count > 1) {
          var lg = new T.LineSegmentsGeometry().fromEdgesGeometry(eg), ln = new T.LineSegments2(lg, lineMat(color, edgePx, op * 0.9));
          ln.userData.inkOf = m; ln.renderOrder = (m.renderOrder || 0) + 1; ln.raycast = function () {};
          m.add(ln);
        }
        eg.dispose();
      }
    });
    return root;
  }
  /* explicit polyline in ink (for leader-free details: seams, engraved rings) */
  function inkLine(points, o) {
    o = o || {}; var arr = [];
    for (var i = 0; i < points.length - 1; i++) arr.push(points[i].x, points[i].y, points[i].z, points[i + 1].x, points[i + 1].y, points[i + 1].z);
    if (o.closed) { var a = points[points.length - 1], b = points[0]; arr.push(a.x, a.y, a.z, b.x, b.y, b.z); }
    var g = new T.LineSegmentsGeometry(); g.setPositions(arr);
    var l = new T.LineSegments2(g, lineMat(o.color || C.blue, o.px || 1.2, o.opacity !== undefined ? o.opacity : 0.9));
    l.renderOrder = o.renderOrder || 1; return l;
  }

  /* ---------- geometry builders ---------- */
  function V(x, y, z) { return new T.Vector3(x, y, z); }
  function V2(x, y) { return new T.Vector2(x, y); }
  /* generic parametric grid: fn(u, v, target) with u,v in [0,1]; returns BufferGeometry with uv and normals */
  function param(fn, nu, nv, o) {
    o = o || {};
    var pos = [], uv = [], idx = [], t = new T.Vector3();
    if (o.slice && DECK.buildSlice) {   // o.slice (fn without side effects): resumable in an idle build, same values in the same order
      var J = job('param'), S = J.S, KN = (nu + 1) * (nv + 1);
      if (S.g) return S.g.clone();   // finished in an earlier attempt
      if (S.pos) { pos = S.pos; uv = S.uv; } else { S.pos = pos; S.uv = uv; S.k = 0; }
      for (; S.k < KN; S.k++) { J.tick(); var jj = Math.floor(S.k / (nu + 1)), ii = S.k - jj * (nu + 1); fn(ii / nu, jj / nv, t); pos.push(t.x, t.y, t.z); uv.push(ii / nu, jj / nv); }
    } else
    for (var j = 0; j <= nv; j++) for (var i = 0; i <= nu; i++) { fn(i / nu, j / nv, t); pos.push(t.x, t.y, t.z); uv.push(i / nu, j / nv); }
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) {
      var a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      if (o.flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals();
    if (S && S.k >= KN) { S.g = g.clone(); S.pos = S.uv = null; }
    return g;
  }
  /* profile: array of [r, y]; returns LatheGeometry (segments, phiStart, phiLength) */
  function lathe(profile, seg, phiStart, phiLength) {
    return new T.LatheGeometry(profile.map(function (p) { return V2(Math.max(0, p[0]), p[1]); }), seg || 64, phiStart || 0, phiLength === undefined ? Math.PI * 2 : phiLength);
  }
  /* smooth a coarse profile with a Catmull-Rom curve (keeps the designer's few control points readable) */
  function smoothProfile(pts, n) {
    var c = new T.SplineCurve(pts.map(function (p) { return V2(p[0], p[1]); })), out = c.getSpacedPoints(n || 64);
    return out.map(function (p) { return [p.x, p.y]; });
  }
  /* lathe solid or shell cut open by a wedge (the cut faces are separate meshes with their own material)
   * outer: profile [r,y]; inner: optional inner profile (same length) for a shell; phi0/phiLen: kept wedge (radians).
   * returns Group { outer, inner?, cuts[] } */
  function latheCut(outer, o) {
    o = o || {};
    var seg = o.seg || 72, phi0 = o.phi0 || 0, phiLen = o.phiLen === undefined ? Math.PI * 1.5 : o.phiLen, inner = o.inner;
    var g = new T.Group();
    var mo = new T.Mesh(lathe(outer, seg, phi0, phiLen), o.mat); g.add(mo); g.userData.outer = mo;
    if (inner) {
      var gi = lathe(inner, seg, phi0, phiLen); flipFaces(gi);
      var mi = new T.Mesh(gi, o.innerMat || o.mat); g.add(mi);
    }
    [phi0, phi0 + phiLen].forEach(function (phi, k) {
      var pos = [], n = outer.length, idx = [];
      for (var i = 0; i < n; i++) {
        var ro = outer[i][0], y = outer[i][1], ri = inner ? inner[i][0] : 0, yi = inner ? inner[i][1] : outer[i][1];
        pos.push(Math.sin(phi) * ro, y, Math.cos(phi) * ro, Math.sin(phi) * ri, yi, Math.cos(phi) * ri);
      }
      for (i = 0; i < n - 1; i++) { var a = i * 2, b = a + 1, c = a + 2, d = a + 3; if (k === 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
      var cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cg.setIndex(idx); cg.computeVertexNormals();
      var cm = new T.Mesh(cg, o.cutMat || o.mat); cm.userData.cut = true; if (o.cutMat) o.cutMat.side = T.DoubleSide; g.add(cm);
    });
    return g;
  }
  function flipFaces(g) {
    var ix = g.index;
    if (ix) { for (var i = 0; i < ix.count; i += 3) { var a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); } ix.needsUpdate = true; }
    var n = g.attributes.normal; if (n) { for (i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); n.needsUpdate = true; }
    return g;
  }
  /* rounded box (true fillets): subdivided box whose vertices are pushed onto a rounded hull */
  function roundBox(w, h, d, r, s) {
    s = s || 6; r = Math.min(r, w / 2, h / 2, d / 2);
    var g = new T.BoxGeometry(w, h, d, s * 2, s * 2, s * 2), p = g.attributes.position, v = new T.Vector3(), c = new T.Vector3();
    var hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z)));
      v.sub(c); if (v.lengthSq() > 0) v.setLength(r); v.add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g;
  }
  /* extruded rounded-rectangle or custom 2D shape with bevel (bevelled plates, housings) */
  function roundRectShape(w, h, r) {
    var s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  function extrude(shape, depth, bevel, o) {
    o = o || {};
    var g = new T.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: o.bevelSegments || 3, curveSegments: o.curveSegments || 16 });
    g.translate(0, 0, -depth / 2); return g;
  }
  /* tube along a curve with radius function r(t) (t 0..1), capped ends */
  function tube(curve, r, o) {
    o = o || {};
    var n = o.seg || 96, rad = o.radial || 12, rf = typeof r === 'function' ? r : function () { return r; };
    var frames = curve.computeFrenetFrames(n, false), P = new T.Vector3();
    var g = param(function (u, v, t) {
      var i = Math.round(v * n), ang = u * Math.PI * 2, rr = rf(v);
      curve.getPointAt(v, P);
      t.copy(P).addScaledVector(frames.normals[i], Math.cos(ang) * rr).addScaledVector(frames.binormals[i], Math.sin(ang) * rr);
    }, rad, n, { flip: true });
    if (o.caps !== false) {
      var parts = [g];
      [0, 1].forEach(function (e) {
        var rr = rf(e); if (rr <= 1e-5) return;
        var cap = new T.SphereGeometry(rr, rad, Math.max(3, rad / 3 | 0), 0, Math.PI * 2, 0, Math.PI / 2);
        var p = curve.getPointAt(e), tan = curve.getTangentAt(e).multiplyScalar(e ? 1 : -1);
        cap.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), tan)); cap.translate(p.x, p.y, p.z);
        parts.push(cap.toNonIndexed());
      });
      if (parts.length > 1) { parts[0] = parts[0].toNonIndexed(); g = merge(parts); }
    }
    return g;
  }
  function merge(geos) {
    var list = geos.map(function (g) { if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals(); return g; });
    var n = list.reduce(function (s, g) { return s + g.attributes.position.count; }, 0);
    var pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), o = 0;
    list.forEach(function (g) {
      var c = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      o += c;
    });
    var out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('uv', new T.BufferAttribute(uv, 2));
    return out;
  }
  /* helix curve: radius, pitch (rise per turn), turns, optional phase; returns Curve along +y */
  function helix(radius, pitch, turns, o) {
    o = o || {}; var phase = o.phase || 0, c = new T.Curve();
    c.getPoint = function (t, tgt) { tgt = tgt || new T.Vector3(); var a = phase + t * turns * Math.PI * 2; return tgt.set(Math.sin(a) * radius, t * turns * pitch, Math.cos(a) * radius); };
    return c;
  }
  function curveOf(points, o) { o = o || {}; return new T.CatmullRomCurve3(points.map(function (p) { return p.isVector3 ? p : V(p[0], p[1], p[2]); }), !!o.closed, 'centripetal', o.tension || 0.5); }
  /* cable with slack between two points: sag below the straight line, optional extra via points */
  function cableCurve(a, b, sag, via) {
    var pts = [a.clone()]; (via || []).forEach(function (p) { pts.push(p.clone()); });
    pts.push(b.clone());
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var p = pts[i], q = pts[i + 1];
      for (var k = 0; k < 6; k++) { var t = k / 6; out.push(p.clone().lerp(q, t).add(V(0, -sag * Math.sin(Math.PI * t) * (1 - 0.15 * k / 6), 0))); }
    }
    out.push(pts[pts.length - 1].clone());
    return curveOf(out);
  }
  /* screw head: domed/flat head with chamfer and hex socket, axis +y, sits on y=0 */
  function screw(r, o) {
    o = o || {}; var g = new T.Group(), m = o.mat || mat('steel');
    var head = new T.Mesh(lathe([[0, r * 0.62], [r * 0.55, r * 0.6], [r * 0.92, r * 0.48], [r, r * 0.3], [r, 0], [0, 0]].reverse().map(function (p) { return p; }), 28), m);
    var hex = new T.Mesh(new T.CylinderGeometry(r * 0.42, r * 0.42, r * 0.3, 6), basic('#20283a'));
    hex.position.y = r * 0.5; hex.userData.noInk = true;
    g.add(head, hex); return g;
  }
  function anchor(parent, x, y, z, name) { var a = new T.Object3D(); a.position.set(x, y, z); a.name = name || ''; parent.add(a); return a; }
  /* instanced mesh from a list of matrices */
  function instanced(geo, material, matrices) {
    var im = new T.InstancedMesh(geo, material, matrices.length);
    matrices.forEach(function (m, i) { im.setMatrixAt(i, m); }); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere && im.computeBoundingSphere();
    return im;
  }
  function matAt(pos, quat, scale) { return new T.Matrix4().compose(pos, quat || new T.Quaternion(), scale || V(1, 1, 1)); }
  function quatTo(dir, up) { return new T.Quaternion().setFromUnitVectors(up || V(0, 1, 0), dir.clone().normalize()); }

  DECK.KIT = {
    T: T, C: C, V: V, V2: V2, noise3: noise3, fbm: fbm, gyri: gyri, rnd: rnd,
    mat: mat, accent: accent, glass: glass, skin: skin, SKIN: SKIN, basic: basic, ink: ink, inkLine: inkLine, hullMat: hullMat, lineMat: lineMat,
    param: param, lathe: lathe, smoothProfile: smoothProfile, latheCut: latheCut, flipFaces: flipFaces, roundBox: roundBox,
    roundRectShape: roundRectShape, extrude: extrude, tube: tube, merge: merge, helix: helix, curveOf: curveOf, cableCurve: cableCurve,
    screw: screw, anchor: anchor, instanced: instanced, matAt: matAt, quatTo: quatTo,
    smoothNormalsJob: smoothNormalsJob, edgesJob: edgesJob, step: step, job: job,
    tex: { fibre: fibreTex, grain: grainTex, radial: radialTex, shadow: shadowTex }
  };
})();
