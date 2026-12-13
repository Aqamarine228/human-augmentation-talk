/* Model "strip-system" (slide 15): everything implanted, nothing through the skin. Glass head, neck and upper chest;
 * a 1 cm hole in a window of skull over the movement area; an electrode strip lies on the brain surface under it; its wire
 * runs under the skin behind the ear and down the neck to a transmitter in the chest; an antenna disc rests on the skin over it.
 * Units: 1 = 1 cm. Anchors: hole, strip, wire, transmitter, antenna. Pulses: signal (strip -> transmitter).
 * assemble(p): the strip slides in through the hole.
 */
DECK.model('strip-system', function (K, opt) {
  opt = opt || {};   /* opt.lite: lighter meshes for small use inside another model (slide 16); slide 15 builds without it */
  var T = K.T, V = K.V, C = K.C, B = DECK.Bkit(K), LITE = !!opt.lite;
  var root = new T.Group(), anchors = {};
  var skin = new T.Group(), hd = B.head(); skin.add(hd, B.neck(), B.chest()); root.add(skin);
  if (LITE) hd.children[0].geometry = K.param(function (u, v, t) { B.headPt(u * Math.PI * 2, v * Math.PI, 1, t); }, 96, 60); K.ink(skin, K.SKIN.ink);
  var brain = B.brain(LITE ? { band: [-2.2, 0.2, '#69478E'], res: 120 } : { band: [-2.2, 0.2, '#69478E'] }); root.add(brain); K.ink(brain, { hull: 1.4, edges: false, opacity: 0.7 });
  /* skull window with the hole */
  var d0 = V(-0.6, 0.76, -0.12).normalize(), th0 = Math.atan2(d0.x, d0.z), ph0 = Math.acos(d0.y);
  var P0 = B.headPt(th0, ph0, 1), HC = B.HC, Rs = P0.distanceTo(HC) * 0.93, n0 = P0.clone().sub(HC).normalize();
  var e1 = new T.Vector3().crossVectors(n0, V(0, 0, 1)).normalize(), e2 = new T.Vector3().crossVectors(n0, e1).normalize();
  var capG = K.param(function (u, v, t) { B.headPt(u * Math.PI * 2, v * Math.PI * 0.34 + 0.0001, 0.93, t); }, LITE ? 110 : 200, LITE ? 40 : 70), ci = capG.index, cp = capG.attributes.position, keep = [], cc = new T.Vector3(), HPc = B.headPt(th0, ph0, 0.93);
  for (var q = 0; q < ci.count; q += 3) {
    cc.set(0, 0, 0); for (var k = 0; k < 3; k++) cc.add(new T.Vector3().fromBufferAttribute(cp, ci.getX(q + k)));
    if (cc.multiplyScalar(1 / 3).distanceTo(HPc) > 0.52) keep.push(ci.getX(q), ci.getX(q + 1), ci.getX(q + 2));
  }
  capG.setIndex(keep);
  var skull = new T.Mesh(capG, K.mat('bone', { grain: 3, bumpScale: 0.35, color: '#f3ecdf' })); skull.material.opacity = 0.55; skull.material.depthWrite = false; skull.renderOrder = 25; root.add(skull);
  K.ink(skull, { hull: 1.2, edges: false, opacity: 0.6 });
  var rim = new T.Mesh(new T.TorusGeometry(0.56, 0.13, 10, 40), K.mat('bone')); rim.position.copy(HPc); rim.quaternion.copy(K.quatTo(n0, V(0, 0, 1))); root.add(rim); K.ink(rim, { hull: 1.2, edges: false });
  anchors.hole = K.anchor(root, 0, 0, 0, 'hole'); anchors.hole.position.copy(HPc.clone().addScaledVector(e2, 0.6));
  /* electrode strip on the brain surface, from under the hole down the side */
  var d1 = V(-0.93, 0.28, 0.12).normalize(), N = 40, mid = [];
  for (i = 0; i <= N; i++) { var u = i / N; mid.push(B.onBrain(d0.clone().lerp(d1, u * 0.85).normalize(), 0.22)); }
  var sc = K.curveOf(mid), BC = B.BC, SW = 1.3, STH = 0.2;
  var sgeo = K.param(function (u, v, t) {
    var p = sc.getPointAt(v), tg = sc.getTangentAt(v), n = p.clone().sub(BC).normalize(), b = new T.Vector3().crossVectors(tg, n).normalize();
    var a = u * Math.PI * 2, cx = Math.max(-1, Math.min(1, Math.cos(a) * 1.25)), cy = Math.sin(a);
    t.copy(p).addScaledVector(b, cx * SW / 2).addScaledVector(n, cy * STH / 2);
  }, 24, 80);
  var strip = new T.Group(); root.add(strip);
  var body = new T.Mesh(sgeo, K.mat('silicone', { color: '#e9eef5' })); strip.add(body);
  var cm = [];
  for (i = 0; i < 4; i++) { var v = 0.22 + i * 0.2, p = sc.getPointAt(v), n = p.clone().sub(BC).normalize(); cm.push(K.matAt(p.clone().addScaledVector(n, STH / 2 + 0.01), K.quatTo(n))); }
  strip.add(K.instanced(new T.CylinderGeometry(0.4, 0.4, 0.06, 24), K.accent(C.vein, { emissiveIntensity: 0.3 }), cm));
  K.ink(strip, { hull: 1.3, edges: false });
  anchors.strip = K.anchor(root, 0, 0, 0, 'strip'); anchors.strip.position.copy(sc.getPointAt(0.85));   /* lower end of the strip: the leader keeps clear of the hole's dot */
  /* wire: strip -> out through the hole -> under the skin behind the ear -> down the neck -> transmitter */
  var tPos = V(-6.2, -16.2, 5.2);
  var wpts = [sc.getPointAt(0.02), HC.clone().addScaledVector(n0, Rs - 0.3), HC.clone().addScaledVector(n0, Rs + 0.15).addScaledVector(e2, 0.6)];
  [[th0 - 0.25, ph0 + 0.25], [-1.75, 1.35], [-1.95, 1.75]].forEach(function (q) { wpts.push(B.headPt(q[0], q[1], 0.975)); });
  wpts.push(V(-4.5, -6.5, -1.6), V(-4.7, -11, -0.4), V(-5.8, -13.6, 3.2), tPos.clone().add(V(0.2, 1.9, 0)));
  var wc = K.curveOf(wpts);
  var wire = new T.Mesh(K.tube(wc, 0.13, { seg: LITE ? 120 : 220, radial: 8 }), K.mat('silicone', { color: '#d5dde8' })); root.add(wire); K.ink(wire, { hull: 1.2, edges: false });
  anchors.wire = K.anchor(root, 0, 0, 0, 'wire'); anchors.wire.position.copy(wc.getPointAt(0.62));
  /* transmitter in the chest, antenna disc on the skin over it */
  var tx = new T.Group(); tx.position.copy(tPos); tx.rotation.set(-0.25, -0.2, 0); root.add(tx);
  var can = new T.Mesh(K.extrude(K.roundRectShape(5.0, 3.8, 1.6), 1.0, 0.22, { bevelSegments: 5 }), K.mat('titanium', { color: '#cbc6be', roughness: 0.26 })); tx.add(can);
  var hdr = new T.Mesh(K.roundBox(3.2, 1.0, 1.1, 0.3, 3), K.glass('#cfe6f2', { opacity: 0.5, rim: 1.3 })); hdr.position.y = 2.25; hdr.renderOrder = 10; tx.add(hdr);
  K.ink(tx, { hull: 1.5, edges: 35 });
  var ant = new T.Group(); ant.position.copy(tPos).add(V(0, 0, 1.75)); ant.rotation.set(Math.PI / 2 - 0.25, 0, 0); root.add(ant);
  var disc = new T.Mesh(K.lathe([[0, 0], [2.35, 0], [2.3, 0.2], [1.9, 0.33], [0, 0.35]], 48), K.mat('shell')); ant.add(disc);
  var ring = new T.Mesh(new T.TorusGeometry(1.5, 0.06, 6, 48), K.mat('copper')); ring.rotation.x = Math.PI / 2; ring.position.y = 0.36; ant.add(ring);
  K.ink(ant, { hull: 1.4, edges: 40 });
  anchors.transmitter = K.anchor(tx, -1.6, -1.2, 0.4, 'transmitter');
  anchors.antenna = K.anchor(ant, 1.6, 0.36, 0.8, 'antenna');
  var sig = K.pulses(K.curveOf([sc.getPointAt(0.6), sc.getPointAt(0.3)].concat(wpts.slice(1))), { color: C.blue, count: 4, size: 0.3, speed: 9 }); root.add(sig.group);
  var off = HC.clone().addScaledVector(n0, Rs + 1.5).sub(sc.getPointAt(0.5));
  function ez(t) { t = Math.min(1, Math.max(0, t)); return 1 - Math.pow(1 - t, 3); }
  return { group: root, anchors: anchors, parts: { strip: strip, wire: wire, tx: tx, ant: ant }, pulses: { signal: sig }, curves: { wire: wc },
    view: { az: -38, el: 12, zoom: 1, target: [0, 0, 0] },
    assemble: function (p) { var a = ez(p / 0.7); strip.position.copy(off).multiplyScalar(1 - a); strip.userData.fade = Math.min(1, a * 3); wire.userData.fade = ez((p - 0.5) / 0.4); } };
});
