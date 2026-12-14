/* ENGINOVA Civil & Structural calculations.
   Areas, concrete quantities, mix materials, block counts, reinforcement
   weight and cost estimates. Deterministic, validated, every result carries
   formula, steps and assumptions. These are quantity ESTIMATES for planning.
   They are never a certified structural design; real structural work follows
   the applicable code and a qualified engineer. */
'use strict';

const validateMod = typeof require === 'function' ? require('./validate') : window.ENGINOVA.validate;
const num = validateMod.num, requireFields = validateMod.requireFields;

function result(value, unit, formula, steps, assumptions, extra) {
  return Object.assign({ value, unit, formula, steps: steps || [], assumptions: assumptions || [] }, extra || {});
}

function area(input) {
  requireFields(input, ['shape']);
  const shape = String(input.shape).toLowerCase();
  if (shape === 'rectangle' || shape === 'rect') {
    requireFields(input, ['length', 'width']);
    const L = num(input.length, 'length', { positive: true });
    const W = num(input.width, 'width', { positive: true });
    return result(L * W, 'm²', 'A = length × width', ['A = ' + L + ' × ' + W + ' = ' + (L * W) + ' m²'], ['Rectangular area.'], { length: L, width: W });
  }
  if (shape === 'circle') {
    requireFields(input, ['radius']);
    const r = num(input.radius, 'radius', { positive: true });
    return result(Math.PI * r * r, 'm²', 'A = πr²', ['A = π × ' + r + '² = ' + (Math.PI * r * r).toFixed(3) + ' m²'], ['Full circle.'], { radius: r });
  }
  if (shape === 'triangle') {
    requireFields(input, ['base', 'height']);
    const b = num(input.base, 'base', { positive: true });
    const h = num(input.height, 'height', { positive: true });
    return result(b * h / 2, 'm²', 'A = ½ × base × height', ['A = 0.5 × ' + b + ' × ' + h + ' = ' + (b * h / 2) + ' m²'], ['Flat triangle.'], { base: b, height: h });
  }
  throw new Error('Unknown shape: use rectangle, circle or triangle');
}

// Volume of rectangular elements and circular columns.
function concreteVolume(input) {
  if (!Array.isArray(input.elements) || input.elements.length === 0) throw new Error('At least one element is required');
  const waste = input.wastePercent === undefined || input.wastePercent === '' ? 5 : num(input.wastePercent, 'waste allowance', { min: 0, max: 50 });
  let net = 0;
  const rows = [];
  for (const e of input.elements) {
    requireFields(e, ['name', 'type']);
    let v;
    if (e.type === 'cylinder') {
      requireFields(e, ['diameter', 'height']);
      const d = num(e.diameter, 'diameter (' + e.name + ')', { positive: true });
      const h = num(e.height, 'height (' + e.name + ')', { positive: true });
      v = Math.PI * d * d / 4 * h;
      rows.push({ name: e.name, type: 'cylinder', volume: v });
    } else if (e.type === 'rect' || e.type === 'rectangular') {
      requireFields(e, ['length', 'width', 'depth']);
      const L = num(e.length, 'length (' + e.name + ')', { positive: true });
      const W = num(e.width, 'width (' + e.name + ')', { positive: true });
      const D = num(e.depth, 'depth (' + e.name + ')', { positive: true });
      v = L * W * D;
      rows.push({ name: e.name, type: 'rect', volume: v });
    } else {
      throw new Error('Unknown element type for ' + e.name + ': use rect or cylinder');
    }
    net += v;
  }
  const gross = net * (1 + waste / 100);
  return result(gross, 'm³', 'Σ element volumes × (1 + waste %)', [
    net.toFixed(3) + ' m³ net from ' + input.elements.length + ' element(s)',
    'With ' + waste + '% waste: ' + gross.toFixed(3) + ' m³ to order',
  ], ['Net geometric volumes; deductions for openings, rebars and voids are not applied.',
      waste + '% waste allowed for spillage and over-pour.'], { netVolume: net, wastePercent: waste, rows });
}

// Materials for a concrete mix by ratio (cement : sand : aggregate).
function concreteMix(input) {
  requireFields(input, ['wetVolume', 'ratio']);
  const wet = num(input.wetVolume, 'wet volume', { positive: true });
  const parts = String(input.ratio).split(':').map(s => Number(s.trim()));
  if (parts.length !== 3 || parts.some(p => !(p > 0))) throw new Error('Ratio must be three positive numbers like 1:2:4 (cement : sand : aggregate)');
  const dry = input.dryFactor === undefined || input.dryFactor === '' ? 1.54 : num(input.dryFactor, 'dry factor', { min: 1, max: 2 });
  const density = input.cementDensity === undefined || input.cementDensity === '' ? 1440 : num(input.cementDensity, 'cement bulk density', { positive: true });
  const bagKg = input.bagKg === undefined || input.bagKg === '' ? 50 : num(input.bagKg, 'bag weight', { positive: true });
  const wc = input.waterCementRatio === undefined || input.waterCementRatio === '' ? 0.5 : num(input.waterCementRatio, 'water/cement ratio', { min: 0.2, max: 1 });
  const dryV = wet * dry;
  const sum = parts[0] + parts[1] + parts[2];
  const cementM3 = dryV * parts[0] / sum;
  const sandM3 = dryV * parts[1] / sum;
  const aggM3 = dryV * parts[2] / sum;
  const cementKg = cementM3 * density;
  const bags = Math.ceil(cementKg / bagKg);
  const waterL = wc * cementKg;
  return result(bags, 'bags of cement', 'dry = wet × factor; split dry volume by ratio parts', [
    'Dry volume: ' + wet + ' × ' + dry + ' = ' + dryV.toFixed(3) + ' m³',
    'Cement: ' + dryV.toFixed(3) + ' × ' + parts[0] + '/' + sum + ' = ' + cementM3.toFixed(3) + ' m³ = ' + cementKg.toFixed(0) + ' kg = ' + bags + ' bags (' + bagKg + ' kg)',
    'Sand: ' + dryV.toFixed(3) + ' × ' + parts[1] + '/' + sum + ' = ' + sandM3.toFixed(3) + ' m³',
    'Aggregate: ' + dryV.toFixed(3) + ' × ' + parts[2] + '/' + sum + ' = ' + aggM3.toFixed(3) + ' m³',
    'Water (w/c ' + wc + '): about ' + waterL.toFixed(0) + ' litres',
  ], [
    'Dry-volume factor ' + dry + ' is a common working value for concrete.',
    'Cement bulk density assumed ' + density + ' kg/m³; bag weight ' + bagKg + ' kg.',
    'The mix ratio alone does not set strength; structural grades come from the design and code.',
  ], { cementM3, cementKg, sandM3, aggregateM3: aggM3, waterLitres: waterL, ratio: input.ratio });
}

// Block count for walls by face area.
function blockEstimate(input) {
  let areaM2;
  if (input.wallArea !== undefined && input.wallArea !== null && input.wallArea !== '') {
    areaM2 = num(input.wallArea, 'wall area', { positive: true });
  } else {
    requireFields(input, ['wallLength', 'wallHeight']);
    const L = num(input.wallLength, 'wall length', { positive: true });
    const H = num(input.wallHeight, 'wall height', { positive: true });
    let open = input.openingsArea === undefined || input.openingsArea === '' ? 0 : num(input.openingsArea, 'openings area', { min: 0 });
    areaM2 = L * H - open;
    if (areaM2 <= 0) throw new Error('Openings exceed the wall area');
  }
  const faceL = input.blockFaceLength === undefined || input.blockFaceLength === '' ? 0.45 : num(input.blockFaceLength, 'block face length', { positive: true });
  const faceH = input.blockFaceHeight === undefined || input.blockFaceHeight === '' ? 0.225 : num(input.blockFaceHeight, 'block face height', { positive: true });
  const waste = input.wastePercent === undefined || input.wastePercent === '' ? 5 : num(input.wastePercent, 'waste allowance', { min: 0, max: 50 });
  const face = faceL * faceH;
  const count = Math.ceil(areaM2 / face * (1 + waste / 100));
  return result(count, 'blocks', 'wall area / block face area × (1 + waste %)', [
    'Face area per block: ' + faceL + ' × ' + faceH + ' = ' + face.toFixed(5) + ' m²',
    'Net wall area: ' + areaM2.toFixed(2) + ' m²',
    'With ' + waste + '% waste: ' + count + ' blocks',
  ], [
    'Default face 0.45 × 0.225 m is the common sandcrete block; set yours if different.',
    'Counts are per course face area; bonding and cut blocks add waste.',
  ], { faceArea: face, wallArea: areaM2, wastePercent: waste });
}

// Reinforcement bar weight: kg/m = d² / 162.2 (standard steel density derivation).
function steelWeight(input) {
  requireFields(input, ['diameter', 'length']);
  const d = num(input.diameter, 'bar diameter', { positive: true });
  const L = num(input.length, 'total length', { positive: true });
  const perM = d * d / 162.2;
  const kg = perM * L;
  return result(kg, 'kg', 'kg/m = d² / 162.2; total = kg/m × length', [
    'Unit weight: ' + d + '² / 162.2 = ' + perM.toFixed(4) + ' kg/m',
    'Total: ' + perM.toFixed(4) + ' × ' + L + ' m = ' + kg.toFixed(2) + ' kg',
  ], [
    'Mild/high-yield steel at 7850 kg/m³, nominal diameter, no ribs counted.',
    'Cutting and bending losses come on top; schedule bar lengths properly.',
  ], { kgPerMetre: perM });
}

// Simple cost estimate from quantities and unit rates.
function costEstimate(input) {
  if (!Array.isArray(input.items) || input.items.length === 0) throw new Error('At least one cost item is required');
  let subtotal = 0;
  const rows = [];
  for (const it of input.items) {
    requireFields(it, ['name', 'qty', 'unitCost']);
    const q = num(it.qty, 'qty (' + it.name + ')', { min: 0 });
    const c = num(it.unitCost, 'unit cost (' + it.name + ')', { min: 0 });
    subtotal += q * c;
    rows.push({ name: it.name, qty: q, unitCost: c, total: q * c });
  }
  const cont = input.contingencyPercent === undefined || input.contingencyPercent === '' ? 10 : num(input.contingencyPercent, 'contingency', { min: 0, max: 100 });
  const total = subtotal * (1 + cont / 100);
  return result(total, '', 'Σ (qty × unit cost) × (1 + contingency %)', [
    'Subtotal: ' + subtotal,
    'Contingency ' + cont + '%: +' + (total - subtotal).toFixed(2),
    'Estimated total: ' + total.toFixed(2),
  ], ['Prices are whatever you enter; ENGINOVA never invents market prices.',
      'Contingency is an allowance, not a fixed quote.'], { subtotal, contingencyPercent: cont, rows });
}

const civil = { area, concreteVolume, concreteMix, blockEstimate, steelWeight, costEstimate };
if (typeof module !== 'undefined' && module.exports) module.exports = civil;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { civil });
