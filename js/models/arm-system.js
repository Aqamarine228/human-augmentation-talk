/* Shared helpers of group A (arm models): prosthetic hand, capsule sensor, glass without depth write, path curve.
 * Defined at load time; models are built lazily, so every group-A model file can use DECK.AK. */
DECK.AK = {
  /* glass that does not hide pulses running inside it */
  glass: function (color, op, rim) { var K = DECK.KIT; if (color === '#eccfc6') { var f = op < 0.1 ? 0.6 : Math.min(1, op / 0.2); return K.skin({ opacity: K.SKIN.opacity * f, rim: K.SKIN.rim * (op < 0.1 ? 0.4 : f) }); } return K.glass(color, { opacity: Math.min(0.5, op * 1.7), rim: rim }); },   // skin -> shared deck skin (K.SKIN)
  /* pinch: turn the thumb so its tip lands gap (world units) from the index/middle tips, on the palm side */
  pinch: function (h, gap) {
    var T = DECK.KIT.T, th = h.thumb, a = new T.Vector3(), i1 = new T.Vector3(), i2 = new T.Vector3(), pc = new T.Vector3(), best = null;
    h.group.updateMatrixWorld(true);
    h.tips.index.getWorldPosition(i1); h.tips.middle.getWorldPosition(i2); i1.lerp(i2, 0.35);
    h.group.localToWorld(pc.set(0.15, -0.55, 0.45));
    var tgt = i1.clone().add(pc.sub(i1).normalize().multiplyScalar(gap));
    for (var ex = -1.6; ex <= 0.2; ex += 0.04) for (var ez = -1.0; ez <= 0.6; ez += 0.04) for (var cu = 0; cu <= 0.6; cu += 0.15) {
      th.rotation.set(ex, 0, ez); var j = th.children[0]; j.rotation.x = -cu; j.children[2].rotation.x = -cu * 0.8;
      h.group.updateMatrixWorld(true); h.tips.thumb.getWorldPosition(a);
      var d = a.distanceTo(tgt); if (!best || d < best.d) best = { d: d, ex: ex, ez: ez, cu: cu };
    }
    th.rotation.set(best.ex, 0, best.ez); th.children[0].rotation.x = -best.cu; th.children[0].children[2].rotation.x = -best.cu * 0.8;
    h.group.updateMatrixWorld(true); return best;
  },
  /* pulses drawn before the glass (renderOrder 5), so they stay visible inside glass skin */
  pulses: function (K, curve, o) { var r = K.pulses(curve, o); r.group.traverse(function (m) { if (m.isSprite) m.renderOrder = 6; else if (m.isMesh) m.renderOrder = 5; }); return r; },
  /* one curve through several curves (pulses that run along a whole chain) */
  chain: function (K, curves, n) {
    var pts = [];
    curves.forEach(function (c, i) { var sp = c.isVector3 ? [c] : c.getSpacedPoints(n || 24); if (i && pts.length && !c.isVector3) sp = sp.slice(1); pts = pts.concat(sp); });
    return K.curveOf(pts);
  },
  /* capsule sensor along y, length L (radius L x 0.16 like 16 x 2.5 mm), body in the place colour */
  sensor: function (K, L, color) {
    var T = K.T, g = new T.Group(), r = L * 0.16;
    g.add(new T.Mesh(new T.CylinderGeometry(r, r, L * 0.72, 32, 1, true), K.accent(color, { emissiveIntensity: 0.35 })));
    [-1, 1].forEach(function (s) {
      var cap = new T.Mesh(K.lathe([[r, 0], [r * 1.02, L * 0.02], [r * 0.95, L * 0.08], [r * 0.7, L * 0.13], [0.0001, L * 0.16]], 32), K.mat('titanium'));
      cap.position.y = s * L * 0.36; if (s < 0) cap.rotation.x = Math.PI; g.add(cap);
      var band = new T.Mesh(new T.CylinderGeometry(r * 1.06, r * 1.06, L * 0.06, 32), K.mat('platinum'));
      band.position.y = s * L * 0.25; g.add(band);
    });
    return g;
  },
  /* prosthetic hand, 1 = 10 cm. Wrist at the origin, fingers along -y, palm faces +z, thumb on the +x side.
   * o: curls [[3 per finger] x4] or curl [3], thumb [ex, ey, ez], thumbCurl [3]. Returns {group, fingers, thumb, tips} */
  hand: function (K, o) {
    o = o || {};
    var T = K.T, g = new T.Group();
    var mShell = K.mat('shell', o.color ? { color: o.color } : {}), mJoint = K.mat('steel'), mPad = K.mat('rubber', { color: '#4a5263' }), mBack = K.mat('carbon');
    var pg = K.roundBox(0.84, 0.9, 0.3, 0.11, 6), p = pg.attributes.position;
    for (var i = 0; i < p.count; i++) { var y = p.getY(i), k = (0.45 - y) / 0.9; p.setX(i, p.getX(i) * (0.86 + 0.14 * k)); p.setZ(i, p.getZ(i) * (0.82 + 0.18 * k)); }
    pg.computeVertexNormals();
    var palm = new T.Mesh(pg, mShell); palm.position.y = -0.5; g.add(palm);
    var cuff = new T.Mesh(new T.CylinderGeometry(0.34, 0.37, 0.12, 48), mJoint); cuff.scale.z = 0.52; cuff.position.y = -0.02; g.add(cuff);
    var back = new T.Mesh(K.roundBox(0.64, 0.6, 0.04, 0.018, 3), mBack); back.position.set(0, -0.5, -0.135); g.add(back);
    var tips = {}, fingers = [];
    [[0.29, 0.78, 0.085, 'index'], [0.1, 0.86, 0.088, 'middle'], [-0.1, 0.8, 0.084, 'ring'], [-0.28, 0.64, 0.074, 'little']].forEach(function (d, fi) {
      var f = new T.Group(); f.position.set(d[0], -0.93, 0.01); f.rotation.z = -d[0] * 0.14; g.add(f);
      var seg = f, lens = [d[1] * 0.45, d[1] * 0.31, d[1] * 0.24], cu = (o.curls && o.curls[fi]) || o.curl || [0.25, 0.35, 0.3];
      lens.forEach(function (L, i) {
        var r = d[2] * (1 - 0.09 * i), j = new T.Group(); j.rotation.x = -cu[i]; seg.add(j);
        var kn = new T.Mesh(new T.CylinderGeometry(r * 1.06, r * 1.06, r * 1.9, 20), mJoint); kn.rotation.z = Math.PI / 2; j.add(kn);
        var ph = new T.Mesh(new T.CapsuleGeometry(r, Math.max(0.01, L - r * 1.6), 6, 18), i === 2 ? mPad : mShell); ph.position.y = -L / 2; j.add(ph);
        var nj = new T.Group(); nj.position.y = -L; j.add(nj);
        if (i === 2) tips[d[3]] = K.anchor(j, 0, -L * 0.75, r * 0.8, d[3]);
        seg = nj;
      });
      fingers.push(f);
    });
    var th = new T.Group(), ta = o.thumb || [-0.45, 0, 0.18], tc = o.thumbCurl || [0.2, 0.3, 0.3], seg = th;
    th.position.set(0.36, -0.28, 0.08); th.rotation.set(ta[0], ta[1], ta[2]); g.add(th);
    [0.36, 0.3, 0.26].forEach(function (L, i) {
      var r = 0.1 - i * 0.008, j = new T.Group(); j.rotation.x = -tc[i]; seg.add(j);
      j.add(new T.Mesh(new T.SphereGeometry(r * 1.08, 18, 12), mJoint));
      var ph = new T.Mesh(new T.CapsuleGeometry(r, L - r * 1.6, 6, 18), i === 2 ? mPad : mShell); ph.position.y = -L / 2; j.add(ph);
      var nj = new T.Group(); nj.position.y = -L; j.add(nj);
      if (i === 2) tips.thumb = K.anchor(j, 0, -L * 0.75, r * 0.8, 'thumb');
      seg = nj;
    });
    return { group: g, fingers: fingers, thumb: th, tips: tips };
  },
  /* the prosthesis below an elbow axis (x): carbon side plates, hub, forearm shell bent forward by bend (rad),
   * wrist rotator, hand. Elbow at the origin. Returns {group, fore, hand, wristPos (local), dir} */
  prosthesis: function (K, o) {
    o = o || {};
    var T = K.T, V = K.V, g = new T.Group(), s = o.scale || 1;
    var plate = new T.Shape(); plate.moveTo(-0.13, 0.26); plate.lineTo(0.13, 0.26); plate.lineTo(0.17, -0.02); plate.absarc(0, 0, 0.17, 0, Math.PI, true); plate.lineTo(-0.13, 0.26);
    [-1, 1].forEach(function (sd) {
      var pl = new T.Mesh(K.extrude(plate, 0.04, 0.01), K.mat('carbon')); pl.rotation.y = Math.PI / 2; pl.position.set(sd * 0.17, 0, 0); g.add(pl);
      var cap = new T.Mesh(K.lathe([[0.0001, 0], [0.08, 0], [0.08, 0.02], [0.07, 0.035], [0.0001, 0.035]], 36), K.mat('steel'));
      cap.rotation.z = -sd * Math.PI / 2; cap.position.set(sd * 0.2, 0, 0); g.add(cap);
    });
    var hub = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.3, 40), K.mat('polymer')); hub.rotation.z = Math.PI / 2; g.add(hub);
    var fore = new T.Group(); fore.rotation.x = -(o.bend || 0.4); g.add(fore);      // forearm along -y, bent toward +z
    var len = o.len || 2.3;
    var prof = K.smoothProfile([[0.24, -len], [0.25, -len + 0.15], [0.3, -1.3], [0.33, -0.5], [0.3, -0.1], [0.2, 0.0], [0.0001, 0.02]], 60);
    var fa = new T.Mesh(K.lathe(prof, 64), K.mat('shell')); fa.scale.z = 0.88; fore.add(fa);
    var groove = new T.Mesh(new T.TorusGeometry(0.33, 0.008, 8, 64), K.mat('polymer')); groove.rotation.x = Math.PI / 2; groove.position.y = -0.5; groove.scale.y = 0.88; fore.add(groove);
    var wr = new T.Mesh(K.lathe([[0.23, -0.12], [0.25, -0.1], [0.25, -0.01], [0.24, 0]], 48), K.mat('steel')); wr.position.y = -len; fore.add(wr);
    var kn = [], q;
    for (q = 0; q < 40; q++) { var a = q / 40 * Math.PI * 2; kn.push(K.matAt(V(Math.cos(a) * 0.252, -len - 0.055, Math.sin(a) * 0.252), new T.Quaternion().setFromAxisAngle(V(0, 1, 0), -a))); }
    fore.add(K.instanced(new T.BoxGeometry(0.008, 0.07, 0.012), K.mat('steel'), kn));
    var h = DECK.AK.hand(K, o.hand); h.group.position.y = -len - 0.12; h.group.rotation.y = o.handTurn !== undefined ? o.handTurn : -Math.PI / 2; fore.add(h.group);
    g.scale.setScalar(s);
    return { group: g, fore: fore, hand: h, len: len };
  }
};


/* Model "arm-system" (Paper 1, Salminger 2019). One idea: the whole chain on a body —
 * nerve -> muscle -> sensor -> coil in the socket -> cable -> control unit on the belt -> prosthesis -> hand.
 * Contents: calm pale glass upper body (neck base, both shoulders, chest, trunk to the hip) with an even silhouette line;
 * left upper-arm stump cut open toward the viewer: bone, five separate muscles (three opened, each with one red capsule
 * sensor, two behind with theirs inside), three rerouted nerves from the armpit, one into each opened muscle;
 * transparent socket (cup below, cut open above) with the copper coil laminated in its wall: 18 spaced windings round the sensor region; prosthesis with the elbow bent 90°,
 * forearm and open hand reaching forward and outward; belt round the hip with the control unit; one twin cable
 * socket -> unit -> elbow.
 * Units: 1 = 10 cm. Shoulder joint at the origin, +y up, front +z, body midline at x = -1.9 (the person's left arm).
 * Sensor drawn 50 mm instead of 16 mm (and a little thicker) so it reads; sensors at different heights and tilts. Anchors: socket, sensor, unit, hand.
 * Pulses: path (one runner along the whole chain, toward the machine = dark blue). assemble: socket, then prosthesis slide on. */
DECK.model('arm-system', function (K) {
  var T = K.T, V = K.V, C = K.C, AK = DECK.AK;
  var root = new T.Group(), anchors = {};
  var VIEW_AZ = -24, VIEW_EL = 12, CX = -2.05;
  var PHC = -16 * Math.PI / 180, HALF = 90 * Math.PI / 180, PH0 = PHC + HALF, PHL = Math.PI * 2 - 2 * HALF;
  function sstep(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  /* glass whose alpha also follows a per-vertex alpha (soft fades without bands) */
  function fadeGlass(color, op, rim) {
    var m = K.skin({ color: color, opacity: op, rim: rim }), prev = m.onBeforeCompile;   // shared deck skin, faded by vertex alpha
    m.vertexColors = true; m.side = T.DoubleSide; m.depthWrite = false;
    m.onBeforeCompile = function (sh) { prev(sh); sh.fragmentShader = sh.fragmentShader.split('clamp(opacity *').join('clamp(diffuseColor.a *'); };
    m.customProgramCacheKey = function () { return 'ak-fadeglass-' + rim; };
    return m;
  }
  function vAlpha(geo, fn) {
    var p = geo.attributes.position, c = new Float32Array(p.count * 4);
    for (var i = 0; i < p.count; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = fn(p.getX(i), p.getY(i), p.getZ(i)); }
    geo.setAttribute('color', new T.BufferAttribute(c, 4)); return geo;
  }

  /* ---------- body: pale glass upper body, fading out below the hip ---------- */
  var body = new T.Group(); root.add(body);
  var rows = K.curveOf([[1.43, -4.08, 0.96], [1.43, -3.8, 0.96], [1.34, -3.0, 0.88], [1.45, -2.1, 0.97], [1.55, -1.2, 1.02], [1.52, -0.45, 0.95],
    [1.55, 0.16, 0.72], [1.12, 0.55, 0.52], [0.62, 0.86, 0.44], [0.5, 1.02, 0.43], [0.48, 1.2, 0.42]]);
  function rowAt(y) { var lo = 0, hi = 1; for (var i = 0; i < 30; i++) { var m = (lo + hi) / 2; if (rows.getPoint(m).y < y) lo = m; else hi = m; } return rows.getPoint((lo + hi) / 2); }
  /* the far flank is left out below the armpit: the ring narrows from all round (shoulders, neck) to the arm-side half (hip) */
  var XF = 9;   // the far shoulder is kept only to XF beyond the midline
  function thMax(y) { var rx = rowAt(y).x; return Math.min(Math.PI * (0.56 + 0.44 * sstep(-2.6, -0.9, y)), rx > XF ? Math.acos(-XF / rx) : Math.PI); }
  var thV = []; for (var tv = 0; tv <= 64; tv++) thV.push(thMax(rows.getPoint(tv / 64).y));
  var torsoGeo = K.param(function (u, v, t) { var r = rows.getPoint(v), th = (2 * u - 1) * thV[Math.round(v * 64)]; t.set(CX + r.x * Math.cos(th), r.y, r.z * Math.sin(th)); }, 80, 64);
  (function () { var p = torsoGeo.attributes.position, c = new Float32Array(p.count * 4);
    for (var j = 0; j <= 64; j++) for (var i = 0; i <= 80; i++) {
      var n = j * 81 + i, y = p.getY(n), e = Math.abs(2 * i / 80 - 1), full = thV[j] > Math.PI * 0.99;
      c[n * 4] = c[n * 4 + 1] = c[n * 4 + 2] = 1;
      c[n * 4 + 3] = sstep(-4.08, -3.72, y) * (1 - sstep(0.96, 1.19, y)) * (full ? 1 : 1 - sstep(0.7, 1.0, e)) * (0.6 + 0.4 * sstep(CX - 1.2, CX + 0.4, p.getX(n)));
    }
    torsoGeo.setAttribute('color', new T.BufferAttribute(c, 4)); })();
  var torso = new T.Mesh(torsoGeo, fadeGlass(K.SKIN.color, K.SKIN.opacity * 0.62, K.SKIN.rim)); torso.renderOrder = 30; torso.userData.noInk = true; body.add(torso);
  (function () {   // silhouette line for the default view: both flanks, over the shoulders to the neck
    var az = VIEW_AZ * Math.PI / 180;
    [[0, 1, [[0.0, 0.08, 0.14], [0.08, 0.16, 0.4], [0.16, 0.93, 0.62], [0.93, 1.0, 0.22]]], [Math.PI, 0.8, [[0.38, 0.42, 0.1], [0.42, 0.46, 0.25], [0.46, 0.5, 0.45], [0.5, 0.93, 0.62], [0.93, 1.0, 0.22]]]].forEach(function (side) {
      side[2].forEach(function (sg) {
        var pts = [];
        for (var i = 0; i <= 30; i++) {
          var r = rows.getPoint(sg[0] + (sg[1] - sg[0]) * i / 30), th = Math.atan2(-r.z * Math.sin(az), r.x * Math.cos(az)) + side[0], tw = Math.atan2(Math.sin(th), Math.cos(th));
          if (Math.abs(tw) <= thMax(r.y) + 0.01) pts.push(V(CX + r.x * Math.cos(th), r.y, r.z * Math.sin(th)));
        }
        if (pts.length > 1) body.add(K.inkLine(pts, { px: 1.6, opacity: sg[2] * side[1], renderOrder: 31 }));
      });
    });
  })();

  /* belt round the hip (the back half seen through the glass), buckle in front, control unit on the left hip */
  var BY = -3.62, BH = 0.26, br = rowAt(BY), BA = br.x + 0.03, BB = br.z + 0.03;
  function beltPt(th, off, y) { return V(CX + (BA + off) * Math.cos(th), y, (BB + off) * Math.sin(th)); }
  var belt = new T.Group(); root.add(belt);
  var BT0 = -0.47 * Math.PI, BT1 = 0.56 * Math.PI, bparts = [];
  function bth(u) { return BT0 + (BT1 - BT0) * u; }
  [[0, true], [0.05, false]].forEach(function (s) { bparts.push(K.param(function (u, v, t) { t.copy(beltPt(bth(u), s[0], BY + (v - 0.5) * BH)); }, 72, 2, { flip: s[1] })); });
  [-1, 1].forEach(function (e) { bparts.push(K.param(function (u, v, t) { t.copy(beltPt(bth(u), 0.05 * v, BY + e * BH / 2)); }, 72, 1, { flip: e > 0 })); });
  var bgeo = K.merge(bparts);
  vAlpha(bgeo, function (x, y, z) { var th = Math.atan2(z / BB, (x - CX) / BA); return sstep(BT0, BT0 + 0.45, th) * (1 - sstep(BT1 - 0.4, BT1, th)); });
  var bm = K.mat('rubber', { color: '#6e7c96', side: T.DoubleSide }); bm.vertexColors = true; bm.transparent = true;
  var beltM = new T.Mesh(bgeo, bm); beltM.userData.noInk = true; belt.add(beltM);
  [-1, 1].forEach(function (e) { var pts = []; for (var i = 0; i <= 40; i++) pts.push(beltPt(bth(0.3 + 0.5 * i / 40), 0.052, BY + e * BH * 0.34)); belt.add(K.inkLine(pts, { px: 0.9, opacity: 0.45, color: '#c9d2e3' })); });
  K.ink(belt, { hull: 1.4, edges: false });
  var TU = 0.75, nU = V(Math.cos(TU) / BA, 0, Math.sin(TU) / BB).normalize();
  var unit = new T.Group(); unit.position.copy(beltPt(TU, 0.21, BY - 0.02)); unit.quaternion.copy(K.quatTo(nU, V(0, 0, 1))); root.add(unit);
  unit.add(new T.Mesh(K.roundBox(0.66, 0.46, 0.26, 0.07, 5), K.mat('polymer')));
  var face = new T.Mesh(K.roundBox(0.54, 0.34, 0.02, 0.025, 3), K.mat('shell', { color: '#dde4ef' })); face.position.z = 0.132; unit.add(face);
  var led = new T.Mesh(new T.SphereGeometry(0.024, 16, 10), K.accent(C.muscle, { emissiveIntensity: 0.9 })); led.position.set(0.18, 0.09, 0.145); unit.add(led);
  [-0.13, -0.04, 0.05].forEach(function (x) { var b = new T.Mesh(new T.CylinderGeometry(0.026, 0.026, 0.016, 20), K.mat('steel')); b.rotation.x = Math.PI / 2; b.position.set(x, -0.07, 0.145); unit.add(b); });
  for (var g = 0; g < 4; g++) { var gr = new T.Mesh(K.roundBox(0.012, 0.16, 0.012, 0.005, 1), K.mat('polymer', { color: '#2a3346' })); gr.position.set(-0.2 + g * 0.035, 0.07, 0.145); unit.add(gr); }
  var clip = new T.Mesh(K.roundBox(0.24, 0.62, 0.035, 0.014, 3), K.mat('steel')); clip.position.set(0, 0.03, -0.15); unit.add(clip);
  var boss = new T.Mesh(K.lathe([[0.0001, 0], [0.05, 0], [0.05, 0.05], [0.034, 0.075], [0.03, 0.12], [0.0001, 0.12]], 28), K.mat('rubber')); boss.position.set(0.17, 0.22, 0); unit.add(boss);
  K.ink(unit, { hull: 1.6, edges: 32 });
  anchors.unit = K.anchor(unit, -0.05, -0.24, 0.1, 'unit');

  /* ---------- the arm: slightly abducted and forward ---------- */
  var armAll = new T.Group(); armAll.rotation.set(-0.06, 0, 0.13); root.add(armAll);
  var stump = new T.Group(); armAll.add(stump);
  var skinOut = K.smoothProfile([[0.0001, -2.36], [0.3, -2.3], [0.5, -2.08], [0.57, -1.6], [0.61, -0.9], [0.64, -0.35], [0.6, 0.06], [0.46, 0.32], [0.0001, 0.42]], 56);
  var skinIn = skinOut.map(function (p, i) { return [Math.max(0.0001, p[0] - 0.04), p[1] + (i === 0 ? 0.04 : 0)]; });
  var skin = K.latheCut(skinOut, { inner: skinIn, phi0: PH0, phiLen: PHL, mat: AK.glass('#eccfc6', 0.2, 2.4), innerMat: AK.glass('#eccfc6', 0.07, 0.4), cutMat: K.mat('tissueCut', { color: '#e9b9ae' }), seg: 72 });
  skin.children.forEach(function (m) { if (!m.userData.cut) m.renderOrder = 10; });
  stump.add(skin);
  /* section plane through the arm axis, facing the viewer: N its normal, P its horizontal in-plane axis (+ = lateral) */
  var N = V(Math.sin(PHC), 0, Math.cos(PHC)), P = V(Math.cos(PHC), 0, -Math.sin(PHC));
  function SP(xp, y, zp) { return V(P.x * xp + N.x * zp, y, P.z * xp + N.z * zp); }
  var boneG = new T.Group(); boneG.position.copy(SP(-0.02, 0, -0.3)); stump.add(boneG);
  boneG.add(new T.Mesh(K.lathe(K.smoothProfile([[0.0001, -2.06], [0.09, -2.03], [0.11, -1.8], [0.1, -1.0], [0.12, -0.3], [0.18, -0.12], [0.0001, -0.1]], 50), 32), K.mat('bone')));
  var head = new T.Mesh(new T.SphereGeometry(0.22, 32, 20), K.mat('bone')); head.position.set(-0.06, -0.03, 0.1); boneG.add(head);
  var musc = new T.Group(); stump.add(musc);
  var sensors = [], hosts = [], nerveCurves = [], fibres = [], MY = -1.14, ML = 1.9, MR = 0.185;
  /* three muscles halved by the section (each with its sensor on the cut face), two whole ones behind (sensors inside) */
  [[-0.375, 0, true, 0.16, 0.22], [0, 0.02, true, -0.2, -0.17], [0.375, 0, true, 0.02, 0.12], [-0.2, -0.36, false, 0, 0], [0.2, -0.36, false, 0, 0]].forEach(function (d, k) {
    var inCut = d[2], sy = d[3];
    var m = K.muscle(ML, MR, { cut: inCut, tendon: 0.035, mat: K.mat('muscle', { fibreRepeat: [6, 1], color: ['#d18a97', '#cb7f8d', '#d18a97', '#d8a0aa', '#d8a0aa'][k] }),
      cutMat: K.mat('tissueCut', { color: ['#e9bcc3', '#e4b1b9', '#e9bcc3', '#ecc7cc', '#ecc7cc'][k], fibre: true, fibreRepeat: [5, 1], bumpScale: 0.8 }) });
    m.position.copy(SP(d[0], MY + (k === 1 ? -0.04 : 0), d[1])); m.rotation.y = PHC; m.scale.x = k < 3 ? 1.0 : 1.1; musc.add(m);
    var s = AK.sensor(K, 0.5, C.muscle); s.position.set(0, sy, 0); s.rotation.z = d[4]; s.scale.set(0.82, 1, 0.82); sensors.push(s); hosts.push(m);
    if (inCut) {   // fibre lines on the cut face (muscle-local z = 0 plane, x across)
      [-0.66, -0.33, 0.33, 0.66].forEach(function (f) {
        var pts = [];
        for (var i = 0; i <= 24; i++) { var t = 0.05 + 0.9 * i / 24, y = (t - 0.5) * ML, w = MR * Math.pow(Math.sin(Math.PI * t), 0.75); pts.push(V(f * w, y, 0.004)); }
        fibres.push([m, pts]);
      });
      /* rerouted nerve: from the armpit side, over the top of the muscle, down its cut face, into it above the sensor */
      var top = MY + ML / 2, xm = d[0] + (k === 0 ? 0.03 : -0.03);
      nerveCurves.push(K.curveOf([SP(-0.46, 0.04, -0.3), SP(-0.4, -0.08, -0.1), SP(-0.22 + d[0] * 0.3, -0.2, 0.02), SP(xm, top - 0.16, 0.05), SP(xm, top - 0.4, 0.035),
        SP(d[0] - Math.sin(d[4]) * 0.44, MY + sy + Math.cos(d[4]) * 0.44, 0.03), SP(d[0] - Math.sin(d[4]) * 0.33, MY + sy + Math.cos(d[4]) * 0.33, -0.03)]));
    }
  });
  var nerves = new T.Group(); stump.add(nerves);
  nerveCurves.forEach(function (c, i) { nerves.add(new T.Mesh(K.tube(c, function (u) { return 0.034 - u * 0.012; }, { seg: 90, radial: 10 }), K.mat('nerve', { fibreRepeat: [1, 8], color: '#f1d98a' }))); });
  K.ink(stump, { hull: 1.5, edges: false, opacity: 0.85 });
  sensors.forEach(function (s, i) { hosts[i].add(s); K.ink(s, { hull: 1.6, edges: 35 }); });
  fibres.forEach(function (f) { f[0].add(K.inkLine(f[1], { px: 0.9, opacity: 0.32, color: C.muscle })); });
  var act = sensors[2];   // the opened muscle on the free side
  anchors.sensor = K.anchor(act, 0.02, 0.05, 0.075, 'sensor');
  anchors.nerves = K.anchor(nerves, 0, 0, 0, 'nerves'); anchors.nerves.position.copy(nerveCurves[2].getPointAt(0.45));   // step-reveal tag hook

  /* ---------- socket: transparent; cup below with the coil all round, cut open above ---------- */
  var socket = new T.Group(); armAll.add(socket);
  var WHOLE = true, YC = WHOLE ? -0.9 : -1.62;   // WHOLE: the socket is not cut open (the coil windings run round in front)
  var sIn = K.smoothProfile([[0.0001, -2.6], [0.34, -2.54], [0.55, -2.3], [0.62, -1.8], [0.655, -1.25], [0.675, -0.92]], 48);
  var sOut = sIn.map(function (p, i) { return [p[0] + 0.045, p[1] - (i === 0 ? 0.045 : 0)]; });
  function rAt(pr, y) { for (var i = 0; i < pr.length - 1; i++) if ((pr[i][1] - y) * (pr[i + 1][1] - y) <= 0) { var t = (y - pr[i][1]) / (pr[i + 1][1] - pr[i][1] || 1); return pr[i][0] + t * (pr[i + 1][0] - pr[i][0]); } return pr[pr.length - 1][0]; }
  var rI = rAt(sIn, YC), rO = rAt(sOut, YC), loI = [], loO = [], hiI = [[rI, YC]], hiO = [[rO, YC]];
  sIn.forEach(function (p, i) { if (p[1] < YC - 0.01) { loI.push(p); loO.push(sOut[i]); } else if (p[1] > YC + 0.01) { hiI.push(p); hiO.push(sOut[i]); } });
  loI.push([rI, YC]); loO.push([rO, YC]);
  var gOut = AK.glass('#b3c6e2', 0.15, 2.6), gIn = AK.glass('#b3c6e2', 0.05, 0.3), cutM = K.mat('shell', { color: '#d3ddee' });
  var cup = new T.Group();
  var cupO = new T.Mesh(K.lathe(loO, 72), gOut); cupO.renderOrder = 12; cup.add(cupO);
  var cupI = new T.Mesh(K.flipFaces(K.lathe(loI, 72)), gIn); cupI.renderOrder = 12; cup.add(cupI);
  socket.add(cup);
  if (!WHOLE) {
    var sleeve = K.latheCut(hiO, { inner: hiI, phi0: PH0, phiLen: PHL, mat: gOut, innerMat: gIn, cutMat: cutM, seg: 64 });
    sleeve.children.forEach(function (m) { if (!m.userData.cut) m.renderOrder = 12; });
    socket.add(sleeve);
    var step = new T.Mesh(K.lathe([[rI, YC], [rO, YC]], 24, PH0 - HALF * 2, HALF * 2), cutM); step.material.side = T.DoubleSide; socket.add(step);
    var rimTop = new T.Mesh(K.lathe([[hiI[hiI.length - 1][0], hiI[hiI.length - 1][1]], [hiO[hiO.length - 1][0], hiO[hiO.length - 1][1]]], 64, PH0, PHL), cutM); rimTop.material.side = T.DoubleSide; socket.add(rimTop);
    [[PH0, YC, -0.92], [PH0 + PHL, YC, -0.92]].forEach(function (c) {   // crisp edges of the cut-open sleeve
      socket.add(K.inkLine([V(Math.sin(c[0]) * rO, c[1], Math.cos(c[0]) * rO), V(Math.sin(c[0]) * (rAt(sOut, -0.92)), -0.92, Math.cos(c[0]) * rAt(sOut, -0.92))], { px: 1.2, opacity: 0.6 }));
    });
    var stepPts = []; for (var q = 0; q <= 24; q++) { var phs = PH0 - HALF * 2 + HALF * 2 * q / 24; stepPts.push(V(Math.sin(phs) * rO, YC, Math.cos(phs) * rO)); }
    socket.add(K.inkLine(stepPts, { px: 1.2, opacity: 0.6 }));
  } else {   // whole sleeve: only a rim at the top edge
    var rimW = new T.Mesh(K.lathe([[sIn[sIn.length - 1][0], -0.92], [sOut[sOut.length - 1][0], -0.92]], 72), cutM); rimW.material.side = T.DoubleSide; socket.add(rimW);
  }
  K.ink(socket, { hull: 1.2, edges: false, opacity: 0.55 });
  /* coil laminated in the socket wall: 18 spaced, slightly oblique windings over most of the socket, encircling the
   * sensors (Salminger 2019 Fig. 1B). Cut away with the opening above the cup; cut ends shown as copper dots. */
  var coil = [], dots = [], turns = 18, y0 = -2.18, y1 = -1.02, TILT = 0.05;
  for (var k = 0; k < turns; k++) {
    var yk = y0 + (y1 - y0) * k / (turns - 1), runs = [], cur = [], NS = 96;
    for (var j = 0; j <= NS; j++) {
      var ph = PH0 + j / NS * Math.PI * 2, yy = yk + TILT * Math.cos(ph - PHC - 0.6), open = Math.cos(ph - PHC) > Math.cos(HALF) + 0.002 && yy > YC - 0.01;
      if (open) { if (cur.length) { runs.push(cur); cur = []; } continue; }
      var rr = rAt(sIn, yy) + 0.03; cur.push(V(Math.sin(ph) * rr, yy, Math.cos(ph) * rr));
    }
    if (cur.length) runs.push(cur);
    var whole = runs.length === 1 && runs[0].length === NS + 1;
    runs.forEach(function (r) {
      if (r.length < 2) return;
      coil.push(K.tube(K.curveOf(r), 0.0105, { seg: Math.max(4, Math.round(r.length * 0.8)), radial: 5 }));
      if (!whole) { dots.push(r[0]); dots.push(r[r.length - 1]); }
    });
  }
  var coilM = new T.Mesh(K.merge(coil), K.mat('copper', { color: '#bf6f30' })); coilM.userData.noInk = true; socket.add(coilM);
  if (dots.length) { var dotM = K.instanced(new T.SphereGeometry(0.02, 10, 6), K.mat('copper', { color: '#c4743a' }), dots.map(function (p) { return K.matAt(p, new T.Quaternion(), V(1, 1, 1)); })); socket.add(dotM); }
  var adapter = new T.Mesh(K.lathe([[0.0001, -2.84], [0.14, -2.84], [0.14, -2.78], [0.115, -2.76], [0.115, -2.68], [0.16, -2.65], [0.15, -2.61], [0.0001, -2.61]], 48), K.mat('titanium'));
  socket.add(adapter);
  for (var sc = 0; sc < 4; sc++) { var scw = K.screw(0.022, { mat: K.mat('steel') }), a4 = sc * Math.PI / 2 + PHC + 0.6; scw.position.set(Math.sin(a4) * 0.14, -2.81, Math.cos(a4) * 0.14); scw.quaternion.copy(K.quatTo(V(Math.sin(a4), 0, Math.cos(a4)))); socket.add(scw); }
  K.ink(adapter, { hull: 1.4, edges: 30 });
  var aS = PHC + 1.75;
  anchors.socket = K.anchor(socket, Math.sin(aS) * (rAt(sOut, -1.9) + 0.04), -1.9, Math.cos(aS) * (rAt(sOut, -1.9) + 0.04), 'socket');

  /* ---------- prosthesis: elbow bent 90°, forearm and open hand forward and outward ---------- */
  var EY = -3.06, OUT = 0.46;
  var pr = AK.prosthesis(K, { bend: Math.PI / 2, len: 2.15, handTurn: -Math.PI / 2 + 0.25,
    hand: { curls: [[0.1, 0.12, 0.08], [0.12, 0.14, 0.1], [0.16, 0.18, 0.12], [0.2, 0.22, 0.14]], thumb: [-0.3, 0, 0.2], thumbCurl: [0.1, 0.14, 0.1] } });
  var pros = pr.group; pros.position.y = EY; pros.rotation.y = OUT; armAll.add(pros);
  var conn = new T.Mesh(K.lathe([[0.0001, 0.0], [0.17, 0.0], [0.13, 0.05], [0.13, 0.22], [0.0001, 0.22]], 40), K.mat('titanium')); pros.add(conn);
  var wireC = K.curveOf([V(-0.12, -0.12, 0.17), V(-0.05, -0.45, 0.31), V(0, -1.2, 0.3), V(0, -1.95, 0.25), V(0, -2.1, 0.215)]);
  pr.fore.add(new T.Mesh(K.tube(wireC, 0.017, { seg: 60, radial: 8 }), K.mat('rubber', { color: '#2e3a52' })));
  K.ink(pros, { hull: 1.7, edges: 34 });
  anchors.hand = K.anchor(pr.hand.group, 0, -0.62, 0.17, 'hand');

  /* ---------- one twin cable: socket -> unit -> elbow ---------- */
  root.updateMatrixWorld(true);
  function AW(p) { return armAll.localToWorld(p.clone()); }
  var bossW = boss.localToWorld(V(0, 0.12, 0)), bossW2 = boss.localToWorld(V(0.02, 0.12, 0.0));
  var exitA = PHC - 1.05, sockOut = AW(V(Math.sin(exitA) * 0.6, -2.42, Math.cos(exitA) * 0.6));
  var elbowIn = pros.localToWorld(V(-0.24, 0.0, 0.02));
  var m1 = sockOut.clone().lerp(bossW, 0.5).add(V(0.05, -0.12, 0.06)), m2 = bossW2.clone().lerp(elbowIn, 0.5).add(V(0.02, -0.16, 0.04));
  var c1 = K.curveOf([sockOut, sockOut.clone().add(V(-0.03, -0.22, 0.04)), m1, bossW.clone().add(V(0, 0.16, 0)), bossW]);
  var c2 = K.curveOf([bossW2, bossW2.clone().add(V(0, 0.16, 0)), m2, elbowIn.clone().add(V(-0.16, -0.06, 0.02)), elbowIn]);
  var cables = new T.Group(); root.add(cables);
  [c1, c2].forEach(function (c) { cables.add(new T.Mesh(K.tube(c, 0.024, { seg: 100, radial: 10 }), K.mat('rubber', { color: '#2e3a52' }))); });
  K.ink(cables, { hull: 1.3, edges: false });

  /* ---------- signal: one runner along the whole chain ---------- */
  var actW = act.localToWorld(V(0, 0, 0.03));
  var nerveC = K.curveOf(nerveCurves[2].getSpacedPoints(30).map(AW));
  var coilA = PHC + 0.9, coilW = AW(V(Math.sin(coilA) * 0.68, -1.86, Math.cos(coilA) * 0.68));
  var hop = K.curveOf([nerveC.getPoint(1), actW.clone().add(V(0, 0.1, 0)), actW, actW.clone().add(V(0, -0.3, 0)), coilW]);
  var round = [], na = 16; for (var ri = 0; ri <= na; ri++) { var aa = coilA + (exitA - coilA - Math.PI * 0) * ri / na; round.push(AW(V(Math.sin(aa) * 0.68, -1.86 - 0.5 * ri / na, Math.cos(aa) * 0.68))); }
  round.push(sockOut);
  var foreW = wireC.getSpacedPoints(24).map(function (p) { return pr.fore.localToWorld(p.clone()); });
  var path = AK.chain(K, [nerveC, hop, K.curveOf(round), c1, c2, K.curveOf(foreW), pr.hand.group.localToWorld(V(0, -0.6, 0.05))], 30);
  var pathP = AK.pulses(K, path, { color: C.blue, count: 7, size: 0.05, speed: 2.2 });
  root.add(pathP.group);

  function ez(t) { t = Math.min(1, Math.max(0, t)); return 1 - Math.pow(1 - t, 3); }
  return {
    group: root, anchors: anchors, parts: { socket: socket, prosthesis: pros, unit: unit, belt: belt, cables: cables, body: body }, pulses: { path: pathP },
    focus: { nerves: nerves, muscles: musc, sensors: sensors, coil: coilM },   // step-reveal emphasis hooks (no visual effect)
    view: { az: VIEW_AZ, el: VIEW_EL, zoom: 1.0, target: [0, 0, 0] },
    assemble: function (p) {
      var a = ez(p / 0.5), b = ez((p - 0.3) / 0.5), c = ez((p - 0.5) / 0.4), d = Math.min(1, Math.max(0, (p - 0.75) / 0.25));
      socket.position.y = -1.0 * (1 - a); socket.userData.fade = Math.min(1, a * 1.5);
      pros.position.y = EY - 1.1 * (1 - b); pros.userData.fade = Math.min(1, b * 1.5);
      unit.userData.fade = Math.min(1, c * 1.5);
      cables.userData.fade = d;
    },
    update: function (t) { pr.hand.fingers.forEach(function (f, i) { f.children[0].rotation.x = -[0.1, 0.12, 0.16, 0.2][i] - 0.04 * Math.sin(t * 0.8 + i * 0.5); }); }
  };
});
