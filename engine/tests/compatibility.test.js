'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('../compatibility');

test('pvCompatibility: a 4-panel string of 50 V Voc panels fits a 250 V MPPT at 0 C', () => {
  const r = C.pvCompatibility({ panelVoc: 50, panelsPerString: 4, mpptMaxVoltage: 250, minTemperatureC: 0 });
  const first = r[0];
  assert.equal(first.status, 'pass');
  // vocCold = 50 * (1 - (-0.3/100)*25) = 50 * 1.075 = 53.75; x4 = 215 <= 250
  assert.ok(first.detail.includes('215.0'));
});

test('pvCompatibility: too many panels in series fails and states the max', () => {
  const r = C.pvCompatibility({ panelVoc: 50, panelsPerString: 6, mpptMaxVoltage: 250, minTemperatureC: 0 });
  assert.equal(r[0].status, 'fail');
  assert.ok(r[0].detail.includes('At most 4'));
});

test('pvCompatibility: missing specs are reported as unknown, never guessed', () => {
  const r = C.pvCompatibility({ mpptMaxVoltage: 250 });
  assert.equal(r[0].status, 'unknown');
  const currents = r.find(c => c.name === 'Input current');
  assert.equal(currents.status, 'unknown');
});

test('pvCompatibility: input current 1 string Isc 10 A x1.25 = 12.5 passes a 15 A limit', () => {
  const r = C.pvCompatibility({ panelIsc: 10, parallelStrings: 1, maxInputCurrent: 15 });
  assert.equal(r.find(c => c.name === 'Input current').status, 'pass');
});

test('pvCompatibility: two strings of Isc 10 against 15 A fails', () => {
  const r = C.pvCompatibility({ panelIsc: 10, parallelStrings: 2, maxInputCurrent: 15 });
  assert.equal(r.find(c => c.name === 'Input current').status, 'fail');
});

test('batteryCompatibility: 48 V battery on a 48 V inverter passes; 24 V fails', () => {
  const ok = C.batteryCompatibility({ batteryVoltage: 48, inverterDcVoltage: 48 });
  assert.equal(ok[0].status, 'pass');
  const bad = C.batteryCompatibility({ batteryVoltage: 24, inverterDcVoltage: 48 });
  assert.equal(bad[0].status, 'fail');
});

test('batteryCompatibility: charger above the battery charge limit fails', () => {
  const r = C.batteryCompatibility({ batteryVoltage: 48, inverterDcVoltage: 48, chargerCurrentA: 60, batteryMaxChargeA: 50 });
  assert.equal(r.find(c => c.name === 'Charge acceptance').status, 'fail');
});

test('batteryCompatibility: discharge current = inverter W / battery V', () => {
  const r = C.batteryCompatibility({ batteryVoltage: 48, inverterDcVoltage: 48, inverterContinuousW: 4800, batteryMaxDischargeA: 100 });
  const d = r.find(c => c.name === 'Discharge current');
  assert.equal(d.status, 'pass'); // 4800/48 = 100 <= 100
  const r2 = C.batteryCompatibility({ batteryVoltage: 48, inverterDcVoltage: 48, inverterContinuousW: 6000, batteryMaxDischargeA: 100 });
  assert.equal(r2.find(c => c.name === 'Discharge current').status, 'fail'); // 125 > 100
});

test('vocCold: 50 V panel, -0.3 %/C: 53.75 V at 0 C and 55.25 V at -10 C', () => {
  assert.ok(Math.abs(C.vocCold(50, -0.3, 0) - 53.75) < 1e-9);
  assert.ok(Math.abs(C.vocCold(50, -0.3, -10) - 55.25) < 1e-9);
});

test('systemCheck: counts pass, fail and unknown across both sides', () => {
  const r = C.systemCheck({
    panelVoc: 50, panelsPerString: 4, mpptMaxVoltage: 250, minTemperatureC: 0,
    batteryVoltage: 48, inverterDcVoltage: 48,
  });
  // pass: string voltage, battery voltage; unknown: Vmp, current, array power, charge, discharge
  assert.equal(r.pass, 2);
  assert.equal(r.unknown, 5);
  assert.equal(r.fail, 0);
  assert.equal(r.value, '2/7');
});
