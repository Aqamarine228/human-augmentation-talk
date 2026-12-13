/* Group C shared helpers (DECK.C3), used by needle-array, robot-arm, object-transfer-test, touch-map-hand,
 * handwriting, speech-arrays, thread-implant. Defined at load time; the models call them at build time.
 *   bustGeo(K)            glass head-and-shoulders in profile, 1 = 1 cm, face toward +x, crown at y = 12.5
 *   brain(K)              pale brain inside that head; .point(dir, lift) -> {p, n} on its surface
 *   utah(K)               10 x 10 needle array, 1 = 1 mm, base top at y = 0.28, needles down to y = -1
 *   pedestal(K)           titanium plug, 1 = 1 mm, flange on y = 0
 *   humanHand(K, o)       pale hand + forearm geometry, 1 = 1 cm, wrist at origin, fingers +y, palm +z, thumb +x
 *   robotHand(K, o)       robot hand gripping a cylinder, 1 = 10 cm, fingers +y, palm +z, width x
 *   link/joint            robot arm parts (from the robot-arm pilot), 1 = 10 cm
 *   textPlane(K, w, h, pw, ph, draw)  flat unlit plane with a canvas drawing
 */
(function () {
  'use strict';
  var H = DECK.C3 = {};
  function sampler(rows) {     // rows [y, a, b, c] -> uniform Catmull-Rom over the row index
    var T = THREE, c1 = new T.CatmullRomCurve3(rows.map(function (r) { return new T.Vector3(r[1], r[0], r[2]); }), false, 'catmullrom', 0.5);
    var c2 = new T.CatmullRomCurve3(rows.map(function (r) { return new T.Vector3(r[3], r[0], 0); }), false, 'catmullrom', 0.5);
    var p = new T.Vector3(), q = new T.Vector3();
    return function (v) { c1.getPoint(v, p); c2.getPoint(v, q); return [p.y, p.x, p.z, Math.max(0, q.x)]; };
  }
  var BUST = [[-23.0, -6.5, 6.5, 0.01], [-22.9, -7.0, 7.0, 15.0], [-20.5, -7.2, 7.0, 16.0], [-18.0, -7.0, 6.0, 13.5], [-16.0, -6.6, 4.4, 8.0],
    [-13.5, -6.4, 3.6, 5.6], [-10.0, -6.4, 3.4, 5.4], [-7.6, -6.4, 4.2, 5.6], [-6.6, -6.6, 7.4, 5.2], [-5.6, -6.9, 8.4, 5.6], [-4.5, -7.2, 8.2, 6.0],
    [-3.5, -7.6, 8.8, 6.3], [-2.5, -8.0, 9.0, 6.6], [-1.5, -8.4, 8.8, 6.9], [0, -9.0, 8.8, 7.2], [1.5, -9.5, 8.6, 7.4], [3.0, -9.9, 8.5, 7.5],
    [4.5, -10.1, 8.8, 7.6], [6.0, -10.1, 8.4, 7.6], [8.0, -9.7, 7.4, 7.3], [10.0, -8.5, 5.4, 6.3], [11.5, -6.2, 2.6, 4.4], [12.3, -2.8, 0.2, 1.9], [12.55, -1.3, -1.3, 0.01]];
  function nose(y) {
    if (y < -1.7 || y > 3.9) return 0;
    var k = y < -0.6 ? (y + 1.7) / 1.1 : 1 - (y + 0.6) / 4.5;
    return 2.5 * Math.pow(Math.max(0, k), y < -0.6 ? 0.6 : 1.3);
  }
  H.bustGeo = function (K, o) {
    o = o || {}; var S = sampler(BUST);
    return K.param(function (u, v, t) {
      var r = S(v), a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      var mid = (r[1] + r[2]) / 2, half = (r[2] - r[1]) / 2, pc = Math.sign(c) * Math.pow(Math.abs(c), 0.8);
      var z = r[3] * Math.sign(s) * Math.pow(Math.abs(s), 0.85), x = mid + half * pc;
      if (c > 0) x += nose(r[0]) * Math.exp(-Math.pow(z / (1.25 - 0.1 * (r[0] + 1.7)), 2)) * Math.pow(c, 4);
      t.set(x, r[0], z);
    }, o.nu || 96, o.nv || 150, { flip: false });
  };
  /* highest head surface point above (x, z), cm; also the outward normal (approx.) */
  H.bustTop = function (K, x, z) {
    var S = sampler(BUST), best = null;
    for (var i = 400; i >= 200; i--) {
      var r = S(i / 400), mid = (r[1] + r[2]) / 2, half = (r[2] - r[1]) / 2;
      if (half <= 0 || r[3] <= 0) continue;
      var u = (x - mid) / half, w = z / r[3];
      if (Math.pow(Math.abs(u), 1 / 0.8 * 2 / 2) * Math.abs(u) + w * w <= 1.0) { best = r[0]; break; }
    }
    var y = best === null ? 12.5 : best;
    var c = new K.T.Vector3(BC[0], BC[1] - 2, 0), p = new K.T.Vector3(x, y, z);
    return { p: p, n: p.clone().sub(c).normalize() };
  };
  /* brain: ellipsoid with gyri, centre (-1, 5.2, 0), radii 8 / 5.6 / 6.2 (cm) */
  var BC = [-1.0, 5.2, 0], BR = [8.0, 5.6, 6.2];
  H.brain = function (K, o) {
    var T = K.T; o = o || {};
    var geo = K.param(function (u, v, t) {
      var th = v * Math.PI, ph = u * Math.PI * 2, dx = Math.sin(th) * Math.cos(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(ph);
      var g = K.gyri(dx * 2.6 + 3.1, dy * 2.6, dz * 2.6 + 0.7), d = 1 + 0.035 * (Math.pow(g, 0.45) - 0.8);
      var fy = dy < -0.2 ? 0.8 : 1;
      t.set(BC[0] + BR[0] * dx * d, BC[1] + BR[1] * dy * d * fy, BC[2] + BR[2] * dz * d * (Math.abs(dz) < 0.06 ? 0.97 : 1));
    }, 120, 80, { flip: true });
    var p = geo.attributes.position, cs = [], col = new T.Color(), a = new T.Color(o.top || '#e6dcee'), b = new T.Color(o.deep || '#9b84b6');
    for (var i = 0; i < p.count; i++) {
      var x = (p.getX(i) - BC[0]) / BR[0], y = (p.getY(i) - BC[1]) / BR[1], z = (p.getZ(i) - BC[2]) / BR[2], r = Math.sqrt(x * x + y * y + z * z);
      col.copy(a).lerp(b, Math.min(1, Math.max(0, (1.0 - r) / 0.05))); cs.push(col.r, col.g, col.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(cs, 3));
    var m = new T.Mesh(geo, K.mat('brain', { vertexColors: true, color: '#ffffff', roughness: 0.75 }));
    return m;
  };
  H.brainPoint = function (K, dir, lift) {
    var T = K.T, d = dir.clone().normalize();
    var k = 1 / Math.sqrt(Math.pow(d.x / BR[0], 2) + Math.pow(d.y / BR[1], 2) + Math.pow(d.z / BR[2], 2));
    var p = new T.Vector3(BC[0] + d.x * k, BC[1] + d.y * k, BC[2] + d.z * k);
    var n = new T.Vector3((p.x - BC[0]) / (BR[0] * BR[0]), (p.y - BC[1]) / (BR[1] * BR[1]), (p.z - BC[2]) / (BR[2] * BR[2])).normalize();
    p.addScaledVector(n, lift === undefined ? 0.2 : lift);
    return { p: p, n: n };
  };
  /* small array marker on the brain of a head model (drawn about 3x real size to stay visible) */
  H.arrayMarker = function (K, mat, size) {
    var T = K.T, g = new T.Group(), s = size || 1.2;
    var base = new T.Mesh(K.roundBox(s, s * 0.18, s, s * 0.06, 2), mat); g.add(base);
    var pads = []; for (var i = 0; i < 5; i++) for (var j = 0; j < 5; j++) pads.push(K.matAt(new T.Vector3((i - 2) * s * 0.18, s * 0.1, (j - 2) * s * 0.18)));
    var dots = K.instanced(new T.CylinderGeometry(s * 0.035, s * 0.035, s * 0.02, 6), K.mat('gold'), pads); dots.userData.noInk = true; g.add(dots);
    return g;
  };
  H.utah = function (K) {
    var T = K.T, V = K.V, arr = new T.Group();
    var base = new T.Mesh(K.roundBox(4.0, 0.28, 4.0, 0.05, 2), K.mat('silicon')); base.position.y = 0.14; arr.add(base);
    var pads = []; for (var i = 0; i < 10; i++) pads.push(K.matAt(V(-1.8 + i * 0.4, 0.29, -1.86)));
    arr.add(K.instanced(new T.BoxGeometry(0.22, 0.02, 0.16), K.mat('gold'), pads));
    var needleGeo = K.lathe([[0.0001, -1.0], [0.012, -0.98], [0.03, -0.9], [0.05, -0.55], [0.07, -0.1], [0.085, 0.0], [0.0001, 0.0]], 10);
    var tipGeo = K.lathe([[0.0001, -1.0], [0.012, -0.98], [0.031, -0.9], [0.0001, -0.9]], 10);
    var nm = []; for (i = 0; i < 10; i++) for (var j = 0; j < 10; j++) nm.push(K.matAt(V(-1.8 + i * 0.4, 0, -1.8 + j * 0.4)));
    arr.add(K.instanced(needleGeo, K.mat('silicon', { color: '#4d587a', roughness: 0.3 }), nm), K.instanced(tipGeo, K.mat('platinum'), nm));
    return arr;
  };
  H.pedestal = function (K, o) {
    var T = K.T, V = K.V, ped = new T.Group(); o = o || {};
    var hgt = o.h || 8;
    ped.add(new T.Mesh(K.lathe([[0.0001, 0], [3.3, 0], [3.42, 0.14], [3.35, 0.4], [2.7, 0.55], [2.2, 0.62], [0.0001, 0.62]], 64), K.mat('titanium')));
    var prof = [[0.0001, 0.5], [2.15, 0.5], [2.1, hgt - 2.6]];
    for (var r = 0; r < 4; r++) { var y = hgt - 2.5 + r * 0.42; prof.push([2.18, y], [2.08, y + 0.21]); }
    prof.push([2.1, hgt - 0.6], [1.9, hgt - 0.3], [1.75, hgt], [0.0001, hgt]);
    ped.add(new T.Mesh(K.lathe(prof, 64), K.mat('titanium', { roughness: 0.3 })));
    var top = new T.Mesh(new T.CylinderGeometry(1.35, 1.35, 0.1, 48), K.mat('polymer')); top.position.y = hgt + 0.03; ped.add(top);
    var pins = []; for (var i = -4; i <= 4; i++) for (var j = -4; j <= 4; j++) if (i * i + j * j <= 18) pins.push(K.matAt(V(i * 0.27, hgt + 0.13, j * 0.27)));
    ped.add(K.instanced(new T.CylinderGeometry(0.07, 0.07, 0.2, 8), K.mat('gold'), pins));
    for (var s = 0; s < 4; s++) { var a = s * Math.PI / 2 + 0.6, sc = K.screw(0.42, { mat: K.mat('titanium') }); sc.position.set(Math.cos(a) * 2.78, 0.42, Math.sin(a) * 2.78); ped.add(sc); }
    return ped;
  };
  /* human hand + forearm, 1 = 1 cm. o.flex {index, middle, ring, little: [a1,a2,a3]}, o.thumb [[dx,dy,dz] x3] */
  var HAND = [[-16, 3.3, 2.2], [-8, 3.1, 2.0], [-2, 2.7, 1.6], [0, 2.85, 1.5], [1.5, 3.7, 1.5], [4, 4.1, 1.45], [7.5, 4.3, 1.3], [8.9, 4.25, 1.15], [9.5, 3.5, 0.8], [9.8, 1.8, 0.4], [9.9, 0.1, 0.05]];
  H.humanHand = function (K, o) {
    var T = K.T, V = K.V; o = o || {};
    var rows = HAND.map(function (r) { return [r[0], r[1], r[2], 0]; });
    rows.unshift([-16.05, 0.1, 0.1, 0]); if (o.short) { rows = rows.filter(function (r) { return r[0] > -9; }); rows.unshift([-8.05, 0.1, 0.1, 0]); }
    var S = sampler(rows);
    var parts = [K.param(function (u, v, t) {
      var r = S(v), a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      var x = r[1] * Math.sign(c) * Math.pow(Math.abs(c), 0.75), z = r[2] * Math.sign(s) * Math.pow(Math.abs(s), 0.9);
      if (s > 0 && x > 0) z += 0.9 * Math.exp(-Math.pow((r[0] - 2.8) / 2.2, 2)) * Math.exp(-Math.pow((x - 2.8) / 1.4, 2)) * s;   // thenar
      t.set(x, r[0], z);
    }, 48, 90, { flip: false })];
    var tips = {};
    var F = { index: [2.85, 9.1, [4.4, 2.6, 1.9], 0.92, 0.06], middle: [0.95, 9.5, [4.8, 3.0, 2.0], 0.96, 0.0], ring: [-0.95, 9.2, [4.4, 2.8, 1.9], 0.88, -0.05], little: [-2.75, 8.4, [3.4, 2.1, 1.7], 0.76, -0.12] };
    var flex = o.flex || {};
    Object.keys(F).forEach(function (k) {
      var f = F[k], fl = flex[k] || [0.12, 0.12, 0.08], p = V(f[0], f[1] - 1.2, 0.05), pts = [p.clone()], ang = 0, sp = f[4] + (o.splay || 0) * f[4] * 4;
      p.add(V(Math.sin(sp) * 1.2, 1.2, 0)); pts.push(p.clone());
      f[2].forEach(function (L, i) {
        ang += fl[i]; var d = V(Math.sin(sp) * Math.cos(ang), Math.cos(sp) * Math.cos(ang), Math.sin(ang));
        for (var s = 1; s <= 3; s++) pts.push(p.clone().addScaledVector(d, L * s / 3));
        p.addScaledVector(d, L);
      });
      tips[k] = p.clone();
      var r0 = f[3];
      parts.push(K.tube(K.curveOf(pts), function (t) { return r0 * (1 - 0.2 * t) * (1 + 0.05 * Math.sin(t * Math.PI * 3)); }, { seg: 56, radial: 18 }));
    });
    var td = o.thumb || [[0.75, 0.55, 0.35], [0.5, 0.8, 0.35], [0.35, 0.9, 0.3]], tl = [4.0, 3.2, 2.6], p = V(2.6, 1.6, 0.5), tp = [p.clone()];
    td.forEach(function (d, i) { var dv = V(d[0], d[1], d[2]).normalize(); for (var s = 1; s <= 3; s++) tp.push(p.clone().addScaledVector(dv, tl[i] * s / 3)); p.addScaledVector(dv, tl[i]); });
    tips.thumb = p.clone();
    parts.push(K.tube(K.curveOf(tp), function (t) { return 1.5 - 0.65 * t; }, { seg: 48, radial: 18 }));
    var geo = K.merge(parts); geo.userData = { tips: tips };
    return geo;
  };
  /* robot arm parts (1 = 10 cm) */
  H.link = function (K, a, b, r0, r1) {
    var T = K.T, g = new T.Group(), d = b.clone().sub(a), L = d.length();
    var prof = K.smoothProfile([[0.0001, 0], [r0 * 0.8, 0.005], [r0, 0.08 * L], [(r0 + r1) / 2 * 1.06, 0.5 * L], [r1, 0.92 * L], [r1 * 0.8, L - 0.005], [0.0001, L]], 50);
    g.add(new T.Mesh(K.lathe(prof, 56), K.mat('shell')));
    [0.22, 0.78].forEach(function (u) { var ring = new T.Mesh(new T.TorusGeometry(((r0 + r1) / 2) * (1.04 - Math.abs(u - 0.5) * 0.1), 0.008 * (r0 / 0.15), 8, 56), K.mat('polymer')); ring.rotation.x = Math.PI / 2; ring.position.y = u * L; g.add(ring); });
    var cover = new T.Mesh(K.roundBox(0.06 * r0 / 0.15, L * 0.42, (r0 + r1) * 0.7, 0.02, 3), K.mat('carbon')); cover.position.set((r0 + r1) / 2 * 0.98, L * 0.5, 0); g.add(cover);
    g.position.copy(a); g.quaternion.copy(K.quatTo(d));
    return g;
  };
  H.joint = function (K, p, axis, r, w) {
    var T = K.T, g = new T.Group();
    g.add(new T.Mesh(K.lathe([[0.0001, -w / 2], [r * 0.9, -w / 2], [r, -w / 2 + 0.02], [r, w / 2 - 0.02], [r * 0.9, w / 2], [0.0001, w / 2]], 48), K.mat('polymer')));
    [-1, 1].forEach(function (s) {
      var cap = new T.Mesh(K.lathe([[0.0001, 0], [r * 0.7, 0], [r * 0.74, 0.012], [r * 0.6, 0.03], [0.0001, 0.03]], 40), K.mat('steel')); cap.position.y = s * w / 2; if (s < 0) cap.rotation.x = Math.PI; g.add(cap);
      for (var k = 0; k < 6; k++) { var a = k / 6 * Math.PI * 2, sc = K.screw(r * 0.07); sc.position.set(Math.cos(a) * r * 0.5, s * (w / 2 + 0.03), Math.sin(a) * r * 0.5); if (s < 0) sc.rotation.x = Math.PI; g.add(sc); }
    });
    g.position.copy(p); g.quaternion.copy(K.quatTo(axis));
    return g;
  };
  /* robot hand (1 = 10 cm): palm W x Hp x t, four fingers and a thumb wrapped round a cylinder (axis along x) of radius Rc.
   * returns {group, object (the cylinder mesh or null), sensors: [Object3D at each finger base], center} */
  H.robotHand = function (K, o) {
    var T = K.T, V = K.V, C = K.C; o = o || {};
    var g = new T.Group(), W = 0.86, Hp = 0.95, t = 0.3, Rc = o.Rc || 0.36, fw = 0.18, ft = 0.17, rho = Rc + ft / 2 + 0.005;
    var phi0 = -1.33, yc = Hp - rho * Math.cos(phi0) + 0.02, zc = -rho * Math.sin(phi0) + 0.06, Cc = V(0, yc, zc);
    var palm = new T.Mesh(K.roundBox(W, Hp, t, 0.07, 5), K.mat('shell')); palm.position.set(0, Hp / 2, 0); g.add(palm);
    var back = new T.Mesh(K.roundBox(W * 0.78, Hp * 0.7, 0.04, 0.02, 3), K.mat('carbon')); back.position.set(0, Hp * 0.45, -t / 2 - 0.01); g.add(back);
    var palmPad = new T.Mesh(K.roundBox(W * 0.8, Hp * 0.62, 0.04, 0.02, 3), K.mat('rubber', { color: '#5a6376' })); palmPad.position.set(-0.02, Hp * 0.42, t / 2 + 0.005); g.add(palmPad);
    var knuck = new T.Mesh(K.roundBox(W + 0.04, 0.17, t + 0.05, 0.06, 4), K.mat('polymer')); knuck.position.set(0, Hp - 0.06, 0.02); g.add(knuck);
    var wrist = new T.Mesh(K.lathe([[0.0001, -0.3], [0.3, -0.3], [0.31, -0.26], [0.27, -0.2], [0.24, -0.06], [0.3, -0.02], [0.3, 0.06], [0.0001, 0.06]], 48), K.mat('steel', { roughness: 0.35 })); g.add(wrist);
    for (var s = 0; s < 6; s++) { var sa = s / 6 * Math.PI * 2, sc = K.screw(0.025); sc.position.set(Math.cos(sa) * 0.33 * 0.8, 0.03, Math.sin(sa) * 0.2); }
    var segM = K.mat('shell'), tipM = K.mat('rubber', { color: '#475064' }), sensM = K.accent(o.accent || C.brain, { emissiveIntensity: 0.55 });
    var sensors = [], tips = [], centerFor = function (x) { return V(x, yc, zc); };
    function chain(x, lens, start, dirSign, w) {
      var c = centerFor(x), pts = [], phi = start;
      pts.push(c.clone().add(V(0, Math.cos(phi) * rho, Math.sin(phi) * rho)));
      lens.forEach(function (L) { phi += dirSign * 2 * Math.asin(Math.min(0.99, L / (2 * rho))); pts.push(c.clone().add(V(0, Math.cos(phi) * rho, Math.sin(phi) * rho))); });
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1], mid = a.clone().lerp(b, 0.5), yA = b.clone().sub(a), L = yA.length(); yA.normalize();
        var xA = V(1, 0, 0), zA = xA.clone().cross(yA).normalize(); if (zA.dot(c.clone().sub(mid)) > 0) { zA.negate(); xA.negate(); }
        var m = new T.Matrix4().makeBasis(xA, yA, zA); m.setPosition(mid);
        var last = i === pts.length - 2;
        var seg = new T.Mesh(K.roundBox(w, L - 0.035, ft, Math.min(0.06, ft * 0.42), 3), segM); seg.applyMatrix4(m); g.add(seg);
        var plate = new T.Mesh(K.roundBox(w * 0.7, (L - 0.035) * 0.62, 0.012, 0.005, 2), K.mat('carbon')); plate.position.set(0, 0, ft / 2 + 0.002); plate.applyMatrix4(m); g.add(plate);
        if (last) { var pad = new T.Mesh(K.roundBox(w * 0.86, L * 0.62, 0.03, 0.012, 3), tipM); pad.position.set(0, 0.03, -ft / 2 - 0.008); pad.applyMatrix4(m); g.add(pad); tips.push(pad); }
        var kn = new T.Mesh(new T.CylinderGeometry(ft * 0.42, ft * 0.42, w * 1.08, 24), K.mat('steel', { roughness: 0.3 })); kn.rotation.z = Math.PI / 2; kn.position.copy(a); g.add(kn);
        if (i === 0) {
          var ring = new T.Mesh(new T.CylinderGeometry(ft * 0.5, ft * 0.5, w * 0.55, 28), sensM); ring.rotation.z = Math.PI / 2; ring.position.copy(a); g.add(ring);
          var an = new T.Object3D(); an.position.copy(a); g.add(an); sensors.push(an);
        }
      }
      return pts;
    }
    var FX = [-0.32, -0.105, 0.11, 0.32], FL = [[0.42, 0.26, 0.2], [0.46, 0.28, 0.21], [0.43, 0.26, 0.2], [0.34, 0.22, 0.18]];
    FX.forEach(function (x, i) { chain(x, FL[i], phi0 + (i === 3 ? 0.04 : 0), 1, fw); });
    var thumbBase = new T.Mesh(K.roundBox(0.22, 0.32, 0.2, 0.07, 4), K.mat('polymer')); thumbBase.position.set(-W / 2 - 0.06, 0.28, 0.09); g.add(thumbBase);
    chain(-W / 2 - 0.08, [0.42, 0.3, 0.24], -2.05, -1, 0.2);
    var obj = null;
    if (o.object !== false) {
      obj = new T.Mesh(K.lathe([[0.0001, -0.55], [Rc - 0.02, -0.55], [Rc, -0.53], [Rc, 0.53], [Rc - 0.02, 0.55], [0.0001, 0.55]], 64), K.mat('ceramic', { color: o.objColor || '#e4e9f2' }));
      obj.rotation.z = Math.PI / 2; obj.position.copy(Cc); obj.position.x = -0.05; g.add(obj);
    }
    return { group: g, object: obj, sensors: sensors, tips: tips, center: Cc, Rc: Rc };
  };
  /* flat canvas plane (unlit) */
  H.textPlane = function (K, w, h, pw, ph, draw) {
    var T = K.T, cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
    var ctx = cv.getContext('2d'); draw(ctx, pw, ph);
    var tex = new T.CanvasTexture(cv); tex.anisotropy = 8; if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
    var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true }));
    m.userData.noInk = true; return m;
  };
  H.ez = function (t) { t = Math.min(1, Math.max(0, t)); return 1 - Math.pow(1 - t, 3); };
})();

/* Model "needle-array" (slide 17). Idea: the 4 mm array of 100 needles stands in the brain under the skull; a wire
 * bundle runs to a plug screwed to the skull that comes out through the scalp.
 * Stepped cut-away (anatomical model style): brain at the bottom (grey matter as glass, so the needles show from the
 * side; white matter below), the 10 x 10 array standing in it at the front; the skull above (outer table, spongy
 * diploe, inner table) cut back so it covers only the rear half; the scalp cut back further, notched round the plug;
 * the titanium plug screwed to the skull (two of its four screws visible) and passing through the scalp; a twisted
 * gold bundle with slack from the array up the skull's cut face to the plug. A 1-cent coin (16.25 mm) behind on the
 * right for size. Units: 1 = 1 mm. The plug is drawn at about 2/3 of its real size.
 * Anchors: array, needles, skull, pedestal, coin. Parts: array, bundle, pedestal. Pulses: bundle (array -> plug).
 * assemble(p): the array is pressed down into the brain.
 */
DECK.model('needle-array', function (K) {
  var T = K.T, V = K.V, C = K.C, H = DECK.C3;
  var root = new T.Group(), anchors = {};
  var X0 = -9, X1 = 8, Z0 = -6.5, Z1 = 6.5, AX = 2.6, AZ = 2.3, PX = -4.6, PZ = -3.8, PS = 0.7;
  var cortex = K.cortexBlock({ w: X1 - X0, d: Z1 - Z0, depth: 5, amp: 1.0, freq: 0.22, seed: 7.1, gm: 2.6, glass: true, flatten: [{ x: AX, z: AZ, r: 3.8, y: 0 }], res: 130, amp: 0.7 });
  root.add(cortex); K.ink(cortex, { hull: 1.6, edges: 50, opacity: 0.85 });

  function slab(sh, y0, y1, colorAt) {
    var geo = new T.ExtrudeGeometry(sh, { depth: y1 - y0, steps: 30, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 2, curveSegments: 40 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0);
    if (geo.index) geo = geo.toNonIndexed();
    var p = geo.attributes.position, cs = [], c = new T.Color();
    for (var i = 0; i < p.count; i++) { colorAt(p.getX(i), p.getY(i), p.getZ(i), (p.getY(i) - y0) / (y1 - y0), c); cs.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new T.Float32BufferAttribute(cs, 3));
    return new T.Mesh(geo, K.mat('tissueCut', { vertexColors: true, color: '#ffffff', roughness: 0.85, side: T.DoubleSide }));
  }
  /* skull: rear half only (z < -0.5), 0.35 .. 6 mm */
  var SY0 = 0.35, SY1 = 6.0, SZ1 = -0.5;
  var ss = new T.Shape(); ss.moveTo(X0, -SZ1); ss.lineTo(X1, -SZ1); ss.lineTo(X1, -Z0); ss.lineTo(X0, -Z0); ss.lineTo(X0, -SZ1);
  var cOut = new T.Color('#f4eddd'), cDip = new T.Color('#dcc8a2'), cPit = new T.Color('#9c825c');
  var skull = slab(ss, SY0, SY1, function (x, y, z, d, c) {
    var e = Math.min(1, Math.max(0, Math.min(d - 0.24, 0.76 - d) / 0.05)), pit = K.noise3(x * 1.4 + z * 0.3, y * 1.4, z * 1.4) + 0.4 * K.noise3(x * 3.3, y * 3.3, z * 3.3);
    c.copy(cOut).lerp(cDip, e).lerp(cPit, e * Math.min(1, Math.max(0, (pit - 0.12) / 0.18)));
  });
  root.add(skull); K.ink(skull, { hull: 1.7, edges: 40 });
  anchors.skull = K.anchor(root, X0 + 2.5, SY1 - 1.0, SZ1, 'skull');
  /* scalp: further back (z < -4), notched round the plug, 6 .. 10.5 mm */
  var sc = new T.Shape(); sc.moveTo(X0, 1.5); sc.lineTo(PX, 1.5); sc.lineTo(PX, -PZ - 1.8); sc.absarc(PX, -PZ, 1.8, -Math.PI / 2, Math.PI / 2, true); sc.lineTo(PX, -Z0); sc.lineTo(X0, -Z0); sc.lineTo(X0, 1.5);
  var cEpi = new T.Color('#d9ab95'), cDer = new T.Color('#efcdbb'), cFat = new T.Color('#f2e0b2'), cGal = new T.Color('#e6e1d8');
  var scalp = slab(sc, SY1, SY1 + 4.5, function (x, y, z, d, c) {
    if (d > 0.92) c.copy(cEpi); else if (d > 0.7) c.copy(cDer); else if (d > 0.14) c.copy(cFat).lerp(cDer, 0.35 * Math.max(0, K.noise3(x * 1.1, y * 1.1, z * 1.1))); else c.copy(cGal);
  });
  root.add(scalp); K.ink(scalp, { hull: 1.7, edges: 40 });

  /* the array standing in the brain */
  var arr = H.utah(K); arr.position.set(AX, 0, AZ); root.add(arr);
  K.ink(arr, { hull: 1.1, edges: 40 });
  anchors.array = K.anchor(arr, 1.6, 0.3, -1.2, 'array');
  anchors.needles = K.anchor(arr, 2.0, -0.6, 1.9, 'needles');

  /* plug screwed to the skull, through the scalp */
  var ped = H.pedestal(K, { h: 12 }); ped.scale.setScalar(PS); ped.position.set(PX, SY1, PZ); ped.rotation.y = -0.3; root.add(ped);
  K.ink(ped, { hull: 1.6, edges: 30 });
  anchors.pedestal = K.anchor(root, PX + 1.3, SY1 + 7.2, PZ + 0.6, 'pedestal');

  /* twisted bundle: array -> up the skull's cut face -> over the skull -> plug */
  var path = K.curveOf([V(AX - 0.6, 0.35, AZ - 1.9), V(AX - 1.1, 0.9, 0.05), V(1.2, 3.0, -0.12), V(0.9, 5.5, -0.22), V(0.5, 6.3, -0.9),
    V(-0.6, 6.3, -1.5), V(-1.8, 6.35, -2.4), V(PX + 1.45, 6.45, PZ + 0.45)]);
  var frames = path.computeFrenetFrames(200, false), wires = [];
  for (var w = 0; w < 7; w++) {
    var pts = [];
    for (var i = 0; i <= 120; i++) {
      var t = i / 120, idx = Math.round(t * 200), p = path.getPointAt(t), rr = w === 0 ? 0 : 0.12, ang = w / 6 * Math.PI * 2 + t * 26;
      pts.push(p.addScaledVector(frames.normals[idx], Math.cos(ang) * rr).addScaledVector(frames.binormals[idx], Math.sin(ang) * rr));
    }
    wires.push(K.tube(K.curveOf(pts), 0.06, { seg: 140, radial: 5 }));
  }
  var bundle = new T.Mesh(K.merge(wires), K.mat('gold', { roughness: 0.35 })); root.add(bundle);
  K.ink(bundle, { hull: 1.1, edges: false });
  var pulse = K.pulses(path, { color: C.blue, count: 4, size: 0.26, speed: 4 }); root.add(pulse.group);

  /* 1-cent coin for size, behind on the right: copper-plated steel, a darker rim and numeral so it reads on the light page */
  var coin = new T.Group(); coin.position.set(X1 - 1.5, -5, -15.5); root.add(coin);
  var cr = 8.125, ct = 1.67, cm = K.mat('copper', { color: '#7f4424', metalness: 0.2, roughness: 0.7, envMapIntensity: 0.3 }), cd = K.mat('copper', { color: '#5e2f17', metalness: 0.25, roughness: 0.6, envMapIntensity: 0.3 });
  coin.add(new T.Mesh(K.lathe([[0.0001, 0], [cr - 0.2, 0], [cr, 0.2], [cr, ct - 0.2], [cr - 0.2, ct], [cr - 0.9, ct], [cr - 1.05, ct - 0.15], [0.0001, ct - 0.15]], 72), cm));
  var rim = new T.Mesh(new T.TorusGeometry(cr - 0.5, 0.42, 10, 96), cd); rim.rotation.x = Math.PI / 2; rim.position.y = ct - 0.12; coin.add(rim);
  var one = new T.Mesh(K.roundBox(1.0, 0.16, 4.4, 0.1, 2), cd); one.position.set(-1.0, ct - 0.08, 0.5); coin.add(one);
  K.ink(coin, { hull: 1.0, edges: 40 });
  anchors.coin = K.anchor(coin, cr * 0.9, ct, 0, 'coin');

  var ez = H.ez;
  return {
    group: root, anchors: anchors, parts: { array: arr, bundle: bundle, pedestal: ped }, pulses: { bundle: pulse },
    view: { az: 32, el: 15, zoom: 1.0, target: [0, 0, 0] },
    assemble: function (p) { var a = ez(p / 0.8); arr.position.y = 7 * (1 - a); bundle.userData.fade = Math.min(1, ez((p - 0.6) / 0.4)); }
  };
});
