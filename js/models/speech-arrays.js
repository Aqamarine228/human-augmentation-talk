/* Model "speech-arrays" (slide 22, Card 2026). Idea: four arrays over the brain's speech movement area turn attempted
 * speech into words on a screen, used at home.
 * Left: pale glass head and shoulders in profile; brain inside with four needle arrays low on the side of the movement
 * strip; the mouth with lips, tongue and jaw hinted inside the glass; faint broken arcs in front of the mouth (speech
 * hard to understand). Two plugs on the head, a cable down to a side table with a screen (lines of words) and a small
 * loudspeaker. Pulses (dark blue) arrays -> plugs -> cable -> screen.
 * Units: 1 = 1 cm (arrays about 3x real size). Anchors: arrays, mouth, plug, screen, speaker. Pulses: words.
 */
DECK.model('speech-arrays', function (K) {
  var T = K.T, V = K.V, C = K.C, H = DECK.C3;
  var root = new T.Group(), anchors = {};
  var head = new T.Group(); root.add(head);
  var brain = H.brain(K); head.add(brain); K.ink(brain, { hull: 1.2, edges: false, opacity: 0.6 });
  var bust = new T.Mesh(H.bustGeo(K), K.skin()); bust.renderOrder = 10; head.add(bust);
  K.ink(bust, K.SKIN.ink);
  /* mouth: tongue, lips, jaw line */
  var mouth = new T.Group(); head.add(mouth);
  var tongue = new T.Mesh(new T.SphereGeometry(1, 40, 24), K.mat('muscle', { color: '#e3a9b2', roughness: 0.6 })); tongue.scale.set(3.6, 1.1, 2.0); tongue.position.set(4.6, -2.9, 0); tongue.rotation.z = 0.12; mouth.add(tongue);
  var lipU = new T.Mesh(K.tube(K.curveOf([[7.9, -2.25, -2.0], [8.75, -2.4, -0.9], [8.95, -2.35, 0], [8.75, -2.4, 0.9], [7.9, -2.25, 2.0]]), 0.42, { seg: 40, radial: 12 }), K.mat('muscle', { color: '#d99aa4' }));
  var lipL = new T.Mesh(K.tube(K.curveOf([[7.7, -3.1, -1.8], [8.45, -3.1, -0.8], [8.65, -3.15, 0], [8.45, -3.1, 0.8], [7.7, -3.1, 1.8]]), 0.42, { seg: 40, radial: 12 }), K.mat('muscle', { color: '#d99aa4' }));
  mouth.add(lipU, lipL);
  var teeth = new T.Mesh(K.tube(K.curveOf([[5.2, -2.65, -2.6], [7.4, -2.65, -1.6], [8.1, -2.65, 0], [7.4, -2.65, 1.6], [5.2, -2.65, 2.6]]), 0.32, { seg: 40, radial: 8 }), K.mat('ceramic', { color: '#f4f1ea' })); mouth.add(teeth);
  K.ink(mouth, { hull: 1.1, edges: false, opacity: 0.7 });
  anchors.mouth = K.anchor(head, 9.0, -2.7, 1.0, 'mouth');
  /* broken sound arcs in front of the mouth */
  var arcs = new T.Group(); root.add(arcs);
  [3.2, 5.0, 6.8].forEach(function (r, i) {
    for (var s = 0; s < 3; s++) {
      var a0 = -0.7 + s * 0.52, g = new T.Mesh(new T.TorusGeometry(r, 0.16, 8, 20, 0.3), K.mat('shell', { color: '#b8c3d6' }));
      g.position.set(9.6, -2.7, 0); g.rotation.z = a0 + (i % 2) * 0.12; arcs.add(g);
    }
  });
  /* four arrays low on the movement strip */
  var arrays = new T.Group(); head.add(arrays);
  var arrP = [];
  [V(0.55, 0.18, 0.82), V(0.42, 0.08, 0.9), V(0.66, 0.0, 0.76), V(0.52, -0.1, 0.86)].forEach(function (dv) {
    var bp = H.brainPoint(K, dv, 0.15), m = H.arrayMarker(K, K.accent(C.brain, { emissiveIntensity: 0.4 }), 1.2);
    m.position.copy(bp.p); m.quaternion.copy(K.quatTo(bp.n)); arrays.add(m); arrP.push(bp.p.clone().addScaledVector(bp.n, 0.25));
  });
  K.ink(arrays, { hull: 1.2, edges: 40 });
  anchors.arrays = K.anchor(head, arrP[3].x, arrP[3].y, arrP[3].z, 'arrays');
  /* two plugs on top */
  var peds = new T.Group(); head.add(peds);
  var tops = [], bases = [];
  [[-0.8, 2.6], [2.2, 2.0]].forEach(function (q) {
    var tp = H.bustTop(K, q[0], q[1]), pd = H.pedestal(K, { h: 9 }); pd.scale.setScalar(0.24);
    pd.position.copy(tp.p).addScaledVector(tp.n, -0.15); pd.quaternion.copy(K.quatTo(tp.n)); peds.add(pd);
    tops.push(tp.p.clone().addScaledVector(tp.n, 2.3)); bases.push(tp.p.clone());
  });
  K.ink(peds, { hull: 1.3, edges: 30 });
  anchors.plug = K.anchor(head, tops[0].x, tops[0].y - 0.6, tops[0].z, 'plug');
  var wires = [];
  arrP.forEach(function (p, i) { var b = bases[i % 2], mid = p.clone().lerp(b, 0.5).add(V(0.5, 0, 1.4)); wires.push(K.tube(K.curveOf([p, mid, b.clone().add(V(0, -0.5, 0))]), 0.08, { seg: 50, radial: 6 })); });
  var wm = new T.Mesh(K.merge(wires), K.mat('gold', { roughness: 0.35 })); head.add(wm); K.ink(wm, { hull: 0.9, edges: false });

  /* side table with screen and loudspeaker */
  var G = -23, TY = -8;
  var tbl = new T.Group(); root.add(tbl);
  var TX = 31;
  var ttop = new T.Mesh(K.roundBox(30, 2, 18, 0.5, 4), K.mat('shell', { color: '#e9e2d6' })); ttop.position.set(TX, TY - 1, -2); tbl.add(ttop);
  var cab = new T.Mesh(K.roundBox(27, TY - 2 - G, 15, 0.6, 3), K.mat('shell', { color: '#d8d0c3' })); cab.position.set(TX, (TY - 2 + G) / 2, -2); tbl.add(cab);
  var mon = new T.Group(); mon.position.set(TX - 3, TY, -3); mon.rotation.y = -0.35; tbl.add(mon);
  mon.add(new T.Mesh(K.roundBox(10, 0.8, 7, 0.3, 3), K.mat('polymer')));
  var neck = new T.Mesh(K.roundBox(2.6, 10, 1.2, 0.4, 3), K.mat('polymer')); neck.position.set(0, 5.4, -1.4); mon.add(neck);
  var bez = new T.Mesh(K.roundBox(26, 16.5, 1.4, 0.6, 4), K.mat('polymer', { color: '#2a3346' })); bez.position.set(0, 13.5, 0); mon.add(bez);
  var scr = H.textPlane(K, 24.4, 14.9, 1100, 672, function (c, w, h) {
    c.fillStyle = '#f7f9fd'; c.fillRect(0, 0, w, h);
    c.font = '500 64px "PT Sans", Arial, sans-serif'; c.textBaseline = 'alphabetic';
    var lines = ['Good morning.', 'I will join the call', 'at ten. Please send', 'me the draft.'];
    lines.forEach(function (s, i) { c.fillStyle = i < 3 ? '#41506b' : C.blue; c.fillText(s, 64, 140 + i * 120); });
    var wd = c.measureText(lines[3]).width; c.fillStyle = C.brain; c.fillRect(64 + wd + 12, 450, 8, 72);
  });
  scr.position.set(0, 13.5, 0.72); mon.add(scr);
  var spk = new T.Group(); spk.position.set(TX + 11, TY, 1); spk.rotation.y = -0.5; tbl.add(spk);
  var box = new T.Mesh(K.roundBox(5.6, 9, 5, 0.6, 4), K.mat('polymer', { color: '#3a4458' })); box.position.y = 4.5; spk.add(box);
  [[6.0, 1.7], [2.2, 0.8]].forEach(function (q) {
    var cone = new T.Mesh(K.lathe([[0.0001, -0.2], [q[1] * 0.3, -0.25], [q[1] * 0.95, 0.05], [q[1], 0.12], [0.0001, 0.12]], 32), K.mat('rubber', { color: '#5b667c' }));
    cone.rotation.x = Math.PI / 2; cone.position.set(0, q[0], 2.5); spk.add(cone);
    var rim = new T.Mesh(new T.TorusGeometry(q[1], 0.12, 8, 32), K.mat('steel')); rim.position.set(0, q[0], 2.62); spk.add(rim);
  });
  K.ink(tbl, { hull: 1.5, edges: 30 });
  root.updateMatrixWorld(true);
  anchors.screen = K.anchor(mon, 10, 20, 0.8, 'screen');
  anchors.speaker = K.anchor(spk, 2.8, 8.0, 2.5, 'speaker');

  /* cable: plugs -> behind the head -> down -> table, and the signal along it */
  var t0 = tops[0], t1 = tops[1];
  var cablePts = [t1, t1.clone().add(V(-0.3, 1.2, -0.4)), t0.clone().add(V(-0.2, 1.4, -0.6)), V(-12, 9, -3), V(-11.5, -14, -6), V(-6, G + 0.6, -8), V(10, G + 0.6, -10), V(TX - 14, G + 0.6, -8), V(TX - 13.6, -14, -6), mon.localToWorld(V(0, 6, -2))];
  var cc = K.curveOf(cablePts);
  var cable = new T.Mesh(K.tube(cc, 0.32, { seg: 300, radial: 10 }), K.mat('rubber', { color: '#2e3a52' })); root.add(cable); K.ink(cable, { hull: 1.2, edges: false });
  var sigC = K.curveOf([arrP[1], bases[1].clone().add(V(0, -0.3, 0)), t1].concat(cc.getSpacedPoints(80).slice(1)).concat([mon.localToWorld(V(0, 13, 0.8))]));
  var words = K.pulses(sigC, { color: C.blue, count: 6, size: 0.55, speed: 20 }); root.add(words.group);

  return {
    group: root, anchors: anchors, parts: { head: head, table: tbl, cable: cable, arcs: arcs }, pulses: { words: words },
    view: { az: 6, el: 12, zoom: 1.0, target: [0, 0, 0] }
  };
});
