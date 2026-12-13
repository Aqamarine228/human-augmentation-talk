/* Model "nerve-graft" (slide 8, Vu 2020). One idea: a cut nerve's weak signal is amplified by a small piece of muscle
 * wrapped around each nerve bundle — weak pulses in the nerve, strong pulses out of the graft.
 * Contents: the end of an arm stump (level left generic: the source says only "arm amputation"), glass skin opened
 * toward the viewer, cut face at the body side; bone and pale muscles; the nerve entering from the cut face, splitting
 * into three bundles, each ending in its own muscle graft with a fine-wire electrode; the wires leave through the skin
 * to a connector on a patch. Units: 1 = 1 cm (grafts drawn about 1.3x, wires thicker). Stump along +x, +y up.
 * Anchors: nerve, bundle, graft, wire. Pulses: nerve (small, weak), graft (large, strong). update: the graft twitches. */
DECK.model('nerve-graft', function (K) {
  var T = K.T, V = K.V, C = K.C, AK = DECK.AK;
  var root = new T.Group(), anchors = {}, RAD = Math.PI / 180;
  var X0 = -9;
  var fa = new T.Group(); fa.position.set(X0, 0, 0); fa.rotation.z = -Math.PI / 2; root.add(fa);    // lathe frame: y -> world +x
  function lp(a, r, y) { return V(Math.sin(a * RAD) * r, y, Math.cos(a * RAD) * r); }
  function W(p) { root.updateMatrixWorld(true); return fa.localToWorld(p.clone()); }
  var WC = -32, WH = 56, PH0 = (WC + WH) * RAD, PHL = Math.PI * 2 - 2 * WH * RAD;

  /* ---------- stump: glass skin opened toward the viewer, cut face, bone, muscles ---------- */
  var arm = new T.Group(); fa.add(arm);
  var out = K.smoothProfile([[4.3, 0], [4.25, 4], [4.0, 9], [3.6, 13], [2.6, 15.4], [0.0001, 16.2]], 60);
  var inn = out.map(function (p) { return [Math.max(0.0001, p[0] - 0.25), p[1]]; });
  var skin = K.latheCut(out, { inner: inn, phi0: PH0, phiLen: PHL, mat: AK.glass('#eccfc6', 0.2, 2.4), innerMat: AK.glass('#eccfc6', 0.06, 0.4), cutMat: K.mat('tissueCut', { color: '#efc4ba' }), seg: 80 });
  skin.children.forEach(function (m) { if (!m.userData.cut) m.renderOrder = 10; }); arm.add(skin);
  var face = new T.Mesh(new T.RingGeometry(4.05, 4.3, 64, 1, PH0 - Math.PI / 2, PHL), K.mat('tissueCut', { color: '#efc4ba', side: T.DoubleSide })); face.rotation.x = -Math.PI / 2; arm.add(face);
  var faceIn = new T.Mesh(new T.CircleGeometry(4.05, 64), AK.glass('#f0d6ce', 0.08, 0.3)); faceIn.material.side = T.DoubleSide; faceIn.rotation.x = -Math.PI / 2; faceIn.renderOrder = 11; faceIn.userData.noInk = true; arm.add(faceIn);
  var bone = new T.Mesh(K.lathe([[0.0001, 0], [1.0, 0], [0.95, 6], [0.9, 11.5], [0.6, 12.2], [0.0001, 12.4]], 32), K.mat('bone')); bone.position.copy(lp(170, 1.3, 0)); arm.add(bone);
  [[110, 2.4, 1.3], [230, 2.3, 1.3]].forEach(function (m) {
    var mu = K.muscle(12, m[2], { tendon: 0.3, mat: K.mat('muscle', { color: '#dcaab2', fibreRepeat: [5, 1] }) }); mu.position.copy(lp(m[0], m[1], 6.5)); arm.add(mu);
  });
  K.ink(fa, { hull: 1.5, edges: false, opacity: 0.85 });

  /* ---------- nerve, bundles, grafts, wires ---------- */
  var dev = new T.Group(); root.add(dev);
  var split = W(lp(WC, 1.7, 6.2));
  var nerveC = K.curveOf([W(lp(WC + 6, 1.6, -0.05)), W(lp(WC + 3, 1.7, 2.5)), split]);
  dev.add(new T.Mesh(K.tube(nerveC, 0.45, { seg: 60, radial: 14 }), K.mat('nerve', { fibreRepeat: [1, 8] })));
  var gp = [[WC - 38, 2.0, 11.0], [WC, 1.6, 12.0], [WC + 38, 2.0, 10.8]];
  var grafts = [], bundles = [], wires = [];
  gp.forEach(function (g, i) {
    var c = W(lp(g[0], g[1], g[2])), entry = W(lp(g[0], g[1], g[2] - 1.5));
    var bc = K.curveOf([split, W(lp((WC + g[0]) / 2, 1.8, 7.8)), entry, c]); bundles.push(bc);
    dev.add(new T.Mesh(K.tube(bc, function (u) { return 0.27 - 0.05 * u; }, { seg: 50, radial: 10 }), K.mat('nerve', { fibreRepeat: [1, 6] })));
    var gr = K.muscle(4.4, 0.9, { tendon: 0.16, mat: K.mat('muscle', { color: i === 1 ? '#c9707f' : '#d7a0a9', fibreRepeat: [4, 1] }) });
    var holder = new T.Group(); holder.position.copy(c); holder.quaternion.copy(K.quatTo(V(1, 0, 0))); holder.add(gr); dev.add(holder); grafts.push(holder);
    var exitP = W(lp(-100, 3.95, 9.2 + i * 1.4)), patchIn = W(lp(-112, 4.5, 5.8 + i * 0.6));
    var wc = K.curveOf([c.clone().add(V(0.4, 0.2, 0.1)), W(lp(g[0] - 25, g[1] + 1.2, g[2] - 0.6)), W(lp(-86, 3.3, 10.0 + i * 1.2)), exitP, W(lp(-106, 4.6, 7.6 + i * 0.8)), patchIn]);
    wires.push(wc);
    dev.add(new T.Mesh(K.tube(wc, 0.09, { seg: 80, radial: 6 }), K.mat('steel', { color: '#8e97a8' })));
  });
  var pn = W(lp(-112, 1, 6.4)).sub(W(lp(-112, 0, 6.4)));
  var patch = new T.Group(); patch.position.copy(W(lp(-112, 4.3, 6.4))); patch.quaternion.copy(K.quatTo(pn)); dev.add(patch);
  patch.add(new T.Mesh(K.roundBox(3.0, 0.14, 3.6, 0.06, 3), K.mat('shell', { color: '#f2f3f6' })));
  var plug = new T.Mesh(K.roundBox(1.5, 0.8, 1.8, 0.22, 3), K.mat('polymer')); plug.position.y = 0.47; patch.add(plug);
  K.ink(dev, { hull: 1.5, edges: false });
  /* 'nerve': the cut nerve's end, where a bundle enters its graft; 'bundle': the nerve trunk (a bundle of fibres) before it splits */
  var np = bundles[0].getPoint(0.8); anchors.nerve = K.anchor(dev, np.x, np.y, np.z, 'nerve');
  var bp = nerveC.getPoint(0.4); anchors.bundle = K.anchor(dev, bp.x, bp.y, bp.z, 'bundle');
  anchors.graft = K.anchor(grafts[1], 0, 0.9, 0.6, 'graft');
  var wp = wires[0].getPoint(0.66); anchors.wire = K.anchor(dev, wp.x, wp.y, wp.z, 'wire');

  /* ---------- pulses: weak in the nerve, strong out of the active graft ---------- */
  var nerveP = AK.pulses(K, AK.chain(K, [nerveC, bundles[1]], 40), { color: C.blue, count: 5, size: 0.17, speed: 3.5 });
  nerveP.group.traverse(function (m) { if (m.isSprite) m.material.opacity = 0.25; });
  var graftP = AK.pulses(K, wires[1], { color: C.blue, count: 3, size: 0.2, speed: 6 });   // (stronger than the nerve's, but small enough not to read as parts)
  root.add(nerveP.group, graftP.group);

  return {
    group: root, anchors: anchors, parts: { devices: dev }, pulses: { nerve: nerveP, graft: graftP },
    view: { az: 16, el: 26, zoom: 1.0, target: [0, 0, 0] },
    update: function (t) { var k = 1 + 0.1 * Math.max(0, Math.sin(t * 3.2)); grafts[1].children[0].scale.set(k, 1 / Math.sqrt(k), k); }
  };
});
