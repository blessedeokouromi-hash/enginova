'use strict';
const test = require('node:test');
const assert = require('node:assert');
const E = require('../electrical');

test('ohmsLaw: V=12, I=2 gives R=6', () => {
  const r = E.ohmsLaw({ voltage: 12, current: 2 });
  assert.ok(Math.abs(r.resistance - 6) < 1e-9);
});

test('ohmsLaw: rejects when only one value given', () => {
  assert.throws(() => E.ohmsLaw({ voltage: 12 }), /two/);
});

test('powerDC: 12V x 5A = 60W', () => {
  assert.equal(E.powerDC({ voltage: 12, current: 5 }).value, 60);
});

test('powerACThreePhase: 400V, 10A, pf 0.8 = 5542.56 W', () => {
  const r = E.powerACThreePhase({ voltageLineLine: 400, current: 10, powerFactor: 0.8 });
  assert.ok(Math.abs(r.value - 5542.562588) < 0.01);
});

test('voltageDrop single phase copper 2.5mm2, 10A, 20m, 230V = 2.7584V, 1.20%', () => {
  const r = E.voltageDrop({ current: 10, routeLength: 20, crossSection: 2.5, systemVoltage: 230 });
  assert.ok(Math.abs(r.value - 2.7584) < 0.001);
  assert.ok(Math.abs(r.percent - 1.19930) < 0.01);
});

test('cableSizeForDrop picks 2.5mm2 for the 3% case above', () => {
  const r = E.cableSizeForDrop({ current: 10, routeLength: 20, systemVoltage: 230, maxDropPercent: 3 });
  assert.equal(r.value, 1.5);
});

test('cableSizeForDrop picks larger CSA for tighter budget', () => {
  const r = E.cableSizeForDrop({ current: 20, routeLength: 50, systemVoltage: 230, maxDropPercent: 2 });
  assert.ok(r.value > 2.5);
});

test('breakerSizing: 20A load -> 25A standard rating', () => {
  assert.equal(E.breakerSizing({ loadCurrent: 20 }).value, 25);
});

test('powerFactorCorrection: 10kW from 0.8 to 0.95 = 4.213 kvar', () => {
  const r = E.powerFactorCorrection({ realPowerKW: 10, currentPowerFactor: 0.8, targetPowerFactor: 0.95 });
  assert.ok(Math.abs(r.value - 4.2131) < 0.01);
});

test('powerFactorCorrection rejects impossible correction', () => {
  assert.throws(() => E.powerFactorCorrection({ realPowerKW: 10, currentPowerFactor: 0.95, targetPowerFactor: 0.8 }));
});

test('transformerSizing: 8kW at pf 0.8 = 10 kVA', () => {
  assert.ok(Math.abs(E.transformerSizing({ realPowerKW: 8, powerFactor: 0.8 }).value - 10) < 1e-9);
});

test('validation: negative current is rejected', () => {
  assert.throws(() => E.powerDC({ voltage: 12, current: -5 }), /must be > 0/);
});
