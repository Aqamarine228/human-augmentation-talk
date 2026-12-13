/* Model "strip-home" (slide 16): the same implant used at home for seven years. The message is the bar chart: seven
 * year bars across the front of a base, rising to year 5 and lower from year six (relative heights as before, shape
 * only, no values). Supporting parts behind the bars: the glass bust with strip, wire, chest transmitter and antenna
 * (built by the strip-system model) at the back left, the tablet with the letter grid (call screen) on a stand at the
 * back right, a cable from the antenna to the tablet. Year numbers 1-7 printed on the front face of the base.
 * A small label above the first bars says what they mean: "use per year", "schematic".
 * Units: 1 = 1 cm (bars are chart bars, not objects). Anchors: implant, tablet, years, year6. Pulses: signal.
 */
DECK.model('strip-home', function (K) {
  var T = K.T, V = K.V, C = K.C;
  var root = new T.Group(), anchors = {};
  var Y0 = -21.8, BH = 6, BW = 132, BXC = -14, BD = 58, BZC = -6, FZ = BZC + BD / 2;   // base top at Y0, front face at FZ; base runs x -80..52 (bust at its left end)
  /* the bust stands free on the left end of the base, 1.5 x its old size, turned so its left side (strip, wire) and the chest
   * front (transmitter, antenna) face the viewer; its lowest point rests on the base */
  var inner = DECK.models['strip-system'](K, { lite: true }), bust = inner.group; bust.scale.setScalar(1.5); bust.rotation.y = 1.05; root.add(bust);
  bust.updateMatrixWorld(true); var bb = new T.Box3().setFromObject(bust); bust.position.set(-62 - (bb.min.x + bb.max.x) / 2, Y0 + 0.1 - bb.min.y, -8 - (bb.min.z + bb.max.z) / 2);
  var base = new T.Mesh(K.roundBox(BW, BH, BD, 0.8, 3), K.mat('shell', { color: '#eceff4' })); base.position.set(BXC, Y0 - BH / 2, BZC); root.add(base); K.ink(base, { hull: 1.4, edges: 40 });

  function canvasTex(cv) { var t = new T.CanvasTexture(cv); if ('colorSpace' in t) t.colorSpace = 'srgb'; else t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }

  /* tablet with the letter grid on a stand, back right, raised so it shows above the low bars of years 6 and 7 */
  var tab = new T.Group(); tab.position.set(37, Y0, -20); tab.rotation.y = -0.25; tab.scale.setScalar(1.45); root.add(tab);
  var PH = 13;
  var foot = new T.Mesh(K.roundBox(9, 0.8, 7, 0.3, 2), K.mat('steel', { roughness: 0.35 })); foot.position.set(0, 0.4, 0); tab.add(foot);
  var pole = new T.Mesh(new T.CylinderGeometry(0.55, 0.65, PH, 24), K.mat('steel', { roughness: 0.35 })); pole.position.set(0, 0.8 + PH / 2, -0.6); tab.add(pole);
  var holder = new T.Mesh(K.roundBox(4, 3, 1.2, 0.4, 2), K.mat('polymer')); holder.position.set(0, PH + 1.6, -0.8); tab.add(holder);
  var body = new T.Mesh(K.roundBox(18, 12.5, 1.0, 1.0, 4), K.mat('polymer')); body.position.set(0, PH + 6.5, 0); body.rotation.x = -0.12; tab.add(body);
  K.ink(tab, { hull: 1.4, edges: 40 });
  var cv = document.createElement('canvas'); cv.width = 1200; cv.height = 820; var g = cv.getContext('2d');
  g.fillStyle = '#f8fafd'; g.fillRect(0, 0, 1200, 820);
  var L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ_.?!', r, c;
  g.fillStyle = '#041E42'; g.font = '600 80px "PT Sans", Arial, sans-serif'; g.fillText('Call', 60, 100); g.fillRect(60 + g.measureText('Call').width + 10, 34, 8, 86);
  for (r = 0; r < 5; r++) for (c = 0; c < 6; c++) {
    var x = 60 + c * 182, y = 150 + r * 132, hot = r === 3 && c === 4, rowOn = r === 3;
    g.fillStyle = hot ? '#2B4C9F' : (rowOn ? '#cdd8f0' : '#e6ebf3'); g.fillRect(x, y, 168, 120);
    g.fillStyle = hot ? '#fff' : '#041E42'; g.textAlign = 'center'; g.fillText(L[r * 6 + c], x + 84, y + 88); g.textAlign = 'left';
  }
  var scr = new T.Mesh(new T.PlaneGeometry(16.4, 11.2), new T.MeshBasicMaterial({ map: canvasTex(cv), toneMapped: false, transparent: true }));
  scr.position.set(0, PH + 6.5, 0.52); scr.rotation.x = -0.12; scr.userData.noInk = true; tab.add(scr);
  anchors.tablet = K.anchor(tab, 0, PH + 12.8, 0.4, 'tablet');

  /* cable: antenna -> down to the base, behind the bars -> tablet foot -> up the pole */
  root.updateMatrixWorld(true);
  var antW = inner.anchors.antenna.getWorldPosition(new T.Vector3()), footW = tab.localToWorld(V(-2.5, 0.8, 1.5));
  var cc = K.curveOf([antW, antW.clone().add(V(1.5, -3, 2.5)), V(antW.x + 5, Y0 + 0.35, -4), V(footW.x - 14, Y0 + 0.35, -5), footW.clone().add(V(-3, -0.4, 1.5)), footW]);
  var cable = new T.Mesh(K.tube(cc, 0.32, { seg: 140, radial: 10 }), K.mat('rubber', { color: '#cfd6e0' })); root.add(cable); K.ink(cable, { hull: 1.2, edges: false });
  var upPole = [tab.localToWorld(V(0, 4, -0.6)), tab.localToWorld(V(0, PH, -0.6)), tab.localToWorld(V(2, PH + 6.5, 0.6))];
  var sig = K.pulses(K.curveOf(inner.curves.wire.getSpacedPoints(24).map(function (p) { return bust.localToWorld(p.clone()); }).concat(cc.getSpacedPoints(30).slice(1), upPole)), { color: C.blue, count: 5, size: 0.5, speed: 24 });
  root.add(sig.group);

  /* the chart: seven year bars, relative heights from the source curve (rising each year, lower in years six and seven) */
  var Hs = [4, 6.5, 9, 11.5, 14, 8, 4.5], SC = 2.75, DX = 12.2, X0 = -3 * DX + 4, BZ = FZ - 9, BWd = 9, BDp = 8;
  var yrs = new T.Group(); root.add(yrs);
  for (var i = 0; i < 7; i++) {
    var xx = X0 + i * DX, late = i >= 5, h = Hs[i] * SC;
    var bar = new T.Mesh(K.roundBox(BWd, h, BDp, 0.6, 3), K.accent(late ? '#9fb1d8' : C.vein, { emissiveIntensity: 0.2 })); bar.position.set(xx, Y0 + h / 2, BZ); yrs.add(bar);
  }
  var axis = new T.Mesh(K.roundBox(7 * DX, 0.35, 0.8, 0.12, 2), K.mat('ink')); axis.position.set(X0 + 3 * DX, Y0 + 0.18, BZ + BDp / 2 + 1.2); yrs.add(axis);
  K.ink(yrs, { hull: 1.6, edges: 40 });
  /* year numbers on the front face of the base, one under each bar, and the word "year" to their left */
  var NH = BH * 0.82, lc = document.createElement('canvas'); lc.width = 3000; lc.height = Math.round(3000 * NH / (8.4 * DX)); var lg = lc.getContext('2d');
  var px = lc.width / (8.4 * DX);   // canvas px per cm; canvas spans x from X0 - 1.4 DX to X0 + 7 DX
  lg.fillStyle = '#041E42'; lg.textBaseline = 'middle'; lg.textAlign = 'center'; lg.font = '700 ' + Math.round(lc.height * 0.86) + 'px "PT Sans", Arial, sans-serif';
  for (i = 0; i < 7; i++) lg.fillText(String(i + 1), (1.4 * DX + i * DX) * px, lc.height * 0.54);
  lg.textAlign = 'right'; lg.font = '600 ' + Math.round(lc.height * 0.6) + 'px "PT Sans", Arial, sans-serif'; lg.fillText('year', (1.4 * DX - 0.45 * DX) * px, lc.height * 0.56);
  var lab = new T.Mesh(new T.PlaneGeometry(8.4 * DX, NH), new T.MeshBasicMaterial({ map: canvasTex(lc), transparent: true, toneMapped: false }));
  lab.position.set(X0 - 1.4 * DX + 4.2 * DX, Y0 - BH / 2, FZ + 0.08); lab.userData.noInk = true; root.add(lab);

  /* what the bars mean: a small label above the first bars, upright at the bars' front. The heights are the shape of the
   * paper's curve only (no values are drawn), so the label says "schematic" */
  var ac = document.createElement('canvas'); ac.width = 1400; ac.height = 330; var ag = ac.getContext('2d');
  ag.textBaseline = 'alphabetic'; ag.fillStyle = '#041E42'; ag.font = '700 150px "PT Sans", Arial, sans-serif'; ag.fillText('use per year', 8, 140);
  ag.fillStyle = '#5E5E5E'; ag.font = '400 120px "PT Sans", Arial, sans-serif'; ag.fillText('schematic', 8, 300);
  var AW = 33, AH = AW * ac.height / ac.width;
  var axl = new T.Mesh(new T.PlaneGeometry(AW, AH), new T.MeshBasicMaterial({ map: canvasTex(ac), transparent: true, toneMapped: false, depthWrite: false }));
  axl.position.set(X0 - BWd / 2 + AW / 2 - 0.5, Y0 + Hs[2] * SC + 2.5 + AH / 2, BZ + BDp / 2); axl.userData.noInk = true; axl.userData.noBounds = true; root.add(axl);

  anchors.years = K.anchor(root, X0 + 1 * DX - BWd / 2, Y0 + Hs[1] * SC * 0.3, BZ + BDp / 2, 'years');
  anchors.year6 = K.anchor(root, X0 + 5 * DX + BWd / 2, Y0 + Hs[5] * SC * 0.3, BZ + BDp / 2, 'year6');
  anchors.implant = K.anchor(bust, 0, 0, 0, 'implant'); anchors.implant.position.copy(inner.anchors.strip.position);
  return { group: root, anchors: anchors, parts: {}, pulses: { signal: sig }, view: { az: 0, el: 17, zoom: 1, target: [0, 0, 0] } };
});
