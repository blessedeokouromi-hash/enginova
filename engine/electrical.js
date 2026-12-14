/* ENGINOVA Electrical Engineering calculations.
   Deterministic, validated, and self-describing: every result carries its
   formula, steps and assumptions so the UI can show the work. */
'use strict';

const validateMod = typeof require === 'function' ? require('./validate') : window.ENGINOVA.validate;
const num = validateMod.num, requireFields = validateMod.requireFields;

const COPPER_RESISTIVITY_20C = 1.724e-8;  // ohm·m
const ALUMINIUM_RESISTIVITY_20C = 2.82e-8; // ohm·m
const STANDARD_CSA = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240]; // mm²
const STANDARD_BREAKER_RATINGS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250]; // A

function result(value, unit, formula, steps, assumptions, extra) {
  return Object.assign({ value, unit, formula, steps: steps || [], assumptions: assumptions || [] }, extra || {});
}

// V = I × R. Provide exactly two of the three.
function ohmsLaw(input) {
  const V = num(input.voltage, 'voltage', { required: false });
  const I = num(input.current, 'current', { required: false });
  const R = num(input.resistance, 'resistance', { required: false });
  const known = [V, I, R].filter(x => x !== null).length;
  if (known < 2) throw new Error('Provide any two of voltage, current and resistance');
  if (known === 3) throw new Error('Provide exactly two values; the third is calculated');
  const voltage = V !== null ? V : (I !== null ? I * R : null) ?? (R !== null && I === null ? null : null);
  let out;
  if (V !== null && I !== null) out = { V, I, R: V / I };
  else if (V !== null && R !== null) out = { V, R, I: V / R };
  else out = { I, R, V: I * R };
  return result(out.V, 'V', "V = I × R", [
    'Given: ' + (V !== null ? 'V = ' + V + ' V, ' : '') + (I !== null ? 'I = ' + I + ' A, ' : '') + (R !== null ? 'R = ' + R + ' Ω' : ''),
    'Solve the missing quantity from V = I × R',
  ], ["Ohm's law holds for ohmic conductors; real devices may deviate."],
    { voltage: out.V, current: out.I, resistance: out.R });
}

// P = V × I (DC)
function powerDC(input) {
  requireFields(input, ['voltage', 'current']);
  const V = num(input.voltage, 'voltage', { positive: true });
  const I = num(input.current, 'current', { positive: true });
  return result(V * I, 'W', 'P = V × I', [
    'P = ' + V + ' × ' + I + ' = ' + (V * I) + ' W',
  ], ['DC or purely resistive AC; reactive loads need the power factor formulas.']);
}

// S (VA) and P (W), single phase: P = V × I × pf
function powerACSinglePhase(input) {
  requireFields(input, ['voltage', 'current', 'powerFactor']);
  const V = num(input.voltage, 'voltage', { positive: true });
  const I = num(input.current, 'current', { positive: true });
  const pf = num(input.powerFactor, 'power factor', { min: 0.01, max: 1 });
  const S = V * I;
  return result(S * pf, 'W', 'P = V × I × pf', [
    'Apparent power S = V × I = ' + S + ' VA',
    'Real power P = S × pf = ' + S + ' × ' + pf + ' = ' + (S * pf) + ' W',
  ], ['Single-phase system.']);
}

// Three phase (line-line voltage): P = √3 × V_LL × I × pf
function powerACThreePhase(input) {
  requireFields(input, ['voltageLineLine', 'current', 'powerFactor']);
  const V = num(input.voltageLineLine, 'line-to-line voltage', { positive: true });
  const I = num(input.current, 'current', { positive: true });
  const pf = num(input.powerFactor, 'power factor', { min: 0.01, max: 1 });
  const P = Math.sqrt(3) * V * I * pf;
  return result(P, 'W', 'P = √3 × V_LL × I × pf', [
    'P = 1.7321 × ' + V + ' × ' + I + ' × ' + pf + ' = ' + P.toFixed(2) + ' W',
  ], ['Balanced three-phase system using line-to-line voltage.']);
}

// Voltage drop. Single-phase: VD = 2 × I × L × ρ / A ; three-phase: VD = √3 × I × L × ρ / A
// L is the one-way route length in metres; A is cable cross-section in mm².
function voltageDrop(input) {
  requireFields(input, ['current', 'routeLength', 'crossSection', 'systemVoltage']);
  const I = num(input.current, 'current', { positive: true });
  const L = num(input.routeLength, 'route length', { positive: true });
  const A = num(input.crossSection, 'cross-section', { positive: true });
  const Vs = num(input.systemVoltage, 'system voltage', { positive: true });
  const material = (input.material || 'copper').toLowerCase();
  const rho = material === 'aluminium' ? ALUMINIUM_RESISTIVITY_20C : COPPER_RESISTIVITY_20C;
  const phase = input.phase === 'three' ? 'three' : 'single';
  const k = phase === 'three' ? Math.sqrt(3) : 2;
  const A_m2 = A * 1e-6;
  const drop = k * I * L * rho / A_m2;
  const pct = drop / Vs * 100;
  return result(drop, 'V', phase === 'three'
    ? 'VD = √3 × I × L × ρ / A'
    : 'VD = 2 × I × L × ρ / A', [
    'k = ' + k.toFixed(3) + ' (' + phase + '-phase), ρ(' + material + ') = ' + rho + ' Ω·m at 20 °C',
    'VD = ' + k.toFixed(3) + ' × ' + I + ' × ' + L + ' × ' + rho + ' / ' + A_m2.toExponential(3) + ' = ' + drop.toFixed(4) + ' V',
    'Percent drop = ' + drop.toFixed(4) + ' / ' + Vs + ' × 100 = ' + pct.toFixed(2) + ' %',
  ], [
    'Resistivity at 20 °C with no temperature correction applied.',
    'Typical guidance: keep branch-circuit drop under ~3–5 %; verify against the standard your project uses.',
  ], { percent: pct, phase, material });
}

// Smallest standard CSA meeting a maximum percent drop.
function cableSizeForDrop(input) {
  const maxPct = num(input.maxDropPercent, 'max drop percent', { min: 0.01, max: 50 });
  const guess = Object.assign({}, input);
  for (const csa of STANDARD_CSA) {
    const r = voltageDrop(Object.assign({}, guess, { crossSection: csa }));
    if (r.percent <= maxPct) {
      return result(csa, 'mm²', 'smallest standard CSA with drop ≤ ' + maxPct + ' %', [
        'Selected ' + csa + ' mm² (' + r.percent.toFixed(2) + ' % drop at ' + r.value.toFixed(3) + ' V)',
      ], ['Thermal ampacity sizing must be checked separately against the applicable standard.'], { percent: r.percent });
    }
  }
  throw new Error('No standard CSA up to 240 mm² meets a ' + maxPct + ' % drop for this load');
}

// Protective device: continuous load × 1.25 margin, snapped to standard ratings.
function breakerSizing(input) {
  requireFields(input, ['loadCurrent']);
  const I = num(input.loadCurrent, 'load current', { positive: true });
  const margin = num(input.margin, 'margin', { min: 1, max: 2, required: false }) || 1.25;
  const required = I * margin;
  const rating = STANDARD_BREAKER_RATINGS.find(r => r >= required);
  if (rating === undefined) throw new Error('Load exceeds the standard breaker table (250 A)');
  return result(rating, 'A', 'In ≥ 1.25 × continuous load', [
    'Required: ' + I + ' × ' + margin + ' = ' + required.toFixed(2) + ' A',
    'Next standard rating: ' + rating + ' A',
  ], [
    'Rule of thumb for continuous loads. Motor circuits, inrush and cable coordination may change the rating; check the applicable standard (IEC/NEC).',
  ], { requiredCurrent: required });
}

// Capacitor kvar needed to correct pf1 to pf2.
function powerFactorCorrection(input) {
  requireFields(input, ['realPowerKW', 'currentPowerFactor', 'targetPowerFactor']);
  const P = num(input.realPowerKW, 'real power', { positive: true });
  const pf1 = num(input.currentPowerFactor, 'current power factor', { min: 0.01, max: 1 });
  const pf2 = num(input.targetPowerFactor, 'target power factor', { min: 0.01, max: 1 });
  if (pf2 <= pf1) throw new Error('Target power factor must be higher than the current power factor');
  const q1 = P * Math.tan(Math.acos(pf1));
  const q2 = P * Math.tan(Math.acos(pf2));
  const kvar = q1 - q2;
  return result(kvar, 'kvar', 'Qc = P × (tan φ₁ − tan φ₂)', [
    'tan φ₁ = tan(acos ' + pf1 + ') = ' + Math.tan(Math.acos(pf1)).toFixed(4),
    'tan φ₂ = tan(acos ' + pf2 + ') = ' + Math.tan(Math.acos(pf2)).toFixed(4),
    'Qc = ' + P + ' × (' + Math.tan(Math.acos(pf1)).toFixed(4) + ' − ' + Math.tan(Math.acos(pf2)).toFixed(4) + ') = ' + kvar.toFixed(2) + ' kvar',
  ], ['Balanced load, fundamental frequency only; harmonics need specialist design.']);
}

// Apparent power and load current for a kVA-rated source.
function transformerSizing(input) {
  requireFields(input, ['realPowerKW', 'powerFactor']);
  const P = num(input.realPowerKW, 'real power', { positive: true });
  const pf = num(input.powerFactor, 'power factor', { min: 0.01, max: 1 });
  const kVA = P / pf;
  return result(kVA, 'kVA', 'S = P / pf', [
    'S = ' + P + ' / ' + pf + ' = ' + kVA.toFixed(2) + ' kVA',
  ], ['No loading margin applied; size above the calculated kVA per your practice (e.g. 20–25 % headroom).']);
}

const electricalAPI = {
  COPPER_RESISTIVITY_20C, ALUMINIUM_RESISTIVITY_20C, STANDARD_CSA, STANDARD_BREAKER_RATINGS,
  ohmsLaw, powerDC, powerACSinglePhase, powerACThreePhase,
  voltageDrop, cableSizeForDrop, breakerSizing, powerFactorCorrection, transformerSizing,
};
if (typeof module !== 'undefined' && module.exports) module.exports = electricalAPI;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { electrical: electricalAPI });
