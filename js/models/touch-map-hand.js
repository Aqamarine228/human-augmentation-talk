/* Model "touch-map-hand" (slide 20). Idea: current from several neighbouring electrodes together gives a stronger,
 * better-placed touch on the person's own hand than one electrode alone; it still works after years.
 * The person's hand and forearm, pale glass, raised with the palm toward the viewer (forearm standing on its cut end).
 * On the skin at the base of the fingers: a faint, blurred patch (one electrode) and a sharp, bright spot (four
 * neighbouring electrodes together). Above, a block of the brain's touch area (enlarged 6x) with a needle array; the
 * single electrode and the 2 x 2 neighbours glow at their tips. Pulses (place colour, toward the body) run from each
 * electrode group down to its skin area.
 * Units: 1 = 1 cm; the brain block is built in mm and drawn at 6x (1 mm = 0.6 cm).
 * Anchors: one, many, array, block. Parts: hand, block, spots. Pulses: one, many.
 */
DECK.model('touch-map-hand', function (K) {
  var T = K.T, V = K.V, C = K.C, H = DECK.C3;
  var root = new T.Group(), anchors = {};

  /* hand: local fingers +y, palm +z (toward the viewer), thumb +x */
  var hg = H.humanHand(K, { short: true, flex: { index: [0.06, 0.1, 0.06], middle: [0.05, 0.08, 0.05], ring: [0.08, 0.1, 0.06], little: [0.12, 0.12, 0.08] }, splay: 0.6,
    thumb: [[0.7, 0.7, 0.35], [0.45, 0.85, 0.3], [0.3, 0.92, 0.2]] });
  var hand = new T.Mesh(hg, K.skin()); hand.renderOrder = 10;
  var hgrp = new T.Group(); hgrp.add(hand); hgrp.position.set(0, 8, 0); hgrp.rotation.y = -0.15; root.add(hgrp);
  K.ink(hgrp, K.SKIN.ink);
  root.updateMatrixWorld(true);
  function onHand(x, y, z) { return hgrp.localToWorld(V(x, y, z)); }

  /* lit skin areas: glowing discs on the palm side of the finger bases */
  function glow(x, y, z, r, col, op) {
    var m = new T.Mesh(new T.CircleGeometry(r, 48), new T.MeshBasicMaterial({ map: K.tex.radial(), color: new T.Color(col), transparent: true, opacity: op, depthWrite: false, depthTest: false, toneMapped: false }));
    m.position.set(x, y, z); m.renderOrder = 12; m.userData.noInk = true; return m;
  }
  var spots = new T.Group(); hgrp.add(spots);
  spots.add(glow(3.1, 11.4, 1.3, 1.35, C.brain, 1.0), glow(3.1, 11.4, 1.32, 0.5, '#ffffff', 0.7), glow(3.1, 11.4, 1.31, 2.1, C.brain, 0.3));
  spots.add(glow(-0.6, 11.0, 1.3, 3.6, '#a58cc4', 0.55), glow(-0.6, 11.0, 1.32, 2.3, '#a58cc4', 0.3));
  var pMany = onHand(3.1, 11.4, 1.0), pOne = onHand(-0.6, 11.0, 1.05);
  anchors.many = K.anchor(hgrp, 4.0, 10.6, 1.0, 'many');
  anchors.one = K.anchor(hgrp, -2.8, 9.6, 1.0, 'one');

  /* brain block above (mm, scale 0.6) with the array */
  var blk = new T.Group(); blk.scale.setScalar(0.6); blk.position.set(-17, 29, -2); blk.rotation.set(0.55, 0.35, 0); root.add(blk);
  var cortex = K.cortexBlock({ w: 26, d: 15, depth: 5, amp: 1.0, freq: 0.24, seed: 4.4, gm: 2.6, glass: true, flatten: [{ x: 0, z: 0, r: 4.5, y: 0 }], res: 120 });
  blk.add(cortex); K.ink(cortex, { hull: 1.5, edges: 50, opacity: 0.85 });
  var arr = H.utah(K); blk.add(arr); K.ink(arr, { hull: 1.0, edges: 40 });
  var tipM = [], oneM = [], MANY = [[6, 6], [7, 6], [6, 7], [7, 7]], ONE = [2, 8];
  function tip(q) { return V(-1.8 + q[0] * 0.4, -0.95, -1.8 + q[1] * 0.4); }
  MANY.forEach(function (q) { tipM.push(K.matAt(tip(q))); });
  oneM.push(K.matAt(tip(ONE)));
  var gMany = K.instanced(new T.SphereGeometry(0.14, 14, 10), K.basic(C.brain), tipM), gOne = K.instanced(new T.SphereGeometry(0.14, 14, 10), K.basic('#a58cc4'), oneM);
  gMany.userData.noInk = gOne.userData.noInk = true; gMany.renderOrder = gOne.renderOrder = 15; blk.add(gMany, gOne);
  function halo(p, s, col, op) { var sp = new T.Sprite(new T.SpriteMaterial({ map: K.tex.radial(), color: new T.Color(col), transparent: true, opacity: op, depthWrite: false })); sp.position.copy(p); sp.scale.setScalar(s); sp.renderOrder = 16; return sp; }
  var cM = tip([6.5, 6.5]), cO = tip(ONE);
  blk.add(halo(cM, 1.8, C.brain, 0.85), halo(cO, 0.9, '#a58cc4', 0.6));
  anchors.array = K.anchor(blk, 1.6, 0.3, -1.8, 'array');
  anchors.block = K.anchor(blk, -12.5, -2.5, 7.5, 'block');
  root.updateMatrixWorld(true);

  /* pulse paths: electrode -> out of the block's underside -> down to the skin area */
  function path(src, dst, side) {
    var a = blk.localToWorld(src.clone()), b = blk.localToWorld(V(src.x, -5.2, src.z));
    return K.curveOf([a, b, b.clone().lerp(dst, 0.35).add(V(side, 0, 3)), b.clone().lerp(dst, 0.75).add(V(side * 0.6, 0, 3.2)), dst.clone().add(V(0, 0.8, 2.0)), dst.clone().add(V(0, 0, 0.3))]);
  }
  var cMany = path(cM, pMany, 2.5), cOne = path(cO, pOne, -2.0);
  var lines = new T.Group(); root.add(lines);
  [[cMany, C.brain, 0.55], [cOne, '#a58cc4', 0.4]].forEach(function (q) { var l = K.inkLine(q[0].getSpacedPoints(80), { color: q[1], opacity: q[2], edgePx: 1.5 }); if (l) lines.add(l); });
  var many = K.pulses(cMany, { color: C.brain, count: 5, size: 0.34, speed: 10 });
  var one = K.pulses(cOne, { color: '#a58cc4', count: 2, size: 0.22, speed: 8 });
  root.add(many.group, one.group);

  return {
    group: root, anchors: anchors, parts: { hand: hgrp, block: blk, spots: spots }, pulses: { many: many, one: one },
    view: { az: -8, el: 10, zoom: 1.0, target: [0, 0, 0] }
  };
});
