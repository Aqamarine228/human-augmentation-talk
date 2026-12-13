/* Model "bone-anchor" (slide 7, Ortiz-Catalan 2020). One idea: no socket — a titanium implant grown into the arm bone
 * passes through the skin, the prosthesis clicks onto it, and the wires to muscles and a nerve run through it
 * (commands out, touch in, one port).
 * Contents: glass shoulder and upper-arm stump cut open; bone halved lengthwise with the threaded titanium implant in
 * its canal; abutment through the skin opening; two electrodes on muscles, a cuff on a nerve, leads to the implant;
 * prosthesis (coupling, elbow, forearm bent forward, hand). Units: 1 = 10 cm; bone and implant drawn about 1.4x.
 * Anchors: implant, opening, electrodes, cuff, click. Pulses: out (muscles -> implant -> prosthesis, dark blue),
 * back (prosthesis -> implant -> cuff, accent). assemble: the prosthesis rises and clicks onto the abutment. */
DECK.model('bone-anchor', function (K) {
  var T = K.T, V = K.V, C = K.C, AK = DECK.AK;
  var top = new T.Group(), root = new T.Group(), anchors = {}; top.add(root);   // root built upright, turned at the end so the stump lies across the stage
  var RAD = Math.PI / 180, PHC = 50 * RAD, HALF = 85 * RAD, PH0 = PHC + HALF, PHL = Math.PI * 2 - 2 * HALF;
  function rp(a, r, y) { return V(Math.sin(a) * r, y, Math.cos(a) * r); }
  var dirC = rp(PHC, 1, 0);

  /* ---------- stump: shoulder, skin, muscles, nerve ---------- */
  var stump = new T.Group(); root.add(stump);
  var delt = new T.Mesh(new T.SphereGeometry(0.62, 48, 32), AK.glass('#eccfc6', 0.14, 2.2)); delt.scale.set(1, 0.85, 0.9); delt.renderOrder = 10; stump.add(delt);
  var chest = new T.Mesh(K.param(function (u, v, t) { var a = -1.2 + u * 2.0, y = 0.45 - v * 1.4; t.set(-0.62 - 0.9 * Math.cos(a) * (1 - 0.15 * v), y, 0.9 * Math.sin(a) * 0.8); }, 32, 16), AK.glass('#eccfc6', 0.1, 2.4));
  
  var skinOut = K.smoothProfile([[0.0001, -2.34], [0.24, -2.29], [0.42, -2.1], [0.47, -1.6], [0.5, -0.9], [0.54, -0.3], [0.5, 0.05]], 50);
  var skinIn = skinOut.map(function (p, i) { return [Math.max(0.0001, p[0] - 0.03), p[1] + (i === 0 ? 0.03 : 0)]; });
  var skin = K.latheCut(skinOut, { inner: skinIn, phi0: PH0, phiLen: PHL, mat: AK.glass('#eccfc6', 0.2, 2.2), innerMat: AK.glass('#eccfc6', 0.07, 0.4), cutMat: K.mat('tissueCut', { color: '#f1d3cb' }), seg: 64 });
  skin.children.forEach(function (m) { if (!m.userData.cut) m.renderOrder = 10; });
  stump.add(skin);
  var muscles = [];
  [-70, 70, -150, 150].forEach(function (off, i) {
    var a = PHC + off * RAD, m = K.muscle(1.75, 0.15, { tendon: 0.03, mat: K.mat('muscle', { fibreRepeat: [5, 1], color: '#dcaab2' }) });
    m.position.copy(rp(a, 0.31, -1.12)); stump.add(m); muscles.push(m);
  });
  var nerveC = K.curveOf([rp(PHC - 0.5, 0.36, 0.0), rp(PHC - 0.4, 0.3, -0.6), rp(PHC - 0.33, 0.29, -1.4), rp(PHC - 0.3, 0.28, -1.95)]);
  var nerve = new T.Mesh(K.tube(nerveC, function (u) { return u > 0.96 ? 0.044 : 0.038; }, { seg: 60, radial: 12 }), K.mat('nerve', { fibreRepeat: [1, 8] })); stump.add(nerve);
  K.ink(stump, { hull: 1.4, edges: false, opacity: 0.8 });

  /* ---------- bone halved lengthwise, marrow above the implant ---------- */
  var boneG = new T.Group(); root.add(boneG);
  var BH0 = PHC + 70 * RAD, BHL = Math.PI * 2 - 140 * RAD;
  var bOut = [[0.13, -2.25], [0.17, -2.15], [0.17, -1.0], [0.19, -0.35], [0.24, -0.16]], bIn = [[0.085, -2.25], [0.09, -2.15], [0.09, -1.0], [0.1, -0.35], [0.0001, -0.16]];
  boneG.add(K.latheCut(bOut, { inner: bIn, phi0: BH0, phiLen: BHL, mat: K.mat('bone'), innerMat: K.mat('bone', { color: '#e9dcc0' }), cutMat: K.mat('tissueCut', { color: '#f2ead8' }), seg: 48 }));
  var head = new T.Mesh(new T.SphereGeometry(0.24, 32, 20), K.mat('bone')); head.position.set(-0.05, -0.03, 0); boneG.add(head);
  boneG.add(K.latheCut([[0.088, -1.43], [0.09, -1.0], [0.1, -0.36]], { phi0: BH0, phiLen: BHL, mat: K.mat('tissueCut', { color: '#ecd9a6' }), cutMat: K.mat('tissueCut', { color: '#ecd9a6' }), seg: 36 }));
  K.ink(boneG, { hull: 1.4, edges: false });

  /* ---------- implant: threaded fixture in the canal, abutment through the skin ---------- */
  var imp = new T.Group(); root.add(imp);
  var fix = new T.Mesh(K.lathe([[0.0001, -2.24], [0.078, -2.24], [0.08, -1.5], [0.06, -1.44], [0.0001, -1.43]], 36), K.mat('titanium')); imp.add(fix);
  var thr = new T.Mesh(K.tube(K.helix(0.08, 0.036, 20), 0.009, { seg: 600, radial: 6 }), K.mat('titanium')); thr.position.y = -2.22; imp.add(thr);
  var abut = new T.Mesh(K.lathe([[0.0001, -2.66], [0.05, -2.66], [0.055, -2.6], [0.055, -2.3], [0.085, -2.29], [0.085, -2.25], [0.0001, -2.25]], 36), K.mat('titanium', { color: '#c9ccd2' })); imp.add(abut);
  var stoma = new T.Mesh(new T.TorusGeometry(0.07, 0.018, 10, 32), K.mat('tissueCut', { color: '#d99a98' })); stoma.rotation.x = Math.PI / 2; stoma.position.y = -2.33; imp.add(stoma);
  K.ink(imp, { hull: 1.5, edges: 40 });
  anchors.implant = K.anchor(fix, 0, -1.8, 0.08, 'implant');
  anchors.opening = K.anchor(stoma, 0.07, 0, 0, 'opening');

  /* ---------- electrodes on two muscles, cuff on the nerve, leads into the implant ---------- */
  var dev = new T.Group(); root.add(dev);
  var elecW = [];
  [0, 1].forEach(function (i) {
    var m = muscles[i], p = m.position.clone().add(V(0, 0.1 - i * 0.3, 0)).addScaledVector(dirC, 0.15);
    var e = new T.Group(); e.position.copy(p); e.quaternion.copy(K.quatTo(dirC)); dev.add(e);
    e.add(new T.Mesh(K.lathe([[0.0001, 0], [0.11, 0], [0.114, 0.014], [0.104, 0.03], [0.0001, 0.03]], 32), K.accent(C.muscle)));
    var c = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.012, 24), K.mat('platinum')); c.position.y = 0.034; e.add(c);
    elecW.push(p.clone().addScaledVector(dirC, 0.035));
  });
  var cuffY = -0.8, cuffP = nerveC.getPoint(0.42), cuffT = nerveC.getTangent(0.42);
  var cuff = new T.Group(); cuff.position.copy(cuffP); cuff.quaternion.copy(K.quatTo(cuffT)); dev.add(cuff);
  cuff.add(new T.Mesh(K.lathe([[0.07, -0.13], [0.085, -0.125], [0.085, 0.125], [0.07, 0.13]], 32, 0.4, Math.PI * 2 - 0.4), K.accent(C.muscle, { side: T.DoubleSide })));
  [-0.07, 0, 0.07].forEach(function (y) { var r = new T.Mesh(new T.TorusGeometry(0.086, 0.007, 6, 32), K.mat('platinum')); r.rotation.x = Math.PI / 2; r.position.y = y; cuff.add(r); });
  var port = V(0, -1.45, 0).addScaledVector(dirC, 0.05);
  var leads = new T.Group(); dev.add(leads);
  var lc = [K.cableCurve(elecW[0], port, 0.05, [elecW[0].clone().addScaledVector(dirC, 0.12).add(V(0, -0.2, 0))]),
    K.cableCurve(elecW[1], port, 0.04, [elecW[1].clone().addScaledVector(dirC, 0.1).add(V(0, -0.12, 0))]),
    K.cableCurve(cuffP.clone().addScaledVector(dirC, 0.06), port, 0.05, [cuffP.clone().addScaledVector(dirC, 0.16).add(V(0, -0.25, 0))])];
  lc.forEach(function (c) { leads.add(new T.Mesh(K.tube(c, 0.011, { seg: 60, radial: 8 }), K.mat('rubber', { color: '#2e3a52' }))); });
  K.ink(dev, { hull: 1.3, edges: 40 });
  anchors.electrodes = K.anchor(dev, elecW[1].x, elecW[1].y, elecW[1].z, 'electrodes');
  anchors.cuff = K.anchor(cuff, 0.09, 0, 0, 'cuff');

  /* ---------- prosthesis with the coupling ---------- */
  var EY = -3.0;
  var pros = new T.Group(); pros.position.y = 0; root.add(pros);
  var coup = new T.Mesh(K.lathe([[0.0001, -2.8], [0.1, -2.8], [0.12, -2.77], [0.12, -2.66], [0.1, -2.62], [0.065, -2.62], [0.065, -2.6], [0.0001, -2.6]], 40), K.mat('steel')); pros.add(coup);
  var lever = new T.Mesh(K.roundBox(0.04, 0.12, 0.05, 0.012, 2), K.mat('polymer')); lever.position.copy(rp(PHC + 1.0, 0.13, -2.71)); pros.add(lever);
  var pr = AK.prosthesis(K, { bend: 1.05, len: 0.85, handTurn: -Math.PI / 2, hand: { curl: [0.3, 0.42, 0.35], color: '#f4f6fa' } });
  pr.group.position.y = EY; pr.group.rotation.y = PHC - 75 * RAD; pros.add(pr.group);   // forearm bends down-right on screen, slightly toward the viewer
  /* lighter hand and forearm: dark carbon / rubber parts swapped for pale greys (shortened forearm, 1.25 instead of 2.1) */
  pr.fore.traverse(function (o) {
    if (!o.isMesh || !o.material || !o.material.color) return;
    var c = o.material.color, l = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
    if (l < 0.3) o.material = K.mat('shell', { color: l < 0.12 ? '#aab3c3' : '#c3cad6', roughness: 0.55 });
  });
  var tubeC = new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 0.2, 32), K.mat('carbon')); tubeC.position.y = -2.85; pros.add(tubeC);
  K.ink(pros, { hull: 1.7, edges: 34 });
  anchors.click = K.anchor(coup, Math.sin(PHC + 0.6) * 0.12, -2.7, Math.cos(PHC + 0.6) * 0.12, 'click');

  /* ---------- pulses ---------- */
  root.updateMatrixWorld(true);
  var down = K.curveOf([port, V(0, -1.6, 0).addScaledVector(dirC, 0.1), V(0, -2.2, 0).addScaledVector(dirC, 0.1), V(0, -2.45, 0).addScaledVector(dirC, 0.07), V(0, -2.75, 0).addScaledVector(dirC, 0.13), V(0, -2.95, 0).addScaledVector(dirC, 0.17)]);
  var foreIn = pr.fore.localToWorld(V(0, -0.4, 0.34));
  var outP = AK.multi(K, [AK.pulses(K, AK.chain(K, [lc[0], down, foreIn], 30), { color: C.blue, count: 3, size: 0.026, speed: 0.7 }),
    AK.pulses(K, AK.chain(K, [lc[1], down, foreIn], 30), { color: C.blue, count: 3, size: 0.026, speed: 0.7 })]);
  var downB = K.curveOf(down.getSpacedPoints(30).map(function (p) { return p.clone().add(rp(PHC + 1.3, 0.04, 0)); }));
  var backP = AK.pulses(K, AK.chain(K, [lc[2], downB, foreIn.clone().add(V(0.05, 0, 0))], 30), { color: C.muscle, count: 3, size: 0.026, speed: 0.6, reverse: true });
  root.add(outP.group, backP.group);

  root.scale.set(1.2, 1, 1.2); pros.scale.set(1 / 1.2, 1, 1 / 1.2);   // stump cross-section drawn 1.2x thicker for legibility, prosthesis kept true
  root.rotation.y = -PHC; top.rotation.z = Math.PI / 2;   // cut face toward the camera, stump horizontal (shoulder left, implant right)
  function ez(t) { t = Math.min(1, Math.max(0, t)); var s = 1.6; t = t - 1; return t * t * ((s + 1) * t + s) + 1; }
  return {
    group: top, anchors: anchors, parts: { prosthesis: pros, devices: dev }, pulses: { out: outP, back: backP },
    view: { az: 10, el: 8, zoom: 1.0, target: [0, 0, 0] },
    assemble: function (p) { var a = ez((p - 0.15) / 0.7); pros.position.y = -0.55 * (1 - Math.min(1, Math.max(0, a))); if (p < 0.15) pros.position.y = -0.55; pros.userData.fade = Math.min(1, p * 3); }
  };
});
