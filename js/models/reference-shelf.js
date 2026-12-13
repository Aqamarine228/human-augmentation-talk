/* Model "reference-shelf" (slide 28). Idea: the three papers of the talk, as their three devices side by side.
 * A pale base with three round pedestals: the capsule sensor in a muscle (Salminger 2019, red bands), the stent with
 * 16 electrodes in a brain vein (Mitchell 2023, blue), the 10 x 10 needle array in the brain (Flesher 2021, purple).
 * Units: 1 = 1 mm for the stent; the capsule is drawn at the same scale, the array four times larger (each device sits
 * on its own pedestal, so no size comparison is implied). Anchors: capsule, stent, array.
 */
DECK.model('reference-shelf', function (K) {
  var T = K.T, V = K.V, C = K.C;
  var root = new T.Group(), anchors = {};
  var base = new T.Mesh(K.roundBox(128, 3, 30, 1.2, 3), K.mat('shell', { color: '#eef1f6' })); base.position.y = 1.5; root.add(base);
  K.ink(base, { hull: 1.3, edges: 35 });
  function pedestal(x, col) {
    var g = new T.Group(); g.position.set(x, 3, 0);
    g.add(new T.Mesh(K.lathe([[0, 0], [14, 0], [14, 3.2], [13.4, 3.8], [0, 3.8]], 48), K.mat('shell')));
    var ring = new T.Mesh(new T.TorusGeometry(14.05, 0.45, 8, 64), K.accent(col)); ring.rotation.x = Math.PI / 2; ring.position.y = 1.4; g.add(ring);
    root.add(g); K.ink(g, { hull: 1.2, edges: 35 }); return g;
  }
  /* capsule sensor */
  var p1 = pedestal(-43, C.muscle), cap = new T.Group(); cap.position.set(0, 9.2, 0); cap.rotation.z = Math.PI / 2; p1.add(cap);
  cap.add(new T.Mesh(new T.CapsuleGeometry(2.6, 17, 10, 32), K.mat('ceramic')));
  [-7.2, 7.2].forEach(function (y) { var b = new T.Mesh(new T.CylinderGeometry(2.66, 2.66, 3, 32), K.accent(C.muscle)); b.position.y = y; cap.add(b); });
  [-5, 5].forEach(function (x) { var cr = new T.Mesh(K.roundBox(2.2, 3.6, 7, 0.5, 2), K.mat('shell', { color: '#e9edf3' })); cr.position.set(x, 5.6, 0); p1.add(cr); });
  K.ink(cap, { hull: 1.2, edges: 40 });
  anchors.capsule = K.anchor(cap, 0, 0, 2.6, 'capsule');
  /* stent with 16 electrodes */
  var p2 = pedestal(0, C.vein), st = new T.Group(); st.position.set(0, 10, 0); st.rotation.z = Math.PI / 2; p2.add(st);
  var wires = [], R = 4, Ls = 26;
  for (var k = 0; k < 6; k++) [1, -1].forEach(function (h) {
    var pts = []; for (var i = 0; i <= 60; i++) { var t = i / 60, a = k / 6 * Math.PI * 2 + h * t * Math.PI * 2.2; pts.push(V(Math.cos(a) * R, -Ls / 2 + t * Ls, Math.sin(a) * R)); }
    wires.push(K.tube(K.curveOf(pts), 0.22, { seg: 120, radial: 6 }));
  });
  st.add(new T.Mesh(K.merge(wires), K.mat('platinum')));
  var el = []; for (k = 0; k < 16; k++) { var a = (k % 4) / 4 * Math.PI * 2 + Math.floor(k / 4) * 0.8, y = -9 + Math.floor(k / 4) * 6; el.push(K.matAt(V(Math.cos(a) * (R + 0.2), y, Math.sin(a) * (R + 0.2)), K.quatTo(V(Math.cos(a), 0, Math.sin(a))))); }
  st.add(K.instanced(new T.CylinderGeometry(0.9, 0.9, 0.5, 16), K.accent(C.vein), el));
  var lead = new T.Mesh(K.tube(K.curveOf([V(0, -Ls / 2, 0), V(0, -Ls / 2 - 3, 0), V(-2.5, -Ls / 2 - 5, 0), V(-4.6, -Ls / 2 - 4.5, 0)]), 0.5, { seg: 30, radial: 8 }), K.mat('rubber')); st.add(lead);
  [-6, 6].forEach(function (x) { var cr = new T.Mesh(K.roundBox(2.2, 3.6, 10, 0.5, 2), K.mat('shell', { color: '#e9edf3' })); cr.position.set(x, 5.6, 0); p2.add(cr); });
  K.ink(st, { hull: 1.0, edges: false });
  anchors.stent = K.anchor(st, 0, 4, R, 'stent');
  /* needle array (10 x 10), needles up, on a small block */
  var p3 = pedestal(43, C.brain), arr = new T.Group(); arr.position.set(0, 7.5, 0); p3.add(arr);
  var blk = new T.Mesh(K.roundBox(12, 3.6, 12, 0.5, 3), K.mat('shell', { color: '#e9edf3' })); blk.position.y = -1.8; arr.add(blk);
  var b = new T.Mesh(K.roundBox(16, 1.1, 16, 0.2, 2), K.accent(C.brain)); b.position.y = 0.55; arr.add(b);
  var ng = K.lathe([[0.0001, 6], [0.12, 5.8], [0.3, 3], [0.42, 0], [0.0001, 0]], 8), nm = [];
  for (var i2 = 0; i2 < 10; i2++) for (var j = 0; j < 10; j++) nm.push(K.matAt(V(-7.2 + i2 * 1.6, 1.1, -7.2 + j * 1.6)));
  arr.add(K.instanced(ng, K.mat('silicon', { color: '#6f7a90', roughness: 0.3 }), nm));
  var bund = new T.Mesh(K.tube(K.curveOf([V(8, 0.6, 0), V(10.5, 0.4, 1), V(11.4, -2.6, 2.5), V(11.2, -3.6, 4)]), 0.7, { seg: 30, radial: 8 }), K.mat('gold')); arr.add(bund);
  K.ink(arr, { hull: 1.0, edges: 40 });
  anchors.array = K.anchor(arr, 0, 6, 0, 'array');
  [p1, p2, p3].forEach(function (g) {   // devices at 1.5 x around the pedestal top, with their cradles
    var kids = g.children.slice(2);
    kids.forEach(function (c) { if (c.userData.inkOf) return; c.position.y = 3.8 + (c.position.y - 3.8) * 1.5; c.position.x *= 1.5; c.position.z *= 1.5; c.scale.multiplyScalar(1.5); if (c.isMesh) K.ink(c, { hull: 1.1, edges: 35 }); });
  });
  return { group: root, anchors: anchors, view: { az: 0, el: 20, zoom: 1, target: [0, 0, 0] } };
});
