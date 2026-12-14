/* ENGINOVA Power Systems calculations.
   Generator sizing, three-phase load balance, transformer sizing and
   earth-electrode resistance. Deterministic, validated, every result carries
   formula, steps and assumptions. Standard equipment ratings are common
   catalogue values, not a rule of any jurisdiction. */
'use strict';

const validateMod = typeof require === 'function' ? require('./validate') : window.ENGINOVA.validate;
const num = validateMod.num, requireFields = validateMod.requireFields;

function result(value, unit, formula, steps, assumptions, extra) {
  return Object.assign({ value, unit, formula, steps: steps || [], assumptions: assumptions || [] }, extra || {});
}

// Common generator catalogue sizes (kVA); real ranges vary by manufacturer.
const GENERATOR_KVA = [3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 250, 500, 750, 1000];
// Standard IEC transformer ratings (kVA).
const TRANSFORMER_KVA = [15, 25, 37.5, 50, 75, 100, 160, 200, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000];

// Generator sizing: running load plus every starting increment, margin and pf.
function generatorSizing(input) {
  if (!Array.isArray(input.loads) || input.loads.length === 0) throw new Error('At least one load is required');
  const margin = input.margin === undefined || input.margin === '' ? 1.25 : num(input.margin, 'margin', { min: 1, max: 3 });
  const pf = input.powerFactor === undefined || input.powerFactor === '' ? 0.8 : num(input.powerFactor, 'power factor', { min: 0.01, max: 1 });
  let running = 0, extra = 0, rows = [];
  for (const l of input.loads) {
    requireFields(l, ['name', 'watts']);
    const w = num(l.watts, 'watts (' + l.name + ')', { min: 0 });
    const sf = l.startingFactor === undefined || l.startingFactor === '' ? 1 : num(l.startingFactor, 'starting factor (' + l.name + ')', { min: 1 });
    running += w;
    extra += w * (sf - 1);
    rows.push({ name: l.name, watts: w, startingFactor: sf });
  }
  const worstVA = (running + extra) * margin / pf / 1000;
  const size = GENERATOR_KVA.find(k => k >= worstVA);
  if (size === undefined) throw new Error('Above the largest size in the reference table (1000 kVA)');
  return result(size, 'kVA', 'kVA >= (Σ W + Σ starting increments) × margin / pf', [
    'Running load: ' + running + ' W',
    'Starting increments (all loads assumed able to start together, worst case): ' + extra + ' W',
    'With margin ' + margin + ': ' + ((running + extra) * margin / 1000).toFixed(2) + ' kW',
    'At power factor ' + pf + ': ' + worstVA.toFixed(2) + ' kVA',
    'Next standard size: ' + size + ' kVA',
  ], [
    'Worst case assumes every load running and every motor starting at once; staged starting lowers the requirement.',
    'Diesel generators are commonly loaded to 50–80 % for efficiency and longevity.',
    'Catalogue sizes vary by manufacturer; confirm against the actual datasheet.',
  ], { runningWatts: running, startingExtraWatts: extra, requiredKVA: worstVA, loads: rows });
}

// Phase balance: totals per phase and the imbalance percentage.
function phaseBalance(input) {
  if (!Array.isArray(input.loads) || input.loads.length === 0) throw new Error('At least one load is required');
  const phases = { a: 0, b: 0, c: 0 };
  const rows = [];
  for (const l of input.loads) {
    requireFields(l, ['name', 'watts', 'phase']);
    const w = num(l.watts, 'watts (' + l.name + ')', { min: 0 });
    const p = String(l.phase).toLowerCase();
    if (!(p in phases)) throw new Error('Phase must be a, b or c; got "' + l.phase + '" for ' + l.name);
    phases[p] += w;
    rows.push({ name: l.name, watts: w, phase: p });
  }
  const vals = [phases.a, phases.b, phases.c];
  const avg = (vals[0] + vals[1] + vals[2]) / 3;
  if (avg === 0) throw new Error('All phase loads are zero');
  const spread = (Math.max(...vals) - Math.min(...vals)) / avg * 100;
  const steps = ['Phase A: ' + vals[0] + ' W', 'Phase B: ' + vals[1] + ' W', 'Phase C: ' + vals[2] + ' W',
    'Average: ' + avg.toFixed(1) + ' W', 'Imbalance: (' + Math.max(...vals) + ' − ' + Math.min(...vals) + ') / ' + avg.toFixed(1) + ' × 100 = ' + spread.toFixed(1) + ' %'];
  if (spread > 10) steps.push('Above the commonly used 10 % guide — consider moving loads between phases.');
  return result(spread, '% imbalance', '(max − min) / average × 100', steps, [
    '10 % is a widely used working guide, not a legal limit.',
    'Single-phase loads only; three-phase loads share phases equally.',
  ], { phaseA: vals[0], phaseB: vals[1], phaseC: vals[2], rows, overGuide: spread > 10 });
}

// Transformer sizing with a maximum loading factor.
function transformerSizing(input) {
  requireFields(input, ['realPowerKW', 'powerFactor']);
  const kw = num(input.realPowerKW, 'real power', { positive: true });
  const pf = num(input.powerFactor, 'power factor', { min: 0.01, max: 1 });
  const maxLoad = input.maxLoading === undefined || input.maxLoading === '' ? 0.8 : num(input.maxLoading, 'maximum loading factor', { min: 0.1, max: 1 });
  const need = kw / pf / maxLoad;
  const size = TRANSFORMER_KVA.find(k => k >= need);
  if (size === undefined) throw new Error('Above the largest standard rating in the table (2000 kVA)');
  return result(size, 'kVA', 'kVA >= kW / pf / max loading', [
    'kW / pf = ' + (kw / pf).toFixed(2) + ' kVA apparent',
    'With maximum loading ' + (maxLoad * 100) + ' %: ' + need.toFixed(2) + ' kVA',
    'Next standard rating: ' + size + ' kVA',
  ], [
    'Loading a transformer to about 80 % at peak leaves headroom and extends life.',
    'Ratings are the common IEC range; ANSI regions use 15/30/45/75/112.5/150/300/500 kVA steps.',
  ], { requiredKVA: need, maxLoading: maxLoad });
}

// Earth-electrode resistance of one driven rod (estimate).
function rodResistance(input) {
  requireFields(input, ['soilResistivity', 'rodLength', 'rodDiameter']);
  const rho = num(input.soilResistivity, 'soil resistivity', { positive: true });
  const L = num(input.rodLength, 'rod length', { positive: true });
  const d = num(input.rodDiameter, 'rod diameter', { positive: true });
  const R = rho / (2 * Math.PI * L) * (Math.log(4 * L / d) - 1);
  return result(R, 'Ω', 'R = ρ / (2πL) × (ln(4L/d) − 1)', [
    'ρ = ' + rho + ' Ω·m, L = ' + L + ' m, d = ' + d + ' m',
    'R = ' + rho + ' / (2π × ' + L + ') × (ln(' + (4 * L / d).toFixed(2) + ') − 1) = ' + R.toFixed(2) + ' Ω',
  ], [
    'Assumes homogeneous soil and a bare rod with no backfill enhancement.',
    'Soil resistivity varies hugely with moisture and temperature; a measured value is far better than a assumed one.',
    'Regulations limit the overall earthing-system resistance, not a single electrode; installations are verified by measurement.',
  ]);
}

const power = { generatorSizing, phaseBalance, transformerSizing, rodResistance, GENERATOR_KVA, TRANSFORMER_KVA };
if (typeof module !== 'undefined' && module.exports) module.exports = power;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { power });
