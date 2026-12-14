'use strict';
const test = require('node:test');
const assert = require('node:assert');
const H = require('../housewiring');

test('roomLoads: two rooms with defaults (10 W/point, 180 VA/outlet)', () => {
  const r = H.roomLoads({ rooms: [
    { name: 'bedroom', lightPoints: 2, socketOutlets: 4 },
    { name: 'kitchen', lightPoints: 3, socketOutlets: 6, specialLoads: [{ name: 'heater', watts: 1500 }] },
  ]});
  assert.equal(r.value, 50 + 1800 + 1500);
  assert.equal(r.rows.length, 2);
  assert.equal(r.rows[1].specialVA, 1500);
});

test('roomLoads: custom point watts change the answer', () => {
  const r = H.roomLoads({ rooms: [{ name: 'hall', lightPoints: 10, socketOutlets: 0 }], lightingPointWatts: 25 });
  assert.equal(r.value, 250);
});

test('circuitSchedule: 30 light points and 40 outlets with defaults (12, 8)', () => {
  const r = H.circuitSchedule({ rooms: [{ name: 'flat', lightPoints: 30, socketOutlets: 40 }] });
  assert.equal(r.value, 3 + 5);
  assert.equal(r.lightingCircuits, 3);
  assert.equal(r.socketCircuits, 5);
});

test('circuitSchedule: a big special load gets its own dedicated circuit', () => {
  const r = H.circuitSchedule({ rooms: [{ name: 'kitchen', lightPoints: 1, socketOutlets: 2, specialLoads: [{ name: 'cooker', watts: 6000 }] }], dedicatedThresholdW: 3000 });
  assert.equal(r.value, 1 + 1 + 1);
  assert.equal(r.dedicatedCircuits[0].name, 'cooker');
});

test('mainBreaker: 4600 VA at 230 V single phase gives 25 A', () => {
  const r = H.mainBreaker({ totalVA: 4600 });
  assert.equal(r.designCurrentA, 20);
  assert.equal(r.value, 25);
  assert.equal(r.requiredCurrent, 25);
});

test('mainBreaker: three-phase 13.8 kVA at 400 V gives 25 A', () => {
  const r = H.mainBreaker({ totalVA: 13800, system: 'three', systemVoltage: 400 });
  assert.ok(Math.abs(r.designCurrentA - 19.92) < 0.02);
  assert.equal(r.value, 25);
});

test('mainBreaker: diversity lowers the design current', () => {
  const r = H.mainBreaker({ totalVA: 9200, diversity: 0.5 });
  assert.equal(r.designCurrentA, 20);
  assert.equal(r.value, 25);
});

test('mainBreaker with no inputs throws', () => {
  assert.throws(() => H.mainBreaker({}), /required|Missing/);
});

test('cableEstimate: 10 lighting circuits, 20 m route, 3 cores, 20% waste = 720 m', () => {
  const r = H.cableEstimate({ lightingCircuits: 10, avgRouteLength: 20 });
  assert.equal(r.value, 720);
  assert.equal(r.groups[0].size, '1.5 mm2 lighting');
});

test('cableEstimate: two groups add up', () => {
  const r = H.cableEstimate({ lightingCircuits: 5, socketCircuits: 5, avgRouteLength: 10, wastePercent: 0 });
  assert.equal(r.value, 5*10*3 + 5*10*3);
});

test('dbSizing: 10 circuits + 2 spares = 12-way board', () => {
  assert.equal(H.dbSizing({ circuits: 10 }).value, 12);
  assert.equal(H.dbSizing({ circuits: 10, spares: 4 }).value, 18);
});

test('dbSizing: beyond 48 ways throws; empty input throws', () => {
  assert.throws(() => H.dbSizing({ circuits: 50 }), /48/);
  assert.throws(() => H.dbSizing({}), /required/);
});
