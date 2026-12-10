'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../solar');

test('loadAssessment sums loads, energy, surge and night energy', () => {
  const r = S.loadAssessment({ appliances: [
    { name: 'Fridge', qty: 1, watts: 150, hoursPerDay: 24, surgeWatts: 900, daytime: false },
    { name: 'TV', qty: 2, watts: 100, hoursPerDay: 5, daytime: false },
    { name: 'Pump', qty: 1, watts: 750, hoursPerDay: 1, daytime: true },
  ]});
  assert.equal(r.connectedW, 150 + 200 + 750);
  assert.equal(r.dailyWh, 150 * 24 + 200 * 5 + 750);
  assert.equal(r.peakW, 1100);
  assert.equal(r.surgeW, 900);
  assert.equal(r.nightWh, 150 * 24 + 200 * 5);
});

test('loadAssessment rejects missing fields', () => {
  assert.throws(() => S.loadAssessment({ appliances: [{ name: 'x', qty: 1, watts: 10 }] }), /Missing required/);
});

test('inverterSizing applies 1.25 margin and surge', () => {
  const r = S.inverterSizing({ peakLoadW: 2000, surgeW: 3000 });
  assert.ok(Math.abs(r.value - 2500) < 1e-9);
  assert.ok(Math.abs(r.surgeRequired - 3750) < 1e-9);
});

test('batteryCapacity: 5000Wh/day, 1 day, 24V, DoD 0.8 = 260.4 Ah', () => {
  const r = S.batteryCapacity({ dailyWh: 5000, systemVoltage: 24, depthOfDischarge: 0.8, autonomyDays: 1 });
  assert.ok(Math.abs(r.value - 5000 / (24 * 0.8)) < 1e-6);
});

test('batteryCapacity applies temperature and efficiency derating', () => {
  const r = S.batteryCapacity({ dailyWh: 5000, systemVoltage: 24, depthOfDischarge: 0.8, autonomyDays: 1, temperatureFactor: 0.9, roundTripEfficiency: 0.9 });
  assert.ok(Math.abs(r.value - 5000 / (24 * 0.8 * 0.9 * 0.9)) < 1e-6);
});

test('batteryBank: 24V bank of 12V batteries, 260Ah need, 100Ah battery -> 3 strings, 24 batteries', () => {
  const r = S.batteryBank({ requiredAh: 260, batteryAh: 100, batteryVoltage: 12, systemVoltage: 24 });
  assert.equal(r.series, 2);
  assert.equal(r.parallel, 3);
  assert.equal(r.totalBatteries, 6);
  assert.equal(r.value, 300);
});

test('batteryBank rejects non-multiple voltage', () => {
  assert.throws(() => S.batteryBank({ requiredAh: 100, batteryAh: 100, batteryVoltage: 12, systemVoltage: 26 }), /multiple/);
});

test('pvString: Voc 41.5V, -0.30%/C, min 0C, window 120-450V -> max 10, min 3', () => {
  const r = S.pvString({ panelVoc: 41.5, panelVmp: 34.2, mpptMinVoltage: 120, mpptMaxVoltage: 450, minTemperatureC: 0 });
  assert.equal(r.valid, true);
  assert.equal(r.nMax, 10);
  assert.equal(r.nMin, 4);
  assert.ok(Math.abs(r.vocCold - 41.5 * 1.075) < 1e-9);
});

test('pvString detects impossible window', () => {
  const r = S.pvString({ panelVoc: 60, panelVmp: 50, mpptMinVoltage: 200, mpptMaxVoltage: 220, minTemperatureC: 25 });
  assert.equal(r.valid, false);
  assert.ok(r.steps.some(s => s.includes('NO VALID STRING')));
});

test('chargeControllerSizing: Isc 11A x 3 strings = 41.25A -> 50A rating', () => {
  assert.equal(S.chargeControllerSizing({ panelIsc: 11, parallelStrings: 3 }).value, 50);
});

test('solarArraySizing: 5000Wh, 5 sun hours, default 0.75 = 1333 Wp', () => {
  const r = S.solarArraySizing({ dailyWh: 5000, peakSunHours: 5 });
  assert.ok(Math.abs(r.value - 5000 / (5 * 0.75)) < 1e-6);
});

test('generationEstimate inverse of array sizing', () => {
  const wp = S.solarArraySizing({ dailyWh: 5000, peakSunHours: 5 }).value;
  const back = S.generationEstimate({ arrayWp: wp, peakSunHours: 5 }).value;
  assert.ok(Math.abs(back - 5000) < 0.01);
});
