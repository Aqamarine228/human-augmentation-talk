/* Model "muscle-pair-leg" (slide 9, Song 2024). One idea: a muscle pair joined again in the stump — when one contracts
 * the other is stretched (see-saw) — read by skin electrodes that drive a bionic ankle.
 * Contents: glass thigh, knee and below-knee stump; tibia and fibula; two muscles whose lower tendons are joined by a
 * link running through a small tunnel on the tibia; two electrodes on the skin with leads; clear socket, pylon,
 * powered ankle unit and carbon foot. Units: 1 = 1 cm. Leg axis +y, foot points +z.
 * Anchors: pair, link, electrodes, ankle. Pulses: emg (electrodes -> ankle). update: see-saw of the pair, ankle follows. */
DECK.model('muscle-pair-leg', function (K) {
  var T = K.T, V = K.V, C = K.C, AK = DECK.AK;
  var root = new T.Group(), anchors = {};

  /* ---------- glass leg: thigh, knee, stump ---------- */
  var leg = new T.Group(); root.add(leg);
  var skinProf = K.smoothProfile([[0.0001, -16.6], [2.6, -16.1], [4.0, -14.2], [4.6, -9], [5.2, -3], [5.6, 0], [5.9, 2.5], [6.1, 4.5]], 60);
  var PHC = Math.PI / 2, HALF = 58 * Math.PI / 180, PH0 = PHC + HALF, PHL = Math.PI * 2 - 2 * HALF;
  var skinIn = skinProf.map(function (p, i) { return [Math.max(0.0001, p[0] - 0.3), p[1] + (i === 0 ? 0.3 : 0)]; });
  var skin = K.latheCut(skinProf, { inner: skinIn, phi0: PH0, phiLen: PHL, mat: AK.glass('#eccfc6', 0.2, 2.4), innerMat: AK.glass('#eccfc6', 0.06, 0.4), cutMat: K.mat('tissueCut', { color: '#efc4ba' }), seg: 72 });
  skin.children.forEach(function (m) { if (!m.userData.cut) m.renderOrder = 10; }); leg.add(skin);
  var top = new T.Mesh(new T.CircleGeometry(6.1, 64, PH0 - Math.PI / 2, PHL), K.mat('tissueCut', { color: '#efc9c0', side: T.DoubleSide })); top.rotation.x = -Math.PI / 2; top.position.y = 4.5; leg.add(top);
  var femur = new T.Mesh(K.lathe([[2.2, -0.8], [2.6, 0.2], [1.6, 2.4], [1.3, 4.5]], 32), K.mat('bone')); femur.position.set(-0.4, 0, -0.6); leg.add(femur);
  var ftop = new T.Mesh(new T.CircleGeometry(1.3, 32), K.mat('bone', { side: T.DoubleSide })); ftop.rotation.x = -Math.PI / 2; ftop.position.set(-0.4, 4.51, -0.6); leg.add(ftop);
  var tib = new T.Mesh(K.lathe([[0.0001, -13.6], [1.2, -13.5], [1.35, -10], [1.5, -4], [2.4, -1.6], [2.5, -1.2], [0.0001, -1.1]], 32), K.mat('bone')); tib.position.set(-1.4, 0, -0.8); leg.add(tib);
  var fib = new T.Mesh(K.lathe([[0.0001, -11.5], [0.5, -11.4], [0.55, -4], [0.8, -2.2], [0.0001, -1.9]], 24), K.mat('bone')); fib.position.set(2.4, 0, -1.6); leg.add(fib);
  K.ink(leg, { hull: 1.4, edges: false, opacity: 0.8 });

  /* ---------- the muscle pair and its link ---------- */
  var pairG = new T.Group(); root.add(pairG);
  var TOPY = -2.4, L0 = 7.8, TY = -14.0, xs = [-1.25, 1.55], ZM = 1.9;
  var holders = [], tendons = [];
  xs.forEach(function (x, i) {
    var h = new T.Group(); h.position.set(ZM, TOPY, x); pairG.add(h);
    var m = K.muscle(L0, 1.45, { tendon: 0.25, mat: K.mat('muscle', { color: i ? '#dcaab2' : '#cf8794', fibreRepeat: [5, 1] }) }); m.position.y = -L0 / 2; h.add(m); holders.push(h);
    var td = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 1, 12), K.mat('nerve', { color: '#efe6d2' })); td.position.set(ZM, 0, x); pairG.add(td); tendons.push(td);
  });
  var loop = new T.Mesh(new T.TorusGeometry((xs[1] - xs[0]) / 2, 0.22, 10, 32, Math.PI), K.mat('nerve', { color: '#efe6d2' })); loop.rotation.set(0, Math.PI / 2, Math.PI); loop.position.set(ZM, TY, (xs[0] + xs[1]) / 2); pairG.add(loop);
  var tunnel = new T.Mesh(K.roundBox(1.6, 1.2, 2.0, 0.35, 3), K.mat('tissueCut', { color: '#e8d9c9' })); tunnel.position.set(ZM, TY - (xs[1] - xs[0]) / 2 + 0.05, (xs[0] + xs[1]) / 2); pairG.add(tunnel);
  var strap = new T.Mesh(K.tube(K.curveOf([[ZM - 0.5, TY - 1.3, 0.15], [0.4, TY - 1.0, -0.2], [-0.4, TY + 0.3, -0.8]]), 0.18, { seg: 20, radial: 8 }), K.mat('tissueCut', { color: '#e8d9c9' })); pairG.add(strap);
  K.ink(pairG, { hull: 1.4, edges: false });
  anchors.pair = K.anchor(holders[1], 1.2, -3.0, 0.3, 'pair');
  anchors.link = K.anchor(tunnel, 0.6, -0.3, 0, 'link');

  /* ---------- electrodes on the skin over the pair, leads to the ankle ---------- */
  var dev = new T.Group(); root.add(dev);
  var padPts = [];
  [152, 28].forEach(function (ad, i) {
    var y = -6.8, x = Math.sin(ad * Math.PI / 180) * 4.85, z = Math.cos(ad * Math.PI / 180) * 4.85, n = V(x, 0, z).normalize();
    var p = new T.Group(); p.position.set(x, y, z); p.quaternion.copy(K.quatTo(n)); dev.add(p);
    p.add(new T.Mesh(K.lathe([[0.0001, 0], [1.0, 0], [1.03, 0.08], [0.95, 0.2], [0.0001, 0.2]], 32), K.mat('shell', { color: '#f4f6fa' })));
    p.add(new T.Mesh(K.lathe([[0.0001, 0.2], [0.42, 0.2], [0.42, 0.34], [0.3, 0.44], [0.0001, 0.45]], 24), K.mat('steel')));
    padPts.push({ p: V(x, y, z).addScaledVector(n, 0.45), n: n });
  });
  /* socket, pylon, ankle, foot */
  var pros = new T.Group(); root.add(pros);
  var sIn = K.smoothProfile([[0.0001, -17.3], [2.8, -16.8], [4.3, -14.6], [4.95, -9], [5.4, -4], [5.75, -2.5]], 50);
  var sOut = sIn.map(function (p, i) { return [p[0] + 0.45, p[1] - (i === 0 ? 0.45 : 0)]; });
  var sock = K.latheCut(sOut, { inner: sIn, phi0: PH0, phiLen: PHL, cutMat: K.mat('shell', { color: '#c7d3e8' }), mat: AK.glass('#a9bddc', 0.1, 2.0), innerMat: AK.glass('#a9bddc', 0.04, 0.3), seg: 64 });
  sock.children.forEach(function (m) { if (!m.userData.cut) m.renderOrder = 12; }); pros.add(sock);
  var adapter = new T.Mesh(K.lathe([[0.0001, -19.6], [1.6, -19.6], [1.6, -18.9], [2.2, -18.4], [2.4, -17.8], [0.0001, -17.6]], 40), K.mat('titanium')); pros.add(adapter);
  var pylon = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 5, 36), K.mat('titanium')); pylon.position.y = -22.1; pros.add(pylon);
  var clamp = new T.Mesh(new T.CylinderGeometry(1.9, 1.9, 1.2, 36), K.mat('steel')); clamp.position.y = -24.4; pros.add(clamp);
  var unit = new T.Group(); unit.position.y = -27.5; pros.add(unit);
  var house = new T.Mesh(K.roundBox(5.2, 5.6, 7.0, 1.0, 4), K.mat('polymer')); house.position.set(0, 0, 0.6); unit.add(house);
  var motor = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 6.2, 32), K.mat('carbon')); motor.position.set(0, 0.6, -3.0); unit.add(motor);
  var cover = new T.Mesh(K.roundBox(4.0, 3.4, 0.3, 0.2, 2), K.mat('shell', { color: '#dde4ef' })); cover.position.set(0, 0.4, 4.15); unit.add(cover);
  var led = new T.Mesh(new T.SphereGeometry(0.22, 12, 8), K.accent(C.muscle, { emissiveIntensity: 0.9 })); led.position.set(1.2, 1.4, 4.35); unit.add(led);
  var foot = new T.Group(); foot.position.set(0, -30.6, 0); pros.add(foot);
  var axle = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 6.0, 28), K.mat('steel')); axle.rotation.z = Math.PI / 2; foot.add(axle);
  var fs = new T.Shape(); fs.moveTo(-6.5, -3.2); fs.quadraticCurveTo(-7.2, -1.4, -5.0, -0.6); fs.lineTo(0, 0.4); fs.quadraticCurveTo(6, -2.6, 16.5, -3.0); fs.quadraticCurveTo(17.6, -3.3, 16.6, -3.6); fs.lineTo(-5.8, -3.6); fs.quadraticCurveTo(-6.6, -3.5, -6.5, -3.2);
  var plate = new T.Mesh(K.extrude(fs, 6.2, 0.3), K.mat('carbon', { color: '#5a6274' })); plate.scale.set(1, 1, 0.9); plate.rotation.y = -Math.PI / 2; plate.position.y = -0.6; foot.add(plate);
  var sole = new T.Mesh(K.roundBox(6.0, 0.35, 22.5, 0.16, 3), K.mat('rubber', { color: '#4a5263' })); sole.position.set(0, -4.35, 5.0); foot.add(sole);
  K.ink(pros, { hull: 1.7, edges: 34 });
  var leads = new T.Group(); dev.add(leads);
  var lc = padPts.map(function (q, i) { var n = q.n, sz = i ? 1 : -1; return K.curveOf([q.p, q.p.clone().addScaledVector(n, 0.35).add(V(0, -1.2, 0)), V(n.x * 4.2, -13.4, n.z * 4.2), V(n.x * 2.6, -17.4, n.z * 2.4), V(1.75, -19.4, sz * 0.7), V(1.8, -22, sz * 0.5), V(2.0, -25.2, sz * 0.4 + 1.2)]); });
  lc.forEach(function (c) { leads.add(new T.Mesh(K.tube(c, 0.14, { seg: 100, radial: 8 }), K.mat('rubber', { color: '#2e3a52' }))); });
  K.ink(dev, { hull: 1.4, edges: false });
  anchors.electrodes = K.anchor(dev, padPts[1].p.x, padPts[1].p.y, padPts[1].p.z, 'electrodes');
  anchors.ankle = K.anchor(unit, 2.6, 0, 1.0, 'ankle');

  var emg = AK.multi(K, lc.map(function (c) { return AK.pulses(K, c, { color: C.blue, count: 3, size: 0.3, speed: 9 }); }));
  root.add(emg.group);

  function pose(t) {
    var s = 2.0 * Math.cos(t * 0.9), L = [L0 - s, L0 + s];
    holders.forEach(function (h, i) {
      h.scale.set(Math.sqrt(L0 / L[i]), L[i] / L0, Math.sqrt(L0 / L[i]));
      var yb = TOPY - L[i], len = yb - TY; tendons[i].scale.y = Math.max(0.01, len); tendons[i].position.y = TY + len / 2;
    });
    foot.rotation.x = 0.1 * Math.cos(t * 0.9);
  }
  pose(0);
  return {
    group: root, anchors: anchors, parts: { devices: dev, prosthesis: pros }, pulses: { emg: emg },
    view: { az: 90, el: 12, zoom: 1.0, target: [0, 0, 0] },
    update: function (t) { pose(t); }
  };
});
