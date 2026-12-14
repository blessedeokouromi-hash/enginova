/* ENGINOVA House Wiring calculations.
   Room loads, circuit grouping, distribution-board sizing and cable estimates.
   Deterministic, validated, every result carries formula, steps and assumptions.
   The grouping defaults are common practice and are stated openly; national
   wiring standards (IEC 60364, BS 7671, NEC) differ and always take precedence. */
'use strict';

const validateMod = typeof require === 'function' ? require('./validate') : window.ENGINOVA.validate;
const electricalMod = typeof require === 'function' ? require('./electrical') : window.ENGINOVA.electrical;
const num = validateMod.num, requireFields = validateMod.requireFields;
const breakerSizing = electricalMod.breakerSizing;

function result(value, unit, formula, steps, assumptions, extra) {
  return Object.assign({ value, unit, formula, steps: steps || [], assumptions: assumptions || [] }, extra || {});
}

function cleanRooms(input) {
  if (!Array.isArray(input.rooms) || input.rooms.length === 0) throw new Error('At least one room is required');
  const pointW = input.lightingPointWatts === undefined || input.lightingPointWatts === '' ? 10 : num(input.lightingPointWatts, 'lighting point watts', { min: 0 });
  const outletVA = input.socketOutletsVA === undefined || input.socketOutletsVA === '' ? 180 : num(input.socketOutletsVA, 'VA per socket outlet', { positive: true });
  const rows = [];
  let lightPoints = 0, outlets = 0, lightingVA = 0, socketVA = 0, specialVA = 0;
  for (const r of input.rooms) {
    requireFields(r, ['name', 'lightPoints', 'socketOutlets']);
    const lp = num(r.lightPoints, 'light points (' + r.name + ')', { min: 0 });
    const so = num(r.socketOutlets, 'socket outlets (' + r.name + ')', { min: 0 });
    let special = 0, specials = [];
    if (Array.isArray(r.specialLoads)) {
      for (const s of r.specialLoads) {
        requireFields(s, ['name', 'watts']);
        const w = num(s.watts, 'watts (' + s.name + ')', { min: 0 });
        special += w; specials.push({ name: s.name, watts: w });
      }
    }
    const lva = lp * pointW, sva = so * outletVA, roomTotal = lva + sva + special;
    lightPoints += lp; outlets += so; lightingVA += lva; socketVA += sva; specialVA += special;
    rows.push({ name: r.name, lightPoints: lp, socketOutlets: so, lightingVA: lva, socketVA: sva, specialVA: special, roomTotalVA: roomTotal, specialLoads: specials });
  }
  return { pointW, outletVA, rows, lightPoints, outlets, lightingVA, socketVA, specialVA, totalVA: lightingVA + socketVA + specialVA };
}

// Connected load, room by room.
function roomLoads(input) {
  const c = cleanRooms(input);
  return result(c.totalVA, 'VA', 'Σ (light points × W/point + outlets × VA/outlet + special loads)', [
    'Lighting: ' + c.lightPoints + ' points × ' + c.pointW + ' W = ' + c.lightingVA + ' VA',
    'Sockets: ' + c.outlets + ' outlets × ' + c.outletVA + ' VA = ' + c.socketVA + ' VA',
    'Special loads: ' + c.specialVA + ' VA',
    'Total connected load: ' + c.totalVA + ' VA (' + (c.totalVA / 1000).toFixed(2) + ' kVA)',
  ], [
    'Lighting assumed at ' + c.pointW + ' W per point (typical for LED lighting; set it to your lamps).',
    'Sockets assumed at ' + c.outletVA + ' VA each, a common design allowance; no simultaneous-use diversity applied yet.',
  ], { rows: c.rows, lightingVA: c.lightingVA, socketVA: c.socketVA, specialVA: c.specialVA, lightPoints: c.lightPoints, outlets: c.outlets });
}

// Group loads into circuits by conventional point counts.
function circuitSchedule(input) {
  const c = cleanRooms(input);
  const maxL = input.maxPointsPerLightingCircuit === undefined || input.maxPointsPerLightingCircuit === '' ? 12 : num(input.maxPointsPerLightingCircuit, 'max points per lighting circuit', { positive: true });
  const maxS = input.maxOutletsPerSocketCircuit === undefined || input.maxOutletsPerSocketCircuit === '' ? 8 : num(input.maxOutletsPerSocketCircuit, 'max outlets per socket circuit', { positive: true });
  const thr = input.dedicatedThresholdW === undefined || input.dedicatedThresholdW === '' ? 1000 : num(input.dedicatedThresholdW, 'dedicated-circuit threshold', { positive: true });
  const dedicated = [];
  for (const r of c.rows) for (const s of r.specialLoads) if (s.watts >= thr) dedicated.push({ room: r.name, name: s.name, watts: s.watts });
  const lightingCircuits = Math.ceil(c.lightPoints / maxL);
  const socketCircuits = Math.ceil(c.outlets / maxS);
  const total = lightingCircuits + socketCircuits + dedicated.length;
  if (total < 1) throw new Error('No loads to schedule');
  return result(total, 'circuits', 'ceil(points / max per circuit), plus one circuit per load ≥ threshold', [
    'Lighting: ' + c.lightPoints + ' points ÷ ' + maxL + ' per circuit = ' + lightingCircuits + ' circuits',
    'Sockets: ' + c.outlets + ' outlets ÷ ' + maxS + ' per circuit = ' + socketCircuits + ' circuits',
    'Dedicated circuits: ' + dedicated.length + (dedicated.length ? ' (' + dedicated.map(d => d.name + ' ' + d.watts + ' W').join(', ') + ')' : ''),
    'Total: ' + total + ' circuits',
  ], [
    'Grouping limits (' + maxL + ' lighting points, ' + maxS + ' outlets) are common practice, not a rule of your jurisdiction.',
    'Loads below the ' + thr + ' W threshold are assumed to sit on the socket circuits.',
  ], { lightingCircuits, socketCircuits, dedicatedCircuits: dedicated, totalCircuits: total, rooms: c.rows });
}

// Main incoming breaker from the connected load and a diversity factor.
function mainBreaker(input) {
  let totalVA;
  if (input.rooms !== undefined && input.rooms !== null && input.rooms !== '') {
    totalVA = cleanRooms(input).totalVA;
  } else {
    requireFields(input, ['totalVA']);
    totalVA = num(input.totalVA, 'total VA', { positive: true });
  }
  const div = input.diversity === undefined || input.diversity === '' ? 1 : num(input.diversity, 'diversity factor', { min: 0.01, max: 1 });
  const v = input.systemVoltage === undefined || input.systemVoltage === '' ? 230 : num(input.systemVoltage, 'system voltage', { positive: true });
  let I, formula, steps;
  if (input.system === 'three') {
    formula = 'I = (VA × diversity) / (√3 × V_LL)';
    I = (totalVA * div) / (Math.sqrt(3) * v);
    steps = ['Design load: ' + (totalVA * div / 1000).toFixed(2) + ' kVA', 'I = ' + (totalVA * div) + ' / (1.732 × ' + v + ') = ' + I.toFixed(2) + ' A'];
  } else {
    formula = 'I = (VA × diversity) / V';
    I = (totalVA * div) / v;
    steps = ['Design load: ' + (totalVA * div / 1000).toFixed(2) + ' kVA', 'I = ' + (totalVA * div) + ' / ' + v + ' = ' + I.toFixed(2) + ' A'];
  }
  const brk = breakerSizing({ loadCurrent: I });
  steps.push('Main breaker: ' + brk.value + ' A (next standard rating above ' + brk.requiredCurrent.toFixed(2) + ' A)');
  return result(brk.value, 'A', formula, steps,
    ['Diversity ' + div + ' assumes not everything runs at once; set 1 for worst case.',
     'The actual main-disconnect rating must follow your national wiring standard.'],
    Object.assign({ designCurrentA: I, designVA: totalVA * div, diversity: div, requiredCurrent: brk.requiredCurrent }));
}

// Cable length estimate, split by circuit group.
function cableEstimate(input) {
  requireFields(input, ['avgRouteLength']);
  const L = num(input.avgRouteLength, 'average route length', { positive: true });
  const cores = input.coresPerCircuit === undefined || input.coresPerCircuit === '' ? 3 : num(input.coresPerCircuit, 'cores per circuit', { positive: true });
  const waste = input.wastePercent === undefined || input.wastePercent === '' ? 20 : num(input.wastePercent, 'waste allowance', { min: 0, max: 100 });
  const groups = [];
  for (const [key, def] of [['lightingCircuits', '1.5 mm2 lighting'], ['socketCircuits', '2.5 mm2 sockets'], ['otherCircuits', 'other circuits']]) {
    const n = input[key] === undefined || input[key] === '' ? 0 : num(input[key], key, { min: 0 });
    if (n > 0) {
      const m = n * L * cores * (1 + waste / 100);
      groups.push({ circuits: n, size: def, metres: Math.ceil(m) });
    }
  }
  if (!groups.length) throw new Error('Enter at least one group of circuits (lighting, socket or other)');
  const total = groups.reduce((s, g) => s + g.metres, 0);
  const steps = groups.map(g => g.circuits + ' circuits ' + g.size + ': ' + g.circuits + ' x ' + L + ' m x ' + cores + ' cores x ' + (1 + waste / 100).toFixed(2) + ' = ' + g.metres + ' m');
  steps.push('Total: about ' + total + ' m');
  return result(total, 'm of cable', 'sum of (circuits x route x cores x (1 + waste %))', steps, [
    cores + ' cores per circuit assumed (line, neutral, protective conductor).',
    waste + '% extra allowed for slack, drops and terminations.',
    'Actual runs depend on the building; check against the real routes.',
  ], { groups, wastePercent: waste, coresPerCircuit: cores });
}

// Distribution board ways.
const DB_WAYS = [4, 6, 8, 10, 12, 18, 24, 36, 48];
function dbSizing(input) {
  requireFields(input, ['circuits']);
  const n = num(input.circuits, 'circuits', { positive: true });
  const spares = input.spares === undefined || input.spares === '' ? 2 : num(input.spares, 'spare ways', { min: 0 });
  const need = n + spares;
  const ways = DB_WAYS.find(w => w >= need);
  if (ways === undefined) throw new Error('Above the largest standard board (48 ways); split across boards');
  return result(ways, 'ways', 'smallest standard board ≥ circuits + spares', [
    'Required: ' + n + ' circuits + ' + spares + ' spare = ' + need + ' ways',
    'Board size: ' + ways + '-way',
  ], ['Standard board sizes vary by region and manufacturer.'], { requiredWays: need, spares });
}

const houseWiring = { roomLoads, circuitSchedule, mainBreaker, cableEstimate, dbSizing, DB_WAYS };
if (typeof module !== 'undefined' && module.exports) module.exports = houseWiring;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { houseWiring });
