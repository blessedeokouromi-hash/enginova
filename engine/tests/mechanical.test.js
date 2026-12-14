'use strict';
const test = require('node:test');
const assert = require('node:assert');
const M = require('../mechanical');

test('force: 10 kg at 9.81 m/s2 = 98.1 N', () => {
  assert.ok(Math.abs(M.force({ mass: 10, acceleration: 9.81 }).value - 98.1) < 1e-9);
});

test('torque: 20 N at 0.5 m = 10 N.m', () => {
  assert.equal(M.torque({ force: 20, radius: 0.5 }).value, 10);
});

test('pressure: 500 N over 0.01 m2 = 50 kPa', () => {
  assert.equal(M.pressure({ force: 500, area: 0.01 }).value, 50000);
});

test('work and power: 100 N over 5 m in 10 s = 500 J and 50 W', () => {
  assert.equal(M.work({ force: 100, distance: 5 }).value, 500);
  assert.equal(M.powerFromWork({ work: 500, time: 10 }).value, 50);
});

test('rotational power: 60 rpm = 6.2832 rad/s; 10 N.m there = 62.83 W', () => {
  const w = M.rpmToAngularVelocity({ rpm: 60 }).value;
  assert.ok(Math.abs(w - 2 * Math.PI) < 1e-9);
  assert.ok(Math.abs(M.rotationalPower({ torque: 10, angularVelocity: w }).value - 62.8319) < 1e-3);
});

test('kinematics: free fall for 3 s -> 29.4 m/s and 44.1 m', () => {
  assert.ok(Math.abs(M.finalVelocity({ initialVelocity: 0, acceleration: 9.8, time: 3 }).value - 29.4) < 1e-9);
  assert.ok(Math.abs(M.displacement({ initialVelocity: 0, acceleration: 9.8, time: 3 }).value - 44.1) < 1e-9);
});

test('pipeVelocity: 0.01 m3/s in a 100 mm pipe = 1.273 m/s', () => {
  const r = M.pipeVelocity({ flowRate: 0.01, diameter: 0.1 });
  assert.ok(Math.abs(r.value - 1.2732) < 1e-3);
});

test('reynolds: water 1 m/s in 50 mm pipe is turbulent at Re 50000', () => {
  const r = M.reynolds({ velocity: 1, diameter: 0.05, density: 1000, dynamicViscosity: 0.001 });
  assert.equal(r.value, 50000);
  assert.equal(r.regime, 'turbulent');
});

test('heatEnergy: 2 kg of water up 10 K = 83.72 kJ', () => {
  const r = M.heatEnergy({ mass: 2, specificHeat: 4186, temperatureChange: 10 });
  assert.equal(r.value, 83720);
});

test('combinedGasLaw: doubling the volume at constant pressure doubles T (300 -> 600 K)', () => {
  const r = M.combinedGasLaw({ pressure1: 101325, volume1: 0.002, temperature1: 300, pressure2: 101325, volume2: 0.004 });
  assert.equal(r.value, 600);
  assert.equal(r.solved, 'temperature2');
});

test('combinedGasLaw: two missing values are rejected', () => {
  assert.throws(() => M.combinedGasLaw({ pressure1: 101325, temperature1: 300 }), /exactly five/);
});

test('efficiency: 90 W out of 100 W = 90%; over-unity is rejected', () => {
  assert.equal(M.efficiency({ outputPower: 90, inputPower: 100 }).value, 90);
  assert.throws(() => M.efficiency({ outputPower: 120, inputPower: 100 }), /cannot exceed/);
});

test('pumpPower: 0.01 m3/s at 20 m head, 70% efficiency -> 2801.9 W shaft', () => {
  const r = M.pumpPower({ flowRate: 0.01, head: 20, efficiency: 0.7 });
  assert.ok(Math.abs(r.value - 2801.9) < 0.2);
  assert.ok(Math.abs(r.hydraulicPower - 1961.33) < 0.1);
});

test('mechanical: missing required inputs throw', () => {
  assert.throws(() => M.force({ mass: 10 }), /required/);
  assert.throws(() => M.pipeVelocity({ flowRate: 0.01 }), /required/);
});
