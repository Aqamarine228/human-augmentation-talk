/* Model "robot-arm" (slide 18, Paper 3, Flesher 2021). Idea: one loop in both directions, after the paper's Fig. 1:
 * intention read in the brain drives a robot hand, and the hand's finger sensors send touch back into the brain.
 * Left: a pale glass head and shoulders in profile facing the robot, the brain inside with four needle arrays in two
 * neighbouring pairs: two in the movement area (dark blue = read), two in the touch area just behind (violet = write),
 * gold wires to two plugs on the head. Two cables, one per plug, run behind the head and along the floor to the robot.
 * Right: a human-sized robot arm on a stand whose five-finger hand holds a small block between thumb and the index and
 * middle fingertips; a torque sensor ring (violet) at the base of each finger and the thumb.
 * Pulses in two separate lanes: out (dark blue) read arrays -> front plug -> read cable -> up the stand -> along the
 * underside of the forearm -> palm; back (violet) ring-finger sensor -> top of the forearm -> down the stand -> write
 * cable -> rear plug -> write arrays.
 * Units: 1 = 10 cm. Arrays drawn about 3x real size, the hand 1.3x. Anchors: arrays, pedestal, arm, sensors.
 * Focus hooks (step reveal): arrays, readArrays, writeArrays, plugs, wires, cables, hand, sensors.
 * assemble(p): the arm rises in, then the cables appear.
 */
DECK.model('robot-arm', function (K) {
  var T = K.T, V = K.V, C = K.C, H = DECK.C3;
  var root = new T.Group(), anchors = {};

  /* ---- head side (built in cm, scaled 0.1) ---- */
  var head = new T.Group(); head.position.set(-3.2, 2.3, 0); head.scale.setScalar(0.1); root.add(head);
  var brain = H.brain(K); head.add(brain); K.ink(brain, { hull: 1.2, edges: false, opacity: 0.6 });
  var bust = new T.Mesh(H.bustGeo(K), K.skin()); bust.renderOrder = 10; head.add(bust);
  K.ink(bust, K.SKIN.ink);
  var arrays = new T.Group(), readArr = new T.Group(), writeArr = new T.Group(); arrays.add(readArr, writeArr); head.add(arrays);
  /* read pair in front (movement area), write pair just behind it (touch area) */
  var spots = [[V(0.32, 0.72, 0.6), 0], [V(0.42, 0.52, 0.72), 0], [V(-0.1, 0.74, 0.62), 1], [V(-0.02, 0.55, 0.8), 1]];
  var arrPos = [];
  spots.forEach(function (s) {
    var bp = H.brainPoint(K, s[0], 0.15), m = H.arrayMarker(K, s[1] ? K.accent(C.brain, { emissiveIntensity: 0.55 }) : K.accent(C.blue, { emissiveIntensity: 0.3 }), 1.5);
    m.position.copy(bp.p); m.quaternion.copy(K.quatTo(bp.n)); (s[1] ? writeArr : readArr).add(m); arrPos.push(bp.p.clone().addScaledVector(bp.n, 0.15));
  });
  K.ink(arrays, { hull: 1.2, edges: 40 });
  var peds = new T.Group(); head.add(peds); var pedTops = [];
  [[-1.4, 2.2], [1.6, 1.6]].forEach(function (q) {   // [0] rear plug (write), [1] front plug (read)
    var tp = H.bustTop(K, q[0], q[1]), pd = H.pedestal(K, { h: 9 }); pd.scale.setScalar(0.24);
    pd.position.copy(tp.p).addScaledVector(tp.n, -0.15); pd.quaternion.copy(K.quatTo(tp.n)); peds.add(pd);
    pedTops.push(tp.p.clone().addScaledVector(tp.n, 2.3)); pd.userData.base = tp.p.clone();
  });
  K.ink(peds, { hull: 1.3, edges: 30 });
  var wires = [];
  arrPos.forEach(function (p, i) {
    var b = peds.children[i < 2 ? 1 : 0].userData.base.clone(), mid = p.clone().lerp(b, 0.5).add(V(0, 0.6, 0.9));
    wires.push(K.tube(K.curveOf([p, p.clone().add(V(0, 0.4, 0.5)), mid, b.clone().add(V(0, -0.4, 0))]), 0.09, { seg: 50, radial: 6 }));
  });
  var wireMesh = new T.Mesh(K.merge(wires), K.mat('gold', { roughness: 0.35 })); head.add(wireMesh); K.ink(wireMesh, { hull: 0.9, edges: false });

  /* ---- robot: stand, arm ---- */
  var robot = new T.Group(); root.add(robot);
  var BX = 2.7, BZ = -1.0;
  var base = new T.Mesh(K.lathe([[0.0001, 0], [0.85, 0], [0.88, 0.04], [0.82, 0.14], [0.6, 0.2], [0.0001, 0.2]], 64), K.mat('polymer')); base.position.set(BX, 0, BZ); robot.add(base);
  for (var b = 0; b < 8; b++) { var ab = b / 8 * Math.PI * 2, sc = K.screw(0.045); sc.position.set(BX + Math.cos(ab) * 0.72, 0.1, BZ + Math.sin(ab) * 0.72); robot.add(sc); }
  var post = new T.Mesh(K.lathe(K.smoothProfile([[0.0001, 0.2], [0.34, 0.2], [0.24, 0.5], [0.2, 1.4], [0.21, 2.5], [0.3, 2.75], [0.0001, 2.8]], 40), 48), K.mat('shell')); post.position.set(BX, 0, BZ); robot.add(post);
  var SH = V(BX, 3.0, BZ + 0.35), EL = V(BX - 0.25, 1.35, BZ + 0.8), WR = V(0.35, 1.75, -0.05);
  var mount = new T.Mesh(K.roundBox(0.5, 0.55, 0.62, 0.12, 4), K.mat('shell')); mount.position.set(BX, 2.92, BZ); robot.add(mount);
  robot.add(H.joint(K, SH, V(0, 0, 1), 0.46, 0.5));
  robot.add(H.link(K, SH, EL, 0.42, 0.37));
  robot.add(H.joint(K, EL, V(-0.25, 0, 1), 0.4, 0.42));
  robot.add(H.link(K, EL, WR, 0.37, 0.3));
  K.ink(robot, { hull: 1.7, edges: 32 });

  /* ---- five-finger robot hand (local: fingers +y, palm side +z, thumb on -x), pinching a small block ---- */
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
    var cube = new T.Mesh(K.roundBox(E, E, E, 0.035, 3), K.mat('ceramic', { color: '#ecd9a8' })); cube.position.copy(cubeC); cube.quaternion.copy(K.quatTo(n)); g.add(cube);
    return { group: g, rings: rings, palmPt: V(0, HP * 0.42, TT / 2 + 0.08) };
  }
  var hand = buildHand();
  var d = WR.clone().sub(EL).normalize();
  var zA = V(0, -0.35, 1); zA.addScaledVector(d, -zA.dot(d)).normalize(); var xA = d.clone().cross(zA);
  hand.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(xA, d, zA));
  hand.group.scale.setScalar(1.3); hand.group.position.copy(WR).addScaledVector(d, 0.3 * 1.3); robot.add(hand.group);   // hand drawn 1.3x for legibility
  K.ink(hand.group, { hull: 1.5, edges: 34 });
  root.updateMatrixWorld(true);
  function wp(o) { return o.getWorldPosition(V(0, 0, 0)); }
  anchors.sensors = K.anchor(root, 0, 0, 0, 'sensors'); anchors.sensors.position.copy(wp(hand.rings[0]));
  anchors.arm = K.anchor(root, 0, 0, 0, 'arm'); anchors.arm.position.copy(SH.clone().lerp(EL, 0.45)).add(V(0.4, 0, 0));
  anchors.arrays = K.anchor(head, 0, 0, 0, 'arrays'); anchors.arrays.position.copy(arrPos[3]);
  anchors.pedestal = K.anchor(head, 0, 0, 0, 'pedestal'); anchors.pedestal.position.copy(pedTops[0]).add(V(0, -1.2, 0));

  /* ---- two cables: front plug (read) and rear plug (write), behind the head, along the floor to the stand ---- */
  var w = function (p) { return head.localToWorld(p.clone()); };
  var pW = w(pedTops[0]), pR = w(pedTops[1]);
  var cR = K.curveOf([pR, pR.clone().add(V(-0.1, 0.42, -0.15)), V(-4.4, 3.4, -1.0), V(-4.3, 0.8, -1.5), V(-3.0, 0.06, -1.9), V(0.0, 0.06, -1.9), V(BX - 1.0, 0.06, BZ - 0.45), V(BX - 0.72, 0.14, BZ - 0.3)]);
  var cW = K.curveOf([pW, pW.clone().add(V(-0.25, 0.36, -0.05)), V(-4.7, 3.5, -0.5), V(-4.6, 0.8, -0.8), V(-3.1, 0.06, -1.1), V(0.0, 0.06, -1.1), V(BX - 1.0, 0.06, BZ + 0.15), V(BX - 0.72, 0.14, BZ + 0.3)]);
  var cables = new T.Group(); root.add(cables);
  [cR, cW].forEach(function (c) { cables.add(new T.Mesh(K.tube(c, 0.035, { seg: 150, radial: 10 }), K.mat('rubber', { color: '#2e3a52' }))); });
  K.ink(cables, { hull: 1.3, edges: false });

  /* ---- pulses: two lanes ---- */
  var palmW = hand.group.localToWorld(hand.palmPt.clone()), ringW = wp(hand.rings[2]);
  var outLane = [V(BX - 0.16, 0.35, BZ + 0.4), V(BX - 0.16, 0.95, BZ + 0.4), EL.clone().add(V(-0.16, -0.2, 0.5)), WR.clone().add(V(0, -0.2, 0.42)), palmW];
  var backLane = [V(BX + 0.16, 0.35, BZ + 0.4), V(BX + 0.16, 0.95, BZ + 0.4), EL.clone().add(V(0.16, 0.2, 0.5)), WR.clone().add(V(0, 0.2, 0.42)), ringW];
  var outC = K.curveOf([w(arrPos[0]), w(peds.children[1].userData.base)].concat(cR.getSpacedPoints(50)).concat(outLane));
  var backC = K.curveOf([w(arrPos[3]), w(peds.children[0].userData.base)].concat(cW.getSpacedPoints(50)).concat(backLane));
  var out = K.pulses(outC, { color: C.blue, count: 9, size: 0.07, speed: 2.4 });
  var back = K.pulses(backC, { color: C.brain, count: 9, size: 0.07, speed: 2.4, reverse: true });
  root.add(out.group, back.group);

  var ez = H.ez;
  return {
    group: root, anchors: anchors, parts: { robot: robot, head: head, cable: cables }, pulses: { out: out, back: back },
    focus: { arrays: arrays, readArrays: readArr, writeArrays: writeArr, plugs: peds, wires: wireMesh, cables: cables, hand: hand.group, sensors: hand.rings },
    view: { az: 8, el: 16, zoom: 1.0, target: [0, 0, 0] },
    assemble: function (p) {
      var a = ez(p / 0.6);
      robot.position.y = -0.6 * (1 - a); robot.userData.fade = Math.min(1, a * 1.6);
      cables.userData.fade = Math.min(1, ez((p - 0.5) / 0.4));
    }
  };
});
