/* ENGINOVA unit conversion library. Deterministic, no side effects. */
'use strict';

const FACTORS = {
  // length (base: metre)
  length: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 },
  // area (base: square metre)
  area: { 'mm2': 1e-6, 'cm2': 1e-4, 'm2': 1, 'ha': 1e4, 'km2': 1e6, 'in2': 6.4516e-4, 'ft2': 0.09290304, 'acre': 4046.8564224 },
  // volume (base: litre)
  volume: { 'ml': 0.001, 'l': 1, 'm3': 1000, 'gal_us': 3.785411784, 'gal_uk': 4.54609, 'ft3': 28.316846592 },
  // mass (base: kilogram)
  mass: { g: 0.001, kg: 1, t: 1000, lb: 0.45359237, oz: 0.028349523125, st: 6.35029318 },
  // power (base: watt)
  power: { w: 1, kw: 1000, mw: 1e6, hp_mech: 745.6998715823, hp_metric: 735.49875, btu_h: 0.2930710702 },
  // energy (base: joule)
  energy: { j: 1, wh: 3600, kwh: 3.6e6, mwh: 3.6e9, btu: 1055.05585262, cal: 4.184 },
  // electrical base units are SI already; pressure (base: pascal)
  pressure: { pa: 1, kpa: 1000, bar: 1e5, psi: 6894.757293168, atm: 101325, mmh2o: 9.80665 },
};

function convert(value, from, to) {
  if (typeof value !== 'number' || !isFinite(value)) throw new TypeError('convert: value must be a finite number');
  for (const k of [from, to]) {
    if (!FACTORS.length[k] && !FACTORS.area[k] && !FACTORS.volume[k] && !FACTORS.mass[k] && !FACTORS.power[k] && !FACTORS.energy[k] && !FACTORS.pressure[k]) {
      throw new RangeError('convert: unknown unit "' + k + '"');
    }
  }
  let base = null;
  for (const cat of Object.keys(FACTORS)) {
    if (FACTORS.cat === undefined && FACTORS[cat][from] !== undefined && FACTORS[cat][to] !== undefined) { base = cat; break; }
  }
  if (!base) throw new RangeError('convert: units "' + from + '" and "' + to + '" are not the same dimension');
  return value * FACTORS[base][from] / FACTORS[base][to];
}

function cToF(c) { return c * 9 / 5 + 32; }
function fToC(f) { return (f - 32) * 5 / 9; }

const unitsAPI = { convert, cToF, fToC, FACTORS };
if (typeof module !== 'undefined' && module.exports) module.exports = unitsAPI;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { units: unitsAPI });
