/* Model "stent-vein" (Paper 2, Mitchell 2023): a block of cortex with the large vein lying over it in a groove,
 * small cortical veins draining into it; the vein is cut open lengthwise and shows the self-expanding stent:
 * a diamond-cell mesh tube (8 cells round, 10 along) carrying 16 electrode discs, its tapered end joining the lead;
 * the lead leaves the vein and runs with slack to the implanted unit (titanium can with clear header).
 * Units: 1 = 1 cm (vein 9 mm wide, stent about 4 cm). Vein runs along x; camera from front-right above.
 * Anchors: stent, vein, lead, unit. Pulses: lead (stent -> unit). assemble(p): the stent slides in along the vein.
 */
DECK.model('stent-vein', function (K) {
  var T = K.T, V = K.V, C = K.C;
  var root = new T.Group(), anchors = {};
  function vy(x) { return 0.1; }
  function vz(x) { return 0.35 * Math.sin(x * 0.38); }
  var flat = []; for (var fx = -5; fx <= 5; fx += 0.5) flat.push({ x: fx, z: vz(fx), r: 1.05, y: -0.3 });
  var cortex = K.cortexBlock({ w: 8.4, d: 5.2, depth: 1.5, amp: 0.38, freq: 0.62, seed: 3.3, gm: 0.6, flatten: flat, res: 200, topColor: '#dac8e7', sulcusColor: '#5e4480' });
  root.add(cortex);
  K.ink(cortex, { hull: 1.6, edges: 60 });
  var H = cortex.userData.height;

  /* the large vein, opened over the stent */
  var vpts = []; for (var x = -4.9; x <= 4.9; x += 0.7) vpts.push(V(x, vy(x), vz(x)));
  var vcurve = K.curveOf(vpts), R = 0.46, WALL = 0.07, UP = V(0, 1, 0.55);
  var vein = K.veinTube(vcurve, { r: R, wall: WALL, open: [0.3, 0.74], openAngle: 2.7, up: UP, seg: 220, radial: 64,
    mat: K.mat('veinWall', { color: '#98ace0', roughness: 0.55 }), innerMat: K.mat('veinWall', { color: '#93a5d6', roughness: 0.6 }), cutMat: K.mat('tissueCut', { color: '#dfe5f5' }) });
  root.add(vein); K.ink(vein, { hull: 1.8, edges: 40 });
  /* small cortical veins draining into it */
  var small = [];
  [[-2.6, 2.5, -1.6, 0.4], [1.2, 2.6, 0.5, 0.4], [-0.6, -2.6, 0.2, -0.45], [2.8, -2.6, 2.2, -0.42]].forEach(function (s) {
    var pts = [];
    for (var i = 0; i <= 10; i++) { var u = i / 10, xx = s[0] + (s[2] - s[0]) * u + 0.25 * Math.sin(u * 5 + s[0]), zz = s[1] + (vz(s[2]) + s[3] - s[1]) * u; pts.push(V(xx, Math.max(H(xx, zz), -0.25) + 0.07, zz)); }
    small.push(K.tube(K.curveOf(pts), function (u) { return 0.05 + 0.06 * u; }, { seg: 60, radial: 10 }));
  });
  var smallMesh = new T.Mesh(K.merge(small), K.mat('veinWall', { color: '#9fb0dd' })); root.add(smallMesh); K.ink(smallMesh, { hull: 1.2, edges: false });

  /* the stent: diamond lattice following the vein, electrodes at 16 nodes */
  var stent = new T.Group(); root.add(stent);
  var NC = 8, NL = 10, t0 = 0.335, t1 = 0.7, rS = R - WALL - 0.035;
  var Tn = new T.Vector3(), Nn = new T.Vector3(), Bn = new T.Vector3(), P = new T.Vector3(), up = UP.clone().normalize();
  function node(t, ang, rr) {
    vcurve.getPointAt(t, P); vcurve.getTangentAt(t, Tn);
    Bn.crossVectors(Tn, up).normalize(); Nn.crossVectors(Bn, Tn).normalize();
    return P.clone().addScaledVector(Nn, Math.cos(ang) * rr).addScaledVector(Bn, Math.sin(ang) * rr);
  }
  var rings = [], nr = NL * 2 + 1;
  for (var i = 0; i < nr; i++) {
    var ring = [], t = t0 + (t1 - t0) * i / (nr - 1);
    for (var j = 0; j < NC; j++) { var a = (j + (i % 2) * 0.5) * Math.PI * 2 / NC; ring.push({ p: node(t, a, rS), a: a, t: t }); }
    rings.push(ring);
  }
  var strutM = [], nodeM = [], up3 = V(0, 1, 0);
  function strut(p, q, list) { var d = q.clone().sub(p), L = d.length(); list.push(K.matAt(p.clone().lerp(q, 0.5), K.quatTo(d), V(1, L, 1))); }
  for (i = 0; i < nr - 1; i++) for (j = 0; j < NC; j++) {
    var p0 = rings[i][j].p, ja = i % 2 === 0 ? j : j, jb = i % 2 === 0 ? (j + NC - 1) % NC : (j + 1) % NC;
    strut(p0, rings[i + 1][ja].p, strutM); strut(p0, rings[i + 1][jb].p, strutM);
  }
  rings.forEach(function (r) { r.forEach(function (n) { nodeM.push(K.matAt(n.p)); }); });
  var hub = node(t0 - 0.05, Math.PI, R - WALL - 0.1);   // tapered end: struts from the first ring converge on the lead
  rings[0].forEach(function (n, k) { if (k % 2 === 0) strut(n.p, hub, strutM); });
  var nit = K.mat('metal', { color: '#cfd4dc', roughness: 0.25 });
  var strutGeo = new T.CylinderGeometry(0.022, 0.022, 1, 7, 1, true);
  var struts = K.instanced(strutGeo, nit, strutM), nodes = K.instanced(new T.SphereGeometry(0.032, 10, 8), nit, nodeM);
  stent.add(struts, nodes);
  var cand = [];
  for (i = 2; i < nr - 2; i++) rings[i].forEach(function (n) { var d = Math.abs(Math.atan2(Math.sin(n.a), Math.cos(n.a))); if (d < 1.25) cand.push(n); });
  var elecM = [], ringM = [];
  for (var e = 0; e < 16; e++) {
    var n = cand[Math.round(e * (cand.length - 1) / 15)], radial = n.p.clone().sub(node(n.t, 0, 0)).normalize();
    var q = K.quatTo(radial), pp = n.p.clone().addScaledVector(radial, 0.01);
    elecM.push(K.matAt(pp, q)); ringM.push(K.matAt(pp.clone().addScaledVector(radial, -0.004), q));
  }
  var elec = K.instanced(new T.CylinderGeometry(0.075, 0.075, 0.03, 20), K.accent(C.vein, { emissiveIntensity: 0.3 }), elecM);
  var elecRim = K.instanced(new T.CylinderGeometry(0.095, 0.095, 0.022, 20), K.mat('platinum'), ringM);
  stent.add(elec, elecRim);
  K.ink(stent, { hull: 1.0, edges: false, opacity: 0.8 });
  anchors.stent = K.anchor(stent, 0, 0, 0, 'stent'); anchors.stent.position.copy(cand[Math.round(cand.length * 0.62)].p);

  /* implanted unit (pacemaker-like): bevelled titanium can with weld seam, clear epoxy header with the connector bore,
   * three contact rings, set-screw seal, suture hole, and a tapered strain-relief boot where the lead enters */
  var unitPos = V(-5.0, -2.9, 2.5);
  var unit = new T.Group(); unit.position.copy(unitPos); unit.rotation.set(-0.75, 0.75, 0.15); unit.scale.setScalar(0.8); root.add(unit);
  var dShape = new T.Shape(); dShape.moveTo(-1.5, 0.6); dShape.lineTo(1.5, 0.6); dShape.bezierCurveTo(1.75, -0.8, 1.0, -1.75, 0, -1.8); dShape.bezierCurveTo(-1.0, -1.75, -1.75, -0.8, -1.5, 0.6);
  var can = new T.Mesh(K.extrude(dShape, 0.42, 0.24, { bevelSegments: 6, curveSegments: 40 }), K.mat('titanium', { roughness: 0.26, color: '#cbc6be' })); unit.add(can);
  var seam = new T.Mesh(K.extrude(dShape, 0.03, 0.255, { bevelSegments: 2, curveSegments: 40 }), K.mat('steel', { roughness: 0.5, color: '#9aa1ab' })); unit.add(seam);
  var hs = new T.Shape(); hs.moveTo(-1.5, 0.66); hs.lineTo(1.5, 0.66); hs.bezierCurveTo(1.68, 1.05, 1.45, 1.55, 1.0, 1.6); hs.lineTo(-1.0, 1.6); hs.bezierCurveTo(-1.45, 1.55, -1.68, 1.05, -1.5, 0.66);
  var header = new T.Mesh(K.extrude(hs, 0.66, 0.1, { bevelSegments: 3, curveSegments: 24 }), K.glass('#cfe6f2', { opacity: 0.5, rim: 1.3 })); header.renderOrder = 10; unit.add(header);
  var bore = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 2.3, 24), K.mat('steel', { roughness: 0.3 })); bore.rotation.z = Math.PI / 2; bore.position.set(0.25, 1.1, 0); unit.add(bore);
  [-0.55, -0.05, 0.45].forEach(function (x) { var r = new T.Mesh(new T.TorusGeometry(0.17, 0.05, 8, 24), K.mat('gold')); r.rotation.y = Math.PI / 2; r.position.set(x, 1.1, 0); unit.add(r); });
  var plug = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.14, 20), K.mat('silicone', { color: '#e8edf3' })); plug.position.set(-0.3, 1.66, 0); unit.add(plug);
  var hole = new T.Mesh(new T.TorusGeometry(0.16, 0.05, 8, 24), K.mat('silicone', { color: '#c9d2de' })); hole.position.set(-1.05, 1.22, 0); unit.add(hole);
  var boot = new T.Mesh(K.lathe([[0, 0], [0.24, 0], [0.24, 0.15], [0.17, 0.55], [0.1, 0.95], [0.1, 1.0], [0, 1.0]], 24), K.mat('silicone', { color: '#e3e9f0' }));
  boot.rotation.z = -Math.PI / 2; boot.position.set(1.42, 1.1, 0); unit.add(boot);
  K.ink(unit, { hull: 1.6, edges: 30 });
  anchors.unit = K.anchor(unit, -0.4, -0.7, 0.45, 'unit');
  unit.updateMatrixWorld(true);
  var bootEnd = unit.localToWorld(V(2.5, 1.1, 0)), bootOut = unit.localToWorld(V(3.4, 1.1, 0));
  /* lead: from the hub along the vein floor, out of the end, slack down to the unit */
  var leadPts = [hub];
  for (var lt = t0 - 0.08; lt >= 0.0; lt -= 0.05) leadPts.push(node(Math.max(0, lt), Math.PI, R - WALL - 0.07));
  var endP = node(0, Math.PI, R - WALL - 0.07);
  var outPts = [endP.clone().add(V(-0.6, -0.15, 0.1)), V(-5.7, -0.8, 1.0), bootOut, bootEnd];
  var leadCurve = K.curveOf(leadPts.concat(outPts));
  var lead = new T.Group(); root.add(lead);
  var core = new T.Mesh(K.tube(leadCurve, 0.04, { seg: 260, radial: 10 }), K.mat('platinum', { roughness: 0.35 }));
  var sheath = new T.Mesh(K.tube(leadCurve, 0.065, { seg: 260, radial: 14 }), K.glass('#cfe0f0', { opacity: 0.35, rim: 1.6 })); sheath.renderOrder = 10;
  lead.add(core, sheath); K.ink(lead, { hull: 1.2, edges: false, opacity: 0.8 });
  anchors.lead = K.anchor(lead, 0, 0, 0, 'lead'); anchors.lead.position.copy(leadCurve.getPointAt(0.76));


  anchors.vein = K.anchor(root, 0, 0, 0, 'vein'); anchors.vein.position.copy(vein.userData.frameAt(0.86, 0.3, R));

  var pPts = [0.62, 0.52, 0.42].map(function (t) { return node(t, Math.PI, rS * 0.8); }).concat(leadPts, outPts);
  /* cue: small glass head standing behind the block, the spot on its crown magnified into the block */
  var B = DECK.Bkit(K), cue = new T.Group(); cue.scale.setScalar(0.17); cue.position.set(5.2, -1.5 + 16.5 * 0.17, -4.3); cue.rotation.y = -0.5; root.add(cue);
  var cueSkin = new T.Group(); cueSkin.add(B.head(), B.neck()); cue.add(cueSkin); K.ink(cueSkin, { hull: 1.3, edges: false, opacity: 0.7 });
  var cueBrain = B.brain({ res: 90 }); cue.add(cueBrain); K.ink(cueBrain, { hull: 1.0, edges: false, opacity: 0.5 });
  var spotP = B.onBrain(V(0.15, 1, -0.05), 0.5), spot = new T.Mesh(new T.SphereGeometry(1.1, 16, 10), K.accent(C.vein, { emissiveIntensity: 0.4 })); spot.position.copy(spotP); spot.scale.set(1, 0.4, 2); cue.add(spot);
  root.updateMatrixWorld(true);
  var spotW = cue.localToWorld(spotP.clone()), cueLines = new T.Group(); root.add(cueLines);
  [[-4.2, 2.6], [4.2, -2.6]].forEach(function (c) { cueLines.add(K.inkLine([spotW, V(c[0], H(c[0], c[1]) + 0.02, c[1])], { opacity: 0.35, px: 1.1 })); });
  anchors.head = K.anchor(cue, 0, 9, 0, 'head');
  var pulse = K.pulses(K.curveOf(pPts), { color: C.blue, count: 4, size: 0.1, speed: 3.4 });
  root.add(pulse.group);
  function ez(t) { t = Math.min(1, Math.max(0, t)); return 1 - Math.pow(1 - t, 3); }
  return {
    group: root, anchors: anchors, parts: { stent: stent, lead: lead, unit: unit, cue: cue }, pulses: { lead: pulse },
    focus: { vein: vein, cortex: cortex, cueLines: cueLines },   // step-reveal emphasis hooks (no visual effect)
    view: { az: 24, el: 34, zoom: 1.08, target: [0, -0.02, 0] },
    assemble: function (p) {
      var a = ez(p / 0.75);
      stent.position.x = -3.2 * (1 - a); stent.userData.fade = Math.min(1, a * 2);
      lead.userData.fade = Math.min(1, ez((p - 0.3) / 0.5)); unit.userData.fade = Math.min(1, ez((p - 0.45) / 0.5));
      unit.position.y = unitPos.y - 0.8 * (1 - ez((p - 0.45) / 0.5));
    }
  };
});
