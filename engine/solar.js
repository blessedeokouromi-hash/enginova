/* ENGINOVA Solar & Renewable Energy calculations.
   Deterministic, validated, every result carries formula, steps and assumptions. */
'use strict';

const validateMod = typeof require === 'function' ? require('./validate') : window.ENGINOVA.validate;
const num = validateMod.num, requireFields = validateMod.requireFields;

// Standard charge controller ratings (A)
const STANDARD_CONTROLLER_RATINGS = [10, 15, 20, 30, 40, 50, 60, 80, 100, 125, 150, 200];

function result(value, unit, formula, steps, assumptions, extra) {
  return Object.assign({ value, unit, formula, steps: steps || [], assumptions: assumptions || [] }, extra || {});
}

/* Load assessment from an appliance list.
   Each appliance: { name, qty, watts, hoursPerDay, surgeWatts?, daytime? }
   daytime=true means it runs while the sun can offset it. */
function loadAssessment(input) {
  const list = input.appliances;
  if (!Array.isArray(list) || list.length === 0) throw new Error('At least one appliance is required');
  let connectedW = 0, dailyWh = 0, peakW = 0, surgeW = 0, nightWh = 0;
  const rows = [];
  for (const a of list) {
    requireFields(a, ['name', 'qty', 'watts', 'hoursPerDay']);
    const qty = num(a.qty, 'quantity for ' + a.name, { min: 1 });
    const w = num(a.watts, 'wattage for ' + a.name, { positive: true });
    const h = num(a.hoursPerDay, 'hours/day for ' + a.name, { min: 0, max: 24 });
    const surge = a.surgeWatts ? num(a.surgeWatts, 'surge for ' + a.name, { positive: true }) : null;
    const loadW = qty * w;
    const wh = loadW * h;
    connectedW += loadW;
    dailyWh += wh;
    // peak: worst-case assumption is all appliances on together
    peakW += loadW;
    if (surge) surgeW = Math.max(surgeW, qty * surge);
    if (!a.daytime) nightWh += wh;
    rows.push({ name: a.name, qty, watts: w, loadW, hoursPerDay: h, dailyWh: wh, daytime: !!a.daytime });
  }
  return result(dailyWh, 'Wh', 'Σ (qty × W × hours)', [
    'Connected load: ' + connectedW + ' W (all appliances together)',
    'Daily energy: ' + (dailyWh / 1000).toFixed(2) + ' kWh/day',
    'Peak demand: ' + peakW + ' W',
    'Highest starting surge: ' + (surgeW || 0) + ' W',
    'Night energy (not offset by solar): ' + (nightWh / 1000).toFixed(2) + ' kWh/day',
  ], [
    'Assumes all appliances run simultaneously at rated power for peak demand (worst case).',
    'Duty factors and diversity are not applied; enter realistic hours/day instead.',
  ], { connectedW, dailyWh, peakW, surgeW, nightWh, rows });
}

// Inverter continuous rating ≥ peak × margin; must also cover the largest surge.
function inverterSizing(input) {
  requireFields(input, ['peakLoadW']);
  const peak = num(input.peakLoadW, 'peak load', { positive: true });
  const margin = num(input.margin, 'margin', { min: 1, max: 3, required: false }) || 1.25;
  const surge = input.surgeW ? num(input.surgeW, 'surge', { positive: true }) : null;
  const continuous = peak * margin;
  const notes = ['Required continuous ≥ ' + peak + ' × ' + margin + ' = ' + continuous.toFixed(0) + ' W'];
  let surgeReq = null;
  if (surge) { surgeReq = surge * margin; notes.push('Surge handling ≥ ' + surge + ' × ' + margin + ' = ' + surgeReq.toFixed(0) + ' W'); }
  return result(continuous, 'W', 'Inverter ≥ peak × margin', notes, [
    'Common design margin is 1.25× peak load. Confirm against the inverter datasheet surge curve.',
  ], { continuousRequired: continuous, surgeRequired: surgeReq });
}

// Battery capacity: Ah = Wh × autonomyDays / (V_system × DoD × temperature factor × round-trip efficiency)
function batteryCapacity(input) {
  requireFields(input, ['dailyWh', 'systemVoltage', 'depthOfDischarge', 'autonomyDays']);
  const wh = num(input.dailyWh, 'daily energy', { positive: true });
  const V = num(input.systemVoltage, 'system voltage', { positive: true });
  const dod = num(input.depthOfDischarge, 'depth of discharge', { min: 0.05, max: 1 });
  const days = num(input.autonomyDays, 'autonomy days', { positive: true });
  const tempF = num(input.temperatureFactor, 'temperature factor', { min: 0.3, max: 1.2, required: false }) || 1;
  const rtEff = num(input.roundTripEfficiency, 'round-trip efficiency', { min: 0.5, max: 1, required: false }) || 1;
  const ah = (wh * days) / (V * dod * tempF * rtEff);
  return result(ah, 'Ah', 'Ah = (Wh × days) / (V × DoD × T × η)', [
    'Ah = (' + wh + ' × ' + days + ') / (' + V + ' × ' + dod + ' × ' + tempF + ' × ' + rtEff + ') = ' + ah.toFixed(1) + ' Ah',
  ], [
    'DoD applied: ' + (dod * 100) + '%. Lead-acid is commonly limited to ~50% DoD, lithium to 80–90%: check the battery datasheet.',
    'Temperature factor ' + tempF + ' (1.0 = 25 °C; lead-acid loses capacity in cold).',
    'Round-trip losses default to 1.0 here because array sizing already applies a system efficiency; set roundTripEfficiency explicitly if you size the array separately.',
  ], { roundTripEfficiency: rtEff, temperatureFactor: tempF });
}

// Battery bank configuration check
function batteryBank(input) {
  requireFields(input, ['requiredAh', 'batteryAh', 'batteryVoltage', 'systemVoltage']);
  const need = num(input.requiredAh, 'required Ah', { positive: true });
  const ah = num(input.batteryAh, 'battery Ah', { positive: true });
  const bv = num(input.batteryVoltage, 'battery voltage', { positive: true });
  const sv = num(input.systemVoltage, 'system voltage', { positive: true });
  if (sv % bv !== 0) throw new Error('System voltage ' + sv + ' V is not a multiple of the battery voltage ' + bv + ' V');
  const series = sv / bv;
  const parallel = Math.ceil(need / ah);
  const installedAh = parallel * ah;
  return result(installedAh, 'Ah', 'strings in parallel × battery Ah', [
    'Series per string: ' + sv + ' V / ' + bv + ' V = ' + series + ' batteries',
    'Parallel strings: ceil(' + need + ' / ' + ah + ') = ' + parallel,
    'Installed capacity: ' + parallel + ' × ' + ah + ' = ' + installedAh + ' Ah at ' + sv + ' V',
    'Total batteries: ' + (series * parallel),
  ], ['Same model and age in every string; never mix battery types.'], { series, parallel, totalBatteries: series * parallel });
}

// PV string sizing against MPPT window with cold-temperature Voc correction.
function pvString(input) {
  requireFields(input, ['panelVoc', 'panelVmp', 'mpptMinVoltage', 'mpptMaxVoltage', 'minTemperatureC']);
  const voc = num(input.panelVoc, 'panel Voc', { positive: true });
  const vmp = num(input.panelVmp, 'panel Vmp', { positive: true });
  const vMin = num(input.mpptMinVoltage, 'MPPT minimum', { positive: true });
  const vMax = num(input.mpptMaxVoltage, 'MPPT maximum', { positive: true });
  const tMin = num(input.minTemperatureC, 'minimum temperature', { max: 25 });
  const coefPct = num(input.vocTempCoefficientPercent, 'Voc temperature coefficient', { max: 0, required: false });
  const coef = coefPct === null ? -0.3 : coefPct; // %/°C, typical value if not provided
  const deltaT = 25 - tMin;
  const vocCold = voc * (1 - (coef / 100) * deltaT); // coefficient is negative per °C above 25 °C, so colder means higher Voc
  const nMax = Math.floor(vMax / vocCold);
  const nMin = Math.ceil(vMin / vmp);
  const valid = nMax >= nMin && nMax >= 1;
  const steps = [
    'Voc at ' + tMin + ' °C = ' + voc + ' × (1 + ' + coef + '%/°C × ' + deltaT + ' °C) = ' + vocCold.toFixed(2) + ' V',
    'Maximum panels in series = floor(' + vMax + ' / ' + vocCold.toFixed(2) + ') = ' + nMax,
    'Minimum panels in series = ceil(' + vMin + ' / ' + vmp + ') = ' + nMin,
  ];
  if (!valid) {
    steps.push('NO VALID STRING: MPPT window does not fit this panel (nMax < nMin). Choose a different panel, inverter or system voltage.');
  }
  return result(valid ? { min: nMin, max: nMax } : null, 'panels in series', 'nMax = floor(V_MPPT,max / Voc cold); nMin = ceil(V_MPPT,min / Vmp)', steps, [
    'Temperature coefficient ' + coef + '%/°C assumed from typical monocrystalline panels unless provided.',
    'Use Voc, Vmp and MPPT limits from the actual datasheets.',
  ], { nMin, nMax, vocCold, valid });
}

// Charge controller current: total Isc × 1.25 safety
function chargeControllerSizing(input) {
  requireFields(input, ['panelIsc', 'parallelStrings']);
  const isc = num(input.panelIsc, 'panel Isc', { positive: true });
  const strings = num(input.parallelStrings, 'parallel strings', { min: 1 });
  const current = isc * strings * 1.25;
  const rating = STANDARD_CONTROLLER_RATINGS.find(r => r >= current);
  if (rating === undefined) throw new Error('Required controller current ' + current.toFixed(1) + ' A exceeds the standard table (200 A)');
  return result(rating, 'A', 'I_controller ≥ 1.25 × Isc × strings', [
    'I = 1.25 × ' + isc + ' × ' + strings + ' = ' + current.toFixed(1) + ' A',
    'Next standard rating: ' + rating + ' A',
  ], [
    'Check the controller maximum PV input voltage against the string Voc at the coldest temperature (see PV string sizing).',
  ], { requiredCurrent: current });
}

// Array sizing: Wp = dailyWh / (sun hours × system efficiency)
function solarArraySizing(input) {
  requireFields(input, ['dailyWh', 'peakSunHours']);
  const wh = num(input.dailyWh, 'daily energy', { positive: true });
  const sun = num(input.peakSunHours, 'peak sun hours', { min: 0.5, max: 12 });
  const eff = num(input.systemEfficiency, 'system efficiency', { min: 0.2, max: 0.95, required: false }) || 0.75;
  const wp = wh / (sun * eff);
  return result(wp, 'Wp', 'Wp = Wh / (sun hours × η)', [
    'Wp = ' + wh + ' / (' + sun + ' × ' + eff + ') = ' + wp.toFixed(0) + ' Wp',
  ], [
    'System efficiency ' + (eff * 100) + '% covers panel, controller, battery and cabling losses combined (typical 0.70–0.80).',
    'Peak sun hours must come from local irradiance data for the project location, not from memory.',
  ], { systemEfficiency: eff });
}

// Expected generation
function generationEstimate(input) {
  requireFields(input, ['arrayWp', 'peakSunHours']);
  const wp = num(input.arrayWp, 'array size', { positive: true });
  const sun = num(input.peakSunHours, 'peak sun hours', { min: 0.5, max: 12 });
  const eff = num(input.systemEfficiency, 'system efficiency', { min: 0.2, max: 0.95, required: false }) || 0.75;
  const wh = wp * sun * eff;
  return result(wh, 'Wh', 'Wh = Wp × sun × η', [
    'Wh = ' + wp + ' × ' + sun + ' × ' + eff + ' = ' + wh.toFixed(0) + ' Wh/day (' + (wh / 1000).toFixed(2) + ' kWh/day)',
  ], ['Annual and seasonal variation is not modelled here; size conservatively for the lowest-yield month.']);
}

const solarAPI = {
  STANDARD_CONTROLLER_RATINGS,
  loadAssessment, inverterSizing, batteryCapacity, batteryBank,
  pvString, chargeControllerSizing, solarArraySizing, generationEstimate,
};
if (typeof module !== 'undefined' && module.exports) module.exports = solarAPI;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { solar: solarAPI });
