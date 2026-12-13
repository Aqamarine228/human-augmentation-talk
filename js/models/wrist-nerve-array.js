/* Model "wrist-nerve-array" (slide 25, Warwick 2003). Idea: a healthy person's arm wired straight to a computer: a needle
 * array sits in the nerve at the wrist, wires run under the skin to a connector on the forearm, a cable leaves it.
 * Pale glass lower forearm and hand, palm up, cut across the forearm; an incision ring at the wrist; the nerve; a 10 x 10 needle
 * array (100 needles) in it; three wires under the skin; the connector pad on the skin; the cable with slack to a plug.
 * Units: 1 = 1 cm. The array is drawn about 3.5 times and the nerve about 1.5 times its real size so that they stay visible.
 * Axes: +y up (palm), +z towards the fingers. Anchors: array, wires, pad, cable, hand. Pulses: out (blue), back (green).
 */
DECK.model('wrist-nerve-array', function (K) {
  var T = K.T, V = K.V, C = K.C, D = DECK.DSKIN(K), G = C.healthy;
  var root = new T.Group(), anchors = {}, X = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
  var H = D.hand({ wrist: V(0, 0.1, 24.2), fwd: V(0, 0.08, 1), up: V(0, -1, 0), thumb: 1, L: 18.5, curl: [0.3, 0.42, 0.5, 0.58, 0.66], spread: 0.6, thumbOut: 0.35 });
  var prims = [{ ell: V(0, 0.1, 8), ax: X, r: [3.9, 3.1, 9], k: 2 }, { ell: V(0, 0, 16.5), ax: X, r: [3.2, 2.3, 8.5], k: 2.5 }, { ell: V(0, 0.05, 23.3), ax: X, r: [2.8, 1.75, 2.4], k: 1.5 }]
    .concat(H.prims).concat([{ clip: V(0, 0, 9.5), n: V(0, 0, -1) }]);
  var sdf = D.sdf(prims), ZC = 9.2 + 0.36 * 31;
  var skin = new T.Group(); root.add(skin);
  [D.skin(sdf, { min: V(-5, -4, 9.2), max: V(5, 4, ZC), cell: 0.36 }), D.skin(sdf, { min: V(-12, -6, ZC), max: V(12, 9, 44), cell: 0.25 })].forEach(function (g) {
    var m = new T.Mesh(g, K.skin()); m.renderOrder = 12; skin.add(m);
  });
  K.ink(skin, K.SKIN.ink);
  function surf(x, z) { return D.surfaceAt(sdf, V(x, 9, z), V(0, 1, 0)); }

  /* the nerve at the palm side, 0.9 cm under the skin */
  var npts = [9.8, 14, 19, 22, 24.5].map(function (z) { var s = surf(0.2, z); return V(0.2, s.p.y - 1.0, z); });
  npts.push(H.frame.P(0.2, 0.04, -0.03));
  var nCurve = K.curveOf(npts), nerve = K.nerve(nCurve, function (t) { return 0.45 - 0.15 * Math.max(0, t - 0.8) / 0.2; }, { seg: 90, radial: 14 });
  root.add(nerve); K.ink(nerve, { hull: 1.3, edges: false });

  /* needle array: 10 x 10 needles, silicon base with a green top plate */
  var AZ = 21.2, an = nCurve.getPointAt(0.78), arr = new T.Group(); an = V(0.2, npts[2].y + (npts[3].y - npts[2].y) * (AZ - 19) / 3, AZ);
  var base = new T.Mesh(K.roundBox(1.45, 0.2, 1.45, 0.04, 2), K.accent(G)); base.position.y = 0.08; arr.add(base);
  var ng = K.lathe([[0.0001, -0.55], [0.012, -0.52], [0.026, -0.25], [0.036, 0], [0.0001, 0]], 8), nm = [];
  for (var i = 0; i < 10; i++) for (var j = 0; j < 10; j++) nm.push(K.matAt(V(-0.63 + i * 0.14, 0, -0.63 + j * 0.14)));
  arr.add(K.instanced(ng, K.mat('platinum'), nm));
  arr.position.set(an.x, an.y + 0.36, an.z); root.add(arr);
  K.ink(arr, { hull: 1.0, edges: 40 });
  anchors.array = K.anchor(arr, 0.6, 0.18, 0, 'array');

  /* incision ring in the skin around the array */
  var ring = [];
  for (var a = 0; a < 48; a++) { var ang = a / 48 * Math.PI * 2, s = surf(0.2 + Math.cos(ang) * 2.0, AZ + Math.sin(ang) * 2.5); ring.push(s.p.clone().addScaledVector(s.n, 0.02)); }
  var rim = new T.Mesh(K.tube(K.curveOf(ring, { closed: true }), 0.07, { seg: 96, radial: 8, caps: false }), K.mat('tissueCut', { color: '#e2a7b2' }));
  rim.renderOrder = 13; root.add(rim); K.ink(rim, { hull: 0.8, edges: false });

  /* connector pad on the forearm skin */
  var ps = D.surfaceAt(sdf, V(-5.5, 6, 13.6), V(-0.45, 1, 0)), pad = new T.Group();
  pad.add(new T.Mesh(K.lathe([[0, 0], [1.35, 0], [1.4, 0.08], [1.3, 0.22], [0.9, 0.3], [0, 0.3]], 40), K.mat('titanium')));
  var top = new T.Mesh(K.lathe([[0, 0.3], [0.8, 0.3], [0.8, 0.75], [0.7, 0.85], [0, 0.85]], 32), K.accent(G)); pad.add(top);
  var socket = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 0.1, 20), K.basic('#1d2433')); socket.position.y = 0.88; socket.userData.noInk = true; pad.add(socket);
  for (i = 0; i < 4; i++) { var sc = K.screw(0.13); sc.position.set(Math.cos(i * Math.PI / 2 + 0.78) * 1.1, 0.12, Math.sin(i * Math.PI / 2 + 0.78) * 1.1); pad.add(sc); }
  pad.position.copy(ps.p); pad.quaternion.copy(K.quatTo(ps.n)); root.add(pad);
  K.ink(pad, { hull: 1.2, edges: 35 });
  anchors.pad = K.anchor(pad, -1.2, 0.5, 0, 'pad');
  var padUnder = ps.p.clone().addScaledVector(ps.n, -0.5);

  /* three wires under the skin, array -> pad */
  var wires = new T.Group(); root.add(wires);
  var w0 = V(an.x - 0.3, an.y + 0.35, AZ - 0.55), wc = [w0, V(-0.3, surf(-0.3, 19.2).p.y - 0.45, 19.2), V(-1.0, surf(-1.0, 17.3).p.y - 0.45, 17.3), V(-1.7, surf(-1.7, 15.4).p.y - 0.5, 15.4), padUnder];
  [-1, 0, 1].forEach(function (k) {
    var pts = wc.map(function (p, n) { var o = (n === 0 || n === wc.length - 1) ? 0 : 0.09; return p.clone().add(V(Math.cos(k * 2.1 + n * 1.7) * o, Math.sin(k * 2.1 + n * 1.7) * o, 0)); });
    wires.add(new T.Mesh(K.tube(K.curveOf(pts), 0.045, { seg: 80, radial: 6 }), K.mat('gold')));
  });
  K.ink(wires, { hull: 0.9, edges: false });
  anchors.wires = K.anchor(root, wc[2].x, wc[2].y, wc[2].z, 'wires');

  /* cable from the pad with slack to a plug lying beside the elbow end */
  var c0 = ps.p.clone().addScaledVector(ps.n, 0.9), cc = K.curveOf([c0, c0.clone().addScaledVector(ps.n, 1.4), V(-5.6, 2.6, 11.6), V(-6.6, -0.9, 10.2), V(-6.3, -2.6, 8.2), V(-5.6, -2.75, 6.0)]);
  var cable = new T.Mesh(K.tube(cc, 0.22, { seg: 90, radial: 10 }), K.mat('rubber')); root.add(cable);
  var plug = new T.Mesh(K.roundBox(1.3, 0.9, 2.6, 0.2, 3), K.mat('polymer')); plug.position.set(-5.5, -2.65, 4.6); root.add(plug);
  K.ink(cable, { hull: 1.1, edges: false }); K.ink(plug, { hull: 1.1, edges: 35 });
  anchors.cable = K.anchor(root, -6.6, -0.9, 10.2, 'cable');
  anchors.hand = K.anchor(root, H.tips[2].x, H.tips[2].y, H.tips[2].z, 'hand');

  /* signals: nerve -> array -> wires -> pad -> cable (out, blue); the reverse for stimulation (back, green) */
  var sp = [npts[3].clone().add(V(0, 0, 2.5)), an.clone(), V(an.x, an.y + 0.35, AZ)].concat(wc.slice(1)).concat([ps.p.clone().addScaledVector(ps.n, 0.9)]).concat(cc.points.slice(1));
  var path = K.curveOf(sp);
  var out = K.pulses(path, { color: C.blue, count: 4, size: 0.26, speed: 7 });
  var back = K.pulses(path, { color: G, count: 3, size: 0.22, speed: 7, reverse: true });
  [out, back].forEach(function (p) { root.add(p.group); p.group.traverse(function (m) { if (m.material) m.material.depthTest = false; }); });
  return { group: root, anchors: anchors, parts: { skin: skin }, pulses: { out: out, back: back }, view: { az: -142, el: 44, zoom: 1, target: [0, 0, 0] } };
});
