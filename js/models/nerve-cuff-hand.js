/* Model "nerve-cuff-hand" (slide 10, Tan 2014). One idea: the missing half — touch sent back. Force sensors in the
 * prosthetic fingertips -> stimulator -> lead through the skin -> cuff with 8 contacts around a nerve; one contact
 * reaches one bundle of fibres. Pulses run from the hand back toward the body (accent).
 * Contents: glass upper arm cut open over the nerve (bone, muscles, nerve with visible bundles), elbow, forearm stump
 * in a socket, prosthetic forearm, wrist, hand holding a cherry by the fruit with its stem up; force-sensor pads on
 * thumb, index and middle tips; stimulator on the socket; leads. Units: 1 = 10 cm; nerve and cuff drawn about 3x.
 * Anchors: sensors, cherry, stim, lead, cuff. Pulses: touch (accent, hand -> cuff -> bundle). */
DECK.model('nerve-cuff-hand', function (K) {
  var T = K.T, V = K.V, C = K.C, AK = DECK.AK;
  var root = new T.Group(), anchors = {}, RAD = Math.PI / 180;
  var U = V(-0.22, 0.975, 0).normalize(), UL = 2.8;

  /* ---------- upper arm (cut open toward the viewer) and elbow ---------- */
  var ua = new T.Group(); ua.quaternion.copy(K.quatTo(U)); root.add(ua);
  var HALF = 62 * RAD, PH0 = HALF, PHL = Math.PI * 2 - 2 * HALF;
  var uOut = K.smoothProfile([[0.4, 0], [0.43, 0.6], [0.47, 1.6], [0.5, UL]], 30), uIn = uOut.map(function (p) { return [p[0] - 0.025, p[1]]; });
  var uskin = K.latheCut(uOut, { inner: uIn, phi0: PH0, phiLen: PHL, mat: AK.glass('#eccfc6', 0.2, 2.2), innerMat: AK.glass('#eccfc6', 0.06, 0.4), cutMat: K.mat('tissueCut', { color: '#f1d3cb' }), seg: 64 });
  uskin.children.forEach(function (m) { if (!m.userData.cut) m.renderOrder = 10; }); ua.add(uskin);
  var topCut = new T.Mesh(new T.RingGeometry(0.0, 0.5, 64, 1, PH0 - Math.PI / 2, PHL), K.mat('tissueCut', { color: '#efc9c0', side: T.DoubleSide })); topCut.rotation.x = -Math.PI / 2; topCut.position.y = UL; ua.add(topCut);
  var hum = new T.Mesh(new T.CylinderGeometry(0.11, 0.12, UL - 0.1, 28), K.mat('bone')); hum.position.set(0, UL / 2 + 0.05, -0.05); ua.add(hum);
  [150, 215].forEach(function (a) { var m = K.muscle(UL - 0.3, 0.17, { tendon: 0.04, mat: K.mat('muscle', { color: '#dcaab2', fibreRepeat: [5, 1] }) }); m.position.set(Math.sin(a * RAD) * 0.25, UL / 2, Math.cos(a * RAD) * 0.25); ua.add(m); });
  var elbow = new T.Mesh(new T.SphereGeometry(0.41, 40, 24), AK.glass('#eccfc6', 0.14, 2.0)); elbow.renderOrder = 10; root.add(elbow);
  K.ink(ua, { hull: 1.4, edges: false, opacity: 0.8 }); K.ink(elbow, { hull: 1.3, edges: false, opacity: 0.7 });

  /* nerve with six bundles along the front of the upper arm (local frame of ua) */
  var nerveG = new T.Group(); ua.add(nerveG);
  var NZ = 0.27, NR = 0.1, nc = K.curveOf([[0.03, 0.15, NZ - 0.05], [0.0, 1.0, NZ], [0.0, 1.9, NZ], [-0.02, UL, NZ - 0.04]]);
  var sheath = new T.Mesh(K.tube(nc, NR, { seg: 80, radial: 20 }), AK.glass('#f4e7c4', 0.32, 1.4)); sheath.renderOrder = 11; nerveG.add(sheath);
  var fasc = [], lit;
  for (var k = 0; k < 6; k++) {
    var a = k / 6 * Math.PI * 2 + 0.5, pts = [];
    for (var i = 0; i <= 30; i++) { var t = i / 30, p = nc.getPointAt(t); pts.push(p.add(V(Math.cos(a + t * 0.8) * NR * 0.5, 0, Math.sin(a + t * 0.8) * NR * 0.5))); }
    var fcv = K.curveOf(pts); fasc.push(fcv);
    var fm = new T.Mesh(K.tube(fcv, NR * 0.3, { seg: 60, radial: 10 }), k === 1 ? K.accent(C.muscle, { emissiveIntensity: 0.3 }) : K.mat('nerve', { fibreRepeat: [1, 8] }));
    nerveG.add(fm); if (k === 1) lit = fcv;
  }
  /* flat cuff with 8 contacts, opened toward the viewer */
  var CY = 1.35, cuff = new T.Group(); cuff.position.set(0, CY, NZ); ua.add(cuff);
  var cuffGeo = new T.CylinderGeometry(NR * 1.35, NR * 1.35, 0.26, 40, 1, true, 0.9, Math.PI * 2 - 1.8); var cuffM = new T.Mesh(cuffGeo, K.accent(C.muscle, { side: T.DoubleSide, emissiveIntensity: 0.2 })); cuffM.scale.x = 1.25; cuff.add(cuffM);
  [-1, 1].forEach(function (e) { var lip = new T.Mesh(new T.TorusGeometry(NR * 1.35, 0.008, 6, 40, Math.PI * 2 - 1.8), K.accent(C.muscle)); lip.rotation.set(Math.PI / 2, 0, 0.9 + Math.PI / 2); lip.scale.x = 1.25; lip.position.y = e * 0.13; });
  for (var c8 = 0; c8 < 8; c8++) {
    var row = c8 % 4, side = c8 < 4 ? -1 : 1, ang = Math.PI + side * 0.55;
    var dot = new T.Mesh(new T.CylinderGeometry(0.021, 0.021, 0.008, 16), c8 === 1 ? K.accent(C.muscle, { emissiveIntensity: 0.9 }) : K.mat('platinum'));
    dot.position.set(Math.sin(ang) * NR * 1.3 * 1.25, -0.09 + row * 0.06, Math.cos(ang) * NR * 1.3); dot.quaternion.copy(K.quatTo(V(Math.sin(ang), 0, Math.cos(ang)))); cuff.add(dot);
  }
  K.ink(nerveG, { hull: 1.2, edges: false, opacity: 0.8 }); K.ink(cuff, { hull: 1.3, edges: false });
  anchors.cuff = K.anchor(cuff, 0, 0.13, 0.08, 'cuff');

  /* ---------- forearm stump in the socket, prosthetic forearm, wrist ---------- */
  var fa = new T.Group(); fa.rotation.z = -0.611; root.add(fa);      // local y -> world +x
  var stump = new T.Mesh(K.lathe([[0.37, 0], [0.36, 0.9], [0.3, 1.45], [0.0001, 1.62]], 40), AK.glass('#eccfc6', 0.2, 2.2)); stump.renderOrder = 10; fa.add(stump);
  var sock = new T.Mesh(K.lathe(K.smoothProfile([[0.24, 2.45], [0.26, 2.2], [0.34, 1.3], [0.41, 0.5], [0.43, 0.32], [0.45, 0.3]], 50).reverse(), 56), K.mat('shell')); fa.add(sock);
  var rim = new T.Mesh(new T.TorusGeometry(0.44, 0.022, 10, 56), K.mat('carbon')); rim.rotation.x = Math.PI / 2; rim.position.y = 0.3; fa.add(rim);
  var wr = new T.Mesh(K.lathe([[0.23, 2.44], [0.25, 2.46], [0.25, 2.56], [0.23, 2.58]], 48), K.mat('steel')); fa.add(wr);
  var stim = new T.Group(); stim.position.set(0, 0.85, 0.0); fa.add(stim);
  var sb = new T.Mesh(K.roundBox(0.24, 0.42, 0.16, 0.04, 4), K.mat('polymer')); sb.position.set(-0.41, 0, 0.06); stim.add(sb);
  var sl = new T.Mesh(new T.SphereGeometry(0.018, 12, 8), K.accent(C.muscle, { emissiveIntensity: 0.9 })); sl.position.set(-0.53, 0.1, 0.1); stim.add(sl);
  K.ink(fa, { hull: 1.6, edges: 34 });
  anchors.stim = K.anchor(stim, -0.53, -0.05, 0.08, 'stim');

  /* ---------- hand holding the cherry ---------- */
  var h = AK.hand(K, { curls: [[0.6, 0.7, 0.4], [0.66, 0.76, 0.45], [1.0, 1.1, 0.7], [1.1, 1.15, 0.7]], thumb: [-0.46, 0, -0.05], thumbCurl: [0.1, 0.15, 0.1] });
  root.updateMatrixWorld(true);
  h.group.position.copy(fa.localToWorld(V(0, 2.62, 0)));
  h.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(-0.819, 0.574, 0), V(-0.574, -0.819, 0), V(0, 0, 1)));
  root.add(h.group); root.updateMatrixWorld(true); AK.pinch(h, 0.25);
  var padM = K.accent(C.muscle, { emissiveIntensity: 0.3 });
  ['thumb', 'index', 'middle'].forEach(function (n) { var pd = new T.Mesh(K.roundBox(0.12, 0.13, 0.025, 0.01, 2), padM); pd.position.copy(h.tips[n].position).add(V(0, 0, 0.012)); h.tips[n].parent.add(pd); });
  K.ink(h.group, { hull: 1.6, edges: 34 });
  root.updateMatrixWorld(true);
  var ti = h.tips.index.getWorldPosition(V()), tt = h.tips.thumb.getWorldPosition(V()), tm = h.tips.middle.getWorldPosition(V());
  var cc = ti.clone().add(tm).multiplyScalar(0.5).add(tt).multiplyScalar(0.5), cr = Math.min(0.13, Math.max(0.09, tt.distanceTo(ti) / 2 - 0.01));
  if (/debug=1/.test(location.search)) console.info('cherry gap', tt.distanceTo(ti).toFixed(3));
  var cherry = new T.Group(); cherry.position.copy(cc); root.add(cherry);
  var fruit = new T.Mesh(K.lathe(K.smoothProfile([[0.0001, -cr * 0.95], [cr * 0.7, -cr * 0.8], [cr, -cr * 0.05], [cr * 0.9, cr * 0.7], [cr * 0.35, cr * 0.92], [0.0001, cr * 0.8]], 40), 40), K.mat('shell', { color: '#8e1c2c', roughness: 0.25, physical: { clearcoat: 1, clearcoatRoughness: 0.1 } }));
  cherry.add(fruit);
  var stemC = K.curveOf([[0, cr * 0.8, 0], [0.03, cr + 0.15, 0.01], [0.1, cr + 0.33, 0.03], [0.18, cr + 0.42, 0.04]]);
  cherry.add(new T.Mesh(K.tube(stemC, 0.008, { seg: 30, radial: 6 }), K.mat('rubber', { color: '#6d6a3a' })));
  K.ink(cherry, { hull: 1.4, edges: false });
  /* cherry tag on the stem, force sensors on the index pad: the two leaders stay well apart */
  var stP = stemC.getPoint(0.6); anchors.cherry = K.anchor(cherry, stP.x, stP.y, stP.z, 'cherry');
  anchors.sensors = K.anchor(h.tips.index, 0, 0, 0.03, 'sensors');

  /* ---------- wires: fingertip sensor -> stimulator -> through the skin -> cuff ---------- */
  var dev = new T.Group(); root.add(dev);
  var idxBase = h.fingers[0].getWorldPosition(V()), wristTop = fa.localToWorld(V(-0.25, 2.5, 0.05)), stimW = stim.localToWorld(V(-0.4, 0.2, 0.06));
  var w1 = K.curveOf([ti.clone().add(V(0, 0.02, 0.03)), idxBase.clone().add(V(0, 0.09, 0.05)), wristTop, fa.localToWorld(V(-0.31, 1.8, 0.1)), fa.localToWorld(V(-0.4, 1.1, 0.1)), stimW.clone().add(V(0.12, 0.05, 0))]);
  var cuffW = cuff.localToWorld(V(0, 0, NR * 1.6)), entry = ua.localToWorld(V(Math.sin(70 * RAD) * 0.46, 0.75, Math.cos(70 * RAD) * 0.46));
  var w2 = K.curveOf([stimW, stimW.clone().add(V(-0.05, 0.3, 0.12)), entry.clone().add(V(0.25, 0.05, 0.25)), entry, cuffW.clone().add(V(0.12, -0.05, 0.05)), cuffW]);
  [w1, w2].forEach(function (c) { dev.add(new T.Mesh(K.tube(c, 0.012, { seg: 90, radial: 8 }), K.mat('rubber', { color: '#2e3a52' }))); });
  var port = new T.Mesh(new T.TorusGeometry(0.026, 0.008, 8, 24), K.mat('tissueCut', { color: '#d99a98' })); port.position.copy(entry); port.quaternion.copy(K.quatTo(entry.clone().sub(ua.localToWorld(V(0, 0.75, 0))), V(0, 0, 1))); dev.add(port);
  K.ink(dev, { hull: 1.2, edges: false });
  anchors.lead = K.anchor(dev, entry.x, entry.y, entry.z, 'lead');

  var litW = K.curveOf(lit.getSpacedPoints(30).slice(Math.round(30 * (CY - 0.15) / UL)).map(function (p) { return ua.localToWorld(p.clone()); }));
  var touch = AK.pulses(K, AK.chain(K, [w1, w2, litW], 40), { color: C.muscle, count: 6, size: 0.022, speed: 1.6 });
  root.add(touch.group);
  return {
    group: root, anchors: anchors, parts: { devices: dev }, pulses: { touch: touch },
    view: { az: 18, el: 14, zoom: 1.2, target: [0, 0, 0] }
  };
});
