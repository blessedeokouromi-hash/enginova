'use strict';
const test = require('node:test');
const assert = require('node:assert');
const P = require('../power');

test('generatorSizing: pump with starting surge plus steady load', () => {
  const r = P.generatorSizing({ loads: [
    { name: 'pump', watts: 1000, startingFactor: 3 },
    { name: 'lights', watts: 300 },
  ]});
  // running 1300 W + starting extra 2000 W = 3300 W; x1.25 = 4125 W; /0.8 = 5.16 kVA -> 7.5 kVA
  assert.equal(r.value, 7.5);
  assert.equal(r.runningWatts, 1300);
  assert.equal(r.startingExtraWatts, 2000);
});

test('generatorSizing: margin 1 and pf 1 floor at the smallest size', () => {
  const r = P.generatorSizing({ loads: [{ name: 'fan', watts: 800 }], margin: 1, powerFactor: 1 });
  assert.equal(r.value, 3);
});

test('generatorSizing: no loads throws', () => {
  assert.throws(() => P.generatorSizing({ loads: [] }), /At least one load/);
  assert.throws(() => P.generatorSizing({}), /load/);
});

test('phaseBalance: 1000 / 900 / 1100 W gives 20% imbalance', () => {
  const r = P.phaseBalance({ loads: [
    { name: 'a1', watts: 1000, phase: 'a' },
    { name: 'b1', watts: 900, phase: 'b' },
    { name: 'c1', watts: 1100, phase: 'c' },
  ]});
  assert.ok(Math.abs(r.value - 20) < 1e-9);
  assert.equal(r.overGuide, true);
});

test('phaseBalance: three equal 500 W loads give 0 and no warning', () => {
  const r = P.phaseBalance({ loads: [
    { name: 'x', watts: 500, phase: 'a' },
    { name: 'y', watts: 500, phase: 'b' },
    { name: 'z', watts: 500, phase: 'c' },
  ]});
  assert.ok(r.value < 1e-9);
  assert.equal(r.overGuide, false);
});

test('phaseBalance: an unknown phase is rejected', () => {
  assert.throws(() => P.phaseBalance({ loads: [{ name: 'x', watts: 100, phase: 'd' }] }), /Phase must be/);
});

test('transformerSizing: 10 kW at pf 0.8, 80% loading -> 25 kVA', () => {
  const r = P.transformerSizing({ realPowerKW: 10, powerFactor: 0.8 });
  assert.ok(Math.abs(r.requiredKVA - 15.625) < 1e-9);
  assert.equal(r.value, 25);
});

test('transformerSizing: pf 1 and 100% loading picks the tight size', () => {
  const r = P.transformerSizing({ realPowerKW: 100, powerFactor: 1, maxLoading: 1 });
  assert.equal(r.value, 100);
});

test('rodResistance: 100 ohm-m soil, 2.5 m rod, 16 mm gives about 34.6 ohms', () => {
  const r = P.rodResistance({ soilResistivity: 100, rodLength: 2.5, rodDiameter: 0.016 });
  assert.ok(Math.abs(r.value - 34.62) < 0.05);
});

test('rodResistance: invalid inputs throw', () => {
  assert.throws(() => P.rodResistance({ soilResistivity: 100, rodLength: 2.5 }), /required/);
  assert.throws(() => P.rodResistance({ soilResistivity: -1, rodLength: 2.5, rodDiameter: 0.016 }), /> 0/);
});
