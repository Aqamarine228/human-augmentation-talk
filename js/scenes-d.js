/* scenes of group D: same keys as js/scenes.js */
(function () {
  'use strict';
  var C = { skin: '#04316A', muscle: '#A32E42', vein: '#2B4C9F', surface: '#2B4C9F', brain: '#69478E', healthy: '#17705F' };
  var BH_QUIET = { devices: 0, muscle: 0 };
  Object.assign(DECK.SCENES, {
    1: { model: 'brain-to-hand', titleSlide: true, parts: BH_QUIET, pulses: ['out', 'back'], camera: { zoom: 1 } },
    2: { model: 'brain-to-hand', pulses: ['out', 'back'], camera: { zoom: 1.12 }, tags: [
      { at: 'surface', text: 'on the brain', color: C.surface, side: 't' },
      { at: 'vein', text: 'in a brain vein', sub: 'Mitchell 2023', color: C.vein, side: 't' },
      { at: 'inside', text: 'in the brain', sub: 'Flesher 2021', color: C.brain, side: 't' },
      { at: 'muscle', text: 'in a muscle', sub: 'Salminger 2019', color: C.muscle, side: 't' },
      { at: 'skin', text: 'on the skin', color: C.skin, side: 'r' }] },
    24: { model: 'brain-to-hand', pulses: ['out', 'back'], camera: { zoom: 1.18 }, tags: [
      { at: 'surface', text: 'on the brain', sub: 'gives: a click, for 7 years', wrap: 150, color: C.surface, side: 't' },
      { at: 'vein', text: 'in a brain vein', sub: 'gives: a click', color: C.vein, side: 't' },
      { at: 'inside', text: 'in the brain', sub: 'gives: an arm with touch, writing, speech', color: C.brain, side: 'r' },
      { at: 'muscle', text: 'in a muscle', sub: 'gives: 3 joints of an arm', color: C.muscle, side: 't' },
      { at: 'skin', text: 'on the skin', sub: 'gives: a blurred signal', color: C.skin, side: 'r' }] },
    3: { model: 'unused-prosthesis', camera: { zoom: 1 }, tags: [
      { at: 'opening', text: '57.7 million', sub: 'people with a major limb amputation after an injury', side: 't', free: true },
      { at: 'forearm', text: '9 % and 44 %', sub: 'stop using their arm prosthesis (two surveys)', color: C.muscle, side: 't', free: true },
      { at: 'hand', text: 'too little function', side: 'r' },
      { at: 'socket', text: 'poor comfort', side: 'l' },
      { at: 'battery', text: 'too much weight', side: 'b' }] },
    25: { model: 'wrist-nerve-array', pulses: ['out', 'back'], camera: { zoom: 1 }, tags: [
      { at: 'array', text: 'needle array in the nerve', sub: '100 needles (drawn larger)', color: C.healthy, side: 't' },
      { at: 'wires', text: 'wires under the skin', side: 'b' },
      { at: 'pad', text: 'connector through the skin', sub: 'wore out: removed after 96 days', color: C.healthy, side: 't' },
      { at: 'cable', text: 'cable to the computer', sub: 'robot hand, wheelchair', side: 'l' },
      { at: 'hand', text: 'healthy hand', sub: 'no loss of function', side: 'r' }] },
    26: { model: 'extra-thumb', pulses: ['link', 'link2', 'cables', 'cables2'], camera: { zoom: 1.1 }, tags: [
      { at: 'thumb', text: 'robotic extra thumb', sub: 'beside the little finger', color: C.healthy, side: 'r' },
      { at: 'motors', text: 'two motors on a wrist strap', side: 't' },
      { at: 'battery', text: 'battery on the upper arm', side: 't' },
      { at: 'link', text: 'wireless link', color: C.skin, side: 'l' },
      { at: 'sensorR', text: 'pressure sensor under the big toe', sub: 'toe pressed: thumb bends', color: C.healthy, side: 'b' }] },
    28: { model: 'reference-shelf', motion: 'still', camera: { zoom: 1 }, tags: [
      { at: 'capsule', text: 'Salminger 2019', sub: 'in a muscle', color: C.muscle, side: 't' },
      { at: 'stent', text: 'Mitchell 2023', sub: 'in a brain vein', color: C.vein, side: 't' },
      { at: 'array', text: 'Flesher 2021', sub: 'in the brain', color: C.brain, side: 't' }] },
    29: { model: 'chip-capsule', pulses: ['ping', 'id'], camera: { zoom: 1 }, tags: [
      { at: 'chip', text: 'radio chip under the skin', sub: 'between thumb and index finger', color: C.healthy, side: 't' },
      { at: 'copy', text: 'glass capsule, 2 × 12 mm', sub: 'coil and chip inside (enlarged)', side: 'r' },
      { at: 'injector', text: 'injected with a needle', side: 'r' },
      { at: 'reader', text: 'door reader', sub: 'opens doors, pays', color: C.healthy, side: 'b' }] },
    27: { model: 'brain-to-hand', titleSlide: true, parts: BH_QUIET, pulses: ['out', 'back'], camera: { zoom: 1 } }
  });
})();
