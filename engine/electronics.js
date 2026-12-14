/* ENGINOVA Electronics calculations.
   Resistor and capacitor networks, voltage dividers, reactance and impedance,
   LED resistors, RC time constants and the 4-band resistor colour code.
   Deterministic, validated, every result carries formula, steps and assumptions. */
'use strict';

const validateMod = typeof require === 'function' ? require('./validate') : window.ENGINOVA.validate;
const num = validateMod.num, requireFields = validateMod.requireFields;

function result(value, unit, formula, steps, assumptions, extra) {
  return Object.assign({ value, unit, formula, steps: steps || [], assumptions: assumptions || [] }, extra || {});
}

function resistors(input) {
  requireFields(input, ['values', 'mode']);
  const vals = input.values;
  if (!Array.isArray(vals) || vals.length < 2) throw new Error('Provide at least two resistor values');
  const R = vals.map(v => num(v, 'resistance', { positive: true }));
  const mode = String(input.mode).toLowerCase();
  let total, steps;
  if (mode === 'series') {
    total = R.reduce((s, r) => s + r, 0);
    steps = ['R_total = ' + R.join(' + ') + ' = ' + total + ' Ω'];
  } else if (mode === 'parallel') {
    const inv = R.reduce((s, r) => s + 1 / r, 0);
    total = 1 / inv;
    steps = ['1/R = ' + R.map(r => '1/' + r).join(' + ') + ' = ' + inv.toFixed(6), 'R_total = ' + total.toFixed(4) + ' Ω'];
  } else {
    throw new Error('mode must be series or parallel');
  }
  return result(total, 'Ω', mode === 'series' ? 'R = ΣR' : '1/R = Σ(1/R)', steps,
    ['Values treated as ideal; tolerance and power ratings come separately.'], { mode, values: R });
}

function voltageDivider(input) {
  requireFields(input, ['inputVoltage', 'r1', 'r2']);
  const Vin = num(input.inputVoltage, 'input voltage', {});
  const R1 = num(input.r1, 'R1', { positive: true });
  const R2 = num(input.r2, 'R2', { positive: true });
  const Vout = Vin * R2 / (R1 + R2);
  return result(Vout, 'V', 'Vout = Vin × R2 / (R1 + R2)', [
    'Vout = ' + Vin + ' × ' + R2 + ' / (' + R1 + ' + ' + R2 + ') = ' + Vout.toFixed(4) + ' V',
  ], [
    'Unloaded divider; the load must be much higher impedance than R2 or the output drops.',
    'R1 is the upper resistor (to Vin), R2 the lower (to ground).',
  ], { current: Vin / (R1 + R2) });
}

function capacitance(input) {
  requireFields(input, ['values', 'mode']);
  const vals = input.values;
  if (!Array.isArray(vals) || vals.length < 2) throw new Error('Provide at least two capacitor values');
  const C = vals.map(v => num(v, 'capacitance', { positive: true }));
  const mode = String(input.mode).toLowerCase();
  let total, steps;
  if (mode === 'parallel') {
    total = C.reduce((s, c) => s + c, 0);
    steps = ['C_total = ' + C.join(' + ') + ' = ' + total + ' F'];
  } else if (mode === 'series') {
    const inv = C.reduce((s, c) => s + 1 / c, 0);
    total = 1 / inv;
    steps = ['1/C = ' + C.map(c => '1/' + c).join(' + ') + ' = ' + inv, 'C_total = ' + total + ' F'];
  } else {
    throw new Error('mode must be series or parallel');
  }
  return result(total, 'F', mode === 'parallel' ? 'C = ΣC' : '1/C = Σ(1/C)', steps,
    ['Capacitors combine opposite to resistors: parallel adds, series reciprocals add.'], { mode, values: C });
}

// Reactances and series RLC impedance magnitude.
function reactance(input) {
  requireFields(input, ['frequency']);
  const f = num(input.frequency, 'frequency', { positive: true });
  const hasL = input.inductance !== undefined && input.inductance !== null && input.inductance !== '';
  const hasC = input.capacitance !== undefined && input.capacitance !== null && input.capacitance !== '';
  if (!hasL && !hasC && (input.resistance === undefined || input.resistance === null || input.resistance === '')) {
    throw new Error('Provide at least one of inductance, capacitance or resistance');
  }
  const steps = [];
  const out = {};
  let XL = null, XC = null, R = null;
  if (hasL) { const L = num(input.inductance, 'inductance', { positive: true }); XL = 2 * Math.PI * f * L; out.inductiveReactance = XL; steps.push('X_L = 2πfL = 2π × ' + f + ' × ' + L + ' = ' + XL.toFixed(2) + ' Ω'); }
  if (hasC) { const C = num(input.capacitance, 'capacitance', { positive: true }); XC = 1 / (2 * Math.PI * f * C); out.capacitiveReactance = XC; steps.push('X_C = 1 / (2πfC) = 1 / (2π × ' + f + ' × ' + C + ') = ' + XC.toFixed(2) + ' Ω'); }
  if (input.resistance !== undefined && input.resistance !== null && input.resistance !== '') { R = num(input.resistance, 'resistance', { min: 0 }); }
  let Z = null;
  if (R !== null) {
    const x = (XL !== null ? XL : 0) - (XC !== null ? XC : 0);
    Z = Math.sqrt(R * R + x * x);
    out.impedance = Z;
    steps.push('Z = √(R² + (X_L − X_C)²) = √(' + R + '² + ' + x.toFixed(2) + '²) = ' + Z.toFixed(3) + ' Ω');
  }
  const primary = Z !== null ? Z : (XL !== null ? XL : XC);
  return result(primary, 'Ω', 'X_L = 2πfL; X_C = 1/(2πfC); Z = √(R² + (X_L − X_C)²)', steps,
    ['Ideal components, sine wave at frequency f; capacitance in farads, inductance in henrys.'], out);
}

function ledResistor(input) {
  requireFields(input, ['supplyVoltage', 'ledForwardVoltage', 'ledCurrent']);
  const Vs = num(input.supplyVoltage, 'supply voltage', { positive: true });
  const Vf = num(input.ledForwardVoltage, 'LED forward voltage', { positive: true });
  const I = num(input.ledCurrent, 'LED current', { positive: true });
  if (Vf >= Vs) throw new Error('Supply voltage must be higher than the LED forward voltage');
  const R = (Vs - Vf) / I;
  const P = I * I * R;
  return result(R, 'Ω', 'R = (Vs − Vf) / I', [
    'R = (' + Vs + ' − ' + Vf + ') / ' + I + ' = ' + R.toFixed(1) + ' Ω',
    'Resistor power: I²R = ' + (I * I * R).toFixed(4) + ' W — pick a rating above it.',
    'Next standard E12 value up: ' + e12Up(R) + ' Ω',
  ], ['Single LED, constant current not required; check the LED datasheet for Vf at your current.'], { resistorPowerW: P, e12: e12Up(R) });
}

const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
function e12Up(R) {
  let decade = 1;
  while (R > 10 * decade) decade *= 10;
  while (R < decade) decade /= 10;
  for (const e of E12) { const v = e * decade; if (v >= R - 1e-9) return Math.round(v * 100) / 100; }
  return 8.2 * decade;
}

function rcTimeConstant(input) {
  requireFields(input, ['resistance', 'capacitance']);
  const R = num(input.resistance, 'resistance', { positive: true });
  const C = num(input.capacitance, 'capacitance', { positive: true });
  const tau = R * C;
  return result(tau, 's', 'τ = R × C', [
    'τ = ' + R + ' × ' + C + ' = ' + tau + ' s',
    'About 63 % charged at τ, 99 % after 5τ = ' + (5 * tau) + ' s',
  ], ['Series RC circuit; charging toward the supply voltage.'], { fiveTau: 5 * tau });
}

const COLORS = { black: 0, brown: 1, red: 2, orange: 3, yellow: 4, green: 5, blue: 6, violet: 7, grey: 8, white: 9 };
const MULTIPLIER = { black: 1, brown: 10, red: 100, orange: 1e3, yellow: 1e4, green: 1e5, blue: 1e6, violet: 1e7, grey: 1e8, white: 1e9, gold: 0.1, silver: 0.01 };
const TOLERANCE = { brown: 1, red: 2, gold: 5, silver: 10 };
function resistorColorCode(input) {
  requireFields(input, ['bands']);
  const b = input.bands;
  if (!Array.isArray(b) || b.length !== 4) throw new Error('Provide exactly four band colours');
  const name = s => String(s).trim().toLowerCase();
  if (!(name(b[0]) in COLORS) || !(name(b[1]) in COLORS)) throw new Error('First two bands must be a digit colour (' + Object.keys(COLORS).join(', ') + ')');
  if (!(name(b[2]) in MULTIPLIER)) throw new Error('Third band must be a colour from black to white or gold/silver (multiplier)');
  if (!(name(b[3]) in TOLERANCE)) throw new Error('Fourth band must be a tolerance colour (brown, red, gold, silver)');
  const sig = COLORS[name(b[0])] * 10 + COLORS[name(b[1])];
  const mult = MULTIPLIER[name(b[2])];
  const r = sig * mult;
  const tol = TOLERANCE[name(b[3])];
  return result(r, 'Ω', 'R = (digit1 × 10 + digit2) × multiplier', [
    'Significant figures: ' + COLORS[name(b[0])] + ', ' + COLORS[name(b[1])] + ' → ' + sig,
    'Multiplier: × ' + mult + ' → ' + r + ' Ω',
    'Tolerance: ±' + tol + '% → ' + (r * (1 - tol / 100)).toFixed(2) + ' Ω to ' + (r * (1 + tol / 100)).toFixed(2) + ' Ω',
  ], ['4-band code: two digits, multiplier, tolerance.'], { tolerancePercent: tol, significantFigures: sig, min: r * (1 - tol / 100), max: r * (1 + tol / 100) });
}

const electronics = { resistors, voltageDivider, capacitance, reactance, ledResistor, rcTimeConstant, resistorColorCode, E12 };
if (typeof module !== 'undefined' && module.exports) module.exports = electronics;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { electronics });
