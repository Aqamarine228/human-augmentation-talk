/* Model "brain-to-hand" (slides 1, 2, 24, 27). Idea: the talk in one object. A brain, its spinal cord and the arm
 * nerve run (no body) into a technical coupling and a robotic hand: the movement signal travels to the hand (dark blue)
 * and touch comes back from the fingertips (accent). Slides 2 and 24 add the five listening places with their devices.
 * Units: 1 = 1 cm. Axes: +y up, the brain's front toward +x (toward the hand), its right side toward the viewer (+z).
 * Proportions: brain 1.8x and hand 1.5x life size (heroes); cord about 1.8x and nerve about 1.5x thick; the arm itself is left out, so the
 * nerve is shortened; devices drawn larger than life (needle array about 5x, vein with stent about 1.5x).
 * Anchors: inside, surface, vein, muscle, skin, brain, coupling, hand. Parts: devices (the five devices), muscle (muscle
 * and skin piece on a nerve branch). Pulses: out (brain -> hand), back (fingertips -> brain).
 * Reuses DECK.AK.sensor (capsule sensor); brain, cord, nerve, coupling and hand are own. */
DECK.model('brain-to-hand', function (K) {
  'use strict';
  var T = K.T, V = K.V, C = K.C;
  var root = new T.Group(), anchors = {};
  var ACC = '#7b4fb8';
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function segDist(px, py, ax, ay, bx, by) { var dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1), ex = px - ax - t * dx, ey = py - ay - t * dy; return Math.sqrt(ex * ex + ey * ey); }
  function basisQuat(x, y, z) { return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); }

  /* ================= brain: two folded hemispheres, cerebellum, brainstem ================= */
  var B0 = V(-14.55, 8.9, 0), SB = 1.8, HOFF = 0.56, lastN = V(0, 1, 0), lastLM = 0;
  /* smooth hemisphere (ellipsoid with temporal lobe) plus the large landmark grooves: Sylvian fissure and central sulcus */
  function brainShape(side, d, out) {
    var nx = d.x, ny = d.y, nz = d.z, lat = Math.max(0, nz * side);
    var X = nx * 8.2, Y = ny > 0 ? ny * 5.3 : ny * 2.4, Z = nz * side > 0 ? nz * 3.6 : nz * 0.5;
    Z *= 1 - 0.14 * Math.max(0, nx) - 0.1 * Math.pow(Math.max(0, -nx), 2);
    if (ny > 0) Y *= 1 - 0.16 * Math.pow(Math.max(0, nx), 2) - 0.06 * Math.pow(Math.max(0, -nx), 2);
    var tlw = Math.exp(-Math.pow((nx - 0.1) / 0.36, 2));
    if (ny < 0) { var dr = Math.pow(-ny, 0.8) * tlw; Y -= 2.0 * dr * (0.4 + 0.6 * Math.min(1, lat * 1.6)); Z += side * 0.4 * dr * lat; }
    var n = lastN.set(X / 8.2, Y / 5.3, Z / 3.6).normalize();
    var dS = segDist(X, Y, 4.8, -1.3, -2.6, 1.0), wS = Math.exp(-dS * dS / 0.16) * Math.min(1, lat * 2.5);
    var dC = segDist(X, Y, -0.9, 5.6, 2.0, 0.6), wC = Math.exp(-dC * dC / 0.09) * Math.min(1, (lat + Math.max(0, ny)) * 2) * sstep(0.08, 0.3, lat);
    var disp = -0.85 * wS - 0.45 * wC;
    lastLM = Math.max(wS, wC);
    out.set(X, Y, Z + side * HOFF).addScaledVector(n, disp);
    return disp;
  }
  /* world point on the (smooth) right hemisphere in direction d, lifted by off along the normal */
  function brainPt(d, off, side) { var o = V(0, 0, 0); brainShape(side || 1, d.clone().normalize(), o); return o.multiplyScalar(SB).add(B0).addScaledVector(lastN, off || 0); }
  function bw(x, y, z) { return V(B0.x + x * SB, B0.y + y * SB, z * SB); }
  function brainNormal(d, side) { var o = V(0, 0, 0); brainShape(side || 1, d.clone().normalize(), o); return lastN.clone(); }

  /* gyri direction (lateral view, axial angle) as in anatomy plates: parallel to the central sulcus beside it, parallel to
     the Sylvian fissure on the temporal lobe, front-to-back on the frontal lobe, looser labyrinth on parietal/occipital */
  function ridgeDir(X, Y) {
    var a0 = 0, a1 = 0, ws = 0.45;
    function add(dx, dy, w) { var a = 2 * Math.atan2(dy, dx); a0 += w * Math.cos(a); a1 += w * Math.sin(a); ws += w; }
    var dC = segDist(X, Y, -0.9, 5.6, 2.0, 0.6), sdC = (X + 0.9) * 0.865 + (Y - 5.6) * 0.502;
    var sdS = -(X - 4.8) * 0.297 - (Y + 1.3) * 0.955;
    var wt = sstep(-0.4, 0.9, sdS) * sstep(-5.2, -3.0, X);
    add(0.502, -0.865, 2.2 * Math.exp(-dC * dC / 4.5) * (1 - wt));
    add(-0.955, 0.297, 1.8 * wt);
    add(1, -0.12, 1.4 * sstep(1.2, 3.2, sdC) * (1 - wt));
    add(0.9, 0.45, 0.5 * sstep(-2.5, -5.5, X));
    return [Math.atan2(a1, a0) / 2, Math.sqrt(a0 * a0 + a1 * a1) / ws];
  }
  function rng(s) { return function () { s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  var brainG = new T.Group(); brainG.name = 'brain'; brainG.position.copy(B0); brainG.scale.setScalar(SB); root.add(brainG);
  var CROWN = new T.Color('#9676c5'), SULC = new T.Color('#33195c'), HI = new T.Color('#d9c8ef');
  var LAM = 1.5, GA = 0.44, KR = 2.0;   /* gyrus period (cm, life scale), groove depth, Gabor kernel size */
  /* One hemisphere: an own grid (poles at the frontal and occipital tips) that spends its vertices on the lateral and top
     faces and few on the hidden medial face; folds from phasor noise (sum of oriented Gabor kernels, phase only), so
     the gyri are evenly wide, rounded ridges that fork like a labyrinth; groove = two rounded ridges meeting. */
  /* resumable in idle time (K.job, see KIT.md): progress is kept in st and each long loop calls J.tick(); one run without
     pauses (stills, direct loads) does exactly the same arithmetic in the same order */
  function hemi(side, NA, NP, seed) {
    var J = K.job('hemi'), st = J.S, o = V(0, 0, 0), i, j, k;
    if (st.g) return new T.Mesh(st.g.clone(), K.mat('brain', { vertexColors: true, color: '#ffffff', roughness: 0.62 }));
    function dirOf(a, f) { return V(Math.cos(a), Math.sin(a) * Math.cos(f), side * Math.sin(a) * Math.sin(f)); }
    function invert(cum, tot, n, lo, hi) {   /* n+1 parameter values with equal weighted arc length */
      var out = [], m = 0, FS = cum.length - 1;
      for (var q = 0; q <= n; q++) { var tg = tot * q / n; while (m < FS - 1 && cum[m + 1] < tg) m++; var fr = (tg - cum[m]) / Math.max(1e-9, cum[m + 1] - cum[m]); out.push(lo + (hi - lo) * (m + clamp(fr, 0, 1)) / FS); }
      return out;
    }
    function arc(fn, lo, hi, wfn) {
      var FS = 1024, cum = [0], prev = V(0, 0, 0), cur = V(0, 0, 0);
      for (var q = 0; q <= FS; q++) { var t = lo + (hi - lo) * q / FS; brainShape(side, fn(t), cur); if (q) cum.push(cum[q - 1] + cur.distanceTo(prev) * (wfn ? wfn(t) : 1)); prev.copy(cur); }
      return cum;
    }
    if (!st.dirs) {
      st.R = rng(seed);
      var cA = arc(function (a) { return dirOf(a, 0.9); }, 0, Math.PI), AL = invert(cA, cA[cA.length - 1], NA, 0, Math.PI);
      var wF = function (f) { return 0.2 + 0.8 * sstep(-0.65, -0.1, Math.sin(f)); };
      var cF = arc(function (f) { return dirOf(Math.PI / 2, f); }, 0, 2 * Math.PI, wF), FL = invert(cF, cF[cF.length - 1], NP, 0, 2 * Math.PI);
      var dirs0 = [dirOf(0, 0)];
      for (j = 1; j < NA; j++) for (i = 0; i < NP; i++) dirs0.push(dirOf(AL[j], FL[i]));
      dirs0.push(dirOf(Math.PI, 0));
      st.dirs = dirs0; st.NV = dirs0.length; st.S = new Float32Array(st.NV * 3); st.N = new Float32Array(st.NV * 3); st.LM = new Float32Array(st.NV); st.k = 0; st.ph = 0;
    }
    var R = st.R, dirs = st.dirs, NV = st.NV, S = st.S, N = st.N, LM = st.LM;
    if (st.ph === 0) {
      for (; st.k < NV; st.k++) { J.tick(); k = st.k; brainShape(side, dirs[k], o); S[3 * k] = o.x; S[3 * k + 1] = o.y; S[3 * k + 2] = o.z; N[3 * k] = lastN.x; N[3 * k + 1] = lastN.y; N[3 * k + 2] = lastN.z; LM[k] = lastLM; }
      st.ph = 1;
    }
    /* Gabor kernels: blue-noise centres on the surface, frequency across the local gyrus direction, random phase */
    var CS = 0.78;
    if (st.ph === 1) {
      var ord0 = [];
      for (k = 0; k < NV; k++) ord0.push(k);
      for (k = NV - 1; k > 0; k--) { j = Math.floor(R() * (k + 1)); var tq = ord0[k]; ord0[k] = ord0[j]; ord0[j] = tq; }
      st.ord = ord0; st.KS = []; st.cell = {}; st.q = 0; st.ph = 2;
    }
    var KS = st.KS, cell = st.cell;
    function key(x, y, z, c) { return Math.floor(x / c) + ',' + Math.floor(y / c) + ',' + Math.floor(z / c); }
    if (st.ph === 2) for (; st.q < NV; st.q++) { J.tick(); placeKernel(st.ord[st.q]); }
    st.ph = 3; st.ord = null;
    function placeKernel(v) {
      var x = S[3 * v], y = S[3 * v + 1], z = S[3 * v + 2], cx = Math.floor(x / CS), cy = Math.floor(y / CS), cz = Math.floor(z / CS);
      for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) for (var c = -1; c <= 1; c++) {
        var L = cell[(cx + a) + ',' + (cy + b) + ',' + (cz + c)]; if (!L) continue;
        for (var q = 0; q < L.length; q++) { var u = L[q]; if ((x - u.x) * (x - u.x) + (y - u.y) * (y - u.y) + (z - u.z) * (z - u.z) < CS * CS) return; }
      }
      var rd = ridgeDir(x, y), ang = rd[0] + (R() - 0.5) * 2 * (0.32 + 1.4 * Math.pow(1 - rd[1], 1.5));
      var n = V(N[3 * v], N[3 * v + 1], N[3 * v + 2]), r = V(Math.cos(ang), Math.sin(ang), 0);
      r.addScaledVector(n, -n.dot(r)); if (r.lengthSq() < 0.04) r.set(1, 0, 0).addScaledVector(n, -n.x);
      var f = n.clone().cross(r.normalize()).normalize().multiplyScalar(2 * Math.PI / LAM);
      var kk = { x: x, y: y, z: z, fx: f.x, fy: f.y, fz: f.z, ph: R() * 2 * Math.PI }, kc = cx + ',' + cy + ',' + cz;
      (cell[kc] = cell[kc] || []).push(kk); KS.push(kk);
    }
    var EC = KR * 1.1;
    if (!st.grid) {
      var grid0 = {};
      KS.forEach(function (q) { var kc = key(q.x, q.y, q.z, EC); (grid0[kc] = grid0[kc] || []).push(q); });
      st.grid = grid0; st.H = new Float32Array(NV); st.DD = new Float32Array(NV); st.k = 0;
    }
    var grid = st.grid, H = st.H, DD = st.DD, P = new Float32Array(NV * 3), cs = new Float32Array(NV * 3), c = new T.Color(), EPS = 0.48, HN = Math.sqrt(1 + EPS * EPS) - EPS;
    for (; st.k < NV; st.k++) {
      J.tick(); k = st.k;
      var x = S[3 * k], y = S[3 * k + 1], z = S[3 * k + 2], gx = Math.floor(x / EC), gy = Math.floor(y / EC), gz = Math.floor(z / EC), re = 0, im = 0, ws = 0;
      for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) for (var cc = -1; cc <= 1; cc++) {
        var L = grid[(gx + a) + ',' + (gy + b) + ',' + (gz + cc)]; if (!L) continue;
        for (var q = 0; q < L.length; q++) {
          var u = L[q], dx = x - u.x, dy = y - u.y, dz = z - u.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > EC * EC) continue;
          var w = Math.exp(-Math.PI * d2 / (KR * KR)), ph = u.fx * dx + u.fy * dy + u.fz * dz + u.ph;
          re += w * Math.cos(ph); im += w * Math.sin(ph); ws += w;
        }
      }
      var s = Math.sin(Math.atan2(im, re) / 2), h = (Math.sqrt(s * s + EPS * EPS) - EPS) / HN;   /* 0 in the groove, 1 on the crown */
      h = 1 - Math.pow(clamp(1 - h, 0, 1), 1.45);                                                            /* plump, rounded crowns */
      var conf = sstep(0.04, 0.22, Math.sqrt(re * re + im * im) / Math.max(1e-6, ws)); h = 0.72 + (h - 0.72) * conf;
      var lm = LM[k]; H[k] = h; DD[k] = GA * (1 - 0.6 * lm) * (h - 1);
    }
    /* two light smoothing passes on the groove depth (grid neighbours): rounds the groove floor below vertex scale, no saw-teeth */
    for (var pass = 0; pass < 2; pass++) {
      var D2 = DD.slice();
      for (j = 1; j < NA; j++) for (i = 0; i < NP; i++) {
        var kq = 1 + (j - 1) * NP + i, up = j > 1 ? kq - NP : 0, dn = j < NA - 1 ? kq + NP : NV - 1;
        D2[kq] = 0.5 * DD[kq] + 0.125 * (DD[up] + DD[dn] + DD[1 + (j - 1) * NP + (i + 1) % NP] + DD[1 + (j - 1) * NP + (i + NP - 1) % NP]);
      }
      DD = D2;
    }
    for (k = 0; k < NV; k++) {
      var lm = LM[k], dd = DD[k], h = clamp(1 + dd / (GA * (1 - 0.6 * lm)), 0, 1);
      P[3 * k] = S[3 * k] + N[3 * k] * dd; P[3 * k + 1] = S[3 * k + 1] + N[3 * k + 1] * dd; P[3 * k + 2] = S[3 * k + 2] + N[3 * k + 2] * dd;
      var t = clamp(0.95 * Math.pow(1 - h, 1.25) * (1 - 0.4 * lm) + 0.6 * lm, 0, 1);
      c.copy(CROWN).lerp(SULC, t).lerp(HI, 0.12 * Math.pow(h, 6) * (1 - lm));
      c.multiplyScalar(0.8 + 0.2 * sstep(-0.8, 0.9, dirs[k].y)); cs[3 * k] = c.r; cs[3 * k + 1] = c.g; cs[3 * k + 2] = c.b;
    }
    var idx = [], last = NV - 1;
    function rv(jj, ii) { return 1 + (jj - 1) * NP + ((ii + NP) % NP); }
    for (i = 0; i < NP; i++) { idx.push(0, rv(1, i + 1), rv(1, i)); idx.push(last, rv(NA - 1, i), rv(NA - 1, i + 1)); }
    for (j = 1; j < NA - 1; j++) for (i = 0; i < NP; i++) { var A0 = rv(j, i), A1 = rv(j, i + 1), B0i = rv(j + 1, i), B1 = rv(j + 1, i + 1); idx.push(A0, A1, B1, A0, B1, B0i); }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(cs, 3)); g.setIndex(idx);
    g.computeVertexNormals();
    var mid = rv(Math.floor(NA / 2), Math.floor(NP / 4)), nmA = g.attributes.normal;
    if (nmA.getX(mid) * N[3 * mid] + nmA.getY(mid) * N[3 * mid + 1] + nmA.getZ(mid) * N[3 * mid + 2] < 0) {
      for (k = 0; k < idx.length; k += 3) { var tt = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = tt; }
      g.setIndex(idx); g.computeVertexNormals();
    }
    if (J.idle) { for (var nm in st) delete st[nm]; st.g = g.clone(); }
    return new T.Mesh(g, K.mat('brain', { vertexColors: true, color: '#ffffff', roughness: 0.62 }));
  }
  [[1, 172, 146, 7], [-1, 108, 76, 11]].forEach(function (h) { var m = hemi(h[0], h[1], h[2], h[3]); m.userData.noInk = true; brainG.add(m); });
  /* one closed low-res proxy around both halves carries the outline, so the silhouette gets one even line */
  (function () {
    var g = new T.SphereGeometry(1, 64, 44), p = g.attributes.position, d = V(0, 0, 0), o = V(0, 0, 0);
    for (var i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); brainShape(d.z >= 0 ? 1 : -1, d, o); o.addScaledVector(lastN, -0.08 - 0.4 * lastLM); p.setXYZ(i, o.x, o.y, o.z); }
    g.computeVertexNormals(); var px = new T.Mesh(g, new T.MeshBasicMaterial({ visible: false })); brainG.add(px);
  })();
  (function cerebellum() {
    var g = new T.SphereGeometry(1, 48, 46), p = g.attributes.position, d = V(0, 0, 0), cs = [], c = new T.Color();
    for (var i = 0; i < p.count; i++) {
      d.fromBufferAttribute(p, i).normalize();
      var x = d.x * 2.9, y = d.y * (d.y > 0 ? 1.5 : 2.0), z = d.z * 4.8;
      x *= 1 - 0.16 * Math.exp(-d.z * d.z / 0.035) * Math.max(0, -d.x);
      var n = V(x / 2.9, y / 1.8, z / 4.8).normalize();
      var ph = y / 0.62 + 0.035 * z * z + 0.35 * K.noise3(d.x * 2, d.y * 2, d.z * 2), sf = Math.sin(ph * Math.PI), f = (Math.sqrt(sf * sf + 0.16) - 0.4) / 0.677;
      var disp = -0.13 * Math.pow(clamp(1 - f, 0, 1), 1.4);
      p.setXYZ(i, -5.4 + x + n.x * disp, -2.7 + y + n.y * disp, z + n.z * disp);
      c.copy(CROWN).lerp(SULC, Math.pow(clamp(-disp / 0.13, 0, 1), 1.3) * 0.75).multiplyScalar(0.84 + 0.16 * sstep(-0.8, 0.8, d.y)); cs.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.computeVertexNormals();
    brainG.add(new T.Mesh(g, K.mat('brain', { vertexColors: true, color: '#ffffff', roughness: 0.6 })));
  })();
  var stemMat = K.mat('brain', { color: '#b394d4', roughness: 0.6 });
  var stemCurve = K.curveOf([[-1.3, -1.0, 0], [-1.9, -3.3, 0], [-2.55, -5.6, 0], [-3.0, -7.7, 0]]);
  brainG.add(new T.Mesh(K.tube(stemCurve, function (t) { return 1.35 - 0.38 * t; }, { seg: 40, radial: 28 }), stemMat));
  var pons = new T.Mesh(new T.SphereGeometry(1, 28, 20), stemMat); pons.scale.set(1.15, 1.4, 1.55); pons.position.set(-1.45, -3.5, 0); brainG.add(pons);
  K.ink(brainG, { hull: 1.8, edges: false });
  anchors.brain = K.anchor(root, B0.x + 1, B0.y + 5.6 * SB, 2, 'brain');

  /* ================= spinal cord with paired roots and a clean cut end ================= */
  var cordCurve = K.curveOf([[-19.95, -5.0, 0], [-20.3, -8.4, 0], [-20.45, -11.8, 0.15], [-20.3, -14.4, 0.8], [-20.0, -15.9, 1.75]]);
  var cordMat = K.mat('nerve', { color: '#e8cf98', fibreRepeat: [3, 10], bumpScale: 0.6, roughness: 0.55 });
  function cordR(t) { return (1.42 - 0.14 * t) * (1 + 0.03 * Math.cos(t * Math.PI * 2 * 7.8)) * (1 - 0.06 * sstep(0.92, 1, t)); }
  var cordG = new T.Group(); cordG.name = 'cord'; root.add(cordG);
  cordG.add(new T.Mesh(K.tube(cordCurve, cordR, { seg: 80, radial: 24, caps: false }), cordMat));
  /* cut face with the grey-matter butterfly */
  (function () {
    var cv = document.createElement('canvas'); cv.width = cv.height = 256; var x = cv.getContext('2d');
    x.fillStyle = '#f3ead8'; x.beginPath(); x.arc(128, 128, 127, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#b79fc9'; x.beginPath();
    x.moveTo(128, 150); x.bezierCurveTo(95, 175, 60, 205, 70, 175); x.bezierCurveTo(78, 150, 100, 140, 96, 120); x.bezierCurveTo(90, 90, 70, 60, 92, 70);
    x.bezierCurveTo(110, 80, 118, 105, 128, 110); x.bezierCurveTo(138, 105, 146, 80, 164, 70); x.bezierCurveTo(186, 60, 166, 90, 160, 120);
    x.bezierCurveTo(156, 140, 178, 150, 186, 175); x.bezierCurveTo(196, 205, 161, 175, 128, 150); x.fill();
    var tex = new T.CanvasTexture(cv); if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
    var m = new T.MeshStandardMaterial({ map: tex, roughness: 0.85, side: T.DoubleSide, transparent: true });
    var disc = new T.Mesh(new T.CircleGeometry(cordR(1), 40), m), e = cordCurve.getPointAt(1), tn = cordCurve.getTangentAt(1);
    disc.quaternion.copy(K.quatTo(tn, V(0, 0, 1))); disc.position.copy(e).addScaledVector(tn, 0.01); disc.userData.noInk = true; cordG.add(disc);
    var rim = []; for (var i = 0; i <= 48; i++) { var a = i / 48 * Math.PI * 2; rim.push(new T.Vector3(Math.cos(a) * cordR(1) * 1.005, Math.sin(a) * cordR(1) * 1.005, 0).applyQuaternion(disc.quaternion).add(e)); }
    cordG.add(K.inkLine(rim, { px: 1.6, opacity: 1 }));
  })();
  (function () { var pts = []; for (var i = 0; i <= 40; i++) { var t = i / 40, p = cordCurve.getPointAt(t); pts.push(p.add(V(0.0, 0, cordR(t) * 0.995))); } var l = K.inkLine(pts, { px: 1.1, opacity: 0.55 }); cordG.add(l); })();
  function cordAtY(y) { var lo = 0, hi = 1; for (var i = 0; i < 30; i++) { var m = (lo + hi) / 2; if (cordCurve.getPointAt(m).y > y) lo = m; else hi = m; } return cordCurve.getPointAt(lo); }

  /* nerve trunk: one confident curve from the roots to the coupling */
  var trunk = K.curveOf([[-18.0, -8.0, 3.1], [-17.7, -11.4, 3.9], [-16.0, -14.4, 4.6], [-11.6, -16.2, 5.0], [-6.8, -15.9, 4.6], [-3.9, -14.4, 3.6], [-2.1, -12.4, 2.8]]);
  var ZA = V(0, 0, 1);
  function frameAt(t) { var tn = trunk.getTangentAt(t), n = new T.Vector3().crossVectors(tn, ZA).normalize(), b = new T.Vector3().crossVectors(n, tn).normalize(); return { p: trunk.getPointAt(t), t: tn, n: n, b: b }; }
  var LEVELS = [-6.6, -7.8, -9.0, -10.2, -11.4, -12.6, -13.8], ARM = [1, 2, 3, 4, 5];
  var nerveMat = K.mat('nerve', { color: '#dcaa48', fibreRepeat: [1, 18], emissive: '#5a3a05', emissiveIntensity: 0.14, roughness: 0.5 });
  var rootMat = K.mat('nerve', { color: '#dfb760', fibreRepeat: [1, 6], roughness: 0.55 });
  function rootPts(y, s) { var c = cordAtY(y); return [V(c.x - 0.05, y, s * 0.9), V(c.x + 0.2, y - 0.45, s * 1.8), V(c.x + 0.55, y - 1.0, s * 2.9), V(c.x + 1.2, y - 1.5, s * 3.7)]; }
  function fracAt(pts, idx) { var L = 0, Li = 0; for (var i = 1; i < pts.length; i++) { var d = pts[i].distanceTo(pts[i - 1]); L += d; if (i <= idx) Li += d; } return Li / L; }
  /* stubs: paired roots of the other levels, cut short */
  var stubs = [];
  LEVELS.forEach(function (y, i) {
    [-1, 1].forEach(function (s) {
      if (s > 0 && ARM.indexOf(i) >= 0) return;
      if (s > 0 && i === 6) return;
      var pts = rootPts(y, s); pts[3] = pts[2].clone().add(V(0.3, -0.45, s * 0.7));
      var tg = fracAt(pts, 2);
      stubs.push(K.tube(K.curveOf(pts), function (t) { return 0.36 + 0.18 * Math.exp(-Math.pow((t - tg) / 0.12, 2)); }, { seg: 18, radial: 10 }));
    });
  });
  cordG.add(new T.Mesh(K.merge(stubs), rootMat));
  /* fascicles: each arm root continues as one bundle of the trunk, twisting gently, fanning out into the coupling */
  function trunkAtY(y) { var best = 0, bd = 1e9; for (var i = 0; i <= 200; i++) { var t = i / 200 * 0.4, d = Math.abs(trunk.getPointAt(t).y - y); if (d < bd) { bd = d; best = t; } } return best; }
  var A0 = [-0.6, 0.65, -1.9, 1.9, -3.1], TK = ARM.map(function (i) { return trunkAtY(LEVELS[i] - 1.7); });
  var TW = 1.0, FAN = 1.32, fasc = [], ferr = [], f1 = frameAt(1), dE = f1.t.clone();
  function fascPos(k, t) { var f = frameAt(t), a = A0[k] + TW * t, rho = 0.6 + (FAN - 0.6) * sstep(0.84, 1, t); return f.p.clone().addScaledVector(f.n, Math.cos(a) * rho).addScaledVector(f.b, Math.sin(a) * rho); }
  ARM.forEach(function (li, k) {
    var pts = rootPts(LEVELS[li], 1).slice(0, 3), tg, t0 = TK[k] + 0.01, ns = Math.round(36 * (1 - t0));
    for (var s = 0; s <= ns; s++) pts.push(fascPos(k, t0 + (1 - t0) * s / ns));
    var end = pts[pts.length - 1]; ferr.push(end.clone()); pts.push(end.clone().addScaledVector(dE, 0.4));
    var cv = K.curveOf(pts); tg = pts.slice(0, 3).reduce(function (s, p, i) { return i ? s + p.distanceTo(pts[i - 1]) : 0; }, 0) / cv.getLength();
    fasc.push(K.tube(cv, function (t) { return 0.42 + 0.08 * Math.exp(-Math.pow((t - tg) / 0.018, 2)); }, { seg: 96, radial: 8 }));
  });
  cordG.add(new T.Mesh(K.merge(fasc), nerveMat));
  K.ink(cordG, { hull: 1.5, edges: false });

  /* ================= the coupling: bundles into ring-contact sleeves, blue housing, wires, nut, cable ================= */
  var E = f1.p.clone(), qE = K.quatTo(dE), CS = 1.25, cg = new T.Group(); cg.position.copy(E); cg.quaternion.copy(qE); cg.scale.setScalar(CS); root.add(cg);
  var mSteel = K.mat('steel', { roughness: 0.3 }), mPlat = K.mat('platinum'), mPoly = K.mat('polymer'), mGold = K.mat('gold');
  var mBlue = K.mat('metal', { color: '#2f5fa8', metalness: 0.55, roughness: 0.3, envMapIntensity: 0.8 });
  function lath(prof, m, seg) { return new T.Mesh(K.lathe(prof, seg || 48), m); }
  cg.add(lath([[0.0001, 0.2], [1.62, 0.2], [1.76, 0.3], [1.76, 0.62], [0.0001, 0.62]], mSteel));
  cg.add(lath([[0.0001, 0.62], [1.8, 0.62], [1.95, 0.75], [1.97, 0.95], [1.97, 3.5], [1.9, 3.68], [0.0001, 3.68]], mBlue));
  [[1.5, 1.85], [2.2, 2.55]].forEach(function (b) { cg.add(lath([[1.95, b[0]], [2.02, b[0] + 0.05], [2.02, b[1] - 0.05], [1.95, b[1]]], mPlat)); });
  [1.2, 3.05].forEach(function (y) { var r = new T.Mesh(new T.TorusGeometry(1.975, 0.04, 6, 64), mPoly); r.rotation.x = Math.PI / 2; r.position.y = y; r.userData.noInk = true; cg.add(r); });
  cg.add(lath([[0.0001, 3.68], [1.74, 3.68], [1.82, 3.78], [1.82, 4.5], [1.74, 4.6], [0.0001, 4.6]], mSteel));
  var knurl = []; for (var q = 0; q < 40; q++) { var a = q / 40 * Math.PI * 2; knurl.push(K.matAt(V(Math.sin(a) * 1.83, 4.14, Math.cos(a) * 1.83), new T.Quaternion().setFromAxisAngle(V(0, 1, 0), a))); }
  var kn = K.instanced(new T.BoxGeometry(0.09, 0.62, 0.07), mSteel, knurl); kn.userData.noInk = true; cg.add(kn);
  cg.add(lath([[0.0001, 4.6], [1.46, 4.6], [1.44, 4.82], [1.02, 5.35], [0.92, 5.75], [0.0001, 5.75]], mPoly));
  /* sleeves around each bundle, with two platinum contact rings, and a fine gold wire from each into the housing */
  var sleeveProf = [[0.0001, -0.85], [0.4, -0.85], [0.46, -0.8], [0.46, 0.25], [0.0001, 0.25]];
  var wires = [];
  ferr.forEach(function (F, k) {
    var sl = new T.Group(); sl.position.copy(F); sl.quaternion.copy(qE); sl.scale.setScalar(CS); root.add(sl);
    sl.add(lath(sleeveProf, K.mat('silicone', { color: '#e3e9f2' }), 32));
    [-0.62, -0.25].forEach(function (y) { sl.add(lath([[0.45, y - 0.09], [0.5, y - 0.06], [0.5, y + 0.06], [0.45, y + 0.09]], mPlat, 32)); });
    var rk = F.clone().sub(E); rk.addScaledVector(dE, -rk.dot(dE)).normalize();
    var p0 = F.clone().addScaledVector(dE, -0.45 * CS).addScaledVector(rk, 0.5 * CS);
    wires.push(K.tube(K.curveOf([p0, E.clone().addScaledVector(dE, -0.55 * CS).addScaledVector(rk, 1.8 * CS), E.clone().addScaledVector(dE, 0.25 * CS).addScaledVector(rk, 2.35 * CS), E.clone().addScaledVector(dE, 1.0 * CS).addScaledVector(rk, 2.12 * CS)]), 0.06, { seg: 40, radial: 6 }));
    var boss = new T.Mesh(new T.CylinderGeometry(0.2, 0.24, 0.36, 16), mSteel); boss.position.copy(E).addScaledVector(dE, 1.0 * CS).addScaledVector(rk, 2.02 * CS); boss.quaternion.copy(K.quatTo(rk)); root.add(boss);
    cg.userData['b' + k] = boss; cg.userData['s' + k] = sl;
  });
  var wireM = new T.Mesh(K.merge(wires), mGold); root.add(wireM);
  var cplG = new T.Group(); cplG.name = 'cpl'; root.add(cplG);
  [cg, wireM].concat(ferr.map(function (f, k) { return cg.userData['s' + k]; }), ferr.map(function (f, k) { return cg.userData['b' + k]; })).forEach(function (o) { cplG.add(o); });
  K.ink(cplG, { hull: 1.6, edges: 40 });
  anchors.coupling = K.anchor(root, E.x + dE.x * 2.5, E.y + dE.y * 2.5 + 2.5, E.z, 'coupling');

  /* ================= robotic hand (right hand, palm toward the viewer, relaxed and reaching) ================= */
  var HS = 1.5, dirH = V(0.5, 0.8, 0.3).normalize(), Wb0 = V(4.8, -4.9, 1.6), W = Wb0.clone().addScaledVector(dirH, 5.25 * HS);
  var z0 = V(-0.32, -0.12, 1).normalize(), Zh = z0.clone().addScaledVector(dirH, -z0.dot(dirH)).normalize(), Xh = new T.Vector3().crossVectors(dirH, Zh);
  var hg = new T.Group(); hg.name = 'hand'; hg.position.copy(W); hg.quaternion.copy(basisQuat(Xh, dirH, Zh)); hg.scale.setScalar(HS); root.add(hg);
  var mShell = K.mat('shell'), mPad = K.mat('rubber', { color: '#7d879a', roughness: 0.7 }), mCarbon = K.mat('carbon');
  var mJoint = K.mat('polymer', { color: '#6f7a8e' });
  function padGeo(w, h, r, d) { return K.extrude(K.roundRectShape(w, h, r), d || 0.2, 0.07, { curveSegments: 6, bevelSegments: 1 }); }
  function pill(w, h, d, r, taper) {
    var g = K.roundBox(w, h, d, r, 3), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) { var k = 1 - taper * (p.getY(i) / h + 0.5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (1 - taper * 0.5 * (p.getY(i) / h + 0.5))); }
    g.computeVertexNormals(); return g;
  }
  var joints = [], fAnch = {};
  function finger(name, parent, x, y, z, lens, w, splay, curl) {
    var base = new T.Group(); base.position.set(x, y, z); base.rotation.z = splay; parent.add(base);
    var cur = base, th = w * 0.95, list = []; fAnch[name] = [];
    lens.forEach(function (L, i) {
      var j = new T.Group(); j.rotation.x = curl[i]; cur.add(j); list.push({ g: j, base: curl[i] });
      var wi = w * (1 - 0.05 * i), last = i === lens.length - 1;
      var hub = new T.Mesh(new T.CylinderGeometry(th * 0.47, th * 0.47, wi * 0.84, 20), mJoint); hub.rotation.z = Math.PI / 2; j.add(hub);
      var pin = new T.Mesh(new T.CylinderGeometry(th * 0.2, th * 0.2, wi * 0.84 + 0.2, 12), mSteel); pin.rotation.z = Math.PI / 2; j.add(pin);
      var y0 = th * 0.38, y1 = last ? L : L - th * 0.38, h = y1 - y0;
      var sh = new T.Mesh(pill(wi * 0.98, h, th, Math.min(wi, th) * (last ? 0.49 : 0.44), 0.08), mShell); sh.position.y = y0 + h / 2; j.add(sh);
      if (last) {
        var pad = new T.Mesh(padGeo(wi * 0.76, h * 0.6, wi * 0.3), mPad); pad.position.set(0, y0 + h * 0.54, th * 0.47); j.add(pad);
        var nail = new T.Mesh(K.roundBox(wi * 0.62, h * 0.42, 0.14, 0.06, 2), mCarbon); nail.position.set(0, y0 + h * 0.6, -th * 0.46); j.add(nail);
        fAnch[name].push(K.anchor(j, 0, y0 + h * 0.62, th * 0.5 + 0.38));
      } else {
        var gp = new T.Mesh(padGeo(wi * 0.6, h * 0.5, wi * 0.2, 0.14), mPad); gp.position.set(0, y0 + h / 2, th * 0.48); j.add(gp);
        var bp = new T.Mesh(K.roundBox(wi * 0.6, h * 0.62, 0.14, 0.06, 2), mCarbon); bp.position.set(0, y0 + h / 2, -th * 0.46); j.add(bp);
        fAnch[name].push(K.anchor(j, 0, y0 + h / 2, th * 0.5 + 0.42));
      }
      var nj = new T.Group(); nj.position.y = L; j.add(nj); cur = nj;
    });
    joints.push(list);
  }
  /* palm */
  var pg = K.roundBox(8.9, 8.8, 3.0, 1.2, 4), pp = pg.attributes.position;
  for (var i = 0; i < pp.count; i++) { var yy = (pp.getY(i) + 4.4) / 8.8; pp.setX(i, pp.getX(i) * (0.78 + 0.22 * sstep(0, 0.7, yy))); pp.setZ(i, pp.getZ(i) * (0.9 + 0.1 * yy)); }
  pg.computeVertexNormals();
  var palm = new T.Mesh(pg, mShell); palm.position.y = 5.6; hg.add(palm);
  [[5.2, 1.5, 0.0, 8.4, 0.7], [2.6, 2.4, -1.9, 4.4, 1.0]].forEach(function (b) { var m = new T.Mesh(padGeo(b[0], b[1], b[4], 0.22), mPad); m.position.set(b[2], b[3], 1.5); hg.add(m); });
  var back = new T.Mesh(K.roundBox(6.4, 6.6, 0.2, 0.09, 2), mCarbon); back.position.set(0, 5.8, -1.38); hg.add(back);
  /* wrist: flex joint, rotator, forearm cuff with cable gland */
  var flex = new T.Mesh(K.roundBox(5.4, 1.5, 2.7, 0.55, 3), mPoly); flex.position.y = 0.55; hg.add(flex);
  [-1, 1].forEach(function (s) { var c = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 0.24, 28), mSteel); c.rotation.z = Math.PI / 2; c.position.set(s * 2.78, 0.55, 0); hg.add(c); });
  hg.add(lath([[0.0001, -1.0], [2.36, -1.0], [2.46, -0.9], [2.46, -0.16], [2.32, -0.05], [0.0001, -0.05]], mSteel, 56));
  hg.add(lath(K.smoothProfile([[0.0001, -4.75], [1.25, -4.75], [1.4, -4.55], [2.2, -4.15], [2.55, -3.2], [2.6, -1.6], [2.5, -1.05], [0.0001, -1.05]], 40), mShell, 56));
  hg.add(lath([[2.6, -2.45], [2.64, -2.4], [2.64, -2.1], [2.6, -2.05]], mBlue, 56));
  hg.add(lath([[0.0001, -5.25], [0.98, -5.25], [1.05, -5.15], [1.05, -4.85], [1.3, -4.8], [1.3, -4.6], [0.0001, -4.6]], mSteel, 40));
  /* fingers and thumb */
  finger('index', hg, 3.1, 10.0, 0.1, [4.2, 2.5, 2.1], 1.98, -0.07, [0.18, 0.26, 0.18]);
  finger('middle', hg, 1.03, 10.3, 0.1, [4.6, 2.8, 2.2], 2.04, -0.01, [0.22, 0.3, 0.2]);
  finger('ring', hg, -1.03, 10.05, 0.1, [4.3, 2.6, 2.1], 1.96, 0.06, [0.27, 0.35, 0.24]);
  finger('little', hg, -3.05, 9.5, 0.1, [3.4, 2.1, 1.9], 1.74, 0.13, [0.32, 0.4, 0.26]);
  var thB = new T.Mesh(new T.SphereGeometry(1, 36, 26), mShell); thB.scale.set(1.45, 2.1, 1.3); thB.position.set(3.4, 3.9, 0.35); thB.rotation.z = -0.35; hg.add(thB);
  var thR = new T.Mesh(new T.TorusGeometry(1.0, 0.16, 10, 36), mJoint); thR.position.set(4.05, 4.35, 0.85); thR.quaternion.copy(K.quatTo(V(0.42, 0.8, 0.42), V(0, 0, 1))); hg.add(thR);
  var Yt = V(0.42, 0.8, 0.42).normalize(), Xt = new T.Vector3().crossVectors(Yt, V(0, 0, 1)).normalize(), Zt = new T.Vector3().crossVectors(Xt, Yt);   /* pins in the palm plane: the thumb curls toward the viewer */
  var tb = new T.Group(); tb.position.set(4.1, 4.4, 0.9); tb.quaternion.copy(basisQuat(Xt, Yt, Zt)); hg.add(tb);
  finger('thumb', tb, 0, 0, 0, [3.0, 2.7, 2.3], 2.15, 0, [0.2, 0.32, 0.26]);
  K.ink(hg, { hull: 1.8, edges: 40 });
  var Wb = Wb0.clone();
  anchors.hand = K.anchor(hg, 0, 12, 2, 'hand');

  /* cable from the coupling to the cuff: polymer hose with steel rings */
  var Cs = E.clone().addScaledVector(dE, 5.7 * CS);
  var cable = K.curveOf([Cs, Cs.clone().addScaledVector(dE, 1.6), Wb.clone().addScaledVector(dirH, -1.6), Wb]);
  var cabG = new T.Group(); cabG.name = 'cable'; root.add(cabG);
  cabG.add(new T.Mesh(K.tube(cable, 0.74, { seg: 40, radial: 16 }), mPoly));
  var rings = [], cl = cable.getLength(), nR = Math.floor(cl / 0.42);
  for (var r = 1; r < nR; r++) { var u = r / nR; rings.push(K.matAt(cable.getPointAt(u), K.quatTo(cable.getTangentAt(u), V(0, 0, 1)))); }
  var rg = K.instanced(new T.TorusGeometry(0.77, 0.1, 6, 18), mSteel, rings); rg.userData.noInk = true; cabG.add(rg);
  K.ink(cabG, { hull: 1.4, edges: false });

  root.updateMatrixWorld(true);
  function wp(o) { return o.getWorldPosition(V(0, 0, 0)); }
  function hl(x, y, z) { return hg.localToWorld(V(x, y, z)); }

  /* ================= devices (slides 2, 24) and the muscle-and-skin piece ================= */
  var devG = new T.Group(); devG.name = 'dev'; root.add(devG);
  mSteel = K.mat('steel', { roughness: 0.3 }); mPlat = K.mat('platinum'); mPoly = K.mat('polymer');   /* own materials: the devices fade on their own */
  var musG = new T.Group(); musG.name = 'mus'; root.add(musG);
  /* in the brain: needle array standing in the movement area */
  var dU = V(0.62, 0.66, 0.42).normalize(), nU = brainNormal(dU), arr = new T.Group();
  (function () {
    var b = new T.Mesh(K.roundBox(4, 0.3, 4, 0.06, 2), K.mat('silicon')); b.position.y = 0.15; arr.add(b);
    var nm = []; for (var i = 0; i < 10; i++) for (var j = 0; j < 10; j++) nm.push(K.matAt(V(-1.8 + i * 0.4, -0.5, -1.8 + j * 0.4), new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI)));
    var nd = K.instanced(new T.ConeGeometry(0.09, 1.0, 6), K.mat('silicon', { color: '#4d587a', roughness: 0.3 }), nm); nd.userData.noInk = true; arr.add(nd);
    var pd = []; for (i = 0; i < 10; i++) pd.push(K.matAt(V(-1.8 + i * 0.4, 0.31, -1.86)));
    var pg2 = K.instanced(new T.BoxGeometry(0.22, 0.03, 0.16), K.mat('gold'), pd); pg2.userData.noInk = true; arr.add(pg2);
    var wire = new T.Mesh(K.tube(K.curveOf([[1.6, 0.3, -1.9], [1.8, 1.4, -3.0], [1.2, 2.0, -5.0], [0.6, 1.2, -7.0]]), 0.22, { seg: 30, radial: 8 }), K.mat('polymer', { color: '#3a4a66' })); arr.add(wire);
  })();
  arr.scale.setScalar(0.85); arr.position.copy(brainPt(dU, 0.38)); arr.quaternion.copy(K.quatTo(nU)); devG.add(arr);
  anchors.inside = K.anchor(arr, 0.75, 1.4, -6.6, 'inside');   /* top of the array's ribbon wire, toward the free space above right */
  /* on the brain: electrode strip on the side of the brain, further back */
  (function () {
    var da = V(-0.66, 0.73, 0.3).normalize(), db = V(-0.36, 0.34, 0.87).normalize(), N = 28, C0 = [], N0 = [];   /* upper back of the side, contacts facing the viewer */
    for (var i = 0; i <= N; i++) { var d = da.clone().lerp(db, i / N).normalize(); C0.push(brainPt(d, 0.3)); N0.push(brainNormal(d)); }
    var cc = K.curveOf(C0), w = 1.9, th = 0.18;
    var g = K.param(function (u, v, t) {
      var i = Math.round(v * N), p = cc.getPointAt(v), tn = cc.getTangentAt(v), n = N0[i], s = new T.Vector3().crossVectors(tn, n).normalize();
      var a = u * Math.PI * 2, end = Math.sqrt(Math.max(0, 1 - Math.pow(2 * v - 1, 12))), cx = Math.cos(a), sx = Math.sin(a);
      t.copy(p).addScaledVector(s, Math.sign(cx) * Math.pow(Math.abs(cx), 0.25) * w / 2 * end).addScaledVector(n, sx * th / 2);
    }, 24, N * 2, { flip: false });
    devG.add(new T.Mesh(g, K.mat('silicone', { color: '#e9eef5' })));
    var dots = [];
    for (var k = 0; k < 6; k++) { var v = 0.11 + k * 0.156, p = cc.getPointAt(v), n = N0[Math.round(v * N)]; dots.push(K.matAt(p.clone().addScaledVector(n, th / 2), K.quatTo(n))); }
    devG.add(K.instanced(new T.CylinderGeometry(0.5, 0.5, 0.1, 20), K.mat('platinum', { color: '#8e97a8' }), dots));   /* contacts a shade darker than the strip so they read face-on */
    var lead = [cc.getPointAt(0)];
    [V(-0.98, 0.3, 0.1), V(-0.94, 0.5, 0.05)].forEach(function (d) { lead.push(brainPt(d, 0.3)); });
    devG.add(new T.Mesh(K.tube(K.curveOf(lead), 0.1, { seg: 40, radial: 8 }), K.mat('polymer', { color: '#3a4a66' })));
    anchors.surface = K.anchor(root, 0, 0, 0, 'surface'); anchors.surface.position.copy(cc.getPointAt(0.0).addScaledVector(N0[0], 0.6));   /* upper end of the strip, toward the free space above left */
  })();
  /* in a brain vein: the large vein along the top of the brain, cut open, with a stent inside */
  (function () {
    var pts = [];
    for (var x = 1.6; x >= -5.4; x -= 0.7) { var nx = x / 8.2, d = V(nx, Math.sqrt(Math.max(0.02, 1 - nx * nx - 0.02)), 0.14), o = V(0, 0, 0); brainShape(1, d.normalize(), o); pts.push(bw(o.x, o.y + 0.55, 0)); }
    var vc = K.curveOf(pts);
    var vein = K.veinTube(vc, { mat: K.mat('veinWall', { color: '#7c95d6' }), r: 1.5, wall: 0.2, open: [0.18, 0.82], openAngle: 2.5, up: V(0, 0.5, 0.87), seg: 56, radial: 24 });
    devG.add(vein);
    var fa = vein.userData.frameAt, sw = [], L = vc.getLength();
    for (var k = 0; k < 4; k++) [-1, 1].forEach(function (dir) {
      var sp = []; for (var i = 0; i <= 50; i++) { var t = 0.24 + 0.52 * i / 50; sp.push(fa(t, k * Math.PI / 2 + dir * (t - 0.24) * L / 2.0, 1.25)); }
      sw.push(K.tube(K.curveOf(sp), 0.05, { seg: 50, radial: 5, caps: false }));
    });
    var st = new T.Mesh(K.merge(sw), mSteel); st.userData.noInk = true; devG.add(st);
    var el = []; [0.32, 0.44, 0.56, 0.68].forEach(function (t, i) { el.push(K.matAt(fa(t, (i % 2 ? 0.35 : -0.35), 1.3))); });
    var em = K.instanced(new T.SphereGeometry(0.17, 12, 8), K.accent(C.vein, { emissiveIntensity: 0.4 }), el); devG.add(em);
    var lp = []; for (var i = 0; i <= 12; i++) lp.push(fa(0.24 - 0.24 * i / 12, Math.PI * 0.85, 0.75));
    lp.push(lp[lp.length - 1].clone().add(V(-1.2, -0.3, 0)));
    var ld = new T.Mesh(K.tube(K.curveOf(lp), 0.09, { seg: 30, radial: 6 }), K.mat('polymer', { color: '#3a4a66' })); ld.userData.noInk = true; devG.add(ld);
    anchors.vein = K.anchor(root, 0, 0, 0, 'vein'); anchors.vein.position.copy(fa(0.3, 0, 1.45));   /* top of the vein, over the stent, left of the array */
  })();
  /* in a muscle / on the skin: a muscle on a branch of the nerve, opened, capsule inside; skin patch with an electrode */
  var MC = V(6.6, -15.6, 4.0), MSC = 1.0, mus = new T.Group(); mus.position.copy(MC); mus.rotation.z = -Math.PI / 2; mus.scale.setScalar(MSC); musG.add(mus);
  var devMus = new T.Group(); devMus.position.copy(MC); devMus.rotation.z = -Math.PI / 2; devMus.scale.setScalar(MSC); devG.add(devMus);
  function mR(y) { var t = y / 12 + 0.5; return 2.9 * Math.pow(Math.sin(Math.PI * clamp(t * 1.04 - 0.02, 0, 1)), 0.75); }
  var mprof = []; for (var mi = 0; mi <= 40; mi++) { var my = (mi / 40 - 0.5) * 12; mprof.push([mi === 0 || mi === 40 ? 0.0001 : Math.max(mR(my), 0.22), my]); }
  mus.add(K.latheCut(mprof, { phi0: 0, phiLen: Math.PI * 1.5, seg: 36, mat: K.mat('muscle', { color: '#cf7d8b', fibreRepeat: [6, 1] }),
    cutMat: K.mat('tissueCut', { color: '#e3a3ad', fibre: true, fibreRepeat: [4, 1], bumpScale: 0.6 }) }));
  (function skin() {
    var Y0 = -3.6, Y1 = 3.4, P0 = 0.14, PL = 1.55, fatO = [], fatI = [], skO = [], skI = [];
    for (var i = 0; i <= 16; i++) { var y = Y0 + (Y1 - Y0) * i / 16, r = mR(y); fatI.push([r + 0.04, y]); fatO.push([r + 0.42, y]); skI.push([r + 0.42, y]); skO.push([r + 0.64, y]); }
    var fat = K.latheCut(fatO, { inner: fatI, phi0: P0, phiLen: PL, seg: 30, mat: K.mat('tissueCut', { color: '#f1dba6' }), cutMat: K.mat('tissueCut', { color: '#f3dfae' }) });
    var sk = K.latheCut(skO, { inner: skI, phi0: P0, phiLen: PL, seg: 30, mat: K.mat('tissueCut', { color: '#e9bda7', grain: 14, bumpScale: 0.4 }), cutMat: K.mat('tissueCut', { color: '#e2b09c' }) });
    mus.add(fat, sk);
    [Y0, Y1].forEach(function (y, e) {
      var r = mR(y), g = new T.RingGeometry(r + 0.04, r + 0.64, 30, 1, P0 - Math.PI / 2, PL);
      g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
      var m = new T.Mesh(g, K.mat('tissueCut', { color: '#efd2a8', side: T.DoubleSide })); mus.add(m);
    });
    /* electrode pad on the skin, with its lead */
    var ph = 0.85, yP = -0.1, rr = mR(yP) + 0.64, rad = V(Math.sin(ph), 0, Math.cos(ph)), base = rad.clone().multiplyScalar(rr).add(V(0, yP, 0));
    var pad = new T.Group(); pad.position.copy(base); pad.quaternion.copy(K.quatTo(rad)); devMus.add(pad);
    pad.add(lath([[0.0001, 0], [1.05, 0], [1.08, 0.05], [1.0, 0.13], [0.0001, 0.13]], K.mat('silicone', { color: '#f4f6fa' }), 40));
    pad.add(lath([[0.0001, 0.12], [0.55, 0.12], [0.55, 0.16], [0.0001, 0.16]], K.mat('silicon', { color: '#8d97aa' }), 32));
    pad.add(lath([[0.0001, 0.15], [0.26, 0.15], [0.28, 0.3], [0.2, 0.42], [0.0001, 0.44]], mSteel, 24));
    var top = base.clone().addScaledVector(rad, 0.45);
    var lp = [top, top.clone().addScaledVector(rad, 0.5).add(V(0.4, -0.5, 0)), top.clone().addScaledVector(rad, 0.9).add(V(1.2, -1.2, 0.3)), top.clone().addScaledVector(rad, 1.0).add(V(1.9, -2.1, 0.6))];
    devMus.add(new T.Mesh(K.tube(K.curveOf(lp), 0.08, { seg: 30, radial: 8 }), K.mat('polymer', { color: '#2b4c9f' })));
    var plug = new T.Mesh(K.roundBox(0.34, 0.9, 0.34, 0.1, 2), mPoly); plug.position.copy(lp[3]); plug.quaternion.copy(K.quatTo(lp[3].clone().sub(lp[2]))); devMus.add(plug);
    anchors.skin = K.anchor(devMus, 0, 0, 0, 'skin'); anchors.skin.position.copy(base.clone().addScaledVector(rad, 0.3));
  })();
  var caps = DECK.AK.sensor(K, 3.8, C.muscle); devMus.add(caps);
  anchors.muscle = K.anchor(devMus, 0, 0, 0, 'muscle'); anchors.muscle.position.set(0.15, -1.95, 0.35);   /* left end of the capsule, open toward the left */
  root.updateMatrixWorld(true);
  (function branch() {
    var best = 0, bd = 1e9; for (var i = 0; i <= 100; i++) { var d = Math.abs(trunk.getPointAt(i / 100).x + 5.0) + (trunk.getPointAt(i / 100).y > -14 ? 99 : 0); if (d < bd) { bd = d; best = i / 100; } }
    var f = frameAt(best), p = f.p.clone().addScaledVector(f.n, 0.55), ph = 3.9, ent = mus.localToWorld(V(Math.sin(ph) * mR(-1.6) * 0.9, -1.6, Math.cos(ph) * mR(-1.6) * 0.9));
    var c = K.curveOf([p, p.clone().add(V(0.15, -0.9, -0.2)), ent.clone().add(V(-0.1, 0.8, 0.2)), ent]);
    musG.add(new T.Mesh(K.tube(c, function (t) { return 0.36 - 0.06 * t; }, { seg: 30, radial: 10 }), K.mat('nerve', { color: '#dcaa48', fibreRepeat: [1, 4], emissive: '#5a3a05', emissiveIntensity: 0.14 })));
  })();
  K.ink(musG, { hull: 1.4, edges: false });
  K.ink(devG, { hull: 1.3, edges: 40 });

  /* ================= signal pulses ================= */
  function trunkOff(t, on, ob) { var f = frameAt(t); return f.p.clone().addScaledVector(f.n, on).addScaledVector(f.b, ob); }
  var Bc = ZA.clone().addScaledVector(dE, -dE.z).normalize(), Nc = new T.Vector3().crossVectors(dE, Bc).normalize();
  if (Nc.y < 0) Nc.negate();
  function cplOff(y, rb, rn) { return E.clone().addScaledVector(dE, y).addScaledVector(Bc, rb).addScaledVector(Nc, rn || 0); }
  function cableOff(u, rb, rn) { var p = cable.getPointAt(u), tn = cable.getTangentAt(u), b = ZA.clone().addScaledVector(tn, -tn.z).normalize(), n = new T.Vector3().crossVectors(tn, b).normalize(); if (n.y < 0) n.negate(); return p.addScaledVector(b, rb).addScaledVector(n, rn || 0); }
  var out = [];
  [V(0.12, 0.95, 0.3), V(0.18, 0.72, 0.68), V(0.16, 0.32, 0.94), V(0.02, -0.22, 0.98), V(-0.12, -0.72, 0.68)].forEach(function (d) { out.push(brainPt(d, 0.55)); });
  out.push(bw(-1.7, -4.4, 1.95), bw(-2.6, -6.6, 1.55));
  var c7 = cordAtY(-8.8); out.push(V(c7.x + 0.05, -6.4, 1.8), V(c7.x + 0.1, -8.6, 1.8));
  var r7 = rootPts(LEVELS[3], 1); out.push(r7[1].clone().add(V(0, 0, 0.65)), r7[2].clone().add(V(0, 0.1, 0.8)));
  for (var s = 0; s <= 18; s++) { var t = TK[2] + 0.03 + (0.92 - TK[2] - 0.03) * s / 18; out.push(trunkOff(t, 0, 1.35)); }
  out.push(cplOff(-0.8, 2.4), cplOff(0.6, 2.85), cplOff(2.5, 2.95), cplOff(5.1, 2.75), cplOff(6.4, 2.1));
  for (s = 1; s <= 8; s++) out.push(cableOff(s / 9, 1.15));
  out.push(hl(0.4, -4.2, 2.95), hl(0.6, -1.6, 2.95), hl(0.9, 0.6, 2.0), hl(1.4, 3.0, 2.15), hl(2.4, 6.8, 2.2), hl(3.1, 9.6, 2.0));
  fAnch.index.forEach(function (a) { out.push(wp(a)); });
  var back = [];
  fAnch.middle.slice().reverse().forEach(function (a) { back.push(wp(a)); });
  back.push(hl(1.0, 9.9, 2.0), hl(-0.4, 6.6, 2.2), hl(-1.0, 3.0, 2.15), hl(-1.2, 0.6, 2.0), hl(-1.0, -1.6, 2.85), hl(-0.9, -4.2, 2.85));
  for (s = 8; s >= 1; s--) back.push(cableOff(s / 9, 0.7, 0.85));
  back.push(cplOff(6.4, 1.3, 1.55), cplOff(5.1, 1.65, 2.2), cplOff(2.5, 1.8, 2.3), cplOff(0.6, 1.75, 2.25), cplOff(-0.8, 1.5, 1.9));
  for (s = 18; s >= 0; s--) { t = TK[1] + 0.03 + (0.92 - TK[1] - 0.03) * s / 18; back.push(trunkOff(t, -1.2, 0.6)); }
  var r6 = rootPts(LEVELS[2], 1); back.push(r6[2].clone().add(V(0, 0.5, 0.3)), r6[1].clone().add(V(-0.2, 0.45, 0.4)));
  back.push(V(c7.x - 0.8, -7.4, 1.55), V(c7.x - 0.85, -5.6, 1.65), bw(-3.4, -6.4, 1.4), bw(-2.8, -4.0, 1.9));
  [V(-0.3, -0.62, 0.72), V(-0.26, -0.1, 0.96), V(-0.18, 0.38, 0.9), V(-0.12, 0.74, 0.66), V(-0.08, 0.95, 0.3)].forEach(function (d) { back.push(brainPt(d, 0.55)); });
  var pOut = K.pulses(K.curveOf(out), { color: C.blue, count: 10, size: 0.44, speed: 9 });
  var pBack = K.pulses(K.curveOf(back), { color: ACC, count: 4, size: 0.4, speed: 8 });
  root.add(pOut.group, pBack.group);

  return {
    group: root, anchors: anchors, parts: { devices: devG, muscle: musG },
    pulses: { out: pOut, back: pBack },
    view: { az: 16, el: 16, zoom: 1, target: [0, 0, 0] },
    update: function (t) {
      joints.forEach(function (list, fi) { list.forEach(function (j, k) { j.g.rotation.x = j.base + 0.07 * (1 + Math.sin(t * 0.7 - fi * 0.55)) * (k ? 0.8 : 1); }); });
      hg.rotation.set(0, 0, 0); hg.quaternion.copy(basisQuat(Xh, dirH, Zh));
      hg.rotateX(0.025 * Math.sin(t * 0.45));
    }
  };
});
