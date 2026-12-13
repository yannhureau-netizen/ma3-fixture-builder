// Vérification rapide : node js/pdf.test.mjs
import assert from 'node:assert';
import { parseReply, PDF_PROMPT } from './pdf.js';
import { convertOfl } from './ofl.js';
import { footprint, validate } from './model.js';

// L'exemple donné dans la consigne doit lui-même être accepté par l'appli
const demo = {
  manufacturer: 'Test', name: 'Démo', doubts: ['canal 4'],
  availableChannels: {
    Pan: { fineChannelAliases: ['Pan fin'], dmxValueResolution: '8bit', defaultValue: 128, capability: { type: 'Pan', angleStart: '0deg', angleEnd: '540deg' } },
    Teinte: { capability: { type: 'Generic', gdtf: 'Tint' } },
  },
  modes: [{ name: 'Bon', channelCount: 4, channels: ['Pan', 'Pan fin', null, 'Teinte'] }, { name: 'Faux', channelCount: 5, channels: ['Pan'] }],
};
const { fixture, notes } = await convertOfl(parseReply('Voici :\n```json\n' + JSON.stringify(demo) + '\n```\nFini.'));
assert.equal(fixture.manufacturer, 'Test');
assert.equal(footprint(fixture.modes[0]), 4);
assert.equal(fixture.modes[0].channels[0].defaultValue, 128);
assert.equal(fixture.modes[0].channels[2].attribute, 'Tint');
assert.deepEqual(validate(fixture).filter(i => i.level === 'error'), []);
assert.equal(notes.filter(n => n.startsWith('ATTENTION')).length, 1);   // seul le mode « Faux »
// Rappelé à l'export, puis disparaît quand le compte est bon
const rappel = () => validate(fixture).filter(i => i.level === 'warn' && i.text.startsWith('ATTENTION')).length;
assert.equal(rappel(), 1);
fixture.modes[1].announced = footprint(fixture.modes[1]);
assert.equal(rappel(), 0);
assert.ok(notes.some(n => n.includes('canal 4')));
assert.throws(() => parseReply('rien'), /aucune fiche/);
assert.throws(() => parseReply('{"a": {"b": 1}'), /incomplète/);
assert.ok(PDF_PROMPT.includes('"doubts"'));
console.log('ok');
