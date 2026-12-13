/* Deck 2 · model kit, part 2: tissue helpers (cortex block, vein with wall, muscle, nerve), signal pulses, ground shadow.
 * Extends DECK.KIT. See KIT.md.
 */
(function () {
  'use strict';
  var K = DECK.KIT, T = K.T, V = K.V, C = K.C;

  /* ---------- cortex block ----------
   * cortexBlock({w, d, depth, amp, freq, seed, glass, flatten:[{x,z,r}], gm})
   * A rectangular slab of cortex: folded top surface (gyri and sulci from ridged noise), clean vertical cut faces
   * showing grey matter over white matter, flat bottom. Units are the model's own. Returns Group with
   * userData.height(x, z) -> surface y (to seat devices on the surface).
   * glass: grey matter as tinted glass (devices inside stay visible), white matter opaque below. */
  function cortexBlock(o) {
    o = o || {};
    var w = o.w || 2, d = o.d || 1.4, depth = o.depth || 0.6, amp = o.amp || 0.12, f = o.freq || 2.2, seed = o.seed || 0, gm = o.gm || 0.32;
    var flat = o.flatten || [];
    function height(x, z) {
      var g = K.gyri(x * f + seed, 0.37 * seed, z * f * 1.15 - seed);
      var crown = Math.pow(g, 0.45);                // broad rounded gyri, narrow deep sulci
      var y = amp * (crown - 1) + 0.012 * K.noise3(x * 9, 3, z * 9);
      flat.forEach(function (p) { var r = Math.hypot(x - p.x, z - p.z), k = Math.max(0, 1 - r / p.r); k = k * k * (3 - 2 * k); y = y * (1 - k) + (p.y || 0) * k; });
      return y;
    }
    var nu = o.res || 180, nv = Math.round(nu * d / w), g = new T.Group();
    var col = new T.Color(), cTop = new T.Color(o.topColor || '#e2d6ea'), cDeep = new T.Color(o.sulcusColor || '#73598f');
    /* K.step: in an idle build each surface / wall / colour pass is one resumable step (identical result) */
    function topGeo(off, colored) { return K.step('cortexTop', function () { return topGeo0(off, colored); }); }
    function topGeo0(off, colored) {
      var geo = K.param(function (u, v, t) { var x = (u - 0.5) * w, z = (v - 0.5) * d; t.set(x, height(x, z) - off, z); }, nu, nv, { flip: false, slice: true });
      if (colored) {
        var p = geo.attributes.position, cs = [];
        for (var i = 0; i < p.count; i++) { var k = Math.min(1, Math.max(0, -(p.getY(i) + off) / amp)); col.copy(cTop).lerp(cDeep, Math.pow(k, 1.6)); cs.push(col.r, col.g, col.b); }
        geo.setAttribute('color', new T.Float32BufferAttribute(cs, 3));
      }
      return geo;
    }
    /* four side walls between the surface (minus off) and bottom; vertex colours band grey/white matter */
    function sideGeo(off, yBottom, banded) {
      var parts = [];
      [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]].forEach(function (e) {
        var geo = K.step('cortexWall', function () { return K.param(function (u, v, t) {
          var a = e[0] + (e[2] - e[0]) * u, b = e[1] + (e[3] - e[1]) * u, x = (a - 0.5) * w, z = (b - 0.5) * d, top = height(x, z) - off;
          t.set(x, top + (yBottom - top) * v, z);
        }, nu, 24, { flip: true }); });
        parts.push(geo);
      });
      var geo = K.merge(parts);
      if (banded) {   // colours after the merge (merge keeps position, normal and uv only)
          var p = geo.attributes.position, cs = K.step('cortexBand', function () {
            var J = K.job('cortexBand'), S = J.S, cs = S.cs || (S.cs = []), cg = new T.Color('#cdb9da'), cw = new T.Color('#f7f3f8');
            for (S.i = S.i || 0; S.i < p.count; S.i++) {
              J.tick(); var i = S.i;
              var x = p.getX(i), z = p.getZ(i), dd = height(x, z) - p.getY(i), edge = gm * (0.85 + 0.3 * K.noise3(x * 4, 0, z * 4));
              var k = Math.min(1, Math.max(0, (dd - edge) / 0.02)); col.copy(cg).lerp(cw, k); cs.push(col.r, col.g, col.b);
            }
            return cs;
          });
          geo.setAttribute('color', new T.Float32BufferAttribute(cs, 3));
      }
      return geo;
    }
    var bottom = new T.PlaneGeometry(w, d); bottom.rotateX(Math.PI / 2); bottom.translate(0, -depth, 0);
    if (o.glass) {
      var gmMat = K.glass(o.glassColor || '#bba3d4', { opacity: 0.3, rim: 2.2 }); gmMat.side = T.FrontSide;
      var top = new T.Mesh(topGeo(0, false), gmMat); top.renderOrder = 10;
      var sides = new T.Mesh(sideGeo(0, -gm * 0.95, false), K.glass(o.glassColor || '#c9b6dc', { opacity: 0.16, rim: 0.6 })); sides.renderOrder = 10;
      var wm = K.mat('whiteMatter', { vertexColors: true });
      var wtop = new T.Mesh(topGeo(gm, true), wm);
      var wsid = new T.Mesh(sideGeo(gm, -depth, false), K.mat('whiteMatter', { side: T.DoubleSide }));
      var bot = new T.Mesh(bottom, K.mat('whiteMatter', { side: T.DoubleSide }));
      g.add(top, sides, wtop, wsid, bot);
      g.userData.surface = top; g.userData.inkGlass = [top, sides]; g.userData.inkSolid = [wtop, wsid, bot];
    } else {
      var t2 = new T.Mesh(topGeo(0, true), K.mat('brain', { vertexColors: true }));
      var s2 = new T.Mesh(sideGeo(0, -depth, true), K.mat('tissueCut', { vertexColors: true, roughness: 0.9, side: T.DoubleSide }));
      var b2 = new T.Mesh(bottom, K.mat('whiteMatter', { side: T.DoubleSide }));
      g.add(t2, s2, b2); g.userData.surface = t2; g.userData.inkSolid = [t2, s2, b2];
    }
    g.userData.height = height;
    return g;
  }

  /* ---------- vein (or any vessel) with wall thickness, optionally cut open lengthwise ----------
   * veinTube(curve, {r, wall, open:[t0, t1], openAngle (rad, centred on 'up'), up: Vector3, mat, innerMat, cutMat, seg, radial})
   * The window [t0,t1] removes openAngle of the wall around the 'up' side so the lumen is seen. */
  function veinTube(curve, o) {
    o = o || {};
    var r = o.r || 0.1, wall = o.wall || 0.015, seg = o.seg || 160, rad = o.radial || 48, up = (o.up || V(0, 1, 0)).clone().normalize();
    var open = o.open, half = (o.openAngle || Math.PI) / 2, rfun = o.rFn || function () { return 1; };
    var P = new T.Vector3(), Tn = new T.Vector3(), N = new T.Vector3(), B = new T.Vector3();
    function frame(t) {
      curve.getPointAt(t, P); curve.getTangentAt(t, Tn);
      B.crossVectors(Tn, up); if (B.lengthSq() < 1e-6) B.set(1, 0, 0); B.normalize(); N.crossVectors(B, Tn).normalize();
    }
    function at(t, ang, rr, tgt) { frame(t); return tgt.copy(P).addScaledVector(N, Math.cos(ang) * rr).addScaledVector(B, Math.sin(ang) * rr); }
    function surf(t0, t1, a0, a1, rr, inward) {
      return K.step('veinSurf', function () { return K.param(function (u, v, t) { var tt = t0 + (t1 - t0) * v; at(tt, a0 + (a1 - a0) * u, rr * rfun(tt), t); }, Math.max(4, Math.round(rad * (a1 - a0) / (Math.PI * 2))), Math.max(2, Math.round(seg * (t1 - t0))), { flip: !inward }); });
    }
    var outer = [], inner = [], cuts = [];
    var spans = open ? [[0, open[0], 0, Math.PI * 2], [open[0], open[1], half, Math.PI * 2 - half], [open[1], 1, 0, Math.PI * 2]] : [[0, 1, 0, Math.PI * 2]];
    spans.forEach(function (s) { if (s[1] - s[0] < 1e-4) return; outer.push(surf(s[0], s[1], s[2], s[3], r, false)); inner.push(surf(s[0], s[1], s[2], s[3], r - wall, true)); });
    function ring(t, a0, a1, flip) {   // annulus piece at t between r-wall and r
      return K.step('veinRing', function () { return K.param(function (u, v, tg) { at(t, a0 + (a1 - a0) * u, (r - wall * v) * rfun(t), tg); }, Math.max(4, Math.round(rad * (a1 - a0) / (Math.PI * 2))), 1, { flip: flip }); });
    }
    cuts.push(ring(0, 0, Math.PI * 2, true), ring(1, 0, Math.PI * 2, false));
    if (open) {
      cuts.push(ring(open[0], -half, half, false), ring(open[1], -half, half, true));
      [half, Math.PI * 2 - half].forEach(function (a, k) {
        cuts.push(K.step('veinCut', function () { return K.param(function (u, v, tg) { var tt = open[0] + (open[1] - open[0]) * v; at(tt, a, (r - wall * u) * rfun(tt), tg); }, 1, Math.round(seg * (open[1] - open[0])), { flip: k === 0 }); }));
      });
    }
    var g = new T.Group();
    var mo = new T.Mesh(K.merge(outer), o.mat || K.mat('veinWall'));
    var mi = new T.Mesh(K.merge(inner), o.innerMat || K.mat('veinWall', { color: '#8e9fcf', roughness: 0.7 }));
    var mc = new T.Mesh(K.merge(cuts), o.cutMat || K.mat('tissueCut', { color: '#dfe5f4' })); mc.material.side = T.DoubleSide;
    mi.userData.noInk = true;
    g.add(mo, mi, mc); g.userData.outer = mo; g.userData.cut = mc;
    g.userData.frameAt = function (t, ang, rr) { return at(t, ang, rr, new T.Vector3()); };
    return g;
  }

  /* ---------- muscle belly: spindle with fibre texture along its length (axis +y, centred) ----------
   * muscle(len, r, {cut: true -> halved lengthwise with a flat cut face facing +z, mat, cutMat, tendon}) */
  function muscle(len, r, o) {
    o = o || {};
    var prof = [], n = 40;
    for (var i = 0; i <= n; i++) { var t = i / n, y = (t - 0.5) * len, rr = r * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, (t * 1.04 - 0.02)))), 0.75); prof.push([Math.max(rr, o.tendon || r * 0.12), y]); }
    prof[0][0] = 0.0001; prof[n][0] = 0.0001;
    var m = o.mat || K.mat('muscle', { fibreRepeat: [6, 1] });
    if (o.cut) return K.latheCut(prof, { phi0: Math.PI / 2, phiLen: Math.PI, mat: m, cutMat: o.cutMat || K.mat('tissueCut', { color: '#e9c7cc', fibre: true, fibreRepeat: [4, 1], bumpScale: 0.6 }), seg: 40 });
    return new T.Mesh(K.lathe(prof, 40), m);
  }

  /* ---------- nerve: tube; with fascicles: glass sheath with 5-7 bundles inside ---------- */
  function nerve(curve, r, o) {
    o = o || {};
    var rf = typeof r === 'function' ? r : function () { return r; }, g = new T.Group();
    if (!o.fascicles) { g.add(new T.Mesh(K.tube(curve, rf, { seg: o.seg || 120, radial: o.radial || 14 }), o.mat || K.mat('nerve', { fibreRepeat: [2, 12] }))); return g; }
    var sheath = new T.Mesh(K.tube(curve, rf, { seg: o.seg || 120, radial: 20 }), K.glass('#f4e7c4', { opacity: 0.28 })); sheath.renderOrder = 10;
    g.add(sheath);
    var n = o.fascicles, frames = curve.computeFrenetFrames(o.seg || 120, false);
    for (var k = 0; k < n; k++) {
      var a = k / n * Math.PI * 2 + 0.3, pts = [];
      for (var i = 0; i <= 40; i++) {
        var t = i / 40, idx = Math.round(t * (o.seg || 120)), p = curve.getPointAt(t), rr = rf(t) * 0.5, tw = a + t * 1.2;
        pts.push(p.addScaledVector(frames.normals[idx], Math.cos(tw) * rr).addScaledVector(frames.binormals[idx], Math.sin(tw) * rr));
      }
      var fc = K.curveOf(pts);
      g.add(new T.Mesh(K.tube(fc, function (t) { return rf(t) * 0.36; }, { seg: 80, radial: 10 }), K.mat('nerve', { fibreRepeat: [1, 10] })));
    }
    return g;
  }

  /* ---------- signal pulses running along a curve ----------
   * pulses(curve, {color, count, speed (units/s), size, reverse}) -> {group, update(t), setOn(0..1)} */
  function pulses(curve, o) {
    o = o || {};
    var n = o.count || 3, size = o.size || 0.03, color = o.color || C.blue, len = curve.getLength(), speed = o.speed || len / 2.6;
    var g = new T.Group(), items = [];
    var core = new T.SphereGeometry(size, 16, 10);
    for (var i = 0; i < n; i++) {
      var m = new T.Mesh(core, K.basic(color));
      var halo = new T.Sprite(new T.SpriteMaterial({ map: K.tex.radial(), color: new T.Color(color), transparent: true, opacity: 0.55, depthWrite: false }));
      halo.scale.setScalar(size * 6); m.add(halo); m.renderOrder = 20; halo.renderOrder = 21;
      m.userData.noInk = true; g.add(m); items.push(m);
    }
    var on = 1;
    function update(t) {
      for (var i = 0; i < n; i++) {
        var u = ((t * speed / len) + i / n) % 1; if (o.reverse) u = 1 - u;
        items[i].position.copy(curve.getPointAt(u));
        var edge = Math.min(1, Math.min(u, 1 - u) / 0.06), s = Math.max(0.001, edge * on);
        items[i].scale.setScalar(s); items[i].visible = s > 0.01;
      }
    }
    update(0.37);
    return { group: g, update: update, curve: curve, setOn: function (v) { on = v; } };
  }

  /* ---------- soft ground shadow disc (the runtime adds one under every model; models may add more) ---------- */
  function ground(radius) {
    var m = new T.Mesh(new T.PlaneGeometry(radius * 2, radius * 2), new T.MeshBasicMaterial({ map: K.tex.shadow(), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = -1; m.userData.noInk = true; return m;
  }

  Object.assign(K, { cortexBlock: cortexBlock, veinTube: veinTube, muscle: muscle, nerve: nerve, pulses: pulses, ground: ground });
})();
