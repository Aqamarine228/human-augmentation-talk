/* Group B shared helpers (head, brain, neck, chest as an anatomical glass model) + model "eeg-cap".
 * DECK.Bkit(K) is defined here and used by vein-route, strip-system, strip-home (models build lazily, after all files load).
 * Units: 1 = 1 cm. Head faces +z, +y up; head centre (0, 2, 0); vertex at y ≈ 11; neck down to y ≈ -16.
 */
DECK.Bkit = function (K) {
  var T = K.T, V = K.V;
  var HC = V(0, 2, 0), HR = V(7.3, 9.0, 9.4);
  function dirOf(th, ph) { return V(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)); }
  /* head surface for azimuth th (0 = face, +x = the head's left ear side) and polar ph (0 = vertex, pi = under the chin),
   * scaled about the head centre by s. Built from height tables (half width, front and back depth) with the face profile
   * (brow, eye sockets, nose, lips, chin) added near the midline, so the profile reads as a person. */
  var KW = [[3, 7.3], [0, 7.2], [-2, 6.9], [-4.5, 5.9], [-6.5, 4.9], [-8, 3.9], [-9.5, 3.4]];
  var KB = [[3, 9.4], [0, 9.0], [-2, 8.1], [-4, 6.2], [-6, 4.6], [-9.5, 3.8]];
  var KF = [[3, 8.8], [1.5, 8.6], [0, 8.1], [-2, 7.9], [-4, 7.5], [-6, 7.0], [-7.5, 6.3], [-8.6, 4.2], [-9.5, 3.3]];
  function interp(keys, y) {
    if (y >= keys[0][0]) return keys[0][1];
    for (var i = 0; i < keys.length - 1; i++) { var a = keys[i], b = keys[i + 1]; if (y >= b[0]) { var t = (a[0] - y) / (a[0] - b[0]); t = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * t; } }
    return keys[keys.length - 1][1];
  }
  function gs(x, sg) { return Math.exp(-x * x / (2 * sg * sg)); }
  function headPt(th, ph, s, t) {
    s = s || 1; t = t || new T.Vector3();
    var v = Math.min(1, Math.max(0, ph / Math.PI)), y, dome;
    if (v < 0.4) { var a = v / 0.4 * Math.PI / 2; y = 3 + 8 * Math.cos(a); dome = Math.sin(a); } else { y = 3 - (v - 0.4) / 0.6 * 12.5; dome = 1; }
    var w = Math.atan2(Math.sin(th), Math.cos(th)), c = Math.cos(w), sn = Math.sin(w);
    var x = interp(KW, y) * dome * sn, z = (c >= 0 ? interp(KF, y) : interp(KB, y)) * dome * c;
    if (c > 0) {
      var nose = (y < 0.6 && y > -3.3) ? (y > -2.5 ? 2.0 * (0.6 - y) / 3.1 : 2.0 * (y + 3.3) / 0.8) : 0;
      z += dome * (0.5 * gs(y - 1.3, 0.5) * gs(w, 0.6) + nose * gs(w, 0.16) + (0.55 * gs(y + 4.4, 0.35) + 0.45 * gs(y + 5.3, 0.35)) * gs(w, 0.33)
        + 0.8 * gs(y + 7.0, 0.7) * gs(w, 0.45) - 0.45 * gs(y - 0.2, 0.5) * gs(Math.abs(w) - 0.4, 0.12));
    }
    return t.set(HC.x + x * s, HC.y + (y - HC.y) * s, HC.z + z * s);
  }
  /* glass skin: drawn last (renderOrder 30, after organs, devices and pulses) so everything inside stays visible */
  function glassMat(o) { o = o || {}; return K.skin({ color: o.color, opacity: o.opacity, rim: o.rim }); }   // shared deck skin (K.SKIN)
  /* glass skin of the head (optional hole: {th, ph, r} in radians removes a cap) */
  function head(o) {
    o = o || {};
    var grp = new T.Group(), mt = o.mat || glassMat(o);
    var g = K.param(function (u, v, t) { headPt(u * Math.PI * 2, v * Math.PI, o.scale || 1, t); }, 160, 100, { slice: true });   // (slice: resumable in idle builds, see KIT.md)
    var m = new T.Mesh(g, mt); m.renderOrder = o.renderOrder || 30; grp.add(m);
    [-1, 1].forEach(function (sd) {   // ears
      var e = new T.Mesh(K.param(function (u, v, t) { var a = u * Math.PI * 2, b = v * Math.PI, rr = 1 - 0.25 * Math.max(0, -Math.cos(b)); t.set(Math.sin(b) * Math.sin(a) * 0.75, Math.cos(b) * 3.0, Math.sin(b) * Math.cos(a) * 1.75 * rr); }, 24, 16), mt);
      e.position.set(sd * 7.05, -0.4, -0.9); e.rotation.set(-0.15, sd * 0.25, 0); e.renderOrder = o.renderOrder || 30; grp.add(e);
    });
    return grp;
  }
  function neck(o) {
    o = o || {};
    var c = K.curveOf([[0, -6.5, -0.7], [0, -11, -0.5], [0, -16.5, -0.3]]);
    var g = K.tube(c, function (t) { return 4.3 + 0.5 * t * t; }, { seg: 30, radial: 40, caps: false }); g.scale(1.05, 1, 0.95);
    var m = new T.Mesh(g, glassMat(o)); m.renderOrder = 30; return m;
  }
  /* upper chest and shoulders (open below), glass */
  function chest(o) {
    o = o || {};
    var g = K.param(function (u, v, t) {
      var th = u * Math.PI * 2, ph = 0.12 + v * 1.45, d = dirOf(th, ph);
      var sh = 1 + 0.18 * Math.pow(Math.abs(d.x), 3);
      t.set(d.x * 17 * sh, -19.5 + d.y * 7.5 - 2.2 * Math.pow(Math.abs(d.x), 2), d.z * (8.5 - 1.5 * Math.abs(d.x)));
    }, 96, 40);
    var m = new T.Mesh(g, glassMat(o)); m.renderOrder = 30; return m;
  }
  var BC = V(0, 3.3, -0.4), BR = V(6.5, 5.5, 8.3);
  function brainPt(d, t, fine) {
    var r = 1;
    if (fine) { var n = K.gyri(d.x * 3.2 + 1.3, d.y * 3.2, d.z * 3.2 - 0.7); r *= 0.962 + 0.038 * Math.pow(n, 0.5); }
    if (d.y > -0.25) r *= 1 - 0.06 * Math.exp(-Math.pow(d.x / 0.045, 2));
    var yk = d.y < 0 ? 0.78 : 1, temporal = d.y < 0 && d.z > -0.2 ? 1 + 0.08 * Math.exp(-Math.pow(d.y + 0.45, 2) / 0.05) * Math.abs(d.x) : 1;
    return (t || new T.Vector3()).set(BC.x + d.x * BR.x * r * temporal, BC.y + d.y * BR.y * r * yk, BC.z + d.z * BR.z * r);
  }
  /* brain: folded hemispheres with sulci darker; o.band = [z0, z1, color] tints the movement strip on top */
  function brain(o) {
    o = o || {};
    var g = new T.Group(), d = new T.Vector3();
    var geo = K.param(function (u, v, t) { var dd = dirOf(u * Math.PI * 2, v * Math.PI); brainPt(dd, t, true); }, o.res || 220, Math.round((o.res || 220) * 0.64), { slice: true });
    var p = geo.attributes.position, cs = [], c = new T.Color(), cTop = new T.Color(o.top || '#ede5f2'), cDeep = new T.Color(o.deep || '#9d86b8'), cBand = new T.Color(o.band ? o.band[2] : '#69478E');
    for (var i = 0; i < p.count; i++) {
      d.set(p.getX(i) - BC.x, p.getY(i) - BC.y, p.getZ(i) - BC.z);
      var smooth = brainPt(d.clone().normalize(), null, false).sub(BC).length(), k = Math.min(1, Math.max(0, (smooth - d.length()) / (smooth * 0.06)));
      c.copy(cTop).lerp(cDeep, Math.pow(k, 1.3));
      if (o.band && p.getY(i) > BC.y + 1.0) { var z = p.getZ(i), bw = Math.max(0, 1 - Math.abs(z - (o.band[0] + o.band[1]) / 2) / ((o.band[1] - o.band[0]) / 2)); c.lerp(cBand, Math.min(1, bw * 1.8) * 0.62); }
      cs.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(cs, 3));
    var cortex = new T.Mesh(geo, K.mat('brain', { vertexColors: true, roughness: 0.65 }));
    var cb = K.param(function (u, v, t) { var dd = dirOf(u * Math.PI * 2, v * Math.PI), rr = 1 + 0.025 * Math.sin(dd.y * 26); t.set(dd.x * 4.3 * rr, -0.9 + dd.y * 2.3 * rr, -5.5 + dd.z * 2.8 * rr); }, 64, 40);
    var cere = new T.Mesh(cb, K.mat('brain', { color: '#dccbe6' }));
    g.add(cortex, cere);
    g.userData.cortex = cortex;
    return g;
  }
  /* point on the brain surface in direction d (unit), lifted by off */
  function onBrain(d, off) { var p = brainPt(d.clone().normalize(), null, false), n = p.clone().sub(BC).normalize(); return p.addScaledVector(n, off || 0); }
  function stemCurve(yEnd) { return K.curveOf([[0, 1.5, -2.2], [0, -1.8, -2.6], [0, -5, -2.0], [0, yEnd, -1.6]]); }
  return { headPt: headPt, head: head, neck: neck, chest: chest, brain: brain, onBrain: onBrain, brainPt: brainPt, dirOf: dirOf, glassMat: glassMat, stemCurve: stemCurve, HC: HC, BC: BC };
};

/* Model "eeg-cap" (slide 11): the order to move leaves the brain and stops at a break in the spinal cord in the neck;
 * a cap of 21 scalp electrodes is the only way to listen from outside; a cut-out of scalp, skull, fluid and cortex beside the
 * head shows why the signal arrives blurred (it spreads out on its way to the electrode).
 * Units: 1 = 1 cm. Anchors: cap, brain, break, layers. Pulses: order (brain -> down the cord, ends at the break).
 */
DECK.model('eeg-cap', function (K) {
  var T = K.T, V = K.V, C = K.C, B = DECK.Bkit(K);
  var root = new T.Group(), anchors = {};
  var head = B.head(), neck = B.neck();
  var skin = new T.Group(); skin.add(head, neck); root.add(skin);
  K.ink(skin, K.SKIN.ink);
  var brain = B.brain({ band: [-1.6, 0.6, '#04316A'] }); root.add(brain); K.ink(brain, { hull: 1.4, edges: false, opacity: 0.7 });
  /* brain stem and spinal cord, broken at the neck */
  var BREAK0 = -8.0, BREAK1 = -11.2;
  var up = new T.Mesh(K.tube(B.stemCurve(BREAK0), function (t) { return 1.05 - 0.4 * t; }, { seg: 60, radial: 18 }), K.mat('nerve', { fibreRepeat: [2, 10] }));
  var lowC = K.curveOf([[0, BREAK1, -1.55], [0, -13, -1.2], [0, -16.4, -0.7]]);
  var low = new T.Mesh(K.tube(lowC, 0.62, { seg: 30, radial: 18 }), K.mat('nerve', { color: '#d9d3c7', fibreRepeat: [1, 6] }));
  var scarM = K.accent(C.muscle, { emissiveIntensity: 0.25 });
  var s1 = new T.Mesh(new T.SphereGeometry(0.66, 18, 12), scarM); s1.position.copy(B.stemCurve(BREAK0).getPointAt(1)); s1.scale.set(1.25, 0.5, 1.25);
  var s2 = new T.Mesh(new T.SphereGeometry(0.66, 18, 12), scarM.clone()); s2.position.copy(lowC.getPointAt(0)); s2.scale.set(1.25, 0.5, 1.25);
  var cord = new T.Group(); cord.add(up, low, s1, s2); root.add(cord); K.ink(cord, { hull: 1.4, edges: false });
  anchors['break'] = K.anchor(root, 0, (BREAK0 + BREAK1) / 2, -1.6, 'break');
  var stop = new T.Sprite(new T.SpriteMaterial({ map: K.tex.radial(), color: new T.Color(C.muscle), transparent: true, opacity: 0.8, depthWrite: false }));
  stop.scale.setScalar(3.4); stop.position.copy(s1.position); stop.renderOrder = 22; root.add(stop);
  /* cap: 21 electrodes (vertex, ring of 8, ring of 12 above the ears) and a net between them */
  var pos = [], ringA = [], ringB = [];
  function at(th, ph) { return { p: B.headPt(th, ph, 1.0), n: B.headPt(th, ph, 1.1).sub(B.headPt(th, ph, 1.0)).normalize(), th: th, ph: ph }; }
  pos.push(at(0, 0.001));
  for (var i = 0; i < 8; i++) { var e = at(i / 8 * Math.PI * 2, 0.5); ringA.push(e); pos.push(e); }
  for (i = 0; i < 12; i++) { e = at(i / 12 * Math.PI * 2 + 0.26, 1.02); ringB.push(e); pos.push(e); }
  var cupM = [], eM = [];
  pos.forEach(function (e) { var q = K.quatTo(e.n); cupM.push(K.matAt(e.p.clone().addScaledVector(e.n, 0.12), q)); eM.push(K.matAt(e.p.clone().addScaledVector(e.n, 0.34), q)); });
  var cap = new T.Group(); root.add(cap);
  var cups = K.instanced(new T.CylinderGeometry(0.78, 0.86, 0.3, 24), K.mat('silicone'), cupM);
  var els = K.instanced(new T.CylinderGeometry(0.5, 0.5, 0.22, 24), K.accent(C.blue, { emissiveIntensity: 0.25 }), eM);
  cap.add(cups, els); K.ink(cap, { hull: 1.3, edges: false });
  function arc(th0, ph0, th1, ph1) { var pts = []; for (var k = 0; k <= 12; k++) { var u = k / 12; pts.push(B.headPt(th0 + (th1 - th0) * u, ph0 + (ph1 - ph0) * u, 1.02)); } return pts; }
  for (i = 0; i < 8; i++) cap.add(K.inkLine(arc(ringA[i].th, 0.001, ringA[i].th, 0.5), { opacity: 0.45 }));
  for (i = 0; i < 8; i++) cap.add(K.inkLine(arc(ringA[i].th, 0.5, ringA[i].th + Math.PI / 4, 0.5), { opacity: 0.45 }));
  for (i = 0; i < 12; i++) cap.add(K.inkLine(arc(ringB[i].th, 1.02, ringB[i].th + Math.PI / 6, 1.02), { opacity: 0.45 }));
  for (i = 0; i < 12; i++) { var ta = Math.round((ringB[i].th - 0.26) / (Math.PI / 4)) * Math.PI / 4; cap.add(K.inkLine(arc(ta, 0.5, ringB[i].th, 1.02), { opacity: 0.3 })); }
  anchors.cap = K.anchor(root, 0, 0, 0, 'cap'); anchors.cap.position.copy(ringA[1].p);
  anchors.brain = K.anchor(root, 0, 0, 0, 'brain'); anchors.brain.position.copy(B.onBrain(V(0.35, 0.9, -0.05), 0));
  /* cut-out beside the head: scalp, skull, fluid, cortex; the signal from a small spot fans out on its way to the electrode */
  var lay = new T.Group(); lay.position.set(6.2, 3.5, -17.5); lay.rotation.y = 70 * Math.PI / 180; root.add(lay);
  var W2 = 6.4, D2 = 4.4;
  var ctx = K.cortexBlock({ w: W2, d: D2, depth: 2.0, amp: 0.45, freq: 1.0, seed: 2.1, gm: 0.7, res: 90, topColor: '#ddcbe8', sulcusColor: '#7d619c' });
  lay.add(ctx);
  var fluid = new T.Mesh(K.roundBox(W2, 0.35, D2, 0.03, 2), K.glass('#cfe0f0', { opacity: 0.35, rim: 1 })); fluid.position.y = 0.2; fluid.renderOrder = 10;
  var skull = new T.Mesh(K.roundBox(W2, 1.0, D2, 0.06, 3), K.mat('bone', { grain: 3, bumpScale: 0.5 })); skull.position.y = 0.88;
  var scalp = new T.Mesh(K.roundBox(W2, 0.65, D2, 0.12, 3), K.mat('tissueCut', { color: '#f0d7d6' })); scalp.position.y = 1.72;
  var eTop = new T.Group(); eTop.position.y = 2.05;
  var cup = new T.Mesh(new T.CylinderGeometry(0.78, 0.86, 0.3, 24), K.mat('silicone')); cup.position.y = 0.15;
  var ee = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.22, 24), K.accent(C.blue)); ee.position.y = 0.36; eTop.add(cup, ee);
  lay.add(fluid, skull, scalp, eTop);
  K.ink(lay, { hull: 1.5, edges: 50 });
  var zf = D2 / 2 + 0.03, fs = new T.Shape();
  fs.moveTo(-0.18, -0.45); fs.lineTo(0.18, -0.45); fs.lineTo(2.5, 2.04); fs.lineTo(-2.5, 2.04); fs.lineTo(-0.18, -0.45);
  var fan = new T.Mesh(new T.ShapeGeometry(fs), K.basic(C.vein, { opacity: 0.28, depthWrite: false })); fan.position.z = zf; fan.renderOrder = 14; fan.userData.noInk = true; lay.add(fan);
  lay.add(K.inkLine([V(-0.18, -0.45, zf), V(-2.5, 2.04, zf)], { color: C.vein, px: 1.6 }), K.inkLine([V(0.18, -0.45, zf), V(2.5, 2.04, zf)], { color: C.vein, px: 1.6 }));
  var src = new T.Mesh(new T.SphereGeometry(0.24, 16, 10), K.basic(C.blue)); src.position.set(0, -0.45, zf); src.userData.noInk = true; lay.add(src);
  var spot = new T.Mesh(new T.CircleGeometry(1, 48), K.basic(C.vein, { opacity: 0.22, depthWrite: false })); spot.rotation.x = -Math.PI / 2; spot.scale.set(2.5, 1.6, 1); spot.position.set(0, 2.06, 0.4); spot.userData.noInk = true; lay.add(spot);
  /* callout lines from the head's side electrode to the cut-out */
  var hp = ringB[3].p, cut = new T.Group(); root.add(cut); root.updateMatrixWorld(true);
  var mark = new T.Mesh(new T.TorusGeometry(1.25, 0.09, 8, 48), K.basic(C.vein)); mark.position.copy(ringB[3].p.clone().addScaledVector(ringB[3].n, 0.2)); mark.quaternion.copy(K.quatTo(ringB[3].n, V(0, 0, 1))); mark.userData.noInk = true; cut.add(mark);
  [[-W2 / 2, 2.05, D2 / 2], [-W2 / 2, -2.0, D2 / 2]].forEach(function (c) { cut.add(K.inkLine([hp.clone().addScaledVector(ringB[3].n, 0.2), lay.localToWorld(V(c[0], c[1], c[2]))], { opacity: 0.5, px: 1.2 })); });
  anchors.layers = K.anchor(lay, W2 / 2, 0.9, D2 / 2, 'layers');
  var order = K.pulses(K.curveOf([[0.5, 8.4, -0.6], [0.4, 5.5, -1.2], [0.1, 2.0, -2.0], [0, -1.8, -2.6], [0, -5, -2.0], [0, BREAK0 + 0.3, -1.6]].map(function (q, k) { var o = k > 2 ? 1.3 : 0.5; return [q[0] + o * 0.94, q[1], q[2] + o * 0.34]; })), { color: C.blue, count: 3, size: 0.5, speed: 6 });
  root.add(order.group);
  var fanP = K.pulses(K.curveOf([[0, -0.4, zf + 0.05], [0, 0.8, zf + 0.05], [0, 2.0, zf + 0.05]]), { color: C.vein, count: 2, size: 0.18, speed: 1.6 });
  lay.add(fanP.group);
  return { group: root, anchors: anchors, parts: { cap: cap, layers: lay }, pulses: { order: order, fan: fanP },
    view: { az: 70, el: 10, zoom: 1, target: [0, 0, 0] } };
});
