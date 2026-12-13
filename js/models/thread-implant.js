/* Model "thread-implant" (slide 23, Musk & Neuralink 2019). Idea: stiff needles replaced by many thin flexible
 * threads, placed one by one by a robot; shown at the same scale as the classic needle array.
 * One block of skull and brain, cut open toward the viewer through the middle of a coin-sized round implant seated
 * in the skull: the implant's section, and 96 hair-fine threads fanning from its underside into the brain (grey matter
 * as glass; gold electrode points near the thread ends), seen through the cut face. To the right the skull is cut
 * back: the classic 4 mm needle array stands in the brain for contrast, and the needle of the insertion robot (head
 * on a gantry behind the block) pushes one thread (place colour) into the brain.
 * Units: 1 = 1 mm. Threads drawn thicker than real so that they show. The implant is generic; no sizes claimed.
 * Anchors: implant, threads, robot, array. Parts: threads, robot, array. assemble(p): the needle descends.
 */
DECK.model('thread-implant', function (K) {
  var T = K.T, V = K.V, C = K.C, H = DECK.C3;
  var root = new T.Group(), anchors = {};
  var X0 = -20, X1 = 22, Z0 = -12, DX = -7, DR = 8.5, SX1 = 6;
  var cortex = K.cortexBlock({ w: X1 - X0, d: -Z0, depth: 6.5, amp: 0.8, freq: 0.2, seed: 2.6, gm: 4.2, glass: true,
    flatten: [{ x: DX - 1, z: -1, r: 15, y: -0.1 }, { x: 13.5, z: -2.4 - Z0 / 2, r: 4.0, y: 0 }], res: 150 });
  cortex.position.set((X0 + X1) / 2, 0, Z0 / 2); root.add(cortex); K.ink(cortex, { hull: 1.6, edges: 50, opacity: 0.85 });
  var Hs = function (x, z) { return cortex.userData.height(x - (X0 + X1) / 2, z - Z0 / 2); };

  /* skull 1..7, left part only, with a half-round seat for the implant on the cut face */
  var SY0 = 1.0, SY1 = 7.0, RH = DR + 0.3, cOut = new T.Color('#f4eddd'), cDip = new T.Color('#dcc8a2'), cPit = new T.Color('#9c825c');
  var sh = new T.Shape(); sh.moveTo(X0, 0); sh.lineTo(DX - RH, 0); sh.absarc(DX, 0, RH, Math.PI, 0, true); sh.lineTo(SX1, 0); sh.lineTo(SX1, -Z0); sh.lineTo(X0, -Z0); sh.lineTo(X0, 0);
  var sg = K.extrude(sh, SY1 - SY0, 0.16, { bevelSegments: 2, curveSegments: 48 }); sg.rotateX(-Math.PI / 2); sg.translate(0, (SY0 + SY1) / 2, 0); if (sg.index) sg = sg.toNonIndexed();
  var sp = sg.attributes.position, cs = [], c = new T.Color();
  for (var i = 0; i < sp.count; i++) {
    var x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), d = (y - SY0) / (SY1 - SY0), e = Math.min(1, Math.max(0, Math.min(d - 0.24, 0.76 - d) / 0.05));
    var pit = K.noise3(x * 1.4 + z * 0.3, y * 1.4, z * 1.4) + 0.4 * K.noise3(x * 3.3, y * 3.3, z * 3.3);
    c.copy(cOut).lerp(cDip, e).lerp(cPit, e * Math.min(1, Math.max(0, (pit - 0.12) / 0.18))); cs.push(c.r, c.g, c.b);
  }
  sg.setAttribute('color', new T.Float32BufferAttribute(cs, 3));
  var skull = new T.Mesh(sg, K.mat('tissueCut', { vertexColors: true, color: '#ffffff', roughness: 0.85, side: T.DoubleSide })); root.add(skull);
  K.ink(skull, { hull: 1.7, edges: 40 });

  /* the implant, cut in half: titanium shell, dark filling, top cap */
  var DY0 = 3.0; var disc = new T.Group(); disc.position.set(DX, DY0, 0); root.add(disc);
  var outer = [[0.0001, 0], [DR - 0.5, 0], [DR, 0.4], [DR, 3.4], [DR - 0.4, 3.85], [DR - 1.0, 4.05], [0.0001, 4.05]];
  var inner = [[0.0001, 0.45], [DR - 0.9, 0.45], [DR - 0.45, 0.8], [DR - 0.45, 3.25], [DR - 0.75, 3.55], [DR - 1.3, 3.65], [0.0001, 3.65]];
  var shell = K.latheCut(outer, { inner: inner, phi0: Math.PI / 2, phiLen: Math.PI, seg: 96, mat: K.mat('titanium', { roughness: 0.28 }), innerMat: K.mat('titanium'), cutMat: K.mat('titanium', { roughness: 0.4, color: '#b9bcc4' }) });
  disc.add(shell);
  var fill = K.latheCut(inner, { phi0: Math.PI / 2, phiLen: Math.PI, seg: 96, mat: K.mat('polymer', { color: '#aab2c2' }), cutMat: K.mat('shell', { color: '#dfe3ea', roughness: 0.8 }) });
  disc.add(fill);
  var cap = K.latheCut([[0.0001, 4.0], [DR - 1.4, 4.0], [DR - 1.8, 4.3], [0.0001, 4.33]], { phi0: Math.PI / 2, phiLen: Math.PI, seg: 96, mat: K.mat('shell', { color: '#c9cfda' }), cutMat: K.mat('shell', { color: '#c9cfda' }) });
  disc.add(cap);
  K.ink(disc, { hull: 1.6, edges: 30 });
  anchors.implant = K.anchor(disc, -DR * 0.35, 4.3, -DR * 0.45, 'implant');

  /* 96 threads fanning from the underside into the brain (rear half of the implant, seen through the cut face) */
  function rnd(k) { var s = Math.sin(k * 91.7) * 43758.5; return s - Math.floor(s); }
  var tubes = [], dots = [];
  for (var k = 0; k < 96; k++) {
    var a = Math.PI + Math.PI * (k + 0.5) / 96 + (rnd(k) - 0.5) * 0.03, rs = 1.5 + 6 * rnd(k + 3), re = 4 + 15 * rnd(k + 7), deep = 2.0 + 2.2 * rnd(k + 11);
    var ca = Math.cos(a), sa = Math.sin(a);
    var ex = Math.min(X1 - 1, Math.max(X0 + 1, DX + ca * re)), ez = Math.max(Z0 + 0.8, Math.min(-0.4, sa * re));
    var top = Hs(ex, ez);
    var p0 = V(DX + ca * rs, DY0, Math.min(-0.2, sa * rs)), p1 = V(DX + ca * (rs + re) / 2, 0.85, Math.min(-0.3, sa * (rs + re) / 2)), p2 = V(ex, top + 0.15, ez), p3 = V(ex + ca * 0.25, top - deep, ez);
    var cv = K.curveOf([p0, p1, p2, p3]);
    tubes.push(K.tube(cv, 0.1, { seg: 30, radial: 4, caps: false }));
    for (var e2 = 0; e2 < 3; e2++) dots.push(K.matAt(cv.getPointAt(0.84 + e2 * 0.07)));
  }
  var threads = new T.Group(); root.add(threads);
  var tm = new T.Mesh(K.merge(tubes), K.accent('#7a5fa6', { emissiveIntensity: 0.25, roughness: 0.4 })); threads.add(tm);
  var dm = K.instanced(new T.SphereGeometry(0.13, 8, 6), K.mat('gold'), dots); dm.userData.noInk = true; threads.add(dm);
  K.ink(tm, { hull: 0.8, edges: false, opacity: 0.7 });
  anchors.threads = K.anchor(root, DX + 6, -1.8, 0, 'threads');

  /* classic needle array on the exposed brain */
  var arr = H.utah(K); arr.position.set(13.5, 0, -2.4); root.add(arr); K.ink(arr, { hull: 1.4, edges: 40 });
  anchors.array = K.anchor(arr, 2.0, -0.5, 1.9, 'array');

  /* insertion robot: gantry behind the block, head above the exposed brain, needle pushing one thread */
  var robot = new T.Group(); root.add(robot);
  var IX = 9.0, IZ = -6.5, ITop = Hs(IX, IZ);
  var GX = 19, GZ = -18, GB = -5;
  var gbase = new T.Mesh(K.roundBox(9, 1.4, 7, 0.4, 3), K.mat('polymer')); gbase.position.set(GX, GB + 0.7, GZ); robot.add(gbase);
  var col = new T.Mesh(K.roundBox(3.2, 25, 3.2, 0.5, 3), K.mat('shell')); col.position.set(GX, GB + 1.4 + 12.5, GZ); robot.add(col);
  var beamA = V(GX, 20, GZ), beamB = V(IX, 20, IZ);
  var beam = new T.Mesh(K.roundBox(3.0, 2.6, beamA.distanceTo(beamB) + 3, 0.5, 3), K.mat('shell')); beam.position.copy(beamA).lerp(beamB, 0.5); beam.lookAt(beamB.x, 20, beamB.z); robot.add(beam);
  var headG = new T.Group(); headG.position.set(IX, 0, IZ); robot.add(headG);
  var hbody = new T.Mesh(K.roundBox(5, 9, 5, 0.6, 4), K.mat('shell')); hbody.position.y = 15.5; headG.add(hbody);
  var lens = new T.Mesh(K.lathe([[0.0001, 0], [1.1, 0], [1.2, 0.3], [1.2, 2.0], [0.0001, 2.0]], 32), K.mat('polymer', { color: '#2a3346' })); lens.position.set(2.2, 10.5, 1.8); headG.add(lens);
  var nozzle = new T.Mesh(K.lathe([[0.0001, 0], [0.4, 0], [1.2, 2.2], [1.6, 3.0], [0.0001, 3.0]], 32), K.mat('steel')); nozzle.position.y = 9.0; headG.add(nozzle);
  var needleG = new T.Group(); headG.add(needleG);
  needleG.add(new T.Mesh(K.lathe([[0.0001, ITop - 1.8], [0.035, ITop - 1.7], [0.09, ITop], [0.09, 9.0], [0.0001, 9.0]], 12), K.mat('steel', { roughness: 0.2 })));
  K.ink(robot, { hull: 1.5, edges: 32 });
  anchors.robot = K.anchor(headG, -2.5, 14, 0, 'robot');
  var placed = K.curveOf([V(DX + 5, DY0, -2.6), V(DX + DR + 1.5, 0.55, -2.2), V(SX1 + 0.2, 0.75, -3.4), V(IX - 1.0, ITop + 0.7, IZ), V(IX - 0.1, ITop + 0.15, IZ), V(IX, ITop - 1.6, IZ)]);
  var pt = new T.Mesh(K.tube(placed, 0.1, { seg: 80, radial: 6 }), K.accent('#b04fd0', { emissiveIntensity: 0.6 })); threads.add(pt);
  K.ink(pt, { hull: 0.9, edges: false, opacity: 0.8 });

  var ez = H.ez;
  return {
    group: root, anchors: anchors, parts: { threads: threads, robot: robot, array: arr }, pulses: {},
    view: { az: 14, el: 15, zoom: 1.0, target: [0, 0, 0] },
    assemble: function (p) { var a = ez(p / 0.85); needleG.position.y = 6 * (1 - a); pt.userData.fade = Math.min(1, ez((p - 0.55) / 0.4)); }
  };
});
