/* Model "unused-prosthesis" (slide 3). Idea: many arm prostheses end up unused: too little function, poor comfort, too
 * much weight. An electric arm prosthesis lies in its shallow open case (lid resting open behind it): the hard socket
 * with two electrodes and the battery, the forearm shell, the steel wrist unit and a mechanical hand (carbon fingers,
 * titanium joint caps, screwed cover plate), the cable coiled beside it on the foam.
 * Units: 1 = 1 cm, life size (arm about 56 cm). Axes: +y up, +x along the arm (hand at +x).
 * Anchors: hand, socket, battery, forearm, case, opening (centre of the empty socket mouth, where the arm would go).
 */
DECK.model('unused-prosthesis', function (K) {
  var T = K.T, V = K.V, C = K.C;
  var root = new T.Group(), anchors = {};
  /* shallow case: tray, foam, lid resting open behind, latches, handle */
  var cs = new T.Group(); root.add(cs);
  var cm = K.mat('polymer', { color: '#56607a' }), fm = K.mat('rubber', { color: '#7a8396', roughness: 0.95 });
  var W = 66, Dp = 26, Hh = 6, t = 1.0;
  function box(g, w, h, d, x, y, z, m) { var b = new T.Mesh(K.roundBox(w, h, d, Math.min(0.5, h / 2.2, w / 2.2, d / 2.2), 3), m || cm); b.position.set(x, y, z); g.add(b); return b; }
  box(cs, W, t, Dp, 0, t / 2, 0); box(cs, W, Hh, t, 0, Hh / 2, Dp / 2 - t / 2); box(cs, W, Hh, t, 0, Hh / 2, -Dp / 2 + t / 2); box(cs, t, Hh, Dp, W / 2 - t / 2, Hh / 2, 0); box(cs, t, Hh, Dp, -W / 2 + t / 2, Hh / 2, 0);
  box(cs, W - 2 * t, 3.5, Dp - 2 * t, 0, t + 1.75, 0, fm);
  var lid = new T.Group(); lid.position.set(0, Hh, -Dp / 2); lid.rotation.x = -(Math.PI - Math.asin((Hh - 0.6) / Dp)); cs.add(lid);
  box(lid, W, t, Dp, 0, 0, Dp / 2); box(lid, W, 3, t, 0, -1.5, Dp - t / 2); box(lid, t, 3, Dp, W / 2 - t / 2, -1.5, Dp / 2); box(lid, t, 3, Dp, -W / 2 + t / 2, -1.5, Dp / 2);
  box(lid, W - 2.2, 1.8, Dp - 2.2, 0, -1.4, Dp / 2, fm);
  [-18, 18].forEach(function (x) { box(cs, 4, 2.2, 0.9, x, Hh - 1.4, Dp / 2 + 0.3, K.mat('steel')); });
  var handle = new T.Mesh(new T.TorusGeometry(4.5, 0.65, 10, 30, Math.PI), cm); handle.position.set(0, Hh * 0.45, Dp / 2 + 0.8); handle.rotation.x = Math.PI / 2; cs.add(handle);
  K.ink(cs, { hull: 1.3, edges: 35 });
  anchors.case = K.anchor(cs, -W / 2 + 6, Hh, Dp / 2, 'case');

  /* the prosthesis, axis along x at y = 7 */
  var arm = new T.Group(); arm.position.set(-1, 7, 0.5); root.add(arm);
  var AX = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), V(1, 0, 0));
  function along(mesh, x) { mesh.quaternion.copy(AX); mesh.position.x = x; arm.add(mesh); return mesh; }
  along(K.latheCut(K.smoothProfile([[5.6, 0], [5.9, 4], [5.5, 10], [4.6, 16], [4.0, 19]], 40), { inner: K.smoothProfile([[5.0, 0.3], [5.3, 4], [4.9, 10], [4.0, 16], [3.4, 18.6]], 40), phi0: 0, phiLen: Math.PI * 2, mat: K.mat('carbon'), seg: 56 }), -30);
  var trim = new T.Mesh(new T.TorusGeometry(5.3, 0.45, 10, 48), K.mat('silicone')); trim.rotation.y = Math.PI / 2; trim.position.x = -30; arm.add(trim);
  var bat = new T.Mesh(K.roundBox(7, 2.6, 4.4, 0.6, 3), K.mat('polymer', { color: '#2b3140' })); bat.position.set(-21, 5.5, 0); bat.rotation.z = -0.1; arm.add(bat);
  var batC = new T.Mesh(K.roundBox(1.6, 0.5, 2.2, 0.2, 2), K.mat('steel')); batC.position.set(-24.4, 5.7, 0); arm.add(batC);
  along(new T.Mesh(K.lathe(K.smoothProfile([[3.9, 0], [4.3, 3], [4.0, 9], [3.4, 15], [3.1, 18]], 40), 56), K.mat('shell', { color: '#e6e1da' })), -11.5);
  var seam = new T.Mesh(new T.TorusGeometry(4.25, 0.12, 6, 48), K.mat('polymer')); seam.rotation.y = Math.PI / 2; seam.position.x = -8.5; arm.add(seam);
  along(new T.Mesh(K.lathe([[3.2, 0], [3.35, 0.2], [3.35, 1.8], [3.2, 2.0]], 48), K.mat('steel')), 6.4);
  [-5, -3.6].forEach(function (x, k) { var e = new T.Mesh(new T.SphereGeometry(0.7, 16, 10), K.mat('steel')); e.position.set(-25 + k * 6, -4.4, 0); arm.add(e); });
  K.ink(arm, { hull: 1.4, edges: 40 });

  /* mechanical hand, palm down */
  var hand = new T.Group(); hand.position.set(8.4, -0.4, 0); arm.add(hand);
  var carbon = K.mat('carbon'), tit = K.mat('titanium'), pale = K.mat('shell', { color: '#d4d9e1' });
  var palm = new T.Mesh(K.roundBox(9.6, 3.2, 8.4, 1.3, 4), carbon); palm.position.x = 4.8; hand.add(palm);
  var cover = new T.Mesh(K.roundBox(7.6, 0.6, 6.8, 0.25, 3), pale); cover.position.set(4.6, 1.75, 0); hand.add(cover);
  [[1.4, -2.8], [1.4, 2.8], [7.8, -2.8], [7.8, 2.8]].forEach(function (q) { var sc = K.screw(0.28); sc.position.set(q[0], 2.05, q[1]); hand.add(sc); });
  var axle = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 8.6, 20), K.mat('steel')); axle.rotation.x = Math.PI / 2; axle.position.set(9.4, 0, 0); hand.add(axle);
  function joint(g, x) { var j = new T.Mesh(new T.CylinderGeometry(0.62, 0.62, 1.95, 20), tit); j.rotation.x = Math.PI / 2; j.position.x = x; g.add(j); }
  [[-3.0, 3.4, 2.7], [-1.0, 4.3, 3.4], [1.0, 4.1, 3.2], [3.0, 3.8, 2.9]].forEach(function (fq, i) {
    var f1 = new T.Group(); f1.position.set(9.6, 0, fq[0]); f1.rotation.z = -0.12 - i * 0.03; hand.add(f1);
    var p1 = new T.Mesh(K.roundBox(fq[1], 1.6, 1.75, 0.6, 3), carbon); p1.position.x = fq[1] / 2; f1.add(p1); joint(f1, 0);
    var f2 = new T.Group(); f2.position.x = fq[1]; f2.rotation.z = -0.3; f1.add(f2); joint(f2, 0);
    var p2 = new T.Mesh(K.roundBox(fq[2], 1.45, 1.6, 0.6, 3), carbon); p2.position.x = fq[2] / 2; f2.add(p2);
    var pad = new T.Mesh(K.roundBox(1.4, 0.4, 1.3, 0.18, 2), K.mat('rubber')); pad.position.set(fq[2] - 0.9, -0.75, 0); f2.add(pad);
  });
  var th = new T.Group(); th.position.set(2.4, -0.6, 4.3); th.rotation.y = -0.8; th.rotation.z = -0.25; hand.add(th);
  var rot = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, 1.4, 24), K.mat('steel')); rot.rotation.x = Math.PI / 2; th.add(rot);
  var t1 = new T.Mesh(K.roundBox(4.2, 1.8, 1.9, 0.7, 3), carbon); t1.position.x = 2.4; th.add(t1); joint(th, 4.5);
  var t2 = new T.Mesh(K.roundBox(3.0, 1.6, 1.75, 0.6, 3), carbon); t2.position.x = 6.0; t2.rotation.z = -0.15; th.add(t2);
  K.ink(hand, { hull: 1.2, edges: 40 });

  /* cable from the socket, coiled on the foam */
  var cp = [V(-24.4, 6.0, 0.6), V(-27, 6.5, 4), V(-29, -1, 7.5)];
  for (var i = 0; i <= 40; i++) { var a = i / 40 * Math.PI * 4.5, r = 4.2 - i * 0.03; cp.push(V(-26 + Math.cos(a) * r, -2.2 + i * 0.02, 8 + Math.sin(a) * r * 0.75)); }
  var cable = new T.Mesh(K.tube(K.curveOf(cp), 0.32, { seg: 260, radial: 8 }), K.mat('rubber', { color: '#222833' })); arm.add(cable);
  K.ink(cable, { hull: 1.0, edges: false });
  anchors.hand = K.anchor(hand, 13, 1.0, 0, 'hand');
  anchors.socket = K.anchor(arm, -25.5, -1.2, 5.75, 'socket');   // on the socket shell, clear of the mouth (anchor 'opening')
  anchors.battery = K.anchor(bat, 0, 1.3, 0, 'battery');
  anchors.forearm = K.anchor(arm, -3, 4.1, 0, 'forearm');
  anchors.opening = K.anchor(arm, -30.2, 0.6, 0, 'opening');
  return { group: root, anchors: anchors, view: { az: 10, el: 38, zoom: 1, target: [0, 0, 0] } };
});
