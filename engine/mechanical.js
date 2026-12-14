/* ENGINOVA Mechanical Engineering calculations.
   Force, torque, pressure, work, power, motion, pipe flow, heat and gases.
   Deterministic, validated, every result carries formula, steps and assumptions. */
'use strict';

const validateMod = typeof require === 'function' ? require('./validate') : window.ENGINOVA.validate;
const num = validateMod.num, requireFields = validateMod.requireFields;

function result(value, unit, formula, steps, assumptions, extra) {
  return Object.assign({ value, unit, formula, steps: steps || [], assumptions: assumptions || [] }, extra || {});
}

function force(input) {
  requireFields(input, ['mass', 'acceleration']);
  const m = num(input.mass, 'mass', { positive: true });
  const a = num(input.acceleration, 'acceleration', {});
  return result(m * a, 'N', 'F = m × a', ['F = ' + m + ' × ' + a + ' = ' + (m * a) + ' N'], ['Newton; gravity alone gives a = g ≈ 9.81 m/s².']);
}

function torque(input) {
  requireFields(input, ['force', 'radius']);
  const F = num(input.force, 'force', {});
  const r = num(input.radius, 'radius', { positive: true });
  return result(F * r, 'N·m', 'T = F × r', ['T = ' + F + ' × ' + r + ' = ' + (F * r) + ' N·m'], ['Force perpendicular to the lever arm.']);
}

function pressure(input) {
  requireFields(input, ['force', 'area']);
  const F = num(input.force, 'force', {});
  const A = num(input.area, 'area', { positive: true });
  return result(F / A, 'Pa', 'P = F / A', ['P = ' + F + ' / ' + A + ' = ' + (F / A).toFixed(2) + ' Pa'], ['Average pressure over the area.']);
}

function work(input) {
  requireFields(input, ['force', 'distance']);
  const F = num(input.force, 'force', {});
  const d = num(input.distance, 'distance', {});
  return result(F * d, 'J', 'W = F × d', ['W = ' + F + ' × ' + d + ' = ' + (F * d) + ' J'], ['Force along the direction of motion; constant force.']);
}

function powerFromWork(input) {
  requireFields(input, ['work', 'time']);
  const W = num(input.work, 'work', {});
  const t = num(input.time, 'time', { positive: true });
  return result(W / t, 'W', 'P = W / t', ['P = ' + W + ' / ' + t + ' = ' + (W / t).toFixed(2) + ' W'], ['Average power over the interval.']);
}

function rotationalPower(input) {
  requireFields(input, ['torque', 'angularVelocity']);
  const T = num(input.torque, 'torque', {});
  const w = num(input.angularVelocity, 'angular velocity', {});
  return result(T * w, 'W', 'P = T × ω', [
    'P = ' + T + ' × ' + w + ' = ' + (T * w).toFixed(2) + ' W',
    input.rpm !== undefined && input.rpm !== '' ? 'ω from ' + input.rpm + ' rpm × 2π/60 = ' + w + ' rad/s' : null,
  ].filter(Boolean), ['ω in rad/s; from rpm, ω = rpm × 2π/60.'], input.rpm !== undefined && input.rpm !== '' ? { rpm: input.rpm } : undefined);
}

function rpmToAngularVelocity(input) {
  requireFields(input, ['rpm']);
  const n = num(input.rpm, 'rpm', { positive: true });
  const w = n * 2 * Math.PI / 60;
  return result(w, 'rad/s', 'ω = rpm × 2π / 60', ['ω = ' + n + ' × 2π / 60 = ' + w.toFixed(4) + ' rad/s'], []);
}

function finalVelocity(input) {
  requireFields(input, ['initialVelocity', 'acceleration', 'time']);
  const u = num(input.initialVelocity, 'initial velocity', {});
  const a = num(input.acceleration, 'acceleration', {});
  const t = num(input.time, 'time', { min: 0 });
  return result(u + a * t, 'm/s', 'v = u + a × t', ['v = ' + u + ' + ' + a + ' × ' + t + ' = ' + (u + a * t) + ' m/s'], ['Constant acceleration, straight-line motion.']);
}

function displacement(input) {
  requireFields(input, ['initialVelocity', 'acceleration', 'time']);
  const u = num(input.initialVelocity, 'initial velocity', {});
  const a = num(input.acceleration, 'acceleration', {});
  const t = num(input.time, 'time', { min: 0 });
  const s = u * t + 0.5 * a * t * t;
  return result(s, 'm', 's = u × t + ½ × a × t²', ['s = ' + u + ' × ' + t + ' + 0.5 × ' + a + ' × ' + t + '² = ' + s.toFixed(2) + ' m'], ['Constant acceleration from rest position; straight line.']);
}

function pipeVelocity(input) {
  requireFields(input, ['flowRate', 'diameter']);
  const Q = num(input.flowRate, 'flow rate', { positive: true });
  const d = num(input.diameter, 'diameter', { positive: true });
  const A = Math.PI * d * d / 4;
  const v = Q / A;
  return result(v, 'm/s', 'v = Q / A, A = πd²/4', [
    'A = π × ' + d + '² / 4 = ' + A.toFixed(6) + ' m²',
    'v = ' + Q + ' / ' + A.toFixed(6) + ' = ' + v.toFixed(3) + ' m/s',
  ], ['Full circular pipe; Q in m³/s, d in m.'], { area: A });
}

function reynolds(input) {
  requireFields(input, ['velocity', 'diameter', 'density', 'dynamicViscosity']);
  const v = num(input.velocity, 'velocity', {});
  const D = num(input.diameter, 'diameter', { positive: true });
  const rho = num(input.density, 'density', { positive: true });
  const mu = num(input.dynamicViscosity, 'dynamic viscosity', { positive: true });
  const Re = rho * v * D / mu;
  const regime = Re < 2300 ? 'laminar' : (Re > 4000 ? 'turbulent' : 'transitional');
  return result(Re, '', 'Re = ρ × v × D / μ', [
    'Re = ' + rho + ' × ' + v + ' × ' + D + ' / ' + mu + ' = ' + Re.toFixed(0),
    'Flow regime: ' + regime,
  ], ['Circular internal pipe thresholds: laminar < 2300, turbulent > 4000 are conventional engineering values.'], { regime });
}

function heatEnergy(input) {
  requireFields(input, ['mass', 'specificHeat', 'temperatureChange']);
  const m = num(input.mass, 'mass', { positive: true });
  const c = num(input.specificHeat, 'specific heat', { positive: true });
  const dt = num(input.temperatureChange, 'temperature change', {});
  return result(m * c * Math.abs(dt), 'J', 'Q = m × c × ΔT', ['Q = ' + m + ' × ' + c + ' × ' + dt + ' = ' + (m * c * Math.abs(dt)).toFixed(1) + ' J'], [
    'No phase change; latent heat is separate.',
    'Water: c ≈ 4186 J/(kg·K).',
  ], { heating: dt > 0 });
}

function combinedGasLaw(input) {
  const names = ['pressure1', 'volume1', 'temperature1', 'pressure2', 'volume2', 'temperature2'];
  const given = {};
  let missing = null;
  for (const n of names) {
    if (input[n] === undefined || input[n] === null || input[n] === '') { if (missing) throw new Error('Provide exactly five values; one is solved'); missing = n; }
    else given[n] = num(input[n], n, { positive: true });
  }
  if (!missing) throw new Error('Provide exactly five values; one is solved');
  const P1 = given.pressure1, V1 = given.volume1, T1 = given.temperature1, P2 = given.pressure2, V2 = given.volume2, T2 = given.temperature2;
  const k = P1 * V1 / T1;
  const out = {
    pressure2: k * T2 / V2, volume2: k * T2 / P2, temperature2: P2 * V2 / k,
    pressure1: P2 * V2 / T2 * T1 / V1, volume1: P2 * V2 / T2 * T1 / P1, temperature1: P1 * V1 / k,
  }[missing];
  const units = { pressure1: 'Pa', pressure2: 'Pa', volume1: 'm³', volume2: 'm³', temperature1: 'K', temperature2: 'K' };
  return result(out, units[missing], 'P₁V₁ / T₁ = P₂V₂ / T₂', [
    'Constant: P₁V₁/T₁ = ' + k.toFixed(4),
    'Solved ' + missing + ' = ' + out,
  ], ['Temperatures are absolute (kelvin); one value of the six is solved.'], { solved: missing });
}

function efficiency(input) {
  requireFields(input, ['outputPower', 'inputPower']);
  const out = num(input.outputPower, 'output power', { min: 0 });
  const inp = num(input.inputPower, 'input power', { positive: true });
  if (out > inp) throw new Error('Output power cannot exceed input power');
  const eta = out / inp;
  return result(eta * 100, '%', 'η = output / input × 100', ['η = ' + out + ' / ' + inp + ' = ' + (eta * 100).toFixed(1) + ' %'], ['Losses to friction, heat and leakage are the difference.']);
}

function pumpPower(input) {
  requireFields(input, ['flowRate', 'head', 'efficiency']);
  const Q = num(input.flowRate, 'flow rate', { positive: true });
  const H = num(input.head, 'head', { positive: true });
  const eta = num(input.efficiency, 'efficiency', { min: 0.01, max: 1 });
  const rho = input.fluidDensity === undefined || input.fluidDensity === '' ? 1000 : num(input.fluidDensity, 'fluid density', { positive: true });
  const g = 9.80665;
  const hyd = rho * g * Q * H;
  const shaft = hyd / eta;
  return result(shaft, 'W', 'P = ρ × g × Q × H / η', [
    'Hydraulic power: ' + hyd.toFixed(1) + ' W',
    'Shaft power at ' + (eta * 100).toFixed(0) + ' % efficiency: ' + shaft.toFixed(1) + ' W',
  ], ['g = 9.80665 m/s²; water density 1000 kg/m³ unless overridden; Q in m³/s, H in m.'], { hydraulicPower: hyd, fluidDensity: rho });
}

const mechanical = { force, torque, pressure, work, powerFromWork, rotationalPower, rpmToAngularVelocity, finalVelocity, displacement, pipeVelocity, reynolds, heatEnergy, combinedGasLaw, efficiency, pumpPower };
if (typeof module !== 'undefined' && module.exports) module.exports = mechanical;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { mechanical });
