/* scenes of group C: same keys as js/scenes.js */
(function () {
  'use strict';
  var C = { skin: '#04316A', muscle: '#A32E42', vein: '#2B4C9F', surface: '#2B4C9F', brain: '#69478E', healthy: '#17705F', grey: '#5c6577' };
  Object.assign(DECK.SCENES, {
    17: { model: 'needle-array', assemble: true, pulses: ['bundle'], camera: { zoom: 1.12 }, tags: [
      { at: 'pedestal', text: 'plug through the scalp', color: C.brain, side: 't' },
      { at: 'skull', text: 'scalp, skull, brain', color: C.brain, side: 'l' },
      { at: 'array', text: 'needle array, 4 × 4 mm', color: C.brain, side: 'r' },
      { at: 'needles', text: '100 needles, 1 mm long', color: C.brain, side: 'b' },
      { at: 'coin', text: '1-cent coin, for size', color: C.grey, side: 'r' }] },
    18: { model: 'robot-arm', assemble: true, pulses: ['out', 'back'], camera: { zoom: 0.92 }, tags: [
      { at: 'arrays', text: 'needle arrays: two read, two write', color: C.brain, side: 'b' },
      { at: 'pedestal', text: 'plugs through the scalp', color: C.brain, side: 't' },
      { at: 'arm', text: 'robot arm', color: C.brain, side: 't' },
      { at: 'sensors', text: 'torque sensors in the fingers', color: C.brain, side: 'b' }],
      steps: [   // intention read in the brain -> plugs and cable -> the robot arm moves -> finger sensors send touch back
        { tags: ['arrays'], focus: ['arrays'], pulses: { out: [0, 'pedestal'] } },
        { tags: ['pedestal'], focus: ['plugs', 'cables'], pulses: { out: ['pedestal', 'arm'] } },
        { tags: ['arm'], focus: ['robot'], pulses: { out: ['arm', 1] } },
        { tags: ['sensors'], focus: ['hand', 'writeArrays'], pulses: ['back'] }] },
    19: { model: 'object-transfer-test', assemble: true, camera: { zoom: 1.02 }, tags: [
      { at: 'slow', text: 'without touch: 20.9 s', sub: 'per object', color: C.grey, side: 'b', align: 'times' },
      { at: 'fast', text: 'with touch: 10.2 s', sub: 'per object', color: C.brain, side: 'b', align: 'times' },
      { at: 'platform', text: 'raised platform', color: C.brain, side: 'r' },
      { at: 'objects', text: 'test object (one of eight)', color: C.brain, side: 'l' },
      { at: 'hand', text: 'robot hand', color: C.brain, side: 't' }] },
    20: { model: 'touch-map-hand', pulses: ['many', 'one'], camera: { zoom: 1.15 }, tags: [
      { at: 'array', text: 'still felt after 1,500 days', sub: 'with less current (Hughes 2021)', color: C.brain, side: 't' },
      { at: 'many', text: 'several neighbours together', sub: 'stronger, better placed (Greenspon 2025)', color: C.brain, side: 'r' },
      { at: 'one', text: 'one electrode: faint', sub: 'hard to place', color: C.brain, side: 'l' },
      { at: 'block', text: '14 people, 17 years', sub: 'no brain infection, no lasting harm in year 1 (Rubin 2023)', color: C.brain, side: 'b' }] },
    21: { model: 'handwriting', assemble: true, pulses: ['trace'], camera: { zoom: 1.1 }, tags: [
      { at: 'arrays', text: '2 needle arrays, hand area', color: C.brain, side: 't', align: 'top21' },
      { at: 'trace', text: 'each letter read from the brain', color: C.skin, side: 't', align: 'top21' },
      { at: 'hand', text: 'tries to write by hand', color: C.brain, side: 'b' },
      { at: 'screen', text: '90 characters a minute', sub: '94 % correct', color: C.brain, side: 'r' }] },
    22: { model: 'speech-arrays', pulses: ['words'], camera: { zoom: 0.95 }, tags: [
      { at: 'arrays', text: '4 needle arrays, 256 electrodes', sub: 'area that controls speaking', color: C.brain, side: 't' },
      { at: 'screen', text: 'at home, nearly 2 years', sub: 'about 2 million words, 56 a minute on average', color: C.brain, side: 't' },
      { at: 'mouth', text: 'tries to speak', color: C.brain, side: 'b' }] },
    23: { model: 'thread-implant', assemble: true, camera: { zoom: 1.15 }, tags: [
      { at: 'threads', text: 'thin flexible threads', sub: 'up to 3,072 electrodes on 96 threads, rats only (2019)', color: C.brain, side: 'b' },
      { at: 'implant', text: 'implant in the skull', sub: 'no peer-reviewed human results found', color: C.brain, side: 't' },
      { at: 'robot', text: 'placed by a robot, thread by thread', color: C.brain, side: 't' },
      { at: 'array', text: 'needle array: 100 stiff needles', color: C.brain, side: 'r' }] }
  });
})();
