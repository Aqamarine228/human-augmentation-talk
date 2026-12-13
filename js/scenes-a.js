/* scenes of group A: same keys as js/scenes.js */
(function () {
  'use strict';
  var C = { skin: '#04316A', muscle: '#A32E42', vein: '#2B4C9F', surface: '#2B4C9F', brain: '#69478E', healthy: '#17705F' };
  Object.assign(DECK.SCENES, {
    4: { model: 'skin-vs-muscle', assemble: true, pulses: ['skin', 'inside'], camera: { zoom: 1.0 }, tags: [
      { at: 'capsule', text: 'sealed sensor in the muscle', sub: 'hears one muscle', color: C.muscle, side: 't' },
      { at: 'pads', text: 'two sensors on the skin', sub: 'hear several muscles at once', color: C.skin, side: 't' },
      { at: 'muscles', text: 'muscles', color: C.muscle, side: 'b' },
      { at: 'block', text: 'upper arm, cut open', color: C.skin, side: 'l' }] },
    5: { model: 'arm-system', assemble: true, pulses: ['path'], camera: { zoom: 1.06 }, tags: [
      { at: 'nerves', text: 'nerves rerouted', sub: 'into separate muscles', color: C.muscle, side: 'l' },
      { at: 'sensor', text: 'one sensor in each muscle', sub: '16 × 2.5 mm, no battery', color: C.muscle, side: 't' },
      { at: 'socket', text: 'socket with coil', color: C.muscle, side: 't' },
      { at: 'hand', text: 'prosthesis: elbow, wrist, hand', color: C.muscle, side: 'b' },
      { at: 'unit', text: 'control unit on the belt', color: C.muscle, side: 'b' }],
      steps: [   // signal path: nerve -> muscle -> sensor -> coil in the socket -> control unit on the belt -> prosthesis
        { tags: ['nerves'], focus: ['nerves', 'muscles'], pulses: { path: [0, 'sensor'] } },
        { tags: ['sensor'], focus: ['sensors'], pulses: { path: ['sensor', 'socket'] } },
        { tags: ['socket'], focus: ['socket'], pulses: { path: ['socket', 'unit'] } },
        { tags: ['unit'], focus: ['unit', 'belt', 'cables'], pulses: { path: ['unit', 1] } },
        { tags: ['hand'], focus: ['prosthesis'], pulses: ['path'] }] },
    6: { model: 'clothespin-test', assemble: true, camera: { zoom: 1.05 }, tags: [
      { at: 'pins', text: 'clothespins: horizontal to vertical bar', color: C.muscle, side: 't' },
      { at: 'hand', text: 'prosthesis', color: C.muscle, side: 'r' }] },
    7: { model: 'bone-anchor', assemble: true, pulses: ['out', 'back'], camera: { zoom: 1.06 }, tags: [
      { at: 'cuff', text: 'cuff on a nerve', sub: 'touch in', color: C.muscle, side: 'b' },
      { at: 'implant', text: 'titanium implant in the bone', color: C.muscle, side: 'b' },
      { at: 'electrodes', text: 'electrodes on muscles', sub: 'command out', color: C.muscle, side: 't' },
      { at: 'opening', text: 'opening in the skin', sub: 'infection risk', color: C.muscle, side: 't' }
] },
    8: { model: 'nerve-graft', pulses: ['nerve', 'graft'], camera: { zoom: 1.0 }, tags: [
      { at: 'nerve', text: 'cut nerve', sub: 'signal too weak', color: C.muscle, side: 't' },
      { at: 'bundle', text: 'nerve bundle', color: C.muscle, side: 'l' },
      { at: 'graft', text: 'piece of muscle (graft)', sub: 'twitches: strong signal', color: C.muscle, side: 'r' },
      { at: 'wire', text: 'fine-wire electrode', color: C.muscle, side: 'b' }] },
    9: { model: 'muscle-pair-leg', pulses: ['emg'], camera: { zoom: 1.0 }, tags: [
      { at: 'pair', text: 'muscle pair', color: C.muscle, side: 'l' },
      { at: 'link', text: 'link', sub: 'one contracts, the other stretches', color: C.muscle, side: 'l' },
      { at: 'electrodes', text: 'electrodes on the skin', color: C.skin, side: 'r' },
      { at: 'ankle', text: 'bionic leg', sub: '41 % higher top walking speed', color: C.muscle, side: 'r' }] },
    10: { model: 'nerve-cuff-hand', pulses: ['touch'], camera: { zoom: 0.85 }, tags: [
      { at: 'cuff', text: 'cuff around the nerve', sub: '8 contacts, does not pierce it', color: C.muscle, side: 'l', wrap: 190 },
      { at: 'stim', text: 'stimulator', color: C.muscle, side: 'l' },
      { at: 'lead', text: 'lead through the skin', color: C.muscle, side: 'b' },
      { at: 'sensors', text: 'force sensors', color: C.muscle, side: 'b' },
      { at: 'cherry', text: 'cherry test: 93 % with feeling', sub: '43 % without (one person)', color: C.muscle, side: 'r' }] }
  });
})();
