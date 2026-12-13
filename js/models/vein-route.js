/* Model "vein-route" (slide 12): the blood vessels as a road to the brain. Glass head and neck, pale brain with the
 * movement strip tinted; the route is highlighted: neck vein -> veins at the back of the skull -> the large vein running
 * over the top of the brain beside the movement strip. A thin tube with the folded stent at its tip travels up the route.
 * Units: 1 = 1 cm. Anchors: neckvein, topvein, motor, catheter. Pulses: route. assemble(p): the tube travels up.
 */
DECK.model('vein-route', function (K) {
  var T = K.T, V = K.V, C = K.C, B = DECK.Bkit(K);
  var root = new T.Group(), anchors = {};
  var skin = new T.Group(); skin.add(B.head(), B.neck()); root.add(skin); K.ink(skin, K.SKIN.ink);
  var brain = B.brain({ band: [-2.2, 0.2, '#69478E'] }); root.add(brain); K.ink(brain, { hull: 1.4, edges: false, opacity: 0.7 });
  var stem = new T.Mesh(K.tube(B.stemCurve(-15.5), function (t) { return 1.05 - 0.4 * t; }, { seg: 50, radial: 14 }), K.mat('nerve', { fibreRepeat: [2, 10] }));
  root.add(stem); K.ink(stem, { hull: 1.2, edges: false, opacity: 0.6 });
  /* route: jugular (right side of the neck) -> sigmoid -> transverse -> confluence -> superior sagittal sinus over the top */
  var pts = [V(3.9, -16, 0.6), V(4.0, -11, -0.2), V(4.1, -6.5, -1.6), V(4.7, -2.6, -4.6), V(4.3, -0.4, -7.0), V(2.4, 0.6, -8.4), V(0.4, 1.1, -8.8)];
  for (var a = -0.12; a <= 1.95; a += 0.15) { var d = V(0, Math.sin(a), -Math.cos(a)); pts.push(B.onBrain(d, 0.42)); }
  var route = K.curveOf(pts);
  var vein = new T.Mesh(K.tube(route, function (t) { return 0.5 + 0.14 * Math.sin(Math.PI * Math.min(1, t * 1.3)); }, { seg: 260, radial: 18 }), K.glass(C.vein, { opacity: 0.6, rim: 1.0 }));
  vein.material.depthWrite = false; vein.renderOrder = 15; root.add(vein); K.ink(vein, { hull: 1.6, edges: false, opacity: 0.85, color: '#1d3a7a' });
  /* catheter (thin tube) revealed progressively along the route; tip carries the folded stent */
  var cat = new T.Group(); root.add(cat);
  var cg = K.tube(route, 0.2, { seg: 260, radial: 8, caps: false });
  var tubeM = new T.Mesh(cg, K.mat('shell', { color: '#ffffff' })); tubeM.renderOrder = 14; cat.add(tubeM);
  var tip = new T.Group(); cat.add(tip);
  var folded = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 1.6, 16), K.accent(C.vein, { emissiveIntensity: 0.3 })); folded.position.y = -0.9; tip.add(folded);
  var nose = new T.Mesh(new T.SphereGeometry(0.2, 16, 10), K.mat('platinum')); tip.add(nose);
  K.ink(cat, { hull: 1.2, edges: false });
  var TIP_END = 0.93, Q = new T.Quaternion();
  function setTip(f) {
    f = Math.max(0.002, Math.min(TIP_END, f));
    var rows = Math.round(f * 260); cg.setDrawRange(0, rows * 8 * 6);
    tip.position.copy(route.getPointAt(f)); tip.quaternion.copy(K.quatTo(route.getTangentAt(f)));
  }
  setTip(TIP_END);
  anchors.neckvein = K.anchor(root, 0, 0, 0, 'neckvein'); anchors.neckvein.position.copy(route.getPointAt(0.06));
  anchors.topvein = K.anchor(root, 0, 0, 0, 'topvein'); anchors.topvein.position.copy(route.getPointAt(0.78));
  anchors.motor = K.anchor(root, 0, 0, 0, 'motor'); anchors.motor.position.copy(B.onBrain(V(0.62, 0.8, -0.1), 0));
  anchors.catheter = K.anchor(tip, 0, 0, 0, 'catheter');
  var flow = K.pulses(route, { color: C.vein, count: 4, size: 0.26, speed: 7 }); root.add(flow.group);
  function ez(t) { t = Math.min(1, Math.max(0, t)); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  return { group: root, anchors: anchors, parts: { catheter: cat }, pulses: { route: flow },
    view: { az: 62, el: 12, zoom: 1, target: [0, 0, 0] },
    assemble: function (p) { setTip(TIP_END * ez(p)); } };
});
