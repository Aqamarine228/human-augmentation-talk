/* Shared helpers of builder D (used by nervous-system, wrist-nerve-array, extra-thumb, chip-capsule):
 * DECK.DSKIN(K) -> { skin(prims, opts), hand(o), sdf(prims), surfaceAt(f, from, dir) }
 *   prims: [{cap:[a,b], r:[r0,r1], k}] capsules with tapering radius, [{ell:c, ax:[ex,ey,ez], r:[rx,ry,rz], k}] ellipsoids,
 *   [{clip: point, n: normal}] cuts away the side the normal points to. Smooth union with blend k (absolute units).
 *   skin() polygonises the smooth union (marching tetrahedra in blocks, vertices projected onto the surface, normals
 *   from the gradient) and returns a BufferGeometry: one seamless, smooth glass body without internal overlaps.
 *   hand() builds the primitives of a well-formed hand from a wrist point and a frame, and returns finger joints.
 */
DECK.DSKIN = function (K) {
  var T = K.T, V = K.V;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smin(a, b, k) { if (k <= 0) return Math.min(a, b); var h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); }
  function compile(prims) {
    var P = prims.map(function (q) {
      var o = { k: q.k || 0 };
      if (q.cap) { o.t = 0; o.ax = q.cap[0].x; o.ay = q.cap[0].y; o.az = q.cap[0].z; o.bx = q.cap[1].x - o.ax; o.by = q.cap[1].y - o.ay; o.bz = q.cap[1].z - o.az; o.bb = o.bx * o.bx + o.by * o.by + o.bz * o.bz || 1e-9; o.r0 = q.r[0]; o.r1 = q.r[1] === undefined ? q.r[0] : q.r[1]; }
      else if (q.ell) { o.t = 1; o.c = q.ell; o.e = q.ax || [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)]; o.r = q.r; }
      else if (q.post) { o.t = 3; o.f = q.post; }
      else if (q.box) { o.t = 4; o.c = q.box; o.h = q.h; o.rr = q.rr || 0; }
      else if (q.clip) { o.t = 2; o.c = q.clip; o.n = q.n.clone().normalize(); o.k = q.k || 0; }
      return o;
    });
    return function (x, y, z) {
      var d = 1e9, clips = null, posts = null;
      for (var i = 0; i < P.length; i++) {
        var o = P[i], di;
        if (o.t === 0) {
          var px = x - o.ax, py = y - o.ay, pz = z - o.az, h = clamp((px * o.bx + py * o.by + pz * o.bz) / o.bb, 0, 1);
          px -= o.bx * h; py -= o.by * h; pz -= o.bz * h;
          di = Math.sqrt(px * px + py * py + pz * pz) - (o.r0 + (o.r1 - o.r0) * h);
        } else if (o.t === 1) {
          var qx = x - o.c.x, qy = y - o.c.y, qz = z - o.c.z, e = o.e, r = o.r;
          var u = (qx * e[0].x + qy * e[0].y + qz * e[0].z), v = (qx * e[1].x + qy * e[1].y + qz * e[1].z), w = (qx * e[2].x + qy * e[2].y + qz * e[2].z);
          var k0 = Math.sqrt(u * u / (r[0] * r[0]) + v * v / (r[1] * r[1]) + w * w / (r[2] * r[2]));
          var k1 = Math.sqrt(u * u / Math.pow(r[0], 4) + v * v / Math.pow(r[1], 4) + w * w / Math.pow(r[2], 4)) || 1e-9;
          di = k0 * (k0 - 1) / k1;
        } else if (o.t === 4) {
          var bx = Math.abs(x - o.c.x) - o.h[0] + o.rr, by = Math.abs(y - o.c.y) - o.h[1] + o.rr, bz = Math.abs(z - o.c.z) - o.h[2] + o.rr;
          di = Math.hypot(Math.max(bx, 0), Math.max(by, 0), Math.max(bz, 0)) + Math.min(Math.max(bx, by, bz), 0) - o.rr;
        } else if (o.t === 3) { (posts || (posts = [])).push(o.f); continue; } else { (clips || (clips = [])).push(o); continue; }
        d = smin(d, di, o.k);
      }
      if (clips) for (i = 0; i < clips.length; i++) { var c = clips[i], dc = (x - c.c.x) * c.n.x + (y - c.c.y) * c.n.y + (z - c.c.z) * c.n.z; d = c.k ? -smin(-d, -dc, c.k) : Math.max(d, dc); }
      if (posts) for (i = 0; i < posts.length; i++) d = posts[i](x, y, z, d);
      return d;
    };
  }
  var TETS = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];
  var CO = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  /* Resumable in idle time: while deck.js builds a model in idle callbacks it sets DECK.buildSlice = {until, seq, memo,
   * YIELD}. skin() then works until `until`, keeps its progress in memo (keyed by its call order in the build) and throws
   * YIELD; deck.js runs the whole build again in the next idle callback and skin() continues where it stopped (finished
   * skins are returned from memo). Same loop order, same arithmetic: the result is identical to one uninterrupted run. */
  function skin(prims, o) {
    var Y = DECK.buildSlice || null, key = Y ? 'skin' + (Y.seq++) : '', S = Y ? Y.memo[key] : null;
    if (S && S.g) return S.g;
    var f = typeof prims === 'function' ? prims : compile(prims), cell = o.cell, B = 4, mn = o.min, mx = o.max;
    var NX = Math.ceil((mx.x - mn.x) / cell), NY = Math.ceil((mx.y - mn.y) / cell), NZ = Math.ceil((mx.z - mn.z) / cell);
    if (!S) { S = { b: 0, m: 0, pos: [], P: null, N: null, g: null }; if (Y) Y.memo[key] = S; }
    var pos = S.pos, half = cell * B * 0.87, vals = new Float32Array((B + 1) * (B + 1) * (B + 1));
    var CBX = Math.ceil(NX / B), CBY = Math.ceil(NY / B), NB = CBX * CBY * Math.ceil(NZ / B);
    function gi(i, j, k) { return (k * (NY + 1) + j) * (NX + 1) + i; }
    var b0 = S.b, m0 = S.m;   // every call makes progress (at least 16 blocks / 256 vertices) before it may pause
    for (; S.b < NB; S.b++) {   // blocks in the order bk (outer), bj, bi (inner)
      if (Y && S.b - b0 >= 16 && (S.b & 15) === 0 && performance.now() > Y.until) throw Y.YIELD;
      var bi = (S.b % CBX) * B, bj = (Math.floor(S.b / CBX) % CBY) * B, bk = Math.floor(S.b / (CBX * CBY)) * B;
      var dc = f(mn.x + (bi + B / 2) * cell, mn.y + (bj + B / 2) * cell, mn.z + (bk + B / 2) * cell);
      if (Math.abs(dc) > half * 1.6 + cell) continue;
      for (var k = 0; k <= B; k++) for (var j = 0; j <= B; j++) for (var i = 0; i <= B; i++)
        vals[(k * (B + 1) + j) * (B + 1) + i] = f(mn.x + (bi + i) * cell, mn.y + (bj + j) * cell, mn.z + (bk + k) * cell);
      for (k = 0; k < B; k++) for (j = 0; j < B; j++) for (i = 0; i < B; i++) {
        if (bi + i >= NX || bj + j >= NY || bk + k >= NZ) continue;
        var cv = [], cg = [], cp = [], neg = 0;
        for (var c = 0; c < 8; c++) { var ii = i + CO[c][0], jj = j + CO[c][1], kk = k + CO[c][2]; var val = vals[(kk * (B + 1) + jj) * (B + 1) + ii]; cv.push(val); if (val < 0) neg++; cg.push(gi(bi + ii, bj + jj, bk + kk)); cp.push([mn.x + (bi + ii) * cell, mn.y + (bj + jj) * cell, mn.z + (bk + kk) * cell]); }
        if (neg === 0 || neg === 8) continue;
        for (var t = 0; t < 6; t++) {
          var tt = TETS[t], ins = [], out = [];
          for (var q = 0; q < 4; q++) (cv[tt[q]] < 0 ? ins : out).push(tt[q]);
          if (!ins.length || !out.length) continue;
          var E = function (a, b) { if (cg[a] > cg[b]) { var s = a; a = b; b = s; } var w = cv[a] / (cv[a] - cv[b]); return [cp[a][0] + (cp[b][0] - cp[a][0]) * w, cp[a][1] + (cp[b][1] - cp[a][1]) * w, cp[a][2] + (cp[b][2] - cp[a][2]) * w]; };
          if (ins.length === 1 || ins.length === 3) { var a1 = ins.length === 1 ? ins[0] : out[0], r3 = ins.length === 1 ? out : ins; pos.push(E(a1, r3[0]), E(a1, r3[1]), E(a1, r3[2])); }
          else { var p0 = E(ins[0], out[0]), p1 = E(ins[0], out[1]), p2 = E(ins[1], out[1]), p3 = E(ins[1], out[0]); pos.push(p0, p1, p2, p0, p2, p3); }
        }
      }
    }
    var n = pos.length, e = cell * 0.25, m;
    if (!S.P) { S.P = new Float32Array(n * 3); S.N = new Float32Array(n * 3); }
    var P = S.P, N = S.N;
    for (; S.m < n; S.m++) {
      if (Y && S.m - m0 >= 256 && (S.m & 255) === 0 && performance.now() > Y.until) throw Y.YIELD;
      m = S.m;
      var x = pos[m][0], y = pos[m][1], z = pos[m][2];
      for (var it = 0; it < 2; it++) {
        var d = f(x, y, z), gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), gl = Math.hypot(gx, gy, gz) || 1;
        gx /= gl; gy /= gl; gz /= gl;
        if (it === 0) { x -= d * gx; y -= d * gy; z -= d * gz; }
      }
      P[m * 3] = x; P[m * 3 + 1] = y; P[m * 3 + 2] = z; N[m * 3] = gx; N[m * 3 + 1] = gy; N[m * 3 + 2] = gz;
    }
    for (m = 0; m < n; m += 3) {   // wind every triangle so that its face normal follows the gradient
      var ax = P[m * 3 + 3] - P[m * 3], ay = P[m * 3 + 4] - P[m * 3 + 1], az = P[m * 3 + 5] - P[m * 3 + 2], bx = P[m * 3 + 6] - P[m * 3], by = P[m * 3 + 7] - P[m * 3 + 1], bz = P[m * 3 + 8] - P[m * 3 + 2];
      var fx = ay * bz - az * by, fy = az * bx - ax * bz, fz = ax * by - ay * bx;
      if (fx * (N[m * 3] + N[m * 3 + 3] + N[m * 3 + 6]) + fy * (N[m * 3 + 1] + N[m * 3 + 4] + N[m * 3 + 7]) + fz * (N[m * 3 + 2] + N[m * 3 + 5] + N[m * 3 + 8]) < 0) {
        for (var s = 0; s < 3; s++) { var tp = P[m * 3 + 3 + s]; P[m * 3 + 3 + s] = P[m * 3 + 6 + s]; P[m * 3 + 6 + s] = tp; tp = N[m * 3 + 3 + s]; N[m * 3 + 3 + s] = N[m * 3 + 6 + s]; N[m * 3 + 6 + s] = tp; }
      }
    }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3));
    g.setAttribute('sNormal', new T.BufferAttribute(N, 3)); g.computeBoundingSphere();
    S.g = g; S.pos = null;
    return g;
  }
  /* march from a point along dir onto the surface of f (returns point and outward normal) */
  function surfaceAt(f, from, dir) {
    var p = from.clone(), d0 = dir.clone().normalize(), e = 0.001;
    for (var i = 0; i < 60; i++) { var d = f(p.x, p.y, p.z); if (Math.abs(d) < 1e-4) break; p.addScaledVector(d0, -d * 0.8); }
    var n = V(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize();
    return { p: p, n: n };
  }
  /* hand: o.wrist, o.fwd (towards the fingers), o.up (back of the hand), o.thumb (+1: thumb on side fwd×up, -1 the other side),
   * o.L hand length, o.curl [5] bend per joint (rad, thumb first), o.spread, o.thumbOut (0..1). Returns {prims, chains, tips, frame} */
  function hand(o) {
    var L = o.L, f = o.fwd.clone().normalize(), up = o.up.clone().sub(f.clone().multiplyScalar(o.up.dot(f))).normalize();
    var s = new T.Vector3().crossVectors(f, up).multiplyScalar(o.thumb || 1), W = o.wrist;
    function P(a, b, c) { return W.clone().addScaledVector(f, a * L).addScaledVector(s, b * L).addScaledVector(up, c * L); }
    var curl = o.curl || [0.15, 0.2, 0.25, 0.3, 0.35], spread = o.spread === undefined ? 1 : o.spread;
    var prims = [], chains = [], tips = [];
    // palm: a flattened ellipsoid plus a pad on the little-finger side and the thenar pad at the thumb
    prims.push({ ell: P(0.24, 0.0, 0.0), ax: [s, up, f], r: [0.235 * L, 0.075 * L, 0.24 * L], k: 0.04 * L });
    prims.push({ ell: P(0.2, -0.13, -0.02), ax: [s, up, f], r: [0.1 * L, 0.07 * L, 0.2 * L], k: 0.05 * L });
    prims.push({ ell: P(0.15, 0.13, -0.035), ax: [s, up, f], r: [0.1 * L, 0.075 * L, 0.15 * L], k: 0.05 * L });
    prims.push({ cap: [P(-0.02, -0.12, 0.0), P(-0.02, 0.12, 0.0)], r: [0.075 * L], k: 0.06 * L });
    // fingers: index, middle, ring, little
    var KN = [[0.45, 0.165, 0.005], [0.475, 0.055, 0.01], [0.46, -0.055, 0.005], [0.42, -0.16, -0.005]];
    var LEN = [0.385, 0.425, 0.4, 0.315], RAD = [0.05, 0.052, 0.048, 0.042], SP = [0.13, 0.03, -0.07, -0.17], FR = [0.47, 0.29, 0.24];
    for (var i = 0; i < 4; i++) {
      var p = P(KN[i][0], KN[i][1], KN[i][2]), a = SP[i] * spread, dir = f.clone().multiplyScalar(Math.cos(a)).addScaledVector(s, Math.sin(a)), th = 0, ch = [p.clone()];
      prims.push({ cap: [P(0.12, KN[i][1] * 0.7, 0.01), p], r: [0.06 * L, RAD[i] * L * 1.08], k: 0.05 * L });
      for (var j = 0; j < 3; j++) {
        th += curl[i + 1] * (j === 0 ? 0.8 : 1.1);
        var d = dir.clone().multiplyScalar(Math.cos(th)).addScaledVector(up, -Math.sin(th)), q = p.clone().addScaledVector(d, LEN[i] * FR[j] * L);
        var r0 = RAD[i] * L * (1 - 0.1 * j), r1 = RAD[i] * L * (j === 2 ? 0.78 : 0.88 - 0.1 * j);
        prims.push({ cap: [p, q], r: [r0, r1], k: 0.012 * L });
        p = q; ch.push(p.clone());
      }
      chains.push(ch); tips.push(p.clone());
    }
    // thumb: carpometacarpal joint near the wrist, swings out towards the side and down towards the palm
    var to = o.thumbOut === undefined ? 0.5 : o.thumbOut;
    var tb = P(0.07, 0.13, -0.04), td = f.clone().multiplyScalar(0.75 - 0.25 * to).addScaledVector(s, 0.55 + 0.3 * to).addScaledVector(up, -0.35).normalize();
    var tch = [tb.clone()], tl = [0.25, 0.17, 0.14], tr = [0.075, 0.06, 0.055], pt = tb, tth = 0;
    var tside = new T.Vector3().crossVectors(td, up).normalize();
    for (j = 0; j < 3; j++) {
      tth += curl[0] * (j === 0 ? 0.3 : 1);
      var dd = td.clone().multiplyScalar(Math.cos(tth)).addScaledVector(up.clone().multiplyScalar(-1).add(tside.clone().multiplyScalar(-0.4)).normalize(), Math.sin(tth)).normalize();
      var qq = pt.clone().addScaledVector(dd, tl[j] * L);
      prims.push({ cap: [pt, qq], r: [tr[j] * L, tr[j] * L * (j === 2 ? 0.85 : 0.92)], k: (j === 0 ? 0.05 : 0.012) * L });
      pt = qq; tch.push(pt.clone());
    }
    chains.unshift(tch); tips.unshift(pt.clone());
    return { prims: prims, chains: chains, tips: tips, frame: { f: f, up: up, s: s, L: L, P: P } };
  }
  return { skin: skin, hand: hand, sdf: compile, surfaceAt: surfaceAt };
};

/* Model "nervous-system" (slides 1, 2, 24, 27). Idea: a person's movement signal runs from the brain down the spinal cord
 * and the arm nerve to the hand, and a machine can listen at five places along that way.
 * Body: one calm glass bust with the near (left) arm reaching forward, open hand relaxed. It is ONE watertight surface:
 *   a signed distance field of smoothly blended parts (smooth minimum of ellipsoids and rounded cones, smooth subtraction for
 *   the eye sockets and the jugular notch, a soft cut under the chest), meshed by surface nets on a sparse two-level grid
 *   (coarse cells far from the surface are skipped), vertices projected onto the field, normals from the field gradient.
 *   The mesh is cached. Material: pale glass, denser at grazing angles; the bust fades out softly below mid-chest.
 * Inside: brain with folds, brainstem, spinal cord with roots, brachial plexus, median / ulnar / radial nerve to the
 *   fingers (the movement pulse leaves the right motor cortex, crosses in the brainstem and runs to the left index finger).
 * Units: 1 = 10 cm. Proportions from life: head 2.3 high, shoulders 4.5 wide, upper arm 3.0, forearm 2.5, hand 1.84.
 *   The devices are drawn two to six times their real size (the needle array most) so that they stay visible.
 * Axes: +y up, +z front, -x the person's left. Parts: devices, muscle, skin. Pulses: main. Anchors: skin, muscle, vein,
 *   surface, inside, hand. Debug: ?nsform=1 opaque matte body, ?nsaz=-90 camera azimuth override.
 */
(function () {
  var CACHE = null;
  DECK.model('nervous-system', function (K) {
    var T = K.T, V = K.V, C = K.C;
    var QS = location.search, FORM = /[?&]nsform=1/.test(QS), AZ = QS.match(/[?&]nsaz=(-?\d+)/);
    var root = new T.Group(), anchors = {}, parts = {};
    var BC = V(0, 1.35, 0);                              // brain centre

    /* ---------- signed distance field toolkit ---------- */
    function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
    function smin(a, b, k) { if (k <= 0) return a < b ? a : b; var h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); }
    function smax(a, b, k) { return -smin(-a, -b, k); }
    var X3 = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
    function ell(c, r, ax) {
      var e = ax || X3, a0 = e[0].x, a1 = e[0].y, a2 = e[0].z, b0 = e[1].x, b1 = e[1].y, b2 = e[1].z, c0 = e[2].x, c1 = e[2].y, c2 = e[2].z;
      var cx = c.x, cy = c.y, cz = c.z, i0 = 1 / (r[0] * r[0]), i1 = 1 / (r[1] * r[1]), i2 = 1 / (r[2] * r[2]), j0 = i0 * i0, j1 = i1 * i1, j2 = i2 * i2;
      return { c: c.clone(), R: Math.max(r[0], r[1], r[2]), f: function (x, y, z) {
        var qx = x - cx, qy = y - cy, qz = z - cz, u = qx * a0 + qy * a1 + qz * a2, v = qx * b0 + qy * b1 + qz * b2, w = qx * c0 + qy * c1 + qz * c2;
        var k0 = Math.sqrt(u * u * i0 + v * v * i1 + w * w * i2), k1 = Math.sqrt(u * u * j0 + v * v * j1 + w * w * j2) || 1e-9;
        return k0 * (k0 - 1) / k1; } };
    }
    function sph(c, r) { var cx = c.x, cy = c.y, cz = c.z; return { c: c.clone(), R: r, f: function (x, y, z) { return Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy) + (z - cz) * (z - cz)) - r; } }; }
    function cone(a, b, r1, r2) {            // rounded cone (exact distance, after I. Quilez)
      if (r2 === undefined) r2 = r1;
      var bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
      var ax0 = a.x, ay0 = a.y, az0 = a.z, srr = rr > 0 ? 1 : rr < 0 ? -1 : 0;
      return { c: a.clone().add(b).multiplyScalar(0.5), R: Math.sqrt(l2) / 2 + Math.max(r1, r2), f: function (x, y, z) {
        var px = x - ax0, py = y - ay0, pz = z - az0, yy = px * bx + py * by + pz * bz, zz = yy - l2;
        var qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy, x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2, k = srr * rr * rr * x2;
        if ((zz > 0 ? 1 : zz < 0 ? -1 : 0) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
        if ((yy > 0 ? 1 : yy < 0 ? -1 : 0) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
        return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1; } };
    }
    /* group: items [p, k] = smooth union, {sub: p, k} = smooth subtraction, {clipY: y, k} = soft cut below y.
     * Items whose bounding sphere cannot change the running distance are skipped (exact for the polynomial smooth minimum). */
    function grp(items) {
      var L = items.map(function (it) {
        if (it.clipY !== undefined) return { t: 2, y: it.clipY, k: it.k };
        var sub = !!it.sub, p = sub ? it.sub : it[0];
        return { t: sub ? 1 : 0, f: p.f, cx: p.c.x, cy: p.c.y, cz: p.c.z, R: p.R, k: (sub ? it.k : it[1]) || 0 };
      });
      var c = V(), n = 0, R = 0;
      L.forEach(function (o) { if (o.t === 0) { c.x += o.cx; c.y += o.cy; c.z += o.cz; n++; } }); c.divideScalar(n);
      L.forEach(function (o) { if (o.t === 0) R = Math.max(R, Math.hypot(o.cx - c.x, o.cy - c.y, o.cz - c.z) + o.R + o.k); });
      return { c: c, R: R, L: L, f: function (x, y, z) {
        var d = 1e9;
        for (var i = 0; i < L.length; i++) {
          var o = L[i];
          if (o.t === 2) { d = smax(d, o.y - y, o.k); continue; }
          var lb = Math.sqrt((x - o.cx) * (x - o.cx) + (y - o.cy) * (y - o.cy) + (z - o.cz) * (z - o.cz)) - o.R;
          if (o.t === 0) { if (lb > d + o.k) continue; d = smin(d, o.f(x, y, z), o.k); }
          else { if (lb > o.k - d) continue; d = smax(d, -o.f(x, y, z), o.k); }
        }
        return d; } };
    }
    function P3(v) { return V(v[0], v[1], v[2]); }
    function both(fn) { return [fn(1), fn(-1)]; }     // mirrored pair (s = +1 right, -1 left)

    /* ---------- pose: left shoulder, elbow, wrist and the frames of upper arm, forearm and hand ---------- */
    var SHJ = V(-1.82, -1.3, -0.4);
    var U = V(-0.35, -0.42, 0.84).normalize(), EL = SHJ.clone().addScaledVector(U, 3.0);
    var F = V(-0.25, 0.45, 0.86).normalize(), WR = EL.clone().addScaledVector(F, 2.5);
    var au = F.clone().addScaledVector(U, -F.dot(U)).normalize();               // front of the upper arm (biceps side)
    var mu = new T.Vector3().crossVectors(U, au); if (mu.x < 0) mu.negate();     // towards the body
    var hf = F.clone().add(V(-0.02, -0.14, 0.04)).normalize();                   // hand: slight drop at the wrist
    var hu = V(-0.8, 0.58, 0.05); hu.addScaledVector(hf, -hu.dot(hf)).normalize(); // back of the hand
    var hs = new T.Vector3().crossVectors(hu, hf).normalize();                   // thumb side (towards the body)
    var fd = hu.clone().addScaledVector(F, -hu.dot(F)).normalize();              // back of the forearm
    var fw = new T.Vector3().crossVectors(fd, F).normalize(); if (fw.dot(hs) < 0) fw.negate();   // forearm, thumb side
    function H(a, b, c) { return WR.clone().addScaledVector(hf, a).addScaledVector(hs, b).addScaledVector(hu, c); }
    function UA(t, a, m) { return SHJ.clone().addScaledVector(U, t).addScaledVector(au, a).addScaledVector(mu, m); }
    function FA(t, d, w) { return EL.clone().addScaledVector(F, t).addScaledVector(fd, d).addScaledVector(fw, w); }

    /* ---------- the sculpt ---------- */
    var head = grp([
      [ell(V(0, 1.32, -0.06), [0.82, 0.71, 1.0])],                                    // cranium
      [ell(V(0, 1.5, -0.3), [0.8, 0.52, 0.72]), 0.25],                                // parietal fullness
      [ell(V(0, 0.98, -0.18), [0.69, 0.46, 0.76]), 0.25],                             // temporal / occipital base
      [ell(V(0, 1.38, 0.42), [0.66, 0.58, 0.55]), 0.25],                              // forehead
      [ell(V(0, 0.7, 0.42), [0.55, 0.5, 0.55]), 0.3],                                 // mid face
      [ell(V(0.46, 0.82, 0.6), [0.17, 0.12, 0.22]), 0.18], [ell(V(-0.46, 0.82, 0.6), [0.17, 0.12, 0.22]), 0.18],   // cheekbones
      [cone(V(-0.32, 1.06, 0.92), V(0.32, 1.06, 0.92), 0.085), 0.14],                 // brow
      [ell(V(0, 0.32, 0.78), [0.36, 0.3, 0.32]), 0.18],                               // muzzle (teeth arch)
      [cone(V(0.2, -0.12, 0.78), V(0.55, 0.1, 0.0), 0.14, 0.16), 0.2], [cone(V(-0.2, -0.12, 0.78), V(-0.55, 0.1, 0.0), 0.14, 0.16), 0.2],   // jaw
      [cone(V(0.55, 0.1, 0.0), V(0.58, 0.62, -0.1), 0.15), 0.2], [cone(V(-0.55, 0.1, 0.0), V(-0.58, 0.62, -0.1), 0.15), 0.2],              // ramus
      [ell(V(0, -0.1, 0.9), [0.25, 0.18, 0.16]), 0.15],                               // chin
      { sub: sph(V(0.3, 0.9, 1.03), 0.14), k: 0.1 }, { sub: sph(V(-0.3, 0.9, 1.03), 0.14), k: 0.1 },   // eye sockets
      [ell(V(0.3, 0.885, 0.885), [0.135, 0.085, 0.085]), 0.06], [ell(V(-0.3, 0.885, 0.885), [0.135, 0.085, 0.085]), 0.06],   // closed lids
      [cone(V(0, 1.0, 0.98), V(0, 0.54, 1.24), 0.06, 0.075), 0.07],                   // nose bridge
      [sph(V(0, 0.5, 1.23), 0.095), 0.05],                                             // nose tip
      [ell(V(0.11, 0.46, 1.1), [0.075, 0.07, 0.085]), 0.05], [ell(V(-0.11, 0.46, 1.1), [0.075, 0.07, 0.085]), 0.05],   // nostril wings
      [ell(V(0, 0.29, 1.05), [0.21, 0.062, 0.075]), 0.05],                             // upper lip
      [ell(V(0, 0.175, 1.03), [0.18, 0.058, 0.07]), 0.05],                            // lower lip
      [ell(V(0.68, 0.76, -0.14), [0.08, 0.31, 0.19], [V(1, 0, 0), V(0, 0.966, -0.259), V(0, 0.259, 0.966)]), 0.06],   // ears
      [ell(V(-0.68, 0.76, -0.14), [0.08, 0.31, 0.19], [V(1, 0, 0), V(0, 0.966, -0.259), V(0, 0.259, 0.966)]), 0.06],
      { sub: sph(V(0.78, 0.72, -0.1), 0.075), k: 0.03 }, { sub: sph(V(-0.78, 0.72, -0.1), 0.075), k: 0.03 }   // ear bowls
    ]);
    var torso = grp([
      [cone(V(0, 0.35, -0.2), V(0, -0.95, -0.42), 0.56, 0.6)],                        // neck
      [cone(V(0.52, 0.5, -0.3), V(0.1, -0.8, 0.08), 0.11, 0.055), 0.35], [cone(V(-0.52, 0.5, -0.3), V(-0.1, -0.8, 0.08), 0.11, 0.055), 0.35],   // neck muscles
      [ell(V(0, -2.15, -0.45), [1.3, 1.35, 0.92]), 0.3],                             // ribcage
      [ell(V(0, -1.6, -0.38), [1.32, 0.68, 0.82]), 0.35],                              // upper chest
      [cone(V(-1.5, -1.18, -0.45), V(1.5, -1.18, -0.45), 0.36), 0.4],                // shoulder girdle
      [cone(V(0.3, -0.3, -0.6), V(0.95, -0.85, -0.58), 0.24, 0.2), 0.35], [cone(V(0.95, -0.85, -0.58), V(1.65, -1.08, -0.52), 0.2, 0.16), 0.3], [cone(V(-0.3, -0.3, -0.6), V(-0.95, -0.85, -0.58), 0.24, 0.2), 0.35], [cone(V(-0.95, -0.85, -0.58), V(-1.65, -1.08, -0.52), 0.2, 0.16), 0.3],   // trapezius
      [ell(V(0.6, -1.82, 0.18), [0.6, 0.4, 0.26]), 0.3], [ell(V(-0.6, -1.82, 0.18), [0.6, 0.4, 0.26]), 0.3],   // chest muscles
      [ell(V(0.75, -1.75, -1.08), [0.6, 0.72, 0.3]), 0.35], [ell(V(-0.75, -1.75, -1.08), [0.6, 0.72, 0.3]), 0.35],   // shoulder blades
      [ell(V(1.1, -2.4, -0.55), [0.36, 0.85, 0.66]), 0.35], [ell(V(-1.1, -2.4, -0.55), [0.36, 0.85, 0.66]), 0.35],   // flanks
      [cone(V(0.13, -1.02, 0.2), V(0.85, -0.97, 0.12), 0.03), 0.26], [cone(V(0.85, -0.97, 0.1), V(1.7, -0.95, -0.27), 0.03, 0.045), 0.26],   // collarbones
      [cone(V(-0.13, -1.02, 0.2), V(-0.85, -0.97, 0.12), 0.03), 0.26], [cone(V(-0.85, -0.97, 0.1), V(-1.7, -0.95, -0.27), 0.03, 0.045), 0.26],
      [ell(V(1.85, -1.32, -0.42), [0.4, 0.48, 0.43]), 0.25],                           // far shoulder and arm, hanging
      [cone(V(1.9, -1.35, -0.42), V(2.02, -3.3, -0.5), 0.38, 0.32), 0.2],
                                        // jugular notch
      { clipY: -2.95, k: 0.3 }                                                         // soft end below mid-chest
    ]);
    var arm = grp([
      [cone(SHJ, EL, 0.33, 0.26)],                                                     // upper arm core
      [sph(SHJ.clone().add(V(-0.03, 0.1, 0)), 0.37), 0.2],                             // shoulder cap
      [ell(UA(0.4, 0.02, -0.06).add(V(0, 0.05, 0)), [0.72, 0.39, 0.38], [U, au, mu]), 0.2],   // deltoid
      [ell(UA(1.7, 0.14, 0), [0.95, 0.27, 0.28], [U, au, mu]), 0.2],                   // biceps
      [ell(UA(1.35, -0.14, 0), [1.05, 0.27, 0.3], [U, au, mu]), 0.2],                  // triceps
      [sph(EL, 0.29), 0.15],                                                           // elbow
      [sph(EL.clone().addScaledVector(au, -0.17).addScaledVector(U, -0.05), 0.15), 0.12],   // olecranon
      [sph(EL.clone().addScaledVector(mu, 0.24), 0.1), 0.1],                           // medial epicondyle
      [ell(FA(0.75, 0, 0), [0.9, 0.31, 0.36], [F, fd, fw]), 0.2],                      // forearm muscle bellies
      [cone(FA(0.2, 0, 0), FA(2.4, 0, 0), 0.3, 0.19), 0.2],                            // forearm core
      [ell(FA(1.75, 0, 0), [0.75, 0.2, 0.27], [F, fd, fw]), 0.2]                       // flat distal forearm
    ]);
    var hand = [[ell(H(0.02, 0, 0), [0.2, 0.27, 0.165], [hf, hs, hu])],                  // wrist
      [ell(H(0.5, 0, -0.01), [0.5, 0.41, 0.16], [hf, hs, hu]), 0.12],                        // palm
      [ell(H(0.55, -0.02, 0.04), [0.42, 0.36, 0.11], [hf, hs, hu]), 0.1],               // back of the hand
      [ell(H(0.32, 0.26, -0.09), [0.33, 0.18, 0.16], [hf, hs, hu]), 0.12],               // thumb ball
      [ell(H(0.45, -0.3, -0.06), [0.4, 0.13, 0.13], [hf, hs, hu]), 0.12],              // little-finger ball
      [cone(H(0.98, 0.29, 0.01), H(0.92, -0.29, 0), 0.11, 0.1), 0.1]];              // knuckle row
    var KN = [[1.0, 0.29, 0.02], [1.04, 0.095, 0.025], [1.0, -0.105, 0.02], [0.93, -0.29, 0]];
    var FL = [0.72, 0.8, 0.75, 0.6], FR = [0.47, 0.3, 0.23], RAD = [0.098, 0.102, 0.095, 0.084], SPR = [0.15, 0.03, -0.1, -0.24];
    var CURL = [[0.15, 0.3, 0.15], [0.25, 0.42, 0.22], [0.33, 0.5, 0.26], [0.4, 0.55, 0.3]];
    var chains = [], tips = [];
    for (var fi = 0; fi < 4; fi++) {
      var p = H(KN[fi][0], KN[fi][1], KN[fi][2]), d0 = hf.clone().multiplyScalar(Math.cos(SPR[fi])).addScaledVector(hs, Math.sin(SPR[fi])), th = 0, ch = [p.clone()];
      hand.push([sph(p.clone().addScaledVector(hu, 0.03), RAD[fi] * 1.0), 0.07]);   // knuckle
      for (var j = 0; j < 3; j++) {
        th += CURL[fi][j];
        var dir = d0.clone().multiplyScalar(Math.cos(th)).addScaledVector(hu, -Math.sin(th)), q = p.clone().addScaledVector(dir, FL[fi] * FR[j]);
        var r0 = RAD[fi] * [1, 0.92, 0.85][j], r1 = RAD[fi] * [0.94, 0.87, 0.8][j];
        hand.push([cone(p, q, r0, r1), 0.02]);
        if (j > 0) hand.push([sph(p, r0 * 1.04), 0.035]);                              // joint
        p = q; ch.push(p.clone());
      }
      chains.push(ch); tips.push(p.clone());
    }
    (function () {   // thumb: carpometacarpal joint near the wrist, swinging out and round towards the index finger
      var p = H(0.12, 0.24, -0.1), ch = [p.clone()];
      var dirs = [hf.clone().multiplyScalar(0.6).addScaledVector(hs, 0.75).addScaledVector(hu, -0.25).normalize(),
        hf.clone().multiplyScalar(0.8).addScaledVector(hs, 0.5).addScaledVector(hu, -0.3).normalize(),
        hf.clone().multiplyScalar(0.88).addScaledVector(hs, 0.3).addScaledVector(hu, -0.35).normalize()];
      var len = [0.4, 0.3, 0.26], rad = [[0.14, 0.12], [0.115, 0.105], [0.105, 0.092]];
      for (var j = 0; j < 3; j++) { var q = p.clone().addScaledVector(dirs[j], len[j]); hand.push([cone(p, q, rad[j][0], rad[j][1]), j === 0 ? 0.1 : 0.025]); p = q; ch.push(p.clone()); }
      chains.unshift(ch); tips.unshift(p.clone());
    })();
    hand = grp(hand);
    function fTH(x, y, z) { var a = head.f(x, y, z), b = torso.f(x, y, z); return smin(a, b, 0.25); }
    function fArm(x, y, z) { return smin(arm.f(x, y, z), hand.f(x, y, z), 0.12); }
    function sdf(x, y, z) { return smin(fTH(x, y, z), fArm(x, y, z), 0.22); }

    /* ---------- surface nets on a sparse grid ---------- */
    var EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    function nets(f, mn, mx, cell, sub) {
      var cc = cell * sub, NX = Math.ceil((mx.x - mn.x) / cc), NY = Math.ceil((mx.y - mn.y) / cc), NZ = Math.ceil((mx.z - mn.z) / cc);
      var FX = NX * sub + 1, FY = NY * sub + 1, CX = FX - 1, CY = FY - 1, CZ = NZ * sub;
      var vals = new Map(), cellV = new Map(), P = [], cells = [], cv = new Float64Array(8), thr = cc * 1.5;
      function val(i, j, k) { var key = i + FX * (j + FY * k), v = vals.get(key); if (v === undefined) { v = f(mn.x + i * cell, mn.y + j * cell, mn.z + k * cell); vals.set(key, v); } return v; }
      for (var ck = 0; ck < NZ; ck++) for (var cj = 0; cj < NY; cj++) for (var ci = 0; ci < NX; ci++) {
        if (Math.abs(f(mn.x + (ci + 0.5) * cc, mn.y + (cj + 0.5) * cc, mn.z + (ck + 0.5) * cc)) > thr) continue;
        for (var k = ck * sub; k < ck * sub + sub; k++) for (var j = cj * sub; j < cj * sub + sub; j++) for (var i = ci * sub; i < ci * sub + sub; i++) {
          var neg = 0;
          for (var c = 0; c < 8; c++) { var v = val(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1)); cv[c] = v; if (v < 0) neg++; }
          if (neg === 0 || neg === 8) continue;
          var sx = 0, sy = 0, sz = 0, ne = 0;
          for (var e = 0; e < 12; e++) {
            var a = EDGES[e][0], b = EDGES[e][1]; if ((cv[a] < 0) === (cv[b] < 0)) continue;
            var t = cv[a] / (cv[a] - cv[b]);
            sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t; ne++;
          }
          cellV.set(i + CX * (j + CY * k), P.length / 3);
          P.push(mn.x + (i + sx / ne) * cell, mn.y + (j + sy / ne) * cell, mn.z + (k + sz / ne) * cell); cells.push(i, j, k);
        }
      }
      function cid(i, j, k) { if (i < 0 || j < 0 || k < 0 || i >= CX || j >= CY || k >= CZ) return undefined; return cellV.get(i + CX * (j + CY * k)); }
      var n = P.length / 3, idx = [], Pf = new Float32Array(n * 3), N = new Float32Array(n * 3), eps = cell * 0.35;
      for (var vi = 0; vi < n; vi++) {      // project onto the surface (one Newton step), normal from the gradient
        var x = P[vi * 3], y = P[vi * 3 + 1], z = P[vi * 3 + 2], d = f(x, y, z);
        var gx = f(x + eps, y, z) - f(x - eps, y, z), gy = f(x, y + eps, z) - f(x, y - eps, z), gz = f(x, y, z + eps) - f(x, y, z - eps), g2 = gx * gx + gy * gy + gz * gz || 1e-12, gl = Math.sqrt(g2);
        var st = d * 2 * eps / g2, sl = Math.abs(st) * gl; if (sl > cell) st *= cell / sl;
        Pf[vi * 3] = x - gx * st; Pf[vi * 3 + 1] = y - gy * st; Pf[vi * 3 + 2] = z - gz * st;
        N[vi * 3] = gx / gl; N[vi * 3 + 1] = gy / gl; N[vi * 3 + 2] = gz / gl;
      }
      function d2(a, b) { var x = Pf[a * 3] - Pf[b * 3], y = Pf[a * 3 + 1] - Pf[b * 3 + 1], z = Pf[a * 3 + 2] - Pf[b * 3 + 2]; return x * x + y * y + z * z; }
      for (var m = 0; m < cells.length; m += 3) {
        var I = cells[m], J = cells[m + 1], Kk = cells[m + 2], v0 = vals.get(I + FX * (J + FY * Kk));
        for (var ax = 0; ax < 3; ax++) {
          var v1 = vals.get(I + (ax === 0) + FX * (J + (ax === 1) + FY * (Kk + (ax === 2))));
          if (v1 === undefined || (v0 < 0) === (v1 < 0)) continue;
          var bA = (ax + 1) % 3, cA = (ax + 2) % 3;
          var q0 = cid(I, J, Kk), q1 = cid(I - (bA === 0), J - (bA === 1), Kk - (bA === 2)),
            q2 = cid(I - (bA === 0) - (cA === 0), J - (bA === 1) - (cA === 1), Kk - (bA === 2) - (cA === 2)), q3 = cid(I - (cA === 0), J - (cA === 1), Kk - (cA === 2));
          if (q0 === undefined || q1 === undefined || q2 === undefined || q3 === undefined) continue;
          if (!(v0 < 0)) { var s = q1; q1 = q3; q3 = s; }
          if (d2(q0, q2) < d2(q1, q3)) idx.push(q0, q1, q2, q0, q2, q3); else idx.push(q1, q2, q3, q1, q3, q0);
        }
      }
      return { P: Array.from(Pf), N: Array.from(N), idx: idx };
    }
    /* crack-free local refinement: every edge whose midpoint lies in zone() is split (decided per edge, so both triangles
     * agree), the triangle is cut into 2, 3 or 4, and new vertices are projected onto the field */
    function refine(M, f, zone, cell) {
      var P = M.P, N = M.N, idx = M.idx, out = [], mid = new Map(), eps = cell * 0.25;
      function m(a, b) {
        var key = a < b ? a * 4194304 + b : b * 4194304 + a, v = mid.get(key); if (v !== undefined) return v;
        var x = (P[a * 3] + P[b * 3]) / 2, y = (P[a * 3 + 1] + P[b * 3 + 1]) / 2, z = (P[a * 3 + 2] + P[b * 3 + 2]) / 2;
        if (!zone(x, y, z)) { mid.set(key, -1); return -1; }
        for (var it = 0; it < 2; it++) {
          var d = f(x, y, z), gx = f(x + eps, y, z) - f(x - eps, y, z), gy = f(x, y + eps, z) - f(x, y - eps, z), gz = f(x, y, z + eps) - f(x, y, z - eps), g2 = gx * gx + gy * gy + gz * gz || 1e-12, gl = Math.sqrt(g2);
          if (it === 0) { var st = d * 2 * eps / g2; x -= gx * st; y -= gy * st; z -= gz * st; }
        }
        v = P.length / 3; P.push(x, y, z); N.push(gx / gl, gy / gl, gz / gl); mid.set(key, v); return v;
      }
      for (var t = 0; t < idx.length; t += 3) {
        var a = idx[t], b = idx[t + 1], c = idx[t + 2], ab = m(a, b), bc = m(b, c), ca = m(c, a), n = (ab >= 0) + (bc >= 0) + (ca >= 0);
        if (n === 0) out.push(a, b, c);
        else if (n === 3) out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
        else if (n === 1) { if (ab >= 0) out.push(a, ab, c, ab, b, c); else if (bc >= 0) out.push(b, bc, a, bc, c, a); else out.push(c, ca, b, ca, a, b); }
        else if (ca < 0) out.push(ab, b, bc, a, ab, bc, a, bc, c);
        else if (ab < 0) out.push(bc, c, ca, b, bc, ca, b, ca, a);
        else out.push(ca, a, ab, c, ca, ab, c, ab, b);
      }
      return { P: P, N: N, idx: out };
    }
    function toGeo(M) {
      var n = M.P.length / 3, g = new T.BufferGeometry(), N = new Float32Array(M.N);
      g.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(M.idx) : new Uint16Array(M.idx), 1));
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(M.P), 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3));
      g.setAttribute('sNormal', new T.BufferAttribute(N.slice(), 3)); g.computeBoundingSphere();
      return g;
    }
    function detail(x, y, z) { return (y > -0.45 && y < 1.3 && x > -0.95 && x < 0.95 && z > 0.2) || ((x - WR.x) * hf.x + (y - WR.y) * hf.y + (z - WR.z) * hf.z > -0.3); }
    function fadeAttr(geo) {   // soft end under the chest; the arm keeps full strength
      var pa = geo.attributes.position, fade = new Float32Array(pa.count);
      for (var i = 0; i < pa.count; i++) {
        var x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), u = clamp((y - FADE0) / (FADE1 - FADE0), 0, 1); u = u * u * (3 - 2 * u);
        fade[i] = u >= 1 ? 1 : u + (1 - u) * clamp((fTH(x, y, z) - fArm(x, y, z)) / 0.25 + 0.5, 0, 1);
      }
      geo.setAttribute('aFade', new T.BufferAttribute(fade, 1));
    }

    /* ---------- glass body (built once, cached) ---------- */
    var FADE0 = -2.85, FADE1 = -1.85;
    if (!CACHE) {
      var t0 = performance.now(), mn = V(1e9, 1e9, 1e9), mx = V(-1e9, -1e9, -1e9);
      [head, torso, arm, hand].forEach(function (G) { G.L.forEach(function (o) { if (o.t !== 0) return; mn.min(V(o.cx - o.R, o.cy - o.R, o.cz - o.R)); mx.max(V(o.cx + o.R, o.cy + o.R, o.cz + o.R)); }); });
      mn.subScalar(0.12); mx.addScalar(0.12); mn.y = Math.max(mn.y, -3.4);
      var base = nets(sdf, mn, mx, 0.055, 4), geo = toGeo(refine(base, sdf, detail, 0.055));
      // outline meshes: the body on a coarse grid without the hand, the hand on a fine grid so the finger gaps stay open
      var along = function (x, y, z) { return (x - WR.x) * hf.x + (y - WR.y) * hf.y + (z - WR.z) * hf.z; }, hmn = V(1e9, 1e9, 1e9), hmx = V(-1e9, -1e9, -1e9);
      hand.L.forEach(function (o) { if (o.t !== 0) return; hmn.min(V(o.cx - o.R, o.cy - o.R, o.cz - o.R)); hmx.max(V(o.cx + o.R, o.cy + o.R, o.cz + o.R)); });
      hmn.subScalar(0.45); hmx.addScalar(0.12);
      var hgeo = [toGeo(nets(function (x, y, z) { return Math.max(sdf(x, y, z), along(x, y, z) + 0.25); }, mn, mx, 0.065, 4)),
        toGeo(nets(function (x, y, z) { return Math.max(sdf(x, y, z), -0.35 - along(x, y, z)); }, hmn, hmx, 0.03, 4))];
      fadeAttr(geo); hgeo.forEach(fadeAttr);
      CACHE = { geo: geo, hgeo: hgeo, ms: Math.round(performance.now() - t0) };
      console.log('[info] nervous-system body: ' + CACHE.ms + ' ms, skin ' + (geo.index.count / 3) + ' + outline ' + (hgeo[0].index.count / 3 + hgeo[1].index.count / 3) + ' triangles');
    }
    var skinGrp = new T.Group(); root.add(skinGrp); parts.skin = skinGrp;
    var skinMat;
    if (FORM) skinMat = new T.MeshStandardMaterial({ color: '#d8dce4', roughness: 0.62, metalness: 0 });
    else {
      skinMat = K.skin();
      var ob = skinMat.onBeforeCompile;
      skinMat.onBeforeCompile = function (sh, r) {   // glass plus a soft fade towards the cut under the chest
        ob.call(this, sh, r);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade; varying float vFadeNS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFadeNS = aFade;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFadeNS;').replace('#include <dithering_fragment>', 'gl_FragColor.a *= vFadeNS;\n#include <dithering_fragment>');
      };
    }
    var skin = new T.Mesh(CACHE.geo, skinMat); skin.renderOrder = FORM ? 0 : 30; skin.userData.noInk = true; skinGrp.add(skin);
    CACHE.hgeo.forEach(function (hg) {   // one even silhouette line that fades with the body
      var hm = K.hullMat(C.blue, 1.9, 0.9);
      hm.vertexShader = hm.vertexShader.replace('void main() {', 'attribute float aFade; varying float vF;\nvoid main() {\n  vF = aFade;')
        .replace('vec4 clip = projectionMatrix * mv * vec4(position, 1.0);', 'vec4 mvp = mv * vec4(position, 1.0); mvp.xyz += normalize(mvp.xyz) * 0.3 * length(mat3(mv) * vec3(1.0, 0.0, 0.0)); vec4 clip = projectionMatrix * mvp;');
      if (hm.vertexShader.indexOf('mvp.xyz') < 0) console.warn('nervous-system: outline push not applied');
      hm.fragmentShader = 'uniform vec3 uColor; uniform float uOpacity; varying float vF; void main(){ gl_FragColor = vec4(uColor, uOpacity * vF * vF); }';
      var h = new T.Mesh(hg, hm); h.userData.inkOf = skin; h.renderOrder = skin.renderOrder + 1; h.frustumCulled = false; h.raycast = function () {};
      skin.add(h);
    });
    function surfaceAt(c, dir) {   // from a point inside, along dir, onto the body surface: {p, n}
      var p = c.clone().addScaledVector(dir, 1.5), e = 0.002;
      for (var i = 0; i < 80; i++) { var d = sdf(p.x, p.y, p.z); if (Math.abs(d) < 1e-4) break; p.addScaledVector(dir, -d * 0.9); }
      return { p: p, n: V(sdf(p.x + e, p.y, p.z) - sdf(p.x - e, p.y, p.z), sdf(p.x, p.y + e, p.z) - sdf(p.x, p.y - e, p.z), sdf(p.x, p.y, p.z + e) - sdf(p.x, p.y, p.z - e)).normalize() };
    }
    function fadeY(m, y0, y1) {   // solid inner parts fade out with the body
      m.transparent = true; var ob = m.onBeforeCompile;
      m.onBeforeCompile = function (sh, r) {
        if (ob) ob.call(this, sh, r);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vOYNS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOYNS = position.y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOYNS;').replace('#include <dithering_fragment>', 'gl_FragColor.a *= smoothstep(' + y0.toFixed(3) + ', ' + y1.toFixed(3) + ', vOYNS);\n#include <dithering_fragment>');
      };
      m.customProgramCacheKey = function () { return 'nsFadeY' + y0 + '_' + y1 + (ob ? ob.toString() : ''); };
      return m;
    }

    /* ---------- brain: two folded hemispheres and the cerebellum ---------- */
    function brainPoint(side, nx, ny, nz, out) {
      var x = nx * 0.37, y = ny * 0.5, z = nz * 0.8;
      if (nx * side < 0) x *= 0.34;
      var k = 1 + 0.09 * nz; x *= k; y *= k;
      if (ny < 0) y *= 0.6;
      var lat = Math.max(0, nx * side);
      var tl = Math.exp(-((ny + 0.42) * (ny + 0.42) / 0.05 + (nz - 0.08) * (nz - 0.08) / 0.16)) * lat;
      y -= tl * 0.13; x += side * tl * 0.06;
      if (nz < -0.75) { var o = (-0.75 - nz) / 0.25; y *= 1 - 0.25 * o; }
      var px = side * 0.35 + x, py = BC.y + y, pz = z;
      var n = new T.Vector3(x / 0.37, y / 0.5, z / 0.8).normalize();
      var g = K.gyri(px * 7 + 11, py * 7, pz * 7 - 4);
      var disp = 0.05 * (Math.pow(g, 0.38) - 1);
      var sy = ny - (-0.16 + 0.5 * (0.2 - nz));
      if (nz > -0.35 && nz < 0.75) disp -= 0.07 * Math.exp(-sy * sy / 0.004) * Math.min(1, lat * 2.2) * Math.min(1, (0.75 - nz) * 3);
      var cs = nz - (0.02 - 0.3 * (ny - 0.3));
      if (ny > -0.05) disp -= 0.03 * Math.exp(-cs * cs / 0.0016) * Math.min(1, (ny + 0.05) * 4);
      out.set(px, py, pz).addScaledVector(n, disp);
      return disp;
    }
    function hemisphere(side) {
      var g = new T.SphereGeometry(1, 76, 52), p = g.attributes.position, d = new T.Vector3(), o = new T.Vector3(), cs = [];
      var c0 = new T.Color('#e8d4f2'), c1 = new T.Color('#5a3487'), c = new T.Color();
      for (var i = 0; i < p.count; i++) {
        d.fromBufferAttribute(p, i).normalize();
        var disp = brainPoint(side, d.x, d.y, d.z, o); p.setXYZ(i, o.x, o.y, o.z);
        c.copy(c0).lerp(c1, Math.min(1, Math.pow(-disp / 0.06, 1.1))); cs.push(c.r, c.g, c.b);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.computeVertexNormals();
      return new T.Mesh(g, K.mat('brain', { vertexColors: true }));
    }
    var brain = new T.Group(); brain.add(hemisphere(1), hemisphere(-1));
    (function () {
      var g = new T.SphereGeometry(1, 56, 36), p = g.attributes.position, d = new T.Vector3(), cs = [], c = new T.Color();
      for (var i = 0; i < p.count; i++) {
        d.fromBufferAttribute(p, i).normalize();
        var x = d.x * 0.5, y = d.y * 0.24, z = d.z * 0.3;
        x *= 1 - 0.18 * Math.exp(-d.x * d.x / 0.01) * Math.max(0, -d.z);
        var fol = Math.abs(Math.sin((d.y * 9 + 0.6 * K.noise3(d.x * 3, d.y * 3, d.z * 3)) * Math.PI));
        var disp = -0.016 * (1 - Math.pow(fol, 0.4));
        var n = new T.Vector3(x / 0.5, y / 0.24, z / 0.3).normalize();
        p.setXYZ(i, x + n.x * disp, 0.96 + y + n.y * disp, -0.5 + z + n.z * disp);
        c.set('#eadcf2').lerp(new T.Color('#8f6fb2'), Math.min(1, -disp / 0.016)); cs.push(c.r, c.g, c.b);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.computeVertexNormals();
      brain.add(new T.Mesh(g, K.mat('brain', { vertexColors: true })));
    })();
    root.add(brain);
    K.ink(brain, { hull: 1.6, edges: false });

    /* ---------- brainstem and spinal cord with paired roots ---------- */
    var NERVE = '#e3ad3c', nerveMat = function (rep) { return K.mat('nerve', { color: NERVE, fibreRepeat: rep || [1, 16], emissive: '#7a4e08', emissiveIntensity: 0.25 }); };
    var cordPts = [V(0, 1.18, -0.08), V(0, 0.92, -0.24), V(0, 0.55, -0.37), V(0, 0.1, -0.47), V(0, -0.5, -0.6), V(0, -1.15, -0.8), V(0, -1.8, -0.95), V(0, -2.55, -1.02)];
    var cordCurve = K.curveOf(cordPts);
    var cord = K.nerve(cordCurve, function (t) { return t < 0.1 ? 0.14 - t * 0.55 : Math.max(0.05, 0.088 - (t - 0.1) * 0.03); }, { seg: 110, radial: 14, mat: fadeY(nerveMat([2, 14]), FADE0, FADE1 + 0.2) });
    root.add(cord);
    function cordAt(y) { var lo = 0, hi = 1; for (var i = 0; i < 30; i++) { var m = (lo + hi) / 2; if (cordCurve.getPointAt(m).y > y) lo = m; else hi = m; } return lo; }
    var roots = [], tPlex = [cordAt(-0.15), cordAt(-0.85)];
    for (var rk = 0; rk < 14; rk++) {
      var t = cordAt(0.45) + rk * (cordAt(-2.45) - cordAt(0.45)) / 13, pc = cordCurve.getPointAt(t);
      [-1, 1].forEach(function (s) {
        if (s < 0 && t > tPlex[0] - 0.01 && t < tPlex[1] + 0.01) return;    // the left arm roots are drawn as the plexus
        roots.push(K.tube(K.curveOf([pc.clone().add(V(s * 0.05, 0, 0)), pc.clone().add(V(s * 0.11, -0.05, 0.02)), pc.clone().add(V(s * 0.17, -0.14, 0.03))]), function (u) { return 0.014 * (1 - u * 0.6); }, { seg: 8, radial: 6 }));
      });
    }
    var rootMesh = new T.Mesh(K.merge(roots), fadeY(nerveMat([1, 4]), FADE0, FADE1 + 0.2)); root.add(rootMesh);
    K.ink(cord, { hull: 1.5, edges: false }); 

    /* ---------- left arm nerves: plexus, three trunks, digital nerves ---------- */
    var armN = new T.Group(); root.add(armN); var amat = nerveMat();
    function nerveTube(pts, r0, r1) { var c = K.curveOf(pts); armN.add(new T.Mesh(K.tube(c, function (u) { return r0 + (r1 - r0) * u; }, { seg: 56, radial: 7 }), amat)); return c; }
    var plexusJoin = V(-0.95, -0.95, -0.42), AX = UA(0.45, -0.05, 0.12);
    for (var pi = 0; pi < 5; pi++) {
      var pt = cordCurve.getPointAt(tPlex[0] + (tPlex[1] - tPlex[0]) * pi / 4);
      nerveTube([pt.clone().add(V(-0.06, 0, 0)), pt.clone().add(V(-0.35, -0.06 - pi * 0.02, 0.05)), plexusJoin.clone().add(V(0, (2 - pi) * 0.04, 0))], 0.028, 0.034);
    }
    nerveTube([plexusJoin, V(-1.45, -1.25, -0.4), AX], 0.065, 0.055);
    var palmM = H(0.35, 0.06, -0.06), palmU = H(0.45, -0.24, -0.05);
    var med = [AX, UA(1.5, 0.05, 0.2), EL.clone().addScaledVector(au, 0.12).addScaledVector(mu, 0.08), FA(1.25, -0.1, 0), FA(2.45, -0.07, 0.02), palmM];
    nerveTube(med, 0.048, 0.03);
    nerveTube([AX, UA(1.5, -0.08, 0.24), EL.clone().addScaledVector(mu, 0.2).addScaledVector(au, -0.1), FA(1.25, -0.08, -0.15), FA(2.45, -0.05, -0.17), palmU], 0.04, 0.026);
    nerveTube([AX, UA(1.4, -0.2, 0.0), EL.clone().addScaledVector(mu, -0.18).addScaledVector(au, 0.06), FA(1.25, 0.12, 0.15), FA(2.45, 0.08, 0.17), H(0.3, 0.26, 0.05), H(0.75, 0.3, 0.07)], 0.04, 0.02);
    chains.forEach(function (ch, i) {    // digital nerves on the palm side of each finger (thumb first)
      var dn = hu.clone().multiplyScalar(-0.03), pts = [i < 3 ? palmM : palmU];
      for (var j = 0; j < ch.length; j++) pts.push(j === ch.length - 1 ? ch[j].clone().lerp(ch[j - 1], 0.2).add(dn) : ch[j].clone().add(dn));
      nerveTube(pts, 0.018, 0.01);
    });
    K.ink(armN, { hull: 1.4, edges: false });

    /* ---------- context tissue: the upper-arm muscle (pale red glass) that holds the muscle sensor ---------- */
    var muscleGrp = new T.Group(); root.add(muscleGrp); parts.muscle = muscleGrp;
    var ba = UA(0.75, 0.12, 0), bb = UA(2.55, 0.1, 0);
    var bic = K.muscle(ba.distanceTo(bb), 0.2, { mat: K.glass('#d98d9c', { opacity: 0.34, rim: 2.0 }) });
    bic.position.copy(ba).lerp(bb, 0.5); bic.quaternion.copy(K.quatTo(bb.clone().sub(ba))); bic.renderOrder = 10; muscleGrp.add(bic);
    K.ink(muscleGrp, { hull: 1.1, edges: false, opacity: 0.5 });

    /* ---------- the five devices, each in its place colour ---------- */
    var dev = new T.Group(); root.add(dev); parts.devices = dev;
    var CS = { skin: '#04316A', muscle: '#A32E42', vein: '#2B4C9F', surface: '#2B4C9F', brain: '#69478E' };
    // 1 on the skin: round electrode pad on the top of the forearm, with a press-stud
    var camDir = V(-0.88, 0.1, 0.47); camDir.addScaledVector(F, -camDir.dot(F)).normalize();   // forearm side that faces the camera
    var sp1 = surfaceAt(FA(1.15, 0, 0), camDir);
    var pad = new T.Group();
    pad.add(new T.Mesh(K.lathe([[0, 0.02], [0.12, 0.02], [0.135, 0.01], [0.135, 0], [0, 0]], 40), K.mat('silicone', { color: '#e3e9f5' })));
    var gel = new T.Mesh(new T.CylinderGeometry(0.065, 0.065, 0.012, 32), K.accent(CS.skin)); gel.position.y = 0.026; pad.add(gel);
    pad.add(new T.Mesh(K.lathe([[0, 0.075], [0.024, 0.075], [0.03, 0.058], [0.022, 0.03], [0, 0.03]], 20), K.mat('steel')));
    pad.position.copy(sp1.p); pad.quaternion.copy(K.quatTo(sp1.n)); dev.add(pad);
    anchors.skin = K.anchor(pad, 0, 0.07, 0, 'skin');
    // 2 in a muscle: capsule sensor (white ceramic, two red electrode bands) inside the upper-arm muscle
    var cap = new T.Group();
    cap.add(new T.Mesh(new T.CapsuleGeometry(0.05, 0.26, 8, 24), K.mat('ceramic')));
    [-0.11, 0.11].forEach(function (y) { var b = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.045, 28), K.accent(CS.muscle)); b.position.y = y; cap.add(b); });
    cap.position.copy(ba).lerp(bb, 0.5).addScaledVector(au, 0.04); cap.quaternion.copy(K.quatTo(bb.clone().sub(ba))); dev.add(cap);
    anchors.muscle = K.anchor(cap, 0, 0, 0, 'muscle');
    // 3 in a brain vein: the large vein along the top midline, with a stent
    var veinCurve = K.curveOf([V(0, 1.42, 0.82), V(0, 1.72, 0.55), V(0, 1.88, 0.1), V(0, 1.82, -0.35), V(0, 1.57, -0.72), V(0, 1.2, -0.84)]);
    var vein = new T.Mesh(K.tube(veinCurve, function (u) { return 0.032 + 0.02 * u; }, { seg: 120, radial: 16 }), K.mat('veinWall', { color: '#7f97d6' }));
    var veinGrp = new T.Group(); veinGrp.add(vein); root.add(veinGrp); parts.vein = veinGrp; K.ink(veinGrp, { hull: 1.3, edges: false });
    var stent = new T.Group(), stp = veinCurve.getPointAt(0.36), stt = veinCurve.getTangentAt(0.36);
    for (var r = 0; r < 8; r++) { var ring = new T.Mesh(new T.TorusGeometry(0.055, 0.008, 6, 28), K.mat('platinum')); ring.position.y = (r - 3.5) * 0.03; ring.rotation.x = Math.PI / 2; stent.add(ring); }
    stent.add(new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.24, 24, 1, true), K.accent(CS.vein, { side: T.DoubleSide })));
    stent.position.copy(stp); stent.quaternion.copy(K.quatTo(stt)); dev.add(stent);
    anchors.vein = K.anchor(stent, 0, 0, 0.06, 'vein');
    // 4 on the brain: electrode strip on the left motor area
    var o4 = new T.Vector3(); brainPoint(-1, -0.98, 0.0, 0.12, o4);
    var strip = new T.Group(); strip.add(new T.Mesh(K.roundBox(0.32, 0.016, 0.085, 0.008, 3), K.mat('silicone', { color: '#e6ecf6' })));
    for (var e4 = 0; e4 < 4; e4++) { var c4 = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.008, 20), K.accent(CS.surface)); c4.position.set((e4 - 1.5) * 0.075, 0.011, 0); strip.add(c4); }
    strip.position.copy(o4).add(V(-0.015, 0.004, 0)); strip.quaternion.copy(K.quatTo(V(-0.98, 0.05, 0.12))); strip.rotateY(1.2); dev.add(strip);
    anchors.surface = K.anchor(strip, -0.15, 0.012, 0, 'surface');
    // 5 in the brain: needle array near the top of the motor area
    brainPoint(-1, -0.42, 0.88, 0.02, o4);
    var arr = new T.Group(); var ab = new T.Mesh(K.roundBox(0.23, 0.026, 0.23, 0.006, 2), K.accent(CS.brain)); ab.position.y = 0.09; arr.add(ab);
    var ng = new T.ConeGeometry(0.009, 0.14, 6); ng.rotateX(Math.PI); ng.translate(0, 0.01, 0); var mats = [];
    for (var a = 0; a < 6; a++) for (var b = 0; b < 6; b++) mats.push(K.matAt(V((a - 2.5) * 0.036, 0, (b - 2.5) * 0.036)));
    arr.add(K.instanced(ng, K.mat('platinum'), mats));
    arr.position.copy(o4).add(V(-0.004, 0.014, 0)); arr.quaternion.copy(K.quatTo(V(-0.42, 0.88, 0.02))); dev.add(arr);
    anchors.inside = K.anchor(arr, 0, 0.105, 0, 'inside');
    K.ink(dev, { hull: 1.3, edges: 40 });
    anchors.hand = K.anchor(root, tips[2].x, tips[2].y, tips[2].z, 'hand');

    /* ---------- the signal: right motor cortex -> crossing in the brainstem -> cord -> plexus -> median nerve -> index tip ---------- */
    var ich = chains[1], dn = hu.clone().multiplyScalar(-0.03);
    var path = K.curveOf([V(0.36, 1.74, 0.06), V(0.2, 1.45, 0.0), V(0.06, 1.12, -0.12), V(0, 0.9, -0.24), V(-0.03, 0.55, -0.37)]
      .concat([cordCurve.getPointAt(tPlex[0] + 0.02).add(V(-0.04, 0, 0)), plexusJoin, V(-1.45, -1.25, -0.4)])
      .concat(med).concat([ich[0].clone().add(dn), ich[1].clone().add(dn), ich[2].clone().add(dn), ich[3].clone().lerp(ich[2], 0.2).add(dn)]));
    var main = K.pulses(path, { color: C.blue, count: 7, size: 0.075, speed: 3.2 });
    root.add(main.group);
    main.group.traverse(function (m) { if (m.material) { m.material.depthTest = false; } m.renderOrder = 40; });   // the pulse shows through the glass

    var view = { az: -62, el: 9, zoom: 1.0, target: [0, 0, 0] };
    if (AZ) view.az = +AZ[1];
    if (FORM) { brain.visible = false; }
    return { group: root, anchors: anchors, parts: parts, pulses: { main: main }, view: view, update: function () {} };
  });
})();
