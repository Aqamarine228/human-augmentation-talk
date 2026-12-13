/* Model "typing-screen" (slide 14): what the participant does with the vein device (Mitchell et al. 2023, Fig. 1A). A glass bust
 * in profile (stent on top of the brain, lead down to the implanted unit under the skin below the collarbone; the external
 * receiver rests on the skin over it, on the chest outline, with three arcs for the wireless hop) faces a tablet with an
 * on-screen keyboard; the eyes steer the cursor (eye-tracker bar, dashed gaze line to the key); a click travels
 * unit -> (wireless) -> receiver -> cable -> signal control box beside the screen -> cable -> tablet, where the key lights up.
 * Units: 1 = 1 cm. Anchors: screen, key, tracker, unit, receiver, box. Pulses: click (unit -> screen).
 */
DECK.model('typing-screen', function (K) {
  var T = K.T, V = K.V, C = K.C, B = DECK.Bkit(K);
  var root = new T.Group(), anchors = {};
  /* participant, facing +x */
  var bust = new T.Group(); bust.position.set(-28, 0, 0); bust.rotation.y = Math.PI / 2 + 0.36;   /* 4 cm clear of the table so the tags of unit and receiver fit in the gap */ root.add(bust);
  /* glass skin; the shared chest ends 3 cm under the implant, so a short straight torso continues it downwards (same section,
   * slight taper) and the skin outline runs on below the receiver */
  var torso = new T.Mesh(K.param(function (u, v, t) {
    var th = u * Math.PI * 2, sx = Math.sin(th), ax = Math.abs(sx * 1.0), sh = 1 + 0.18 * ax * ax * ax, k = 1 - 0.05 * v * v;
    t.set(sx * 17 * sh * k, -19.5 - 2.2 * ax * ax - v * 4.5, Math.cos(th) * (8.5 - 1.5 * ax) * k);
  }, 96, 8), B.glassMat()); torso.renderOrder = 30;
  var skin = new T.Group(); skin.add(B.head(), B.neck(), B.chest(), torso); bust.add(skin); K.ink(skin, { hull: 1.6, edges: false, opacity: 0.9 });
  var brain = B.brain({ res: 150 }); bust.add(brain); K.ink(brain, { hull: 1.2, edges: false, opacity: 0.6 });
  var stentP = B.onBrain(V(0, 0.93, -0.12), 0.45);
  var stent = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 3.4, 18), K.accent(C.vein, { emissiveIntensity: 0.35 })); stent.rotation.x = Math.PI / 2 - 0.3; stent.position.copy(stentP); bust.add(stent);
  /* implant site under the left collarbone: point and outward normal on the glass chest (same formula as Bkit chest) */
  function chestPt(u, v) {
    var d = B.dirOf(u * Math.PI * 2, 0.12 + v * 1.45), ax = Math.abs(d.x), sh = 1 + 0.18 * ax * ax * ax;
    return V(d.x * 17 * sh, -19.5 + d.y * 7.5 - 2.2 * ax * ax, d.z * (8.5 - 1.5 * ax));
  }
  /* the site is the point of the chest front that lies on the outline seen from the camera, about 16 cm below the head centre
   * and 4-5 cm left of the midline: there the skin line runs between the unit (inside) and the receiver (outside) */
  bust.updateMatrixWorld(true);
  var camL = V(-0.195, 0.342, 0.919).normalize()   /* direction to the slide-14 camera (az -12, el 20) */.applyQuaternion(bust.quaternion.clone().invert());
  function nrm(u, v) { var n = chestPt(u + 0.002, v).sub(chestPt(u - 0.002, v)).cross(chestPt(u, v + 0.004).sub(chestPt(u, v - 0.004))).normalize(); var p = chestPt(u, v); if (n.dot(p.sub(V(0, -19.5, 0))) < 0) n.negate(); return n; }
  var best = 1e9, su = 0, sv = 0;
  for (var u0 = 0.75; u0 <= 1.0; u0 += 0.002) for (var v0 = 0.2; v0 <= 0.95; v0 += 0.004) {
    var q = chestPt(u0, v0); if (q.z < 0 || q.x > -3.6) continue;
    var sc = Math.pow(q.y + 16.3, 2) + 400 * Math.pow(nrm(u0, v0).dot(camL) - 0.14, 2); if (sc < best) { best = sc; su = u0; sv = v0; }
  }
  var site = chestPt(su, sv), sn = nrm(su, sv);
  if (sn.dot(site.clone().sub(V(0, -19.5, 0))) < 0) sn.negate();
  var sUp = V(0, 1, 0).addScaledVector(sn, -sn.y).normalize();
  var unitP = site.clone().addScaledVector(sn, -2.35), recP = site.clone().addScaledVector(sn, 0.06);
  var leadC = K.curveOf([stentP, B.onBrain(V(-0.05, 0.2, -0.98), 0.5), V(-3.4, -1.4, -6.6), V(-3.6, -7, -2.2), V(-5.0, -11.6, 1.6), unitP.clone().addScaledVector(sUp, 2.5)]);
  var lead = new T.Mesh(K.tube(leadC, 0.16, { seg: 140, radial: 8 }), K.mat('platinum', { roughness: 0.35 })); bust.add(lead);
  /* implanted receiver-transmitter: under the skin, about 2 cm deep (depth exaggerated a little so the skin line reads between) */
  var unit = new T.Mesh(K.roundBox(4.4, 4.8, 1.1, 0.5, 4), K.mat('titanium', { color: '#c9c4bc', roughness: 0.26 })); unit.position.copy(unitP);
  unit.quaternion.copy(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(sUp.clone().cross(sn).normalize(), sUp, sn))); bust.add(unit);
  /* external receiver: a puck on an adhesive pad, resting on the skin over the unit */
  var rec = new T.Group(); rec.position.copy(recP); rec.quaternion.copy(K.quatTo(sn)); bust.add(rec);
  var pad = new T.Mesh(K.lathe([[0, 0], [2.75, 0], [2.75, 0.08], [0, 0.1]], 48), K.mat('silicone', { color: '#f3efe8' })); rec.add(pad);
  var puck = new T.Mesh(K.lathe([[0, 0.08], [2.0, 0.08], [2.12, 0.24], [2.1, 0.86], [1.85, 1.14], [1.2, 1.26], [0, 1.3]], 48), K.mat('shell')); rec.add(puck);
  var led = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.08, 16), K.accent(C.vein, { emissiveIntensity: 0.6 })); led.position.set(0.0, 1.3, 0.9); rec.add(led);
  var devs = new T.Group(); devs.add(stent, lead, unit, rec); bust.add(devs); K.ink(devs, { hull: 1.5, edges: 40 });
  /* wireless link: three short arcs crossing the skin from the unit to the receiver */
  root.updateMatrixWorld(true);
  var sT = sn.clone().cross(camL).normalize();
  var link = new T.Group(); bust.add(link); var lc = unitP.clone().addScaledVector(sn, 0.62);
  [0.45, 0.9, 1.35].forEach(function (r) {
    var pts = []; for (var a = -0.75; a <= 0.751; a += 0.125) pts.push(lc.clone().addScaledVector(sn, r * Math.cos(a)).addScaledVector(sT, r * Math.sin(a)));
    link.add(K.inkLine(pts, { color: C.blue, px: 2.6, opacity: 1 }));
  });
  anchors.unit = K.anchor(bust, 0, 0, 0, 'unit'); anchors.unit.position.copy(unitP).addScaledVector(sUp, -2.3).addScaledVector(sn, 0.9);   /* lower edge of the unit, skin side */
  anchors.receiver = K.anchor(rec, -1.0, 1.3, 0, 'receiver');   /* off-centre, so its leader down to the tag keeps 16 px from the unit's dot */
  /* table, tablet on its stand, eye-tracker bar in front of the screen */
  var TY = -20;
  var table = new T.Mesh(K.roundBox(36, 2.2, 26, 0.7, 3), K.mat('shell', { color: '#ece8e1', roughness: 0.6 })); table.position.set(13, TY - 1.1, 0); root.add(table); K.ink(table, { hull: 1.4, edges: 40 });
  var tabG = new T.Group(); tabG.position.set(14, TY, -2); tabG.rotation.y = -0.42; root.add(tabG);
  var SW = 30, SH = 20, SY = 4.2 + SH / 2, tilt = -0.2;
  var bezel = new T.Mesh(K.roundBox(SW + 2.2, SH + 2.2, 1.3, 1.0, 4), K.mat('polymer')); bezel.position.set(0, SY, 0); bezel.rotation.x = tilt; tabG.add(bezel);
  var standM = new T.Mesh(K.roundBox(9, 15, 1.0, 0.4, 3), K.mat('steel', { roughness: 0.35 })); standM.position.set(0, 7.2, -3.2); standM.rotation.x = 0.42; tabG.add(standM);
  var foot = new T.Mesh(K.roundBox(12, 0.8, 9, 0.35, 2), K.mat('steel', { roughness: 0.35 })); foot.position.set(0, 0.4, -2.2); tabG.add(foot);
  var tracker = new T.Mesh(K.roundBox(22, 1.8, 2.2, 0.6, 3), K.mat('carbon')); tracker.position.set(0, 0.9, 3.6); tabG.add(tracker);
  [-8, 8].forEach(function (x) { var l = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 0.3, 20), K.mat('polymer', { color: '#141b28' })); l.rotation.x = Math.PI / 2; l.position.set(x, 0.9, 4.75); tabG.add(l); });
  [-5, -3.6, 3.6, 5].forEach(function (x) { var l = new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 0.2, 12), K.accent('#A32E42', { emissiveIntensity: 0.6 })); l.rotation.x = Math.PI / 2; l.position.set(x, 0.9, 4.75); tabG.add(l); });
  K.ink(tabG, { hull: 1.6, edges: 40 });
  /* screen content */
  var cv = document.createElement('canvas'); cv.width = 1500; cv.height = 1000; var g = cv.getContext('2d');
  g.fillStyle = '#f8fafd'; g.fillRect(0, 0, 1500, 1000);
  g.fillStyle = '#ffffff'; g.strokeStyle = '#a0b1c6'; g.lineWidth = 4; g.fillRect(50, 50, 1400, 180); g.strokeRect(50, 50, 1400, 180);
  g.fillStyle = '#041E42'; g.font = '600 100px "PT Sans", Arial, sans-serif'; g.fillText('Please come t', 90, 175);
  var tw = g.measureText('Please come t').width; g.fillRect(100 + tw, 82, 9, 120);
  var rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'], KW = 132, KH = 160, keyPos = {};
  rows.forEach(function (r, ri) {
    var x0 = 750 - r.length * KW / 2;
    for (var i = 0; i < r.length; i++) {
      var x = x0 + i * KW + 6, y = 280 + ri * (KH + 16), hot = r[i] === 'O';
      g.fillStyle = hot ? '#2B4C9F' : '#e6ebf3'; g.fillRect(x, y, KW - 12, KH);
      g.fillStyle = hot ? '#ffffff' : '#041E42'; g.font = '600 76px "PT Sans", Arial, sans-serif'; g.textAlign = 'center'; g.fillText(r[i], x + (KW - 12) / 2, y + 108); g.textAlign = 'left';
      keyPos[r[i]] = [x + (KW - 12) / 2, y + KH / 2];
    }
  });
  g.fillStyle = '#e6ebf3'; g.fillRect(400, 280 + 3 * (KH + 16), 700, 150);
  var kp = keyPos.O; g.fillStyle = '#041E42'; g.strokeStyle = '#ffffff'; g.lineWidth = 6;
  /* the pointer's tip rests on the lit key's lower right corner, so the letter O stays fully readable; drawn at 0.7 so its tail ends above the letter of the key below */
  var ptX = kp[0] + 54, ptY = kp[1] + 76, ptS = 0.7, pt = function (x, y) { return [ptX + (x - 10) * ptS, ptY + (y - 10) * ptS]; };
  g.beginPath(); [[10, 10], [10, 100], [34, 78], [52, 116], [66, 110], [48, 72], [80, 72]].forEach(function (p, q) { var v = pt(p[0], p[1]); if (q) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]); }); g.closePath(); g.lineWidth = 5; g.stroke(); g.fill();
  var tex = new T.CanvasTexture(cv); if ('colorSpace' in tex) tex.colorSpace = 'srgb'; else tex.encoding = T.sRGBEncoding; tex.anisotropy = 8;
  var scrG = new T.Group(); scrG.position.set(0, SY, 0); scrG.rotation.x = tilt; tabG.add(scrG);
  var screen = new T.Mesh(new T.PlaneGeometry(SW, SH), new T.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true })); screen.position.z = 0.67; screen.userData.noInk = true; scrG.add(screen);
  function onScreen(px, py) { return V((px / 1500 - 0.5) * SW, (0.5 - py / 1000) * SH, 0.75); }
  var tl = onScreen(230, 52); anchors.screen = K.anchor(scrG, tl.x, tl.y, tl.z, 'screen');   /* top edge of the typed-text line, left part: the tag above the monitor reaches it with a short leader that crosses no keys */
  var keyL = onScreen(kp[0], kp[1]), keyA = onScreen(kp[0] + 58, kp[1] - 78); anchors.key = K.anchor(scrG, keyA.x, keyA.y, keyA.z, 'key');   /* top right corner of the lit key */
  anchors.tracker = K.anchor(tabG, 6, 0.9, 4.8, 'tracker');
  /* gaze: dashed line from the eyes to the key */
  root.updateMatrixWorld(true);
  var eye = bust.localToWorld(B.headPt(0.33, 1.6, 0.98)), keyW = scrG.localToWorld(keyL.clone()), gaze = new T.Group(); root.add(gaze);
  /* the dashes stop at the screen's left frame (where the line enters the screen), so they never run through the key rows */
  var eL = scrG.worldToLocal(eye.clone()), kL = keyL.clone(), xEdge = -SW / 2 - 0.6, tEnd = (eL.x - kL.x) !== 0 ? Math.min(1, Math.max(0.2, (eL.x - xEdge) / (eL.x - kL.x))) : 1;
  var gEnd = eye.clone().lerp(keyW, tEnd);
  for (var i = 0; i < 22; i += 2) gaze.add(K.inkLine([eye.clone().lerp(gEnd, i / 21), eye.clone().lerp(gEnd, (i + 1) / 21)], { color: C.vein, px: 1.8, opacity: 0.7 }));
  /* signal control unit: a small box on the table beside the screen; cable from the receiver in, short cable out to the tablet */
  var box = new T.Group(); box.position.set(-0.5, TY, 3.5); box.rotation.y = -0.42; root.add(box);
  var boxB = new T.Mesh(K.roundBox(7, 2.6, 4.6, 0.5, 3), K.mat('shell', { color: '#dfe3ea' })); boxB.position.y = 1.3; box.add(boxB);
  var boxT = new T.Mesh(K.roundBox(5.6, 0.2, 3.2, 0.1, 2), K.mat('polymer')); boxT.position.y = 2.62; box.add(boxT);
  var bLed = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.12, 16), K.accent(C.vein, { emissiveIntensity: 0.7 })); bLed.position.set(-2.2, 2.7, 0.9); box.add(bLed);
  var jIn = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.6, 16), K.mat('steel')); jIn.rotation.z = Math.PI / 2; jIn.position.set(-3.7, 1.2, 0); box.add(jIn);
  var jOut = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.6, 16), K.mat('steel')); jOut.rotation.x = Math.PI / 2; jOut.position.set(1.6, 1.2, -2.5); box.add(jOut);
  K.ink(box, { hull: 1.4, edges: 40 });
  /* cable 1: receiver on the skin -> control box */
  root.updateMatrixWorld(true);
  var recEdge = bust.localToWorld(recP.clone().addScaledVector(sUp, -1.9).addScaledVector(sn, 0.6));
  var inW = box.localToWorld(V(-4.0, 1.2, 0)), outW = box.localToWorld(V(1.6, 1.2, -2.8)), portW = tabG.localToWorld(V(-SW / 2 - 1.1, SY - SH / 2 + 2.2, -0.2 - 0.2 * (-SH / 2 + 2.2)));
  var cableC = K.curveOf([recEdge, recEdge.clone().add(V(1.2, -2.6, 0.6)), V(-12, TY - 1.5, 9), V(-6, TY + 0.4, 8.4), inW.clone().add(V(-1.2, 0, 0.5)), inW]);
  var cable = new T.Mesh(K.tube(cableC, 0.35, { seg: 140, radial: 10 }), K.mat('rubber', { color: '#cfd6e0' })); root.add(cable);
  /* cable 2: control box -> tablet foot */
  var cable2C = K.curveOf([outW, box.localToWorld(V(1.6, 1.0, -4.6)), portW.clone().add(V(-1.4, -3.6, 0.6)), portW.clone().add(V(-1.5, 0, 0.5)), portW]);
  var cable2 = new T.Mesh(K.tube(cable2C, 0.3, { seg: 90, radial: 10 }), K.mat('rubber', { color: '#cfd6e0' })); root.add(cable2);
  var cables = new T.Group(); root.add(cables); cables.add(cable, cable2); K.ink(cables, { hull: 1.2, edges: false });
  /* click: unit -> (wireless) -> receiver -> cable -> control box -> cable -> tablet -> key */
  var clickC = K.curveOf([bust.localToWorld(unitP.clone()), bust.localToWorld(recP.clone().addScaledVector(sn, 0.65))].concat(cableC.getSpacedPoints(24).slice(1),
    [box.localToWorld(V(0, 1.3, 0))], cable2C.getSpacedPoints(14), [40, 520, 255].map(function (py, q) { return scrG.localToWorld(onScreen(40, py)); }), [scrG.localToWorld(onScreen(600, 255)), scrG.localToWorld(onScreen(kp[0], 255)), scrG.localToWorld(keyL.clone())]));   /* on the screen the click runs up the left margin and along the gap above the key rows, then down onto the lit key: no letter is ever covered */
  var click = K.pulses(clickC, { color: C.blue, count: 4, size: 0.65, speed: 30 }); root.add(click.group);
  anchors.box = K.anchor(box, 0, 2.7, 0, 'box');
  return { group: root, anchors: anchors, parts: { gaze: gaze }, pulses: { click: click }, view: { az: 6, el: 12, zoom: 1, target: [0, 0, 0] } };
});
