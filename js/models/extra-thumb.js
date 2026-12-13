/* Model "extra-thumb" (slide 26, Kieliba 2021, Fig. 1A-C). Idea: a robotic extra thumb beside the little finger, steered
 * without surgery by the big toes: each toe sensor -> wireless -> one of the two motors on the wrist band -> cable -> thumb.
 * Paper: right toe pulls the Thumb across the hand (flexion), left toe pulls it up towards the fingers (adduction);
 * the Thumb runs on an external battery pack worn on the upper arm; the toe sensors have their own battery on each ankle.
 * Upper zone (the hero): denser glass right arm, palm down, forearm running to the upper left, elbow, upper arm fading out
 * above an arm band with the battery pack (cable to the two motors); wrist band with two motors and pull cables; the
 * printed thumb (two segments, joints with green bands) on a strap at the little-finger edge.
 * Lower zone, separate: both feet (one modelled left foot, mirrored for the right) on a thin floor plate, seen from the
 * front, each with a green pressure sensor under the big toe, a wire to a small unit on a thin ankle strap, and a dotted
 * wireless arc to its own motor (right foot dark blue, left foot vein blue).
 * Units: 1 = 1 cm, true proportions for the arm and hand; the feet zone is drawn at FS = 0.58 of true size (an inset under the arm). Axes: +y up, +z towards the fingers.
 * Anchors: thumb, motors, sensor (left foot), sensorR, link (right-foot link), battery.
 * Pulses: link (right toe -> motor 1), link2 (left toe -> motor 2), cables / cables2 (motors -> thumb, green).
 */
DECK.model('extra-thumb', function (K) {
  var T = K.T, V = K.V, C = K.C, D = DECK.DSKIN(K), G = C.healthy;
  var root = new T.Group(), anchors = {}, X = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
  var GOP = 0.55;   /* body skin: the deck's shared K.skin() look */
  function glassSkin(g, parent) { var m = new T.Mesh(g, K.skin()); m.renderOrder = 12; (parent || root).add(m); K.ink(m, K.SKIN.ink); return m; }
  function ringShape(rx, ry, w) { var sh = new T.Shape(); sh.absellipse(0, 0, rx + w, ry + w, 0, Math.PI * 2); var h = new T.Path(); h.absellipse(0, 0, rx, ry, 0, Math.PI * 2, true); sh.holes.push(h); return sh; }

  /* hand (skin ends inside the wrist band at z = -1; the forearm continues as a parametric tube) */
  var H = D.hand({ wrist: V(0, 0, 0), fwd: V(0, -0.05, 1), up: V(0, 1, 0), thumb: -1, L: 18.5, curl: [0.2, 0.12, 0.16, 0.2, 0.24], spread: 0.85, thumbOut: 0.5 });
  var P = H.frame.P, f = H.frame.f, up = H.frame.up, s = H.frame.s;
  var hs = D.sdf(H.prims.concat([{ ell: V(0, 0.05, -0.8), ax: X, r: [2.9, 1.8, 2.4], k: 1.5 }, { clip: V(0, 0, -1.0), n: V(0, 0, -1) }]));
  glassSkin(D.skin(hs, { min: V(-10, -9, -1.3), max: V(11, 5, 20), cell: 0.325 }));

  /* forearm, elbow, upper arm: elliptic tube along wrist -> elbow (bend R) -> upper arm (direction U) */
  var W = V(1, 0, 0), A0 = V(0, 0.15, -1), L1 = 22.5, R = 6, U = V(0.55, 0.3, -0.78).normalize(), PH = Math.acos(-U.z), L2 = R * PH, L3 = 10.8, LT = L1 + L2 + L3, SB = L1 + L2 + 4.6, LF = SB + 0.8;
  var A1 = A0.clone().add(V(0, 0, -L1)), MB = V(U.x, U.y, 0).normalize(), BB = new T.Vector3().crossVectors(V(0, 0, -1), MB).normalize();
  var AE = A1.clone().addScaledVector(MB, R * (1 - Math.cos(PH))).add(V(0, 0, -R * Math.sin(PH)));
  var RT = [[0, 2.95, 1.85], [5, 3.3, 2.35], [12, 3.85, 2.95], [18, 4.05, 3.3], [L1 + 1, 3.95, 3.6], [L1 + L2 + 2, 4.15, 4.05], [LT, 4.35, 4.3]];
  function arm(sa) {
    var p, ph = 0;
    if (sa <= L1) p = A0.clone().add(V(0, 0, -sa));
    else if (sa <= L1 + L2) { ph = (sa - L1) / R; p = A1.clone().addScaledVector(MB, R * (1 - Math.cos(ph))).add(V(0, 0, -R * Math.sin(ph))); }
    else { ph = PH; p = AE.clone().addScaledVector(U, sa - L1 - L2); }
    var i = 0; while (i < RT.length - 2 && sa > RT[i + 1][0]) i++;
    var q = Math.min(1, Math.max(0, (sa - RT[i][0]) / (RT[i + 1][0] - RT[i][0]))); q = q * q * (3 - 2 * q);
    return { p: p, t: V(0, 0, -1).applyAxisAngle(BB, ph), w: V(1, 0, 0).applyAxisAngle(BB, ph), n: V(0, 1, 0).applyAxisAngle(BB, ph),
      a: RT[i][1] + (RT[i + 1][1] - RT[i][1]) * q, b: RT[i][2] + (RT[i + 1][2] - RT[i][2]) * q };
  }
  function onArm(sa, th, off) {
    var c = arm(sa), el = Math.exp(-Math.pow((sa - L1 - L2 * 0.5) / 2.2, 2)), sn = Math.sin(th);
    var b = c.b * (sn < 0 ? 1 + 0.12 * el * sn * sn : 1);
    return c.p.addScaledVector(c.w, (c.a + off) * Math.cos(th)).addScaledVector(c.n, (b + off) * sn);
  }
  glassSkin(K.param(function (u, v, tg) { tg.copy(onArm(v * LF, u * Math.PI * 2, 0)); }, 40, 64));
  // the upper arm fades out above the arm band (the main tube ends under the band, so its outline has no visible rim)
  for (var fi = 0; fi < 6; fi++) (function (s0, s1, op) {
    var m = new T.Mesh(K.param(function (u, v, tg) { tg.copy(onArm(s0 + v * (s1 - s0), u * Math.PI * 2, 0)); }, 40, 2), K.skin({ opacity: K.SKIN.opacity * op / GOP }));
    m.renderOrder = 12; root.add(m);
  })(LF + fi * (LT - LF) / 6, LF + (fi + 1.05) * (LT - LF) / 6, GOP * (0.92 - fi * 0.15));

  var dev = new T.Group(); root.add(dev);
  /* arm band on the upper arm with the battery pack (lateral side, facing the viewer) and its cable to the motors */
  var sb = SB, cb = arm(sb), bq = new T.Matrix4().makeBasis(cb.w, cb.n.clone().negate(), cb.t);
  var CAM = V(-0.63, 0.34, 0.7), TB = Math.atan2(CAM.dot(cb.n), CAM.dot(cb.w)), bo = cb.w.clone().multiplyScalar(Math.cos(TB)).addScaledVector(cb.n, Math.sin(TB));
  var aband = new T.Mesh(K.extrude(ringShape(cb.a + 0.04, cb.b + 0.04, 0.24), 2.4, 0.08), K.mat('rubber'));
  aband.quaternion.setFromRotationMatrix(bq); aband.position.copy(cb.p).addScaledVector(cb.t, -1.2); dev.add(aband);
  var bz = new T.Vector3().crossVectors(bo.clone().negate(), cb.t), pack = new T.Group(); pack.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(bo.clone().negate(), cb.t, bz));
  pack.position.copy(onArm(sb, TB, 0.38 + 0.95)); dev.add(pack);
  pack.add(new T.Mesh(K.roundBox(1.9, 6.2, 3.8, 0.4, 3), K.mat('shell')));
  var lid = new T.Mesh(K.roundBox(1.95, 0.9, 3.85, 0.3, 3), K.mat('polymer')); lid.position.y = -2.7; pack.add(lid);
  var gland = new T.Mesh(new T.CylinderGeometry(0.28, 0.32, 0.6, 16), K.mat('polymer')); gland.position.set(0, -3.4, 0); pack.add(gland);
  [-1.2, 1.2].forEach(function (zz) { var sc = K.screw(0.14); sc.rotation.z = Math.PI / 2; sc.position.set(-0.97, 2.3, zz); pack.add(sc); });
  anchors.battery = K.anchor(pack, -1.0, 1.2, 0, 'battery');
  pack.updateMatrix(); var g0 = V(0, -3.7, 0).applyMatrix4(pack.matrix);
  var bpts = [g0, onArm(sb - 4.6, TB, 0.45), onArm(L1 + L2 * 0.4, (TB + 2.55) / 2, 0.2), onArm(L1 - 3, 2.55, 0.17), onArm(14, 2.4, 0.16), onArm(8.5, 2.2, 0.16)];
  var sp = V(0.05, 2.62, -6.0); bpts.push(sp.clone().add(V(-0.5, 0.05, -0.8)), sp);
  var bcab = new T.Group(); root.add(bcab);
  bcab.add(new T.Mesh(K.tube(K.curveOf(bpts), 0.13, { seg: 140, radial: 6 }), K.mat('rubber')));
  var spl = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 0.7, 12), K.mat('polymer')); spl.rotation.x = Math.PI / 2; spl.position.copy(sp).add(V(0, 0, 0.25)); bcab.add(spl);

  /* wrist band with two motors (inked with the rest of dev) */
  var ws = new T.Mesh(K.extrude(ringShape(3.05, 1.95, 0.35), 2.6, 0.08), K.mat('rubber')); ws.position.set(0, 0.1, -2.2); dev.add(ws);
  var motors = [];
  [-1.25, 1.35].forEach(function (x) {
    var mg = new T.Group(); mg.position.set(x, 2.55, -2.4);
    mg.add(new T.Mesh(K.roundBox(2.2, 1.5, 3.4, 0.3, 3), K.mat('shell')));
    var cap = new T.Mesh(new T.CylinderGeometry(0.62, 0.62, 0.5, 24), K.accent(G)); cap.rotation.x = Math.PI / 2; cap.position.set(0, 0.05, 1.9); mg.add(cap);
    [-0.7, 0.7].forEach(function (zz) { var sc = K.screw(0.15); sc.position.set(0.7, 0.75, zz); mg.add(sc); });
    dev.add(mg); motors.push(mg);
  });
  motors.forEach(function (m) { var a = sp.clone().add(V(0, 0, 0.6)), e = m.position.clone().add(V(0, -0.1, -1.7)); bcab.add(new T.Mesh(K.tube(K.curveOf([a, a.clone().lerp(e, 0.5).add(V(0, 0.25, -0.1)), e]), 0.09, { seg: 16, radial: 6 }), K.mat('rubber'))); });
  K.ink(bcab, { hull: 1.0, edges: false });
  var band = new T.Mesh(K.extrude(ringShape(4.3, 1.4, 0.28), 1.8, 0.08), K.mat('rubber')); band.position.copy(P(0.22, 0, 0)); band.quaternion.copy(new T.Quaternion().setFromUnitVectors(V(0, 0, 1), f)); dev.add(band);

  /* the robotic thumb at the little-finger edge */
  var mount = P(0.24, -0.27, -0.02), th = new T.Group(); th.position.copy(mount); root.add(th);
  var blk = new T.Mesh(K.roundBox(2.0, 2.2, 3.6, 0.4, 3), K.mat('shell')); th.add(blk);
  var d1 = f.clone().multiplyScalar(0.75).addScaledVector(up, -0.5).addScaledVector(s, 0.42).normalize();
  var j1 = new T.Group(); j1.position.set(0.2, -0.6, 1.0); j1.quaternion.copy(K.quatTo(d1)); th.add(j1);
  function segment(len, r) {
    var g = new T.Group();
    g.add(new T.Mesh(K.lathe(K.smoothProfile([[0.0001, -0.1], [r * 0.9, 0.05], [r, len * 0.3], [r * 0.92, len * 0.85], [r * 0.6, len + 0.15], [0.0001, len + 0.3]], 30), 32), K.mat('shell', { color: '#f2f4f8' })));
    var bandM = new T.Mesh(new T.CylinderGeometry(r * 1.04, r * 1.04, 0.45, 32), K.accent(G)); bandM.position.y = 0.25; g.add(bandM);
    var pin = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, r * 2.3, 16), K.mat('steel')); pin.rotation.z = Math.PI / 2; pin.position.y = 0.25; g.add(pin);
    return g;
  }
  var s1 = segment(3.4, 0.95); j1.add(s1);
  var j2 = new T.Group(); j2.position.y = 3.4; j1.add(j2);
  var s2 = segment(2.9, 0.8); j2.add(s2);
  var tip = new T.Mesh(new T.SphereGeometry(0.62, 20, 14), K.mat('rubber')); tip.position.y = 2.95; tip.scale.set(1, 0.7, 1); j2.add(tip);

  /* feet zone, shown at FS of true size like an inset: a thin floor plate with both feet side by side, toes towards the viewer.
   * One left foot (local: sole y = 0, toes +z, big toe at -x) is built once; the right foot is its mirror image. */
  var YAW = -0.62, FS = 0.58, FC = V(-2.2, -16.6, -14.5), ZS = 1.2;   /* the whole feet zone drawn 1.2x */
  var zone = new T.Group(); zone.position.copy(FC); zone.rotation.y = YAW; zone.scale.setScalar(ZS); root.add(zone);
  var plate = new T.Mesh(K.roundBox(15.4, 0.5, 17.6, 0.22, 3), K.mat('shell', { color: '#eef1f6' })); plate.position.set(0, -0.26, 0.7); zone.add(plate);
  K.ink(plate, { hull: 1.1, edges: 40, opacity: 0.7 });
  var fp = [
    { ell: V(0.5, 3.3, -7.6), ax: X, r: [3.0, 3.3, 3.4], k: 1.6 }, { ell: V(0.6, 2.9, -1.5), ax: X, r: [3.3, 2.6, 6.5], k: 2 },
    { ell: V(-0.4, 2.1, 5.6), ax: X, r: [4.3, 2.0, 3.2], k: 1.6 },
    { cap: [V(0.4, 5, -6.6), V(0.4, 12, -7)], r: [3.05, 2.75], k: 2 },
    { ell: V(-2.65, 6.5, -6.3), ax: X, r: [0.9, 1.1, 1.1], k: 0.8 }, { ell: V(3.15, 5.9, -7.0), ax: X, r: [0.9, 1.1, 1.1], k: 0.8 },
    { cap: [V(-2.75, 1.8, 7.8), V(-2.95, 1.35, 12.3)], r: [1.55, 1.3], k: 0.6 },
    { clip: V(0, 10.5, 0), n: V(0, 1, 0) }, { clip: V(0, 0, 0), n: V(0, -1, 0) }];
  [[-0.45, 9.0, 11.7, 0.82], [1.25, 8.7, 11.0, 0.76], [2.75, 8.2, 10.1, 0.7], [4.05, 7.4, 9.0, 0.6]].forEach(function (t) {
    fp.push({ cap: [V(t[0], 1.55, t[1]), V(t[0] + 0.15, t[3] + 0.05, t[2] - t[3] * 0.6)], r: [t[3], t[3] * 0.92], k: 0.35 }); });
  var fgeo = D.skin(D.sdf(fp), { min: V(-6, -0.3, -11.5), max: V(6, 10.9, 14), cell: 0.44 });
  function foot(side) {   // side +1 = left foot (person's left = zone +x), -1 = right foot (mirrored)
    var fg = new T.Group(); fg.position.set(3.7 * side, 0, 0); fg.scale.set(FS * side, FS, FS); zone.add(fg);
    glassSkin(fgeo, fg);
    var fd = new T.Group(); fg.add(fd);
    var sensor = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 0.55, 32), K.accent(G, { emissiveIntensity: 0.55 })); sensor.position.set(-2.85, 0.24, 10.9); fd.add(sensor);
    var strap = new T.Mesh(new T.TorusGeometry(3.28, 0.2, 8, 24, Math.PI), K.mat('rubber')); strap.position.set(0.4, 6.4, -6.7); strap.rotation.x = Math.PI / 2; strap.scale.set(1, 1, 1.5); fd.add(strap);
    var unit = new T.Mesh(K.roundBox(2.1, 2.3, 0.9, 0.3, 3), K.mat('shell')); unit.position.set(0.4, 6.4, -2.95); fd.add(unit);
    var led = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 0.12, 16), K.accent(G)); led.rotation.x = Math.PI / 2; led.position.set(0.5, 0.6, 0.46); unit.add(led);
    var w = K.curveOf([V(-3.9, 0.35, 10.3), V(-4.0, 1.9, 7.2), V(-3.0, 3.7, 2.5), V(-1.8, 4.95, -1.0), V(-0.6, 5.5, -2.4), V(0.2, 5.25, -2.75)]);
    fd.add(new T.Mesh(K.tube(w, 0.1, { seg: 50, radial: 6 }), K.mat('rubber')));
    K.ink(fd, { hull: 1.1, edges: 40 });
    zone.updateMatrixWorld(true);
    return { sensor: sensor, out: fg.localToWorld(V(0.4, 6.6, -2.2)) };
  }
  var fR = foot(-1), fL = foot(1);

  K.ink(th, { hull: 1.2, edges: 40 }); K.ink(dev, { hull: 1.2, edges: 40 });
  anchors.thumb = K.anchor(j2, 0.8, 1.5, 0, 'thumb');
  anchors.motors = K.anchor(motors[1], 1.1, 0.4, 0, 'motors');
  anchors.sensor = K.anchor(fL.sensor, 0, 0, 1.3, 'sensor');
  anchors.sensorR = K.anchor(fR.sensor, 0, 0, 1.3, 'sensorR');

  /* pull cables: motors -> along the little-finger side -> thumb */
  var cbl = new T.Group(); root.add(cbl);
  var cpaths = motors.map(function (m, k) {
    var a = m.position.clone().add(V(0, 0.05, 2.1)), e = mount.clone().add(V(0.3 + k * 0.3, 0.7, -1.4));
    var c = K.curveOf([a, a.clone().add(V(0, 0.2, 1.8)), P(0.08, -0.2 + k * 0.03, 0.12), P(0.16, -0.26, 0.08), e]);
    cbl.add(new T.Mesh(K.tube(c, 0.11, { seg: 70, radial: 6 }), K.mat('rubber', { color: '#5a6272' }))); return c;
  });
  K.ink(cbl, { hull: 0.9, edges: false });

  /* signals: each ankle unit -> its motor through the air (blue, dotted guide), then motors -> thumb (green) */
  function wireless(from, to, bulge, lead, col) {
    var c = K.curveOf([from, from.clone().add(lead), from.clone().lerp(to, 0.45).add(bulge), from.clone().lerp(to, 0.78).add(bulge.clone().multiplyScalar(0.55)), to]);
    var dots = [], n = Math.round(c.getLength() / 0.9); for (var i = 1; i < n; i++) dots.push(K.matAt(c.getPointAt(i / n)));
    root.add(K.instanced(new T.SphereGeometry(0.1, 8, 6), K.basic(col, { opacity: 0.6 }), dots));
    return c;
  }
  var linkR = wireless(fR.out, motors[0].position.clone().add(V(-1.2, 0, 0)), V(-1.6, 2.2, 1.0), V(-0.3, 3.2, 0.5), C.blue);
  var linkL = wireless(fL.out, motors[1].position.clone().add(V(0, 0.8, 0.3)), V(-1.0, 2.0, 1.0), V(-0.3, 3.2, 0.5), C.vein);
  var lp = K.pulses(linkR, { color: C.blue, count: 4, size: 0.36, speed: 10 });
  var lp2 = K.pulses(linkL, { color: C.vein, count: 4, size: 0.36, speed: 10 });
  var cp = K.pulses(cpaths[1], { color: G, count: 3, size: 0.26, speed: 6 });
  var cp2 = K.pulses(cpaths[0], { color: G, count: 3, size: 0.26, speed: 6 });
  [lp, lp2, cp, cp2].forEach(function (p) { root.add(p.group); p.group.traverse(function (m) { if (m.material) m.material.depthTest = false; }); });
  var lk = linkR.getPointAt(0.5); anchors.link = K.anchor(root, lk.x, lk.y, lk.z, 'link');

  function flex(a) { j1.rotation.x = 0; j1.quaternion.copy(K.quatTo(d1)); j1.rotateX(a * 0.6); j2.rotation.x = a; }
  flex(0.55);
  return { group: root, anchors: anchors, pulses: { link: lp, link2: lp2, cables: cp, cables2: cp2 }, view: { az: -42, el: 20, zoom: 1, target: [0, 0, 0] },
    update: function (t) { flex(0.55 + 0.3 * Math.sin(t * 1.3)); } };
});
