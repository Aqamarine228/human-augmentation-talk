/* Model "handwriting" (slide 21, Willett 2021). Idea: imagined handwriting becomes text: the hand hardly moves, the
 * pen trace is read from two arrays in the brain's hand area and the letters appear on a screen.
 * Left: a pale glass head and shoulders in profile with two needle arrays on the hand area of the movement strip.
 * Front: a desk with a sheet of paper, a pale glass hand holding a pen that rests on the paper without writing.
 * Above: a glowing dark-blue 3D pen trace ("hello" in joined letters) leaving the arrays and running into a screen,
 * where the word appears as typed text.
 * Units: 1 = 1 cm (arrays about 3x real size). Anchors: arrays, hand, trace, screen. Pulses: trace (toward the machine).
 * assemble(p): the trace grows from the head to the screen.
 */
DECK.model('handwriting', function (K) {
  var T = K.T, V = K.V, C = K.C, H = DECK.C3;
  var root = new T.Group(), anchors = {};
  var G = -23, DY = -6;      // ground (bust base) and desk top heights

  var head = new T.Group(); head.position.set(-24, 0, 0); root.add(head);
  var brain = H.brain(K); head.add(brain); K.ink(brain, { hull: 1.2, edges: false, opacity: 0.6 });
  var bust = new T.Mesh(H.bustGeo(K), K.skin()); bust.renderOrder = 10; head.add(bust);
  K.ink(bust, K.SKIN.ink);
  var arrays = new T.Group(); head.add(arrays); var arrP = [];
  [V(0.2, 0.78, 0.6), V(0.05, 0.72, 0.7)].forEach(function (dv) {
    var bp = H.brainPoint(K, dv, 0.15), m = H.arrayMarker(K, K.accent(C.brain, { emissiveIntensity: 0.4 }), 1.3);
    m.position.copy(bp.p); m.quaternion.copy(K.quatTo(bp.n)); arrays.add(m); arrP.push(bp.p.clone().addScaledVector(bp.n, 0.3));
  });
  K.ink(arrays, { hull: 1.2, edges: 40 });
  anchors.arrays = K.anchor(head, arrP[1].x, arrP[1].y, arrP[1].z, 'arrays');

  /* desk with paper and monitor */
  var desk = new T.Group(); root.add(desk);
  var DX0 = -12, DX1 = 40, DZ = 13;
  var top = new T.Mesh(K.roundBox(DX1 - DX0, 2.4, DZ * 2, 0.5, 4), K.mat('shell', { color: '#e9e2d6', roughness: 0.6 })); top.position.set((DX0 + DX1) / 2, DY - 1.2, 0); desk.add(top);
  [[DX0 + 2.5, -DZ + 2.5], [DX1 - 2.5, -DZ + 2.5], [DX0 + 2.5, DZ - 2.5], [DX1 - 2.5, DZ - 2.5]].forEach(function (q) { var leg = new T.Mesh(K.roundBox(2.6, DY - 2.4 - G, 2.6, 0.4, 3), K.mat('shell', { color: '#cfc6b8' })); leg.position.set(q[0], (DY - 2.4 + G) / 2, q[1]); desk.add(leg); });
  var paper = new T.Mesh(K.roundBox(21, 0.1, 15, 0.04, 2), K.mat('shell', { color: '#fbfbf8', roughness: 0.9 })); paper.position.set(4, DY + 0.05, 4); paper.rotation.y = 0.12; desk.add(paper);
  var mon = new T.Group(); mon.position.set(30, DY, -4); mon.rotation.y = -0.5; desk.add(mon);
  var foot = new T.Mesh(K.roundBox(12, 0.8, 8, 0.3, 3), K.mat('polymer')); foot.position.y = 0.4; mon.add(foot);
  var neck = new T.Mesh(K.roundBox(3, 12, 1.4, 0.5, 3), K.mat('polymer')); neck.position.set(0, 6.5, -1.5); mon.add(neck);
  var bez = new T.Mesh(K.roundBox(30, 19, 1.6, 0.6, 4), K.mat('polymer', { color: '#2a3346' })); bez.position.set(0, 16, 0); mon.add(bez);
  var scr = H.textPlane(K, 28, 17, 1120, 680, function (c, w, h) {
    c.fillStyle = '#f7f9fd'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#c9d2e2'; [0, 1, 2].forEach(function (i) { c.fillRect(70, 90 + i * 90, [820, 700, 760][i], 26); });
    c.fillStyle = C.blue; c.font = '600 150px "PT Sans", Arial, sans-serif'; c.textBaseline = 'alphabetic'; c.fillText('hello', 70, 520);
    var wd = c.measureText('hello').width; c.fillStyle = C.brain; c.fillRect(70 + wd + 16, 400, 10, 135);
  });
  scr.position.set(0, 16, 0.82); mon.add(scr);
  K.ink(desk, { hull: 1.5, edges: 30 });
  root.updateMatrixWorld(true);
  var scrIn = mon.localToWorld(V(-6, 16.5, 0.9));
  anchors.screen = K.anchor(mon, 9, 22, 1, 'screen');

  /* the hand holding a pen, resting on the paper */
  var hg = H.humanHand(K, { short: true, flex: { index: [0.55, 0.55, 0.3], middle: [0.85, 0.85, 0.5], ring: [1.25, 1.15, 0.8], little: [1.35, 1.15, 0.8] },
    thumb: [[0.55, 0.55, 0.6], [0.15, 0.75, 0.65], [-0.1, 0.75, 0.6]] });
  var handM = new T.Mesh(hg, K.skin()); handM.renderOrder = 10;
  var hgrp = new T.Group(); hgrp.add(handM); root.add(hgrp);
  var yW = V(1, -0.06, 0.08).normalize(), xW = V(0, 0.8, -0.6); xW.addScaledVector(yW, -xW.dot(yW)).normalize(); var zW = xW.clone().cross(yW);
  hgrp.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(xW, yW, zW)); hgrp.position.set(-4, 0, 6);
  hgrp.updateMatrixWorld(true);
  var bb = new T.Box3().setFromObject(handM, true); hgrp.position.y += DY + 0.15 - bb.min.y; hgrp.updateMatrixWorld(true);
  K.ink(hgrp, K.SKIN.ink);
  var ti = hgrp.localToWorld(hg.userData.tips.index.clone()), tt = hgrp.localToWorld(hg.userData.tips.thumb.clone()), M = ti.clone().lerp(tt, 0.5);
  var tip = V(M.x + 2.6, DY + 0.12, M.z + 0.4), pdir = M.clone().sub(tip).normalize();
  var pen = new T.Group(); pen.position.copy(tip); pen.quaternion.copy(K.quatTo(pdir)); root.add(pen);
  pen.add(new T.Mesh(K.lathe([[0.0001, 0], [0.08, 0.15], [0.22, 1.2], [0.42, 2.2], [0.0001, 2.2]], 24), K.mat('steel')));
  pen.add(new T.Mesh(K.lathe([[0.0001, 2.2], [0.45, 2.2], [0.48, 2.5], [0.5, 9], [0.52, 9.2], [0.52, 13.2], [0.4, 13.6], [0.0001, 13.7]], 32), K.mat('polymer', { color: '#3d4a66' })));
  var clip = new T.Mesh(K.roundBox(0.25, 4, 0.12, 0.05, 2), K.mat('steel')); clip.position.set(0, 11.2, 0.6); pen.add(clip);
  K.ink(pen, { hull: 1.2, edges: 30 });
  anchors.hand = K.anchor(hgrp, -2, 4, -1.5, 'hand');

  /* the pen trace: arrays -> out of the head -> "hello" in joined letters -> screen */
  var L = [[0, 0], [0.3, 1.2], [0.55, 2.1], [0.45, 2.42], [0.3, 2.1], [0.24, 1.0], [0.2, 0.02], [0.36, 0.7], [0.65, 0.95], [0.85, 0.6], [0.86, 0.1], [1.02, 0.02],
    [1.3, 0.35], [1.56, 0.66], [1.45, 0.88], [1.25, 0.72], [1.24, 0.3], [1.45, 0.02], [1.7, 0.1], [1.96, 1.0], [2.22, 2.0], [2.12, 2.36], [1.96, 2.0], [1.95, 1.0],
    [2.05, 0.1], [2.3, 0.05], [2.56, 1.0], [2.82, 2.0], [2.72, 2.36], [2.56, 2.0], [2.55, 1.0], [2.65, 0.1], [2.92, 0.06], [3.16, 0.5], [3.36, 0.95], [3.62, 0.85],
    [3.66, 0.42], [3.45, 0.04], [3.2, 0.22], [3.32, 0.72], [3.62, 0.92], [3.9, 0.88]];
  var S = 4.2, WX = -8.5, WY = 13, WZ = 9;
  var word = L.map(function (q) { return V(WX + q[0] * S, WY + q[1] * S, WZ + 0.6 * Math.sin(q[0] * 1.3)); });
  var a = head.localToWorld(arrP[0].clone());
  var pts = [a, a.clone().add(V(0.5, 2.0, 3.5)), V(-15, 16, 9), V(WX - 3, WY + 1.2, WZ)].concat(word).concat([V(WX + 3.9 * S + 3, WY + 3, WZ - 1), scrIn.clone().add(V(-2, 3, 5)), scrIn]);
  var curve = K.curveOf(pts);
  var tgeo = K.tube(curve, 0.32, { seg: 900, radial: 10, caps: false });
  var trace = new T.Mesh(tgeo, K.accent(C.blue, { emissiveIntensity: 0.55, roughness: 0.3 })); root.add(trace);
  K.ink(trace, { hull: 1.0, edges: false, opacity: 0.5 });
  var glowT = new T.Mesh(K.tube(curve, 0.75, { seg: 900, radial: 8, caps: false }), K.glass('#8fb0e6', { opacity: 0.14, rim: 0.4 })); glowT.renderOrder = 11; glowT.userData.noInk = true; root.add(glowT);
  anchors.trace = K.anchor(root, word[8].x, word[8].y + 1, word[8].z, 'trace');
  var pulse = K.pulses(curve, { color: C.blue, count: 5, size: 0.55, speed: 24 }); root.add(pulse.group);
  var nIdx = tgeo.index ? tgeo.index.count : tgeo.attributes.position.count, nG = glowT.geometry.index ? glowT.geometry.index.count : glowT.geometry.attributes.position.count;

  return {
    group: root, anchors: anchors, parts: { trace: trace, hand: hgrp, head: head }, pulses: { trace: pulse },
    view: { az: 4, el: 14, zoom: 1.0, target: [0, 0, 0] },
    assemble: function (p) {
      var k = H.ez(p / 0.9);
      trace.geometry.setDrawRange(0, Math.floor(nIdx * k / 3) * 3); glowT.geometry.setDrawRange(0, Math.floor(nG * k / 3) * 3);
    }
  };
});
