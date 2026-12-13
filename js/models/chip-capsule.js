/* Model "chip-capsule" (slide 29, Eerens 2024). Idea: a radio chip in a 2 x 12 mm glass capsule is injected under the skin
 * between thumb and index finger and answers a door reader held near it.
 * A pale glass left hand, palm down; the capsule under the skin of the web; beside the hand an enlarged copy
 * (x 10) on a cradle shows the ferrite rod, the copper coil and the chip inside the glass; the injector needle lies next to
 * it; a door reader stands at the thumb side, with short pulses between reader and chip.
 * Units: 1 = 1 cm, true size except the enlarged copy. Axes: +y up, +z towards the fingers.
 * Anchors: chip, copy, injector, reader. Pulses: ping (reader -> chip, green), id (chip -> reader, blue).
 */
DECK.model('chip-capsule', function (K) {
  var T = K.T, V = K.V, C = K.C, D = DECK.DSKIN(K), G = C.healthy;
  var root = new T.Group(), anchors = {}, X = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
  var H = D.hand({ wrist: V(0, 2.0, 0), fwd: V(0, -0.06, 1), up: V(0, 1, 0), thumb: -1, L: 18.5, curl: [0.22, 0.1, 0.12, 0.14, 0.17], spread: 0.9, thumbOut: 0.55 });
  var P = H.frame.P, f = H.frame.f;
  var sdf = D.sdf(H.prims.concat([{ ell: V(0, 2.5, -7), ax: X, r: [3.3, 2.4, 7.5], k: 2 }, { ell: V(0, 2.05, -0.8), ax: X, r: [2.9, 1.75, 2.4], k: 1.5 }, { clip: V(0, 0, -11), n: V(0, 0, -1) }, { clip: V(0, 0.15, 0), n: V(0, -1, 0), k: 0.3 }]));
  var skin = new T.Mesh(D.skin(sdf, { min: V(-9, 0, -11.2), max: V(12, 6, 20), cell: 0.26 }), K.skin());
  skin.renderOrder = 12; root.add(skin); K.ink(skin, K.SKIN.ink);

  /* the capsule (true size) in the web between thumb and index finger, 0.3 cm under the skin */
  var q = P(0.3, 0.21, 0.02), c = P(0.24, 0.0, 0.0);
  for (var i = 0; i < 40 && sdf(q.x, q.y, q.z) > -0.3; i++) q.lerp(c, 0.06);
  var cdir = f.clone().add(V(0.35, 0, 0)).normalize();
  function capsule(r, len, inner) {
    var g = new T.Group();
    var sh = new T.Mesh(new T.CapsuleGeometry(r, len - 2 * r, 10, 28), K.glass('#cfe3e0', { opacity: 0.3, rim: 2.6 })); sh.renderOrder = 11; g.add(sh);
    if (!inner) { var core = new T.Mesh(new T.CylinderGeometry(r * 0.55, r * 0.55, len * 0.7, 16), K.accent(G)); g.add(core); return g; }
    var rod = new T.Mesh(new T.CylinderGeometry(r * 0.32, r * 0.32, len * 0.62, 20), K.mat('polymer', { color: '#3b4250' })); rod.position.y = len * 0.08; g.add(rod);
    var rings = []; for (var k = 0; k < 34; k++) rings.push(K.matAt(V(0, -len * 0.2 + k * len * 0.017, 0), new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0))));
    g.add(K.instanced(new T.TorusGeometry(r * 0.42, r * 0.07, 6, 20), K.mat('copper'), rings));
    var chip = new T.Mesh(K.roundBox(r * 0.95, r * 0.3, r * 0.8, r * 0.04, 2), K.accent(G)); chip.position.y = -len * 0.32; g.add(chip);
    [-1, 1].forEach(function (sx) { g.add(new T.Mesh(K.tube(K.curveOf([V(sx * r * 0.3, -len * 0.3, 0), V(sx * r * 0.36, -len * 0.26, 0), V(sx * r * 0.42, -len * 0.21, 0)]), r * 0.03, { seg: 8, radial: 5 }), K.mat('gold'))); });
    return g;
  }
  var chipSmall = capsule(0.1, 1.2, false); chipSmall.position.copy(q); chipSmall.quaternion.copy(K.quatTo(cdir)); root.add(chipSmall);
  var glow = new T.Sprite(new T.SpriteMaterial({ map: K.tex.radial(), color: new T.Color(G), transparent: true, opacity: 0.6, depthWrite: false, depthTest: false }));
  glow.scale.setScalar(2.2); glow.position.copy(q); glow.renderOrder = 19; root.add(glow);
  anchors.chip = K.anchor(chipSmall, 0, 0, 0, 'chip');

  /* enlarged copy (x 8) on a cradle, and the injector beside it */
  var BX = 14.5, BZ = 0.5;
  var big = capsule(1.0, 12, true); big.position.set(BX, 2.15, BZ); big.rotation.x = Math.PI / 2; root.add(big);
  var cr = new T.Group(); root.add(cr);
  [-4, 4].forEach(function (dz) { var sh = new T.Shape(); sh.moveTo(-1.6, 0); sh.lineTo(1.6, 0); sh.lineTo(1.6, 1.6); sh.lineTo(0.95, 1.6); sh.absarc(0, 2.15, 1.04, -0.55, Math.PI + 0.55, true); sh.lineTo(-1.6, 1.6); sh.lineTo(-1.6, 0);
    var b = new T.Mesh(K.extrude(sh, 1.0, 0.06), K.mat('shell')); b.position.set(BX, 0, BZ + dz); cr.add(b); });
  K.ink(cr, { hull: 1.1, edges: 35 }); K.ink(big, { hull: 1.0, edges: false });
  anchors.copy = K.anchor(big, 1.0, 3.5, 0, 'copy');
  var dots = []; for (var dI = 1; dI < 14; dI++) dots.push(K.matAt(q.clone().lerp(V(BX - 1.2, 2.15, BZ - 1), dI / 14).add(V(0, Math.sin(dI / 14 * Math.PI) * 1.2, 0))));
  root.add(K.instanced(new T.SphereGeometry(0.09, 8, 6), K.basic(C.blue, { opacity: 0.6 }), dots));
  var inj = new T.Group(); inj.position.set(BX + 5, 0.62, BZ - 1); inj.rotation.x = Math.PI / 2; root.add(inj);
  var barrel = new T.Mesh(K.lathe([[0.5, -3.5], [0.6, -3.4], [0.6, 3.2], [0.5, 3.4], [0.25, 3.6], [0.25, 4.0]], 28), K.mat('shell', { color: '#f4f6fa' })); inj.add(barrel);
  var flange = new T.Mesh(K.roundBox(2.6, 0.25, 1.3, 0.1, 2), K.mat('shell')); flange.position.y = -3.45; inj.add(flange);
  var rod2 = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 2.5, 12), K.mat('steel')); rod2.position.y = -4.6; inj.add(rod2);
  var push = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 0.25, 24), K.mat('shell')); push.position.y = -5.9; inj.add(push);
  var needle = new T.Mesh(K.lathe([[0.13, 4.0], [0.13, 7.0], [0.02, 7.6], [0.0001, 7.6]], 16), K.mat('steel')); inj.add(needle);
  K.ink(inj, { hull: 1.0, edges: 35 });
  anchors.injector = K.anchor(inj, 0, 6.2, 0.15, 'injector');

  /* door reader standing at the thumb side */
  var rd = new T.Group(); rd.position.set(12.5, 0, 16); rd.rotation.y = 0.35; rd.scale.setScalar(0.75); root.add(rd);
  var foot = new T.Mesh(K.roundBox(5, 0.8, 4, 0.3, 3), K.mat('polymer')); foot.position.y = 0.4; rd.add(foot);
  var bodyR = new T.Mesh(K.roundBox(5, 9, 1.6, 0.6, 4), K.mat('shell')); bodyR.position.set(0, 5.3, -0.6); rd.add(bodyR);
  var led = new T.Mesh(new T.TorusGeometry(1.3, 0.16, 10, 40), K.accent(G)); led.position.set(0, 6.3, 0.25); rd.add(led);
  var face = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 0.1, 32), K.mat('polymer', { color: '#2e3442' })); face.rotation.x = Math.PI / 2; face.position.set(0, 6.3, 0.22); rd.add(face);
  K.ink(rd, { hull: 1.2, edges: 35 });
  anchors.reader = K.anchor(rd, 2.6, 8.5, 0, 'reader');

  /* pulses: reader -> chip (green), chip -> reader (blue) */
  var rp = new T.Vector3(); led.getWorldPosition(rp); rd.updateMatrixWorld(true); led.getWorldPosition(rp);
  var mid = q.clone().lerp(rp, 0.5).add(V(0, 2.2, 0));
  var ping = K.pulses(K.curveOf([rp, mid.clone().add(V(0, 0.4, 0.6)), q.clone()]), { color: G, count: 3, size: 0.28, speed: 6 });
  var id = K.pulses(K.curveOf([q.clone(), mid.clone().add(V(0, -0.4, -0.6)), rp]), { color: C.blue, count: 3, size: 0.28, speed: 6 });
  [ping, id].forEach(function (p) { root.add(p.group); p.group.traverse(function (m) { if (m.material) m.material.depthTest = false; }); });
  return { group: root, anchors: anchors, pulses: { ping: ping, id: id }, view: { az: 22, el: 52, zoom: 1, target: [0, 0, 0] } };
});
