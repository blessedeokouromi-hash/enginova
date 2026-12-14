'use strict';
const test = require('node:test');
const assert = require('node:assert');
const E = require('../electronics');

test('resistors: series 100 + 220 = 320', () => {
  assert.equal(E.resistors({ values: [100, 220], mode: 'series' }).value, 320);
});

test('resistors: 10 and 10 in parallel = 5', () => {
  assert.equal(E.resistors({ values: [10, 10], mode: 'parallel' }).value, 5);
});

test('resistors: mode and inputs are validated', () => {
  assert.throws(() => E.resistors({ values: [10, 10], mode: 'seriesx' }), /series or parallel/);
  assert.throws(() => E.resistors({ values: [10], mode: 'series' }), /at least two/);
  assert.throws(() => E.resistors({ values: [10, -5], mode: 'series' }), /> 0/);
});

test('voltageDivider: 12 V across 10k/10k = 6 V', () => {
  assert.equal(E.voltageDivider({ inputVoltage: 12, r1: 10000, r2: 10000 }).value, 6);
});

test('capacitance: parallel adds; series reciprocals', () => {
  assert.equal(E.capacitance({ values: [1e-6, 2e-6], mode: 'parallel' }).value, 3e-6);
  assert.equal(E.capacitance({ values: [2e-6, 2e-6], mode: 'series' }).value, 1e-6);
});

test('reactance: 50 Hz on 1 uF = 3183.1 ohms; 0.1 H = 31.42 ohms', () => {
  assert.ok(Math.abs(E.reactance({ frequency: 50, capacitance: 1e-6 }).value - 3183.0989) < 0.01);
  assert.ok(Math.abs(E.reactance({ frequency: 50, inductance: 0.1 }).value - 31.4159) < 0.01);
});

test('reactance: series RLC impedance magnitude', () => {
  const r = E.reactance({ frequency: 50, resistance: 30, inductance: 0.1 });
  const XL = 2 * Math.PI * 50 * 0.1;
  assert.ok(Math.abs(r.value - Math.sqrt(900 + XL * XL)) < 1e-9);
  assert.ok(Math.abs(r.inductiveReactance - XL) < 1e-9);
});

test('reactance: nothing given throws', () => {
  assert.throws(() => E.reactance({ frequency: 50 }), /at least one/);
});

test('ledResistor: 9 V supply, 2 V LED at 20 mA = 350 ohms', () => {
  const r = E.ledResistor({ supplyVoltage: 9, ledForwardVoltage: 2, ledCurrent: 0.02 });
  assert.equal(r.value, 350);
  assert.ok(Math.abs(r.resistorPowerW - 0.14) < 1e-9);
});

test('ledResistor: supply below the LED forward voltage is rejected', () => {
  assert.throws(() => E.ledResistor({ supplyVoltage: 1.5, ledForwardVoltage: 2, ledCurrent: 0.02 }), /higher/);
});

test('rcTimeConstant: 1 k with 1000 uF = 1 s, 5 s to settle', () => {
  const r = E.rcTimeConstant({ resistance: 1000, capacitance: 0.001 });
  assert.equal(r.value, 1);
  assert.equal(r.fiveTau, 5);
});

test('resistorColorCode: brown-red-gold-gold = 1.2 ohm +-5%', () => {
  const r = E.resistorColorCode({ bands: ['brown', 'red', 'gold', 'gold'] });
  assert.ok(Math.abs(r.value - 1.2) < 1e-9);
  assert.equal(r.tolerancePercent, 5);
});

test('resistorColorCode: yellow-violet-orange-gold = 47 k +-5%', () => {
  assert.equal(E.resistorColorCode({ bands: ['yellow', 'violet', 'orange', 'gold'] }).value, 47000);
});

test('resistorColorCode: bad bands are rejected', () => {
  assert.throws(() => E.resistorColorCode({ bands: ['purple', 'red', 'gold', 'gold'] }), /digit colour/);
  assert.throws(() => E.resistorColorCode({ bands: ['brown', 'red', 'gold'] }), /four/);
});
