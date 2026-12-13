/* Deck 2 · slide -> model table. One entry per slide number of sketch/slides.py; a slide without an entry shows the
 * empty dotted model slot. Keys (all optional except model):
 *   model    id registered with DECK.model(...)            camera  {az, el, zoom, target:[x,y,z]} overrides the model's view
 *   parts    {partName: 0|1} visibility (default 1)          pulses  ['pulseName', ...] signal runners switched on
 *   tags     [{at: anchorName, text, sub?, color?, side?: 'l'|'r'|'t'|'b', dx?, dy?}]  (at most five)
 *   motion   'still' | 'sway' (wide, ±20°) | default (±12°, ±5° when tagged)
 *   assemble true: the model's assemble(p) runs on forward arrival        titleSlide  large title type
 * Neighbouring slides with the same model: the camera moves and parts fade instead of a model swap.
 * Units: camera.target is in multiples of the model radius R from the model centre; zoom 1 frames the whole model.
 */
(function () {
  'use strict';
  var C = { skin: '#04316A', muscle: '#A32E42', vein: '#2B4C9F', surface: '#2B4C9F', brain: '#69478E', healthy: '#17705F' };
  var NS_QUIET = { devices: 0, muscle: 1 };
  DECK.SCENES = {
    1: { model: 'nervous-system', titleSlide: true, parts: NS_QUIET, pulses: ['main'], motion: 'sway' },
    2: { model: 'nervous-system', pulses: ['main'], camera: { zoom: 0.86 }, tags: [
      { at: 'skin', text: 'on the skin', color: C.skin, side: 'r' },
      { at: 'muscle', text: 'in a muscle', sub: 'Salminger 2019', color: C.muscle, side: 'l' },
      { at: 'vein', text: 'in a brain vein', sub: 'Mitchell 2023', color: C.vein, side: 'r' },
      { at: 'surface', text: 'on the brain', color: C.surface, side: 'l' },
      { at: 'inside', text: 'in the brain', sub: 'Flesher 2021', color: C.brain, side: 'l' }] },
    5: { model: 'arm-system', assemble: true, pulses: ['nerve', 'cable'], camera: { zoom: 0.95, target: [0.1, 0.03, 0] }, tags: [
      { at: 'socket', text: 'socket with coil', color: C.muscle, side: 'l' },
      { at: 'sensor', text: 'sensor in the muscle', sub: '16 × 2.5 mm, no battery', color: C.muscle, side: 'r' },
      { at: 'unit', text: 'control unit on the belt', color: C.muscle, side: 'l' },
      { at: 'hand', text: 'prosthesis: elbow, wrist, hand', color: C.muscle, side: 'r' }] },
    13: { model: 'stent-vein', assemble: true, pulses: ['lead'], camera: { zoom: 0.94, target: [-0.1, 0, 0] }, tags: [
      { at: 'stent', text: 'stent with 16 electrodes', color: C.vein, side: 't' },
      { at: 'vein', text: 'large vein over the brain', color: C.vein, side: 'b' },
      { at: 'lead', text: 'wire', color: C.vein, side: 'l' },
      { at: 'unit', text: 'implanted unit under the collarbone', color: C.vein, side: 'b' }] },
    17: { model: 'needle-array', pulses: ['bundle'], camera: { zoom: 0.8, target: [0.25, 0, 0] }, tags: [
      { at: 'array', text: 'needle array, 4 × 4 mm', color: C.brain, side: 'r' },
      { at: 'needles', text: '100 needles, 1 mm long', color: C.brain, side: 'r' },
      { at: 'skull', text: 'skull', color: C.brain, side: 'l' },
      { at: 'pedestal', text: 'plug through the scalp', color: C.brain, side: 't' }] },
    18: { model: 'robot-arm', assemble: true, pulses: ['out', 'back'], camera: { zoom: 1.0, az: 20 }, tags: [
      { at: 'arrays', text: 'needle arrays: two read, two write', color: C.brain, side: 'b' },
      { at: 'pedestal', text: 'plug through the scalp', color: C.brain, side: 't' },
      { at: 'arm', text: 'robot arm', color: C.brain, side: 't' },
      { at: 'sensors', text: 'torque sensors in the fingers', color: C.brain, side: 'b' }] },
    24: { model: 'nervous-system', pulses: ['main'], camera: { zoom: 0.86 }, tags: [
      { at: 'skin', text: 'on the skin', sub: 'gives: a blurred signal', color: C.skin, side: 'r' },
      { at: 'muscle', text: 'in a muscle', sub: 'gives: 3 joints of an arm', color: C.muscle, side: 'l' },
      { at: 'vein', text: 'in a brain vein', sub: 'gives: a click', color: C.vein, side: 'r' },
      { at: 'surface', text: 'on the brain', sub: 'gives: a click, for 7 years', color: C.surface, side: 'l' },
      { at: 'inside', text: 'in the brain', sub: 'gives: an arm with touch, writing, speech', color: C.brain, side: 'r', dy: 40 }] },
    27: { model: 'nervous-system', titleSlide: true, parts: NS_QUIET, pulses: ['main'], motion: 'sway' }
  };
})();
