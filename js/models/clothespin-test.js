/* Model "clothespin-test" (slide 6). One idea: the clothespin test is a prosthetic hand moving three spring clothespins
 * from a low horizontal bar to a high vertical bar against the clock; the card prints the times (about 4 s healthy adults,
 * 28 s sensors in the muscle, 40 s sensors on the skin).
 * Contents: test board with a low horizontal bar on two posts (running obliquely so the pins show their side profile)
 * and a tall vertical bar; three spring clothespins (two tapered prongs, steel coil, jaw open round the bar): one still
 * on the low bar, one pinched in the prosthetic fingers, one clipped to the vertical bar; a dotted arc with an
 * arrowhead from bar to bar; the prosthesis in the look of slide 5 (socket, elbow plates, forearm shell, wrist, hand);
 * a stopwatch whose hand stands at 28 s; a standing result card with three labelled bars (0.55 cm per second).
 * Units: 1 = 1 cm. Pins drawn 9.7 cm (real about 7), prosthesis drawn 1.1x, stopwatch about 1.4x, so they read.
 * +y up, front +z. Anchors: pins, hand. Parts: arm, watch, path, card.
 * assemble: the arm reaches in from the right. update: the hand carries the pin to and fro along the arc. */
DECK.model('clothespin-test', function (K) {
  var T = K.T, V = K.V, C = K.C, AK = DECK.AK;
  var root = new T.Group(), anchors = {};
  var WOOD = '#d9a862', BARY = 10, HX = -16, HZ = -3, PS = 1.35;
  function textPlane(w, h, pw, ph, draw) {
    var cv = document.createElement('canvas'); cv.width = pw; cv.height = ph; draw(cv.getContext('2d'), pw, ph);
    var tex = new T.CanvasTexture(cv); tex.anisotropy = 8; if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
    var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true })); m.userData.noInk = true; return m;
  }

  /* ---------- board, low bar on two posts (oblique), tall vertical bar ---------- */
  var rig = new T.Group(); root.add(rig);
  var base = new T.Mesh(K.roundBox(46, 2.0, 24, 0.6, 4), K.mat('shell', { color: '#eef0f4' })); base.position.set(-2, -1.0, -1); rig.add(base);
  var LC = V(3, 0, -1), LD = V(0.72, 0, -0.69).normalize(), LL = 17;
  [-1, 1].forEach(function (s) {
    var post = new T.Mesh(K.lathe([[0.0001, 0], [1.6, 0], [1.6, 0.45], [1.0, 0.9], [0.7, 1.4], [0.7, BARY - 0.2], [0.9, BARY + 0.1], [0.9, BARY + 0.9], [0.0001, BARY + 1.0]], 32), K.mat('steel'));
    post.position.copy(LC).addScaledVector(LD, s * LL / 2); rig.add(post);
  });
  var low = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, LL, 28), K.mat('steel')); low.quaternion.copy(K.quatTo(LD)); low.position.copy(LC).setY(BARY + 0.5); rig.add(low);
  var foot = new T.Mesh(K.roundBox(6, 1.4, 6, 0.4, 3), K.mat('polymer')); foot.position.set(HX, 0.7, HZ); rig.add(foot);
  var high = new T.Mesh(K.lathe([[0.0001, 1.4], [0.5, 1.4], [0.5, 29.6], [0.38, 30], [0.0001, 30.1]], 28), K.mat('steel')); high.position.set(HX, 0, HZ); rig.add(high);
  for (var s = 0; s < 4; s++) { var sw = K.screw(0.45, { mat: K.mat('steel') }); sw.position.set(HX + (s % 2 ? 2.2 : -2.2), 1.4, HZ + (s < 2 ? 2.2 : -2.2)); rig.add(sw); }
  K.ink(rig, { hull: 1.5, edges: 34 });

  /* ---------- spring clothespin: jaw tip at the origin, handles along +y, width along x, prongs split along z ---------- */
  var prongShape = (function () {
    var o = [[0, 0.05], [0, 0.42], [0.5, 0.62], [2.6, 0.72], [3.7, 0.72], [7.2, 0.4], [7.2, 0.14], [3.8, 0.1], [3.1, 0.03], [1.55, 0.05], [1.35, 0.22], [1.05, 0.33], [0.75, 0.33], [0.5, 0.22], [0.36, 0.05]];
    return new T.Shape(o.map(function (p) { return new T.Vector2(-p[1], p[0]); }));
  })();
  var prongGeo = new T.ExtrudeGeometry(prongShape, { depth: 1.0, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 4 });
  prongGeo.translate(0, 0, -0.5);
  var coilGeo = K.tube(K.helix(0.5, 0.17, 5), 0.06, { seg: 120, radial: 6 });
  function pin(open) {
    var g = new T.Group(), inner = new T.Group(); inner.scale.setScalar(PS); g.add(inner);
    [-1, 1].forEach(function (sd) {
      var pr = new T.Mesh(prongGeo, K.mat('shell', { color: WOOD, roughness: 0.75 })); pr.rotation.y = Math.PI / 2; if (sd < 0) pr.scale.x = -1;
      var hinge = new T.Group(); hinge.position.y = 3.4; hinge.rotation.x = -sd * (open || 0); pr.position.y = -3.4; hinge.add(pr); inner.add(hinge);
    });
    var coil = new T.Mesh(coilGeo, K.mat('steel')); coil.rotation.z = Math.PI / 2; coil.position.set(0.42, 3.4, 0); inner.add(coil);
    [-1, 1].forEach(function (sd) {   // spring legs pressing on the handles
      var leg = new T.Mesh(K.tube(K.curveOf([[0, 3.4, sd * 0.5], [0, 4.4, sd * 0.8], [0, 5.4, sd * 0.78]]), 0.05, { seg: 16, radial: 6 }), K.mat('steel')); inner.add(leg);
    });
    K.ink(g, { hull: 1.3, edges: 40 });
    return g;
  }
  var NOTCH = 0.9 * PS;
  function onBar(g, barPt, widthDir, bodyDir) {
    var X = widthDir.clone().normalize(), Y = bodyDir.clone(); Y.sub(X.clone().multiplyScalar(Y.dot(X))).normalize(); var Z = X.clone().cross(Y);
    g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z)); g.position.copy(barPt).addScaledVector(Y, -NOTCH); return g;
  }
  var pins = new T.Group(); root.add(pins);
  var lowPt = LC.clone().addScaledVector(LD, -3.5).setY(BARY + 0.5);
  var p1 = onBar(pin(0.07), lowPt, LD, V(0, 1, 0)); pins.add(p1);
  var p3 = onBar(pin(0.07), V(HX, 19, HZ), V(0, 1, 0), V(1, 0.15, 0.55)); pins.add(p3);
  anchors.pins = K.anchor(p3, 0, 3.4 * PS, 0, 'pins');

  /* ---------- dotted arc from the low bar to the vertical bar, with an arrowhead ---------- */
  var P0 = LC.clone().addScaledVector(LD, 3.5).setY(BARY + 1.5), P1 = V(HX + 0.6, 26, HZ + 0.4);
  var path = new T.QuadraticBezierCurve3(P0, V((P0.x + P1.x) / 2 + 2, 35, (P0.z + P1.z) / 2 + 2), P1);
  var pathG = new T.Group(); root.add(pathG);
  var dots = [], NDOT = 28;
  for (var d = 1; d < NDOT; d++) dots.push(K.matAt(path.getPoint(d / NDOT * 0.93), new T.Quaternion(), V(1, 1, 1)));
  var dotMesh = K.instanced(new T.SphereGeometry(0.34, 12, 8), K.basic(C.muscle), dots); dotMesh.userData.noInk = true; pathG.add(dotMesh);
  var tip = path.getPoint(0.995), tan = path.getTangent(0.97);
  var head = new T.Mesh(new T.ConeGeometry(1.0, 2.3, 24), K.basic(C.muscle)); head.position.copy(tip).addScaledVector(tan, -1.0); head.quaternion.copy(K.quatTo(tan)); head.userData.noInk = true; pathG.add(head);

  /* ---------- prosthesis (slide 5 look); 1 = 10 cm inside armG, drawn 1.1x ---------- */
  var armG = new T.Group(); armG.scale.setScalar(11); root.add(armG);
  var BEND = 1.5, pr = AK.prosthesis(K, { bend: BEND, len: 2.2, handTurn: 0,
    hand: { curls: [[0.55, 0.65, 0.4], [0.75, 0.85, 0.5], [1.05, 1.15, 0.75], [1.15, 1.2, 0.75]], thumb: [-0.46, 0, -0.05], thumbCurl: [0.1, 0.15, 0.1] } });
  var sockM = K.mat('shell', { color: '#e3e9f3', side: T.DoubleSide });
  var sock = new T.Mesh(K.lathe(K.smoothProfile([[0.0001, 0.17], [0.26, 0.17], [0.34, 0.32], [0.41, 0.7], [0.46, 1.1], [0.49, 1.38]], 40).concat([[0.51, 1.42], [0.49, 1.46], [0.45, 1.4], [0.41, 1.0]]), 56), sockM);
  pr.group.add(sock);
  var adapter = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.12, 36), K.mat('steel')); adapter.position.y = 0.21; pr.group.add(adapter);
  var band = new T.Mesh(new T.TorusGeometry(0.455, 0.012, 8, 56), K.mat('polymer')); band.rotation.x = Math.PI / 2; band.position.y = 1.1; pr.group.add(band);
  var Fw = V(-1, -0.22, 0.42).normalize(), G = V(0.15, 0.5, -1); G.sub(Fw.clone().multiplyScalar(G.dot(Fw))).normalize();
  var Yw = Fw.clone().multiplyScalar(-Math.cos(BEND)).addScaledVector(G, Math.sin(BEND));
  var Zw = Fw.clone().multiplyScalar(Math.sin(BEND)).addScaledVector(G, Math.cos(BEND)), Xb = Yw.clone().cross(Zw);
  pr.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(Xb, Yw, Zw)); armG.add(pr.group);
  /* turn the hand about the forearm: thumb up, palm toward the viewer, so the pinch shows from the side */
  var h = pr.hand, best = -9, bestA = 0, o0 = V(), ax = V(), az2 = V();
  for (var ta = -Math.PI; ta < Math.PI; ta += 0.05) {
    h.group.rotation.y = ta; root.updateMatrixWorld(true); h.group.getWorldPosition(o0);
    ax.copy(h.group.localToWorld(V(1, 0, 0))).sub(o0).normalize(); az2.copy(h.group.localToWorld(V(0, 0, 1))).sub(o0).normalize();
    var sc = ax.dot(V(0, 1, 0.15).normalize()) + 0.35 * az2.dot(V(0, 0, 1)); if (sc > best) { best = sc; bestA = ta; }
  }
  h.group.rotation.y = bestA; root.updateMatrixWorld(true);
  AK.pinch(h, 1.2);
  K.ink(armG, { hull: 1.6, edges: 34 });
  root.updateMatrixWorld(true);
  var ti = h.tips.index.getWorldPosition(V()), tt = h.tips.thumb.getWorldPosition(V());
  var gap = ti.distanceTo(tt), mid = ti.clone().add(tt).multiplyScalar(0.5), pinchD = tt.clone().sub(ti).normalize();
  var jaw = V(-1, -0.25, 0.1); jaw.sub(pinchD.clone().multiplyScalar(jaw.dot(pinchD))).normalize();
  var p2 = pin(0.1), bx = jaw.clone().negate(), bz = pinchD, by = bz.clone().cross(bx).normalize();
  p2.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(by, bx, bz));
  p2.position.copy(mid).addScaledVector(bx, -6.3 * PS);
  var want = path.getPoint(0.5), shift = want.clone().sub(p2.position);
  armG.position.add(shift); p2.position.add(shift);
  root.add(p2); root.updateMatrixWorld(true); h.group.attach(p2);
  if (/debug=1/.test(location.search)) console.info('pin gap', gap.toFixed(2));
  var END = armG.position.clone();
  anchors.hand = K.anchor(pr.fore, 0, -1.2, 0.3, 'hand');

  /* ---------- stopwatch on a stand: hand at 28 s, red sweep 0..28 s ---------- */
  var watch = new T.Group(); watch.position.set(16, 0, 6); watch.rotation.y = -0.1; root.add(watch);
  var stand = new T.Mesh(K.roundBox(6, 0.8, 4.4, 0.3, 3), K.mat('polymer')); stand.position.set(0, 0.4, -0.6); watch.add(stand);
  var prop = new T.Mesh(K.roundBox(3.2, 6, 0.6, 0.25, 3), K.mat('polymer')); prop.position.set(0, 3.4, -1.9); prop.rotation.x = -0.25; watch.add(prop);
  var face = new T.Group(); face.position.set(0, 5.6, -0.6); face.rotation.x = -0.12; watch.add(face);
  var R = 4.2;
  var body = new T.Mesh(K.lathe([[0.0001, -0.8], [R * 0.92, -0.8], [R, -0.5], [R, 0.4], [R * 0.96, 0.62], [0.0001, 0.62]], 64), K.mat('steel')); body.rotation.x = Math.PI / 2; face.add(body);
  var dial = new T.Mesh(new T.CircleGeometry(R * 0.86, 64), K.mat('shell', { color: '#fbfcfe' })); dial.position.z = 0.64; face.add(dial);
  var ticks = [];
  for (var i = 0; i < 60; i++) { var a = Math.PI / 2 - i / 60 * Math.PI * 2, L = i % 5 ? 0.3 : 0.6; ticks.push(K.matAt(V(Math.cos(a) * (R * 0.8 - L / 2), Math.sin(a) * (R * 0.8 - L / 2), 0.66), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), a - Math.PI / 2), V(1, L, 1))); }
  var tickMesh = K.instanced(new T.BoxGeometry(0.09, 1, 0.02), K.basic(C.dark), ticks); tickMesh.userData.noInk = true; face.add(tickMesh);
  var sweep = 28 / 60 * Math.PI * 2;
  var arc = new T.Mesh(new T.RingGeometry(R * 0.36, R * 0.62, 64, 1, Math.PI / 2 - sweep, sweep), K.accent(C.muscle, { emissiveIntensity: 0.25 })); arc.position.z = 0.67; arc.userData.noInk = true; face.add(arc);
  var a28 = Math.PI / 2 - sweep;
  var hand28 = new T.Mesh(K.roundBox(0.16, 3.2, 0.05, 0.03, 2), K.basic(C.dark)); hand28.position.set(Math.cos(a28) * 1.3, Math.sin(a28) * 1.3, 0.74); hand28.rotation.z = a28 - Math.PI / 2; hand28.userData.noInk = true; face.add(hand28);
  var hub = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.12, 20), K.mat('steel')); hub.rotation.x = Math.PI / 2; hub.position.z = 0.78; face.add(hub);
  var stem = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 0.8, 20), K.mat('steel')); stem.position.y = R + 0.3; face.add(stem);
  var crown = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 0.6, 28), K.mat('steel')); crown.position.y = R + 0.95; face.add(crown);
  var ringM = new T.Mesh(new T.TorusGeometry(0.75, 0.16, 10, 28), K.mat('steel')); ringM.position.y = R + 1.9; face.add(ringM);
  var side = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, 0.7, 20), K.mat('steel')); side.position.set(Math.cos(Math.PI / 4) * (R + 0.2), Math.sin(Math.PI / 4) * (R + 0.2), 0); side.rotation.z = -Math.PI / 4; face.add(side);
  K.ink(watch, { hull: 1.5, edges: 36 });

  /* ---------- standing result card: three labelled bars, 0.55 cm per second, shortest on top ---------- */
  var card = new T.Group(); card.position.set(-44, -2, 11); card.rotation.y = -0.3;   /* left of the high bar's foot, so the card hides no part of the stand */ root.add(card);
  var CW = 40, CH = 19.5;   /* wide enough for 'healthy adults (Kyberd 2018)' with a clear right margin */
  var cfoot = new T.Mesh(K.roundBox(CW * 0.7, 1.0, 6, 0.3, 3), K.mat('shell', { color: '#dfe4eb' }));   /* light foot: it must not read as a fourth bar */ cfoot.position.set(0, 0.5, -1.2); card.add(cfoot);
  var face = new T.Group(); face.position.set(0, 1.0 + CH / 2, -0.6); face.rotation.x = -0.1; card.add(face);
  face.add(new T.Mesh(K.roundBox(CW, CH, 0.5, 0.45, 3), K.mat('shell', { color: '#fbfcfe' })));
  /* a label given as a list: the first wording that fits the card, else the last one (shrunk to fit as a last resort) */
  var ROWS = [[4, C.healthy, 'about 4 s', ['healthy adults (Kyberd 2018)', 'healthy adults, other study']], [28, C.muscle, '28 s', 'sensors in the muscle'], [40, C.blue, '40 s', ['sensors on the skin (2 patients)', 'skin sensors (2 patients)']]];
  var M0 = 1.5, BAR = 2.3, rowT = function (i) { return CH / 2 - 2.4 - i * 6.4; };   /* each bar sits BAR below its own label, well away from the next row's label */
  var PX = 2048, PPC = PX / CW;
  var txt = textPlane(CW, CH, PX, Math.round(CH * PPC), function (c, w, hh) {
    ROWS.forEach(function (r, i) {
      var y = (CH / 2 - rowT(i)) * PPC, x = M0 * PPC;
      c.textBaseline = 'middle'; c.font = '700 ' + Math.round(2.45 * PPC) + 'px "PT Sans", Arial, sans-serif'; c.fillStyle = r[1]; c.fillText(r[2], x, y);
      var w1 = c.measureText(r[2] + ' ').width, fs = 2.0 * PPC, room = (CW - M0 - 1.4) * PPC - w1, labs = [].concat(r[3]), lab = labs[labs.length - 1];
      c.font = '500 ' + Math.round(fs) + 'px "PT Sans", Arial, sans-serif'; c.fillStyle = '#2a3346';
      for (var q = 0; q < labs.length; q++) if (c.measureText('   ' + labs[q]).width <= room) { lab = labs[q]; break; }
      var lw = c.measureText('   ' + lab).width; if (lw > room) c.font = '500 ' + Math.floor(fs * room / lw) + 'px "PT Sans", Arial, sans-serif';
      c.fillText('   ' + lab, x + w1, y);
    });
  });
  txt.position.z = 0.27; face.add(txt);
  var zTop = rowT(0) - BAR + 1.4, zBot = rowT(2) - BAR - 1.4, zero = new T.Mesh(K.roundBox(0.14, zTop - zBot, 0.1, 0.04, 2), K.basic(C.dark)); zero.position.set(-CW / 2 + M0 - 0.25, (zTop + zBot) / 2, 0.3); zero.userData.noInk = true; face.add(zero);
  ROWS.forEach(function (r, i) {
    var len = r[0] * 0.55, y = rowT(i) - BAR;
    var bar = new T.Mesh(K.roundBox(len, 1.8, 0.4, 0.25, 3), K.accent(r[1], { emissiveIntensity: 0.2 })); bar.position.set(-CW / 2 + M0 + len / 2, y, 0.4); face.add(bar);
  });
  K.ink(card, { hull: 1.4, edges: 36 });

  function ez(t) { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }
  var START = V(26, 6, 0), base0 = path.getPoint(0.5), off = V(), ph = 0;
  function carry(u) { return path.getPoint(u).sub(base0); }
  return {
    group: root, anchors: anchors, parts: { arm: armG, watch: watch, path: pathG, card: card }, pulses: {},
    view: { az: -16, el: 17, zoom: 1.0, target: [0, 0, 0] },
    assemble: function (p) { var a = ez((p - 0.1) / 0.85); off.copy(START).multiplyScalar(1 - a); armG.position.copy(END).add(off).add(carry(0.5 + 0.2 * Math.sin(ph))); pathG.userData.fade = ez((p - 0.7) / 0.3); },
    update: function (t) { ph = t * 0.8; armG.position.copy(END).add(off).add(carry(0.5 + 0.2 * Math.sin(ph))); }
  };
});
