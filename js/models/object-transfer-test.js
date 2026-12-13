/* Model "object-transfer-test" (slide 19, Paper 3). Idea: the test: carry an object from the start area to a raised
 * platform as fast as possible; with touch the time per object halves (20.9 s -> 10.2 s).
 * A table: start area (marked) with the test objects ball and cup, the five-finger robot hand of slide 18 (on its arm,
 * clamped to the table) carrying the block along a dotted arc to the raised platform; two stopwatches on the table: grey 20.9 s (without touch),
 * place colour 10.2 s (with touch). Units: 1 = 10 cm.
 * Anchors: objects, platform, hand, slow, fast. Parts: robot, watches. assemble(p): the robot rises in, the watches
 * pop up after it.
 */
DECK.model('object-transfer-test', function (K) {
  var T = K.T, V = K.V, C = K.C, H = DECK.C3;
  var root = new T.Group(), anchors = {};
  var TY = 1.1, TW = 9.6, TD = 4.8;

  /* table */
  var table = new T.Group(); root.add(table);
  var top = new T.Mesh(K.roundBox(TW, 0.32, TD, 0.08, 4), K.mat('shell', { color: '#e9e2d6', roughness: 0.6 })); top.position.y = TY - 0.16; table.add(top);
  var plinth = new T.Mesh(K.roundBox(TW - 0.5, TY - 0.32, TD - 0.5, 0.1, 3), K.mat('shell', { color: '#d6cec1' })); plinth.position.y = (TY - 0.32) / 2; table.add(plinth);
  K.ink(table, { hull: 1.6, edges: 30 });

  /* start area with the ball and the cup (the block is in the robot hand) */
  var start = new T.Group(); root.add(start);
  var SX0 = -4.3, SX1 = -1.9, SZ0 = -0.9, SZ1 = 1.5, lm = K.mat('shell', { color: C.light2 });
  [[SX0, SX1, SZ0, SZ0], [SX0, SX1, SZ1, SZ1], [SX0, SX0, SZ0, SZ1], [SX1, SX1, SZ0, SZ1]].forEach(function (e) {
    var bar = new T.Mesh(new T.BoxGeometry(Math.abs(e[1] - e[0]) + 0.08, 0.02, Math.abs(e[3] - e[2]) + 0.08), lm); bar.position.set((e[0] + e[1]) / 2, TY + 0.01, (e[2] + e[3]) / 2); bar.userData.noInk = true; start.add(bar);
  });
  var ball = new T.Mesh(new T.SphereGeometry(0.36, 40, 28), K.mat('ceramic', { color: '#e9edf4' })); ball.position.set(-2.6, TY + 0.36, 0.85); start.add(ball);
  var cupM = K.mat('ceramic', { color: '#dfe6f1' });
  var cup = new T.Mesh(K.lathe([[0.0001, 0], [0.3, 0], [0.33, 0.04], [0.36, 0.72], [0.33, 0.72], [0.3, 0.08], [0.0001, 0.08]], 48), cupM); cup.position.set(-3.55, TY, 0.45); start.add(cup);
  var hdl = new T.Mesh(new T.TorusGeometry(0.17, 0.045, 10, 28, Math.PI * 1.2), cupM); hdl.position.set(-3.55 - 0.36, TY + 0.38, 0.45); hdl.rotation.z = Math.PI * 0.4; start.add(hdl);
  var ring = new T.Mesh(new T.TorusGeometry(0.42, 0.03, 8, 48), K.mat('shell', { color: C.light2 })); ring.rotation.x = Math.PI / 2; ring.position.set(-2.9, TY + 0.03, -0.25); start.add(ring);   // where the block stood
  K.ink(start, { hull: 1.4, edges: 30 });
  anchors.objects = K.anchor(start, -3.55, TY + 0.72, 0.45, 'objects');

  /* raised platform */
  var plat = new T.Group(); root.add(plat);
  var PX = 2.9, PH = 1.3;
  var box = new T.Mesh(K.roundBox(1.9, PH, 1.9, 0.08, 4), K.mat('shell', { color: '#dfe5ee' })); box.position.set(PX, TY + PH / 2, 0.2); plat.add(box);
  var lid = new T.Mesh(K.roundBox(2.0, 0.08, 2.0, 0.03, 3), K.mat('shell', { color: '#cbd5e3' })); lid.position.set(PX, TY + PH + 0.04, 0.2); plat.add(lid);
  K.ink(plat, { hull: 1.5, edges: 30 });
  anchors.platform = K.anchor(plat, PX + 0.85, TY + PH + 0.08, 0.6, 'platform');

  /* dotted arc from the start area to the platform */
  var arc = new T.QuadraticBezierCurve3(V(-2.9, TY + 0.55, -0.25), V(0.2, TY + 4.4, 0.0), V(PX, TY + PH + 0.6, 0.2));
  var dm = []; for (var i = 1; i < 26; i++) { if (i > 10 && i < 15) continue; dm.push(K.matAt(arc.getPointAt(i / 26))); }
  var dots = K.instanced(new T.SphereGeometry(0.06, 10, 8), K.basic('#8ea3c4'), dm); dots.userData.noInk = true; root.add(dots);
  var head = new T.Mesh(new T.ConeGeometry(0.16, 0.36, 20), K.basic('#8ea3c4')); head.position.copy(arc.getPointAt(0.985)); head.quaternion.copy(K.quatTo(arc.getTangentAt(0.985))); head.userData.noInk = true; root.add(head);

  /* robot: arm clamped to the back of the table; the five-finger hand of slide 18 (ported from robot-arm.js, same
   * design) pinches the test block between thumb and index / middle fingertips, on the arc above the table */
  var robot = new T.Group(); root.add(robot);
  function buildHand() {
    var g = new T.Group(), W = 0.8, HP = 0.85, TT = 0.26, ft = 0.16;
    var shellM = K.mat('shell'), tipM = K.mat('rubber', { color: '#475064' }), jointM = K.mat('steel', { roughness: 0.3 }), plateM = K.mat('carbon');
    var sensM = K.accent(C.brain, { emissiveIntensity: 0.6 });
    var palm = new T.Mesh(K.roundBox(W, HP, TT, 0.07, 5), shellM); palm.position.set(0, HP / 2, 0); g.add(palm);
    var back = new T.Mesh(K.roundBox(W * 0.78, HP * 0.7, 0.04, 0.02, 3), plateM); back.position.set(0, HP * 0.45, -TT / 2 - 0.01); g.add(back);
    var pad = new T.Mesh(K.roundBox(W * 0.8, HP * 0.62, 0.04, 0.02, 3), K.mat('rubber', { color: '#7d879b' })); pad.position.set(0.02, HP * 0.42, TT / 2 + 0.005); g.add(pad);
    var knuck = new T.Mesh(K.roundBox(W + 0.04, 0.16, TT + 0.05, 0.06, 4), K.mat('polymer')); knuck.position.set(0, HP - 0.06, 0.0); g.add(knuck);
    var wrist = new T.Mesh(K.lathe([[0.0001, -0.3], [0.3, -0.3], [0.31, -0.26], [0.27, -0.2], [0.24, -0.06], [0.3, -0.02], [0.3, 0.06], [0.0001, 0.06]], 48), K.mat('steel', { roughness: 0.35 })); g.add(wrist);
    var rings = [], tips = [], lastSegs = [];
    function digit(pos, lens, curls, w) {
      var grp = new T.Group(); grp.position.copy(pos); g.add(grp); grp.userData.joints = [];
      var parent = grp;
      lens.forEach(function (L, i) {
        var j = new T.Group(); j.rotation.x = curls[i]; parent.add(j); grp.userData.joints.push(j);   // + flexes toward the palm side (+z)
        var kn = new T.Mesh(new T.CylinderGeometry(ft * 0.42, ft * 0.42, w * 1.06, 20), jointM); kn.rotation.z = Math.PI / 2; j.add(kn);
        if (i === 0) { var ring = new T.Mesh(new T.CylinderGeometry(ft * 0.62, ft * 0.62, w * 0.82, 28), sensM); ring.rotation.z = Math.PI / 2; j.add(ring); rings.push(ring); }
        var seg = new T.Mesh(K.roundBox(w, L - 0.04, ft, Math.min(0.06, ft * 0.42), 3), shellM); seg.position.y = L / 2; j.add(seg);
        var pl = new T.Mesh(K.roundBox(w * 0.66, (L - 0.04) * 0.6, 0.012, 0.005, 2), plateM); pl.position.set(0, L / 2, -ft / 2 - 0.004); j.add(pl);
        if (i === lens.length - 1) {
          var tp = new T.Mesh(K.roundBox(w * 0.86, L * 0.6, 0.03, 0.012, 3), tipM); tp.position.set(0, L * 0.58, ft / 2 + 0.008); j.add(tp);
          var tip = new T.Object3D(); tip.position.set(0, L * 0.62, ft / 2 + 0.025); j.add(tip); tips.push(tip); lastSegs.push(j);
        }
        var nx = new T.Group(); nx.position.y = L; j.add(nx); parent = nx;
      });
      return grp;
    }
    var FX = [-0.29, -0.095, 0.1, 0.29], FL = [[0.4, 0.25, 0.19], [0.44, 0.27, 0.2], [0.41, 0.25, 0.19], [0.32, 0.21, 0.17]];
    var CU = [[0.42, 0.5, 0.32], [0.5, 0.52, 0.36], [0.85, 0.8, 0.55], [0.95, 0.85, 0.55]];
    FX.forEach(function (x, i) { digit(V(x, HP + 0.075, 0), FL[i], CU[i], 0.17); });   // base joints clear of the knuckle bar, so the sensor rings show
    var tMount = new T.Mesh(K.roundBox(0.2, 0.3, 0.2, 0.07, 4), K.mat('polymer')); tMount.position.set(-W / 2 - 0.05, 0.26, 0.06); g.add(tMount);
    var thumb = digit(V(-W / 2 - 0.08, 0.3, 0.1), [0.34, 0.27, 0.22], [0, 0.3, 0.3], 0.19);
    /* block held between the index / middle fingertips and the thumb */
    g.updateMatrixWorld(true);
    var i1 = tips[0].getWorldPosition(V(0, 0, 0)), i2 = tips[1].getWorldPosition(V(0, 0, 0)), P = i1.lerp(i2, 0.4);
    var n = V(0, 0, 1).transformDirection(lastSegs[0].matrixWorld).add(V(0, 0, 1).transformDirection(lastSegs[1].matrixWorld)).normalize();
    var E = 0.3, cubeC = P.clone().addScaledVector(n, E / 2 + 0.012), tgt = P.clone().addScaledVector(n, E + 0.03);
    var tTip = tips[4], tSeg = lastSegs[4], j1 = thumb.userData.joints[1], j2 = thumb.userData.joints[2], best = null, a = V(0, 0, 0), tn = V(0, 0, 0);
    for (var ex = -0.4; ex <= 1.6; ex += 0.1) for (var ey = -1.2; ey <= 1.21; ey += 0.2) for (var ez = 0; ez <= 2.01; ez += 0.1) for (var cu = 0.1; cu <= 0.75; cu += 0.2) {
      thumb.rotation.set(ex, ey, ez); j1.rotation.x = cu; j2.rotation.x = cu * 0.8; thumb.updateMatrixWorld(true);
      tTip.getWorldPosition(a); tn.set(0, 0, 1).transformDirection(tSeg.matrixWorld);
      var cost = a.distanceTo(tgt) + 0.12 * (1 + tn.dot(n));
      if (!best || cost < best.c) best = { c: cost, ex: ex, ey: ey, ez: ez, cu: cu };
    }
    thumb.rotation.set(best.ex, best.ey, best.ez); j1.rotation.x = best.cu; j2.rotation.x = best.cu * 0.8;
    var cube = new T.Mesh(K.roundBox(E, E, E, 0.035, 3), K.mat('shell', { color: '#d9c39a', roughness: 0.7 })); cube.position.copy(cubeC); cube.quaternion.copy(K.quatTo(n)); g.add(cube);
    return { group: g, rings: rings, tips: tips, cubeC: cubeC.clone(), palmPt: V(0, HP * 0.42, TT / 2 + 0.08) };
  }
  var HS = 1.8, hand = buildHand();   // hand 1.8x the slide-18 local units: palm 14 cm, block 5.4 cm
  var d = V(-0.72, -0.5, 0.42).normalize(), zA = V(0.1, -0.45, 1); zA.addScaledVector(d, -zA.dot(d)).normalize(); var xA = d.clone().cross(zA);
  hand.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(xA, d, zA)); hand.group.scale.setScalar(HS);
  var P = arc.getPointAt(0.42);
  hand.group.position.copy(P).sub(hand.cubeC.clone().multiplyScalar(HS).applyQuaternion(hand.group.quaternion));
  robot.add(hand.group); K.ink(hand.group, { hull: 1.5, edges: 34 });
  var WR = hand.group.position.clone().addScaledVector(d, -0.3 * HS), EL = WR.clone().add(V(1.7, 1.25, -0.9)), SH = EL.clone().add(V(1.2, -1.1, -0.5));
  var arm = new T.Group(); robot.add(arm);
  var BX = SH.x, BZ = SH.z;
  var clamp = new T.Mesh(K.roundBox(1.1, 0.25, 1.1, 0.06, 3), K.mat('polymer')); clamp.position.set(BX, TY + 0.125, BZ); arm.add(clamp);
  for (var s = 0; s < 4; s++) { var sc = K.screw(0.05); sc.position.set(BX + (s % 2 ? 0.4 : -0.4), TY + 0.25, BZ + (s > 1 ? 0.4 : -0.4)); arm.add(sc); }
  var post = new T.Mesh(K.lathe(K.smoothProfile([[0.0001, 0], [0.3, 0], [0.22, 0.3], [0.2, 1.0], [0.24, SH.y - TY - 0.45], [0.0001, SH.y - TY - 0.3]], 30), 40), K.mat('shell')); post.position.set(BX, TY + 0.25, BZ); arm.add(post);
  arm.add(H.joint(K, SH, V(0, 0, 1), 0.44, 0.5));
  arm.add(H.link(K, SH, EL, 0.4, 0.36));
  arm.add(H.joint(K, EL, V(0, 0, 1), 0.38, 0.42));
  arm.add(H.link(K, EL, WR, 0.36, 0.3));
  K.ink(arm, { hull: 1.6, edges: 32 });
  root.updateMatrixWorld(true);
  anchors.hand = K.anchor(root, 0, 0, 0, 'hand'); anchors.hand.position.copy(hand.group.localToWorld(V(0.38, 0.5, -0.1)));

  /* two stopwatches on the table */
  function stopwatch(text, col, x, z) {
    var g = new T.Group(); g.position.set(x, TY, z); g.rotation.y = -0.25;
    var R = 0.62, cy = R + 0.12;
    var body = new T.Mesh(K.lathe([[0.0001, -0.16], [R - 0.06, -0.16], [R, -0.1], [R, 0.08], [R - 0.05, 0.13], [0.0001, 0.13]], 64), K.mat('metal', { color: '#c9ced8', roughness: 0.3 }));
    body.rotation.x = Math.PI / 2; body.position.y = cy; g.add(body);
    var bez = new T.Mesh(new T.TorusGeometry(R - 0.05, 0.045, 12, 64), K.mat('steel')); bez.position.set(0, cy, 0.13); g.add(bez);
    var face = H.textPlane(K, (R - 0.08) * 2, (R - 0.08) * 2, 512, 512, function (c, w, h) {
      c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); c.fillStyle = '#fbfcfe'; c.fill();
      c.strokeStyle = '#41506b'; for (var k = 0; k < 60; k++) { var a = k / 60 * Math.PI * 2, r0 = k % 5 ? 222 : 200; c.lineWidth = k % 5 ? 3 : 7; c.beginPath(); c.moveTo(w / 2 + Math.sin(a) * r0, h / 2 - Math.cos(a) * r0); c.lineTo(w / 2 + Math.sin(a) * 240, h / 2 - Math.cos(a) * 240); c.stroke(); }
      c.fillStyle = col; c.font = '700 132px "PT Sans", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 10);
      c.font = '600 54px "PT Sans", Arial, sans-serif'; c.fillText('s', w / 2, h / 2 + 110);
    });
    face.position.set(0, cy, 0.135); g.add(face);
    var crown = new T.Mesh(K.lathe([[0.0001, 0], [0.09, 0], [0.09, 0.12], [0.13, 0.14], [0.13, 0.24], [0.0001, 0.26]], 24), K.mat('steel')); crown.position.y = cy + R - 0.02; g.add(crown);
    var btn = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.14, 16), K.mat('steel')); btn.position.set(R * 0.7, cy + R * 0.7, 0); btn.rotation.z = -Math.PI / 4; g.add(btn);
    var foot = new T.Mesh(K.roundBox(0.7, 0.12, 0.5, 0.05, 3), K.mat('polymer')); foot.position.y = 0.06; g.add(foot);
    var ac = new T.Mesh(new T.TorusGeometry(R + 0.01, 0.03, 8, 64), col === '#5c6577' ? K.mat('polymer') : K.accent(col, { emissiveIntensity: 0.5 })); ac.position.set(0, cy, -0.02); g.add(ac);
    K.ink(g, { hull: 1.4, edges: 35 });
    return g;
  }
  var watches = new T.Group(); root.add(watches);
  var slow = stopwatch('20.9', '#5c6577', -0.6, 1.5), fast = stopwatch('10.2', C.brain, 1.6, 1.7); slow.scale.setScalar(1.4); fast.scale.setScalar(1.4);
  watches.add(slow, fast);
  anchors.slow = K.anchor(slow, -0.1, 0.1, 0.3, 'slow');
  anchors.fast = K.anchor(fast, 0.1, 0.1, 0.3, 'fast');

  var ezf = H.ez;
  return {
    group: root, anchors: anchors, parts: { robot: robot, watches: watches }, pulses: {},
    view: { az: 0, el: 32, zoom: 1.0, target: [0, 0, 0] },
    assemble: function (p) {
      var a = ezf(p / 0.6); robot.position.y = -0.8 * (1 - a); robot.userData.fade = Math.min(1, a * 1.5);
      var b = ezf((p - 0.5) / 0.45); watches.userData.fade = b; slow.scale.setScalar(1.4 * (0.6 + 0.4 * b)); fast.scale.setScalar(1.4 * (0.6 + 0.4 * b));
    }
  };
});
