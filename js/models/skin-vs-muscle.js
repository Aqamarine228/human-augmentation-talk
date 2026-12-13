/* several pulse runners driven as one (group-A helper; arm-system.js defines DECK.AK and loads first) */
DECK.AK.multi = function (K, list) {
  var g = new K.T.Group(); list.forEach(function (r) { g.add(r.group); });
  return { group: g, curve: list[0].curve, update: function (t) { list.forEach(function (r) { r.update(t); }); }, setOn: function (v) { list.forEach(function (r) { r.setOn(v); }); } };
};

/* Model "skin-vs-muscle" (slide 4). One idea: blurred from outside, clean from inside. Skin pads pick up a wide soft
 * zone that covers several muscles; a capsule inside one muscle picks up a small tight zone in that muscle only.
 * Contents: a 10 cm piece of upper arm like an anatomical model: skin, fat, eight separate muscles (fibres along the
 * arm), bone with marrow. The elbow-side end is a cross-section; the upper-front quarter is cut away over the front half
 * so the muscle surfaces (fibre direction) and a second cross-section show. Two electrode pads with leads sit on the
 * skin at the end face; their pickup zone (soft wide blue) is drawn on the end face. One capsule sensor lies in one
 * muscle and sticks out of the inner cross-section; its pickup zone (small tight red) is drawn there.
 * Units: 1 = 1 cm. Arm 9 cm across (true); capsule drawn 20 x 3.2 mm instead of 16 x 2.5 mm so it reads.
 * Arm axis along x (shoulder side -x), +y up, front +z. Angle th in the y-z plane: th = 0 front (+z), 90 deg up (+y).
 * Anchors: pads, capsule, muscles, block. Parts: pads, leads, capsule, zones. Pulses: skin (three muscles -> pad, then
 * along the lead), inside (one muscle -> capsule). assemble: the capsule slides into its muscle. */
DECK.model('skin-vs-muscle', function (K) {
  var T = K.T, V = K.V, C = K.C, AK = DECK.AK;
  var root = new T.Group(), anchors = {}, D2R = Math.PI / 180;
  var HL = 6, XN = -2.2, RS = 4.5, RSI = 4.27, RF = 3.58, RM1 = 3.5, RM0 = 1.16, RB = 1.02, RMAR = 0.56;
  function P(th, r, x) { return V(x || 0, r * Math.sin(th * D2R), r * Math.cos(th * D2R)); }

  /* outline in polar space (deg, cm) -> shape points (u = -z, v = y). n: corner exponent (0 = sharp corners) */
  function polarOutline(t0, t1, r0, r1, n) {
    var pts = [], k, N = 160;
    if (!n) {
      var na = Math.max(8, Math.round((t1 - t0) / 2));
      for (k = 0; k <= na; k++) pts.push([t0 + (t1 - t0) * k / na, r1]);
      for (k = 0; k <= na; k++) pts.push([t1 - (t1 - t0) * k / na, r0]);
    } else {
      for (k = 0; k < N; k++) {
        var s = k / N * Math.PI * 2, a = Math.cos(s), b = Math.sin(s);
        pts.push([(t0 + t1) / 2 + (t1 - t0) / 2 * Math.sign(a) * Math.pow(Math.abs(a), 2 / n), (r0 + r1) / 2 + (r1 - r0) / 2 * Math.sign(b) * Math.pow(Math.abs(b), 2 / n)]);
      }
    }
    return pts.map(function (p) { return new T.Vector2(-p[1] * Math.cos(p[0] * D2R), p[1] * Math.sin(p[0] * D2R)); });
  }
  function circle(r, n, rev) { var a = []; for (var k = 0; k < n; k++) { var s = (rev ? -1 : 1) * k / n * Math.PI * 2; a.push(new T.Vector2(r * Math.cos(s), r * Math.sin(s))); } return a; }
  /* prism along x from x0 to x1; caps (cut faces) get capMat, sides get sideMat; side uv: u around, v along x */
  function prism(shape, x0, x1, capMat, sideMat, uvk) {
    var g = new T.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false, steps: 1, curveSegments: 4 });
    var p = g.attributes.position, uv = g.attributes.uv;
    for (var i = 0; i < p.count; i++) { var th = Math.atan2(p.getY(i), -p.getX(i)); uv.setXY(i, th * (uvk || 2.6), p.getZ(i) * 0.32); }
    var m = new T.Mesh(g, [capMat, sideMat]); m.rotation.y = Math.PI / 2; m.position.x = x0;
    return m;
  }
  function ring(r0, r1) { var s = new T.Shape(circle(r1, 128)); s.holes.push(new T.Path(circle(r0, 128, true))); return s; }
  function sector(t0, t1, r0, r1, n) { return new T.Shape(polarOutline(t0, t1, r0, r1, n)); }

  var tissue = new T.Group(); root.add(tissue);
  var skinOut = K.mat('shell', { color: '#e8b8a2', roughness: 0.6, metalness: 0 }), skinCut = K.mat('tissueCut', { color: '#e7a898', side: T.DoubleSide });
  var fatSide = K.mat('tissueCut', { color: '#f3e1a6' }), fatCut = K.mat('tissueCut', { color: '#f6e4ab', side: T.DoubleSide });
  var boneSide = K.mat('bone'), boneCut = K.mat('tissueCut', { color: '#f4efe2', side: T.DoubleSide }), marCut = K.mat('tissueCut', { color: '#e9c27c', side: T.DoubleSide });
  /* back half full round, front half with the upper-front quarter removed */
  [[-HL, XN, null], [XN, HL, [90, 360]]].forEach(function (seg) {
    var x0 = seg[0], x1 = seg[1], q = seg[2];
    tissue.add(prism(q ? sector(q[0], q[1], RSI, RS, 0) : ring(RSI, RS), x0, x1, skinCut, skinOut));
    tissue.add(prism(q ? sector(q[0], q[1], RF, RSI, 0) : ring(RF, RSI), x0, x1, fatCut, fatSide));
    tissue.add(prism(q ? sector(q[0], q[1], RMAR, RB, 0) : ring(RMAR, RB), x0, x1, boneCut, boneSide));
    tissue.add(prism(q ? sector(q[0], q[1], 0.001, RMAR, 0) : new T.Shape(circle(RMAR, 64)), x0, x1, marCut, boneSide));
  });

  /* ---------- eight muscles (two only behind the cut-away quarter) ---------- */
  var MUS = [   // [th0, th1, r0, r1, x0, tone]
    [4, 43, RM0, RM1, -HL, 0], [47, 86, RM0, RM1, -HL, 1], [94, 147, RM0, RM1, -HL, 2], [152, 211, 2.46, RM1, -HL, 1],
    [152, 266, RM0, 2.36, -HL, 0], [215, 266, 2.46, RM1, -HL, 2], [271, 314, RM0, RM1, -HL, 1], [318, 356, RM0, RM1, -HL, 0]];
  var TONES = [['#c8737f', '#db96a0'], ['#c06876', '#d68c97'], ['#cd7d88', '#e0a1aa']];
  var musc = new T.Group(); root.add(musc);
  var mcent = MUS.map(function (m, i) {
    var x1 = i < 2 ? XN : HL, tn = TONES[m[5]];
    var side = K.mat('muscle', { color: tn[0], fibreRepeat: [2.2, 1], bumpScale: 1.6 }), cut = K.mat('tissueCut', { color: tn[1], side: T.DoubleSide });
    musc.add(prism(sector(m[0], m[1], m[2], m[3], 7), m[4], x1, cut, side));
    return { th: (m[0] + m[1]) / 2, r: (m[2] + m[3]) / 2, x1: x1 };
  });
  K.ink(tissue, { hull: 1.7, edges: 40 }); K.ink(musc, { hull: 1.2, edges: 40, opacity: 0.9 });

  /* ---------- pickup zones: soft gradient discs drawn on the cut faces ---------- */
  function zone(x, th0, th1, rMax, cy, cz, sigma, peak, color, ring, ringA) {
    var nt = Math.round((th1 - th0) / 2), nr = 40, pos = [], col = [], idx = [], c = new T.Color(color);
    for (var i = 0; i <= nt; i++) for (var j = 0; j <= nr; j++) {
      var th = (th0 + (th1 - th0) * i / nt) * D2R, r = rMax * j / nr, y = r * Math.sin(th), z = r * Math.cos(th);
      var d2 = (y - cy) * (y - cy) + (z - cz) * (z - cz), a = peak * Math.exp(-d2 / (2 * sigma * sigma));
      if (ring) a = Math.max(a, (ringA || 0.9) * Math.exp(-Math.pow(Math.sqrt(d2) - ring, 2) / (ringA ? 0.004 : 0.0018)));
      pos.push(x, y, z); col.push(c.r, c.g, c.b, a);
    }
    for (i = 0; i < nt; i++) for (j = 0; j < nr; j++) { var a0 = i * (nr + 1) + j, b0 = a0 + nr + 1; idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 4)); g.setIndex(idx);
    var m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.renderOrder = 8; m.userData.noInk = true; return m;
  }
  var zones = new T.Group(); root.add(zones);
  var TP = 110, padP = P(TP, RS, 0);
  zones.add(zone(HL + 0.015, 90, 360, RS, padP.y, padP.z, 2.3, 0.88, '#2a5fb8', 3.75, 0.45));
  /* tight zone on the opened surface of one muscle, around the capsule lying in it along the fibres */
  var hostM = mcent[7], CTH = 356, CR = 2.42, CX = 2.2, capC = P(CTH, CR, CX);
  (function () {
    var ns = 48, nw = 24, pos = [], col = [], idx = [], c = new T.Color(C.muscle), i, j;
    for (i = 0; i <= ns; i++) for (j = 0; j <= nw; j++) {
      var dx = -2.4 + 4.8 * i / ns, dw = -1.05 + 2.1 * j / nw, e = Math.sqrt(dx * dx / 2.9 + dw * dw / 0.4);
      var a = 0.8 * Math.exp(-(dx * dx / (2 * 0.95 * 0.95) + dw * dw / (2 * 0.33 * 0.33))) + 0.95 * Math.exp(-Math.pow(e - 1, 2) / 0.004);
      var p = P(CTH + 0.5, CR + dw, CX + dx); pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b, Math.min(1, a));
    }
    for (i = 0; i < ns; i++) for (j = 0; j < nw; j++) { var a0 = i * (nw + 1) + j, b0 = a0 + nw + 1; idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 4)); g.setIndex(idx);
    var m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.renderOrder = 8; m.userData.noInk = true; zones.add(m);
  })();

  /* ---------- two electrode pads on the skin, leads back to the shoulder side ---------- */
  var pads = new T.Group(), padX = [HL - 1.12, HL - 3.6], studs = []; root.add(pads);
  padX.forEach(function (x) {
    var p = new T.Group(); p.position.copy(P(TP, RS, x)); p.quaternion.copy(K.quatTo(P(TP, 1, 0))); pads.add(p);
    p.add(new T.Mesh(K.lathe([[0.0001, 0], [1.0, 0], [1.04, 0.05], [1.0, 0.12], [0.0001, 0.12]], 48), K.mat('shell', { color: '#f4f6fa' })));
    p.add(new T.Mesh(K.lathe([[0.0001, 0.12], [0.5, 0.12], [0.46, 0.17], [0.0001, 0.17]], 40), K.mat('shell', { color: '#9fb4d6' })));
    p.add(new T.Mesh(K.lathe([[0.0001, 0.17], [0.22, 0.17], [0.22, 0.24], [0.14, 0.27], [0.15, 0.36], [0.1, 0.42], [0.0001, 0.42]], 32), K.mat('steel')));
    studs.push(P(TP, RS + 0.42, x));
  });
  var leads = new T.Group(); root.add(leads);
  var lc = studs.map(function (s, i) {
    var a2 = TP + 9 + 7 * i;
    return K.curveOf([s, P(TP, RS + 0.75, s.x - 0.5), P(a2, RS + 0.25, s.x - 1.6), P(a2, RS + 0.12, -HL + 0.4), P(a2 + 2, RS + 0.1, -HL - 0.6)]);
  });
  lc.forEach(function (c) { leads.add(new T.Mesh(K.tube(c, 0.11, { seg: 70, radial: 10 }), K.mat('rubber', { color: '#2e3a52' }))); });
  K.ink(pads, { hull: 1.5, edges: 40 }); K.ink(leads, { hull: 1.3, edges: false });
  anchors.pads = K.anchor(root, (padX[0] + padX[1]) / 2, P(TP, RS + 0.6, 0).y, P(TP, RS + 0.6, 0).z, 'pads');

  /* ---------- capsule sensor lying along the fibres of one muscle, sticking out of the inner cut face ---------- */
  var capHold = new T.Group(); capHold.position.copy(capC); root.add(capHold);
  var cap = AK.sensor(K, 2.0, C.muscle); cap.rotation.z = -Math.PI / 2; capHold.add(cap);
  K.ink(cap, { hull: 1.4, edges: 35 });
  anchors.capsule = K.anchor(capHold, 0.2, 0.3, 0, 'capsule');
  var mm = mcent[7], mp = P(mm.th, mm.r, HL); anchors.muscles = K.anchor(root, mp.x, mp.y, mp.z, 'muscles');
  var bp = P(330, RS, -HL + 1.2); anchors.block = K.anchor(root, bp.x, bp.y, bp.z, 'block');

  /* ---------- signal streams ---------- */
  var skinRunners = [];
  skinRunners.push(AK.pulses(K, lc[0], { color: C.blue, count: 3, size: 0.1, speed: 3.0 }));
  var skinP = AK.multi(K, skinRunners);
  var ic = K.curveOf([P(CTH + 0.6, 1.75, HL - 0.4), P(CTH + 0.6, 2.2, CX + 1.9), P(CTH + 0.6, CR, CX + 1.05)]);
  var inside = AK.pulses(K, ic, { color: C.blue, count: 2, size: 0.09, speed: 1.2 });
  root.add(skinP.group, inside.group);

  function ez(t) { t = Math.min(1, Math.max(0, t)); return 1 - Math.pow(1 - t, 3); }
  return {
    group: root, anchors: anchors, parts: { pads: pads, leads: leads, capsule: capHold, zones: zones }, pulses: { skin: skinP, inside: inside },
    view: { az: 52, el: 32, zoom: 1.0, target: [0, 0, 0] },
    assemble: function (p) { var a = ez((p - 0.2) / 0.7); capHold.position.x = CX + 4.0 * (1 - a); zones.userData.fade = ez((p - 0.75) / 0.25); }
  };
});
