'use strict';
const test = require('node:test');
const assert = require('node:assert');
const U = require('../units');

test('length: 1 ft = 0.3048 m', () => {
  assert.ok(Math.abs(U.convert(1, 'ft', 'm') - 0.3048) < 1e-9);
});
test('power: 1 hp = 745.7 W', () => {
  assert.ok(Math.abs(U.convert(1, 'hp_mech', 'w') - 745.6998715823) < 1e-6);
});
test('energy: 1 kWh = 3.6 MJ', () => {
  assert.ok(Math.abs(U.convert(1, 'kwh', 'j') - 3.6e6) < 1e-3);
});
test('mismatched dimensions are rejected', () => {
  assert.throws(() => U.convert(1, 'ft', 'kg'), /not the same dimension/);
});
test('unknown units are rejected', () => {
  assert.throws(() => U.convert(1, 'smoot', 'm'), /unknown unit/);
});
test('temperature: 100C = 212F, back again', () => {
  assert.equal(U.cToF(100), 212);
  assert.equal(U.fToC(32), 0);
});
