/* scenes of group B: same keys as js/scenes.js */
(function () {
  'use strict';
  var C = { skin: '#04316A', muscle: '#A32E42', vein: '#2B4C9F', surface: '#2B4C9F', brain: '#69478E', healthy: '#17705F' };
  Object.assign(DECK.SCENES, {
    11: { model: 'eeg-cap', pulses: ['order', 'fan'], tags: [
      { at: 'cap', text: 'cap of electrodes on the scalp', sub: '1991 cursor, 2004 two directions', color: C.skin, side: 't' },
      { at: 'brain', text: 'the order to move', color: C.skin, side: 'l' },
      { at: 'break', text: 'break in the spinal cord', color: C.muscle, side: 'l' },
      { at: 'layers', text: 'skull and skin blur the signal', color: C.skin, side: 'b' }] },
    12: { model: 'vein-route', assemble: true, pulses: ['route'], tags: [
      { at: 'neckvein', text: 'neck vein', color: C.vein, side: 'r' },
      { at: 'topvein', text: 'large vein over the top of the brain', color: C.vein, side: 't' },
      { at: 'motor', text: 'area that controls movement', color: C.brain, side: 'r' },
      { at: 'catheter', text: 'thin tube from the neck', color: C.vein, side: 'l' }] },
    13: { model: 'stent-vein', assemble: true, pulses: ['lead'], camera: { zoom: 1.08 }, tags: [
      { at: 'stent', text: 'stent with 16 electrodes', color: C.vein, side: 't' },
      { at: 'vein', text: 'large vein over the brain', color: C.vein, side: 'r' },
      { at: 'head', text: 'on top of the brain', color: C.vein, side: 't' },
      { at: 'unit', text: 'implanted unit under the collarbone', color: C.vein, side: 'b' }],
      steps: [   // body to machine: top of the brain -> the large vein there -> the stent's electrodes -> lead to the implanted unit
        { tags: ['head'], focus: ['cue', 'cueLines'] },
        { tags: ['vein'], focus: ['vein'] },
        { tags: ['stent'], focus: ['stent'], pulses: { lead: [0, 0.18] } },
        { tags: ['unit'], focus: ['lead', 'unit'], pulses: ['lead'] }] },
    14: { model: 'typing-screen', pulses: ['click'], camera: { zoom: 0.93, az: -12, el: 20 }, tags: [
      { at: 'receiver', text: 'receiver on the skin', color: C.vein, side: 'r' },
      { at: 'unit', text: 'implanted unit', sub: '12 months: no death, no lasting harm', wrap: 230, color: C.vein, side: 'b' },
      { at: 'key', text: 'click: moving or resting', sub: 'offline: right in 85 % of cases', color: C.vein, side: 't' },
      { at: 'screen', text: 'about 17 correct characters a minute', color: C.vein, side: 't' },
      { at: 'tracker', text: 'eye tracker moves the cursor', color: C.vein, side: 'b' }] },
    15: { model: 'strip-system', assemble: true, pulses: ['signal'], tags: [
      { at: 'hole', text: 'hole of 1 cm in the skull', color: C.surface, side: 't' },
      { at: 'strip', text: 'electrode strip on the brain', color: C.surface, side: 'r' },
      { at: 'wire', text: 'wire under the skin', color: C.surface, side: 'r' },
      { at: 'transmitter', text: 'transmitter in the chest', sub: 'no plug, no wire through the skin', color: C.surface, side: 'b' },
      { at: 'antenna', text: 'antenna on the skin', color: C.surface, side: 'r' }] },
    16: { model: 'strip-home', pulses: ['signal'], camera: { zoom: 1.07 }, tags: [
      { at: 'implant', text: 'same implant, no technical fault', color: C.surface, side: 't' },
      { at: 'tablet', text: 'mostly to call the caregiver', color: C.surface, side: 't' },
      { at: 'year6', text: 'from year six the use fell', sub: 'brain signal probably weaker', color: C.surface, side: 'b' },
      { at: 'years', text: 'used more each year', color: C.surface, side: 'b' }] }
  });
})();
