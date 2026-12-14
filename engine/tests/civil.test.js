'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('../civil');

test('area: rectangle, circle and triangle', () => {
  assert.equal(C.area({ shape: 'rectangle', length: 4, width: 5 }).value, 20);
  assert.ok(Math.abs(C.area({ shape: 'circle', radius: 2 }).value - 4 * Math.PI) < 1e-9);
  assert.equal(C.area({ shape: 'triangle', base: 6, height: 4 }).value, 12);
});

test('area: unknown shape throws', () => {
  assert.throws(() => C.area({ shape: 'hexagon', length: 1, width: 1 }), /Unknown shape/);
});

test('concreteVolume: 5 x 4 x 0.15 slab with 5% waste = 3.15 m3', () => {
  const r = C.concreteVolume({ elements: [{ name: 'slab', type: 'rect', length: 5, width: 4, depth: 0.15 }] });
  assert.ok(Math.abs(r.value - 3.15) < 1e-9);
});

test('concreteVolume: two elements and a cylinder add up', () => {
  const r = C.concreteVolume({ elements: [
    { name: 'pad', type: 'rect', length: 2, width: 2, depth: 0.25 },
    { name: 'column', type: 'cylinder', diameter: 0.3, height: 3 },
  ], wastePercent: 0 });
  assert.ok(Math.abs(r.value - (1 + Math.PI * 0.09 / 4 * 3)) < 1e-9);
});

test('concreteMix: 1 m3 of 1:2:4 -> 7 bags, 0.44 m3 sand, 0.88 m3 aggregate', () => {
  const r = C.concreteMix({ wetVolume: 1, ratio: '1:2:4' });
  assert.equal(r.value, 7);
  assert.ok(Math.abs(r.cementKg - 1440 * 1.54 * 1 / 7) < 0.5);
  assert.ok(Math.abs(r.sandM3 - 1.54 * 2 / 7) < 1e-9);
  assert.ok(Math.abs(r.aggregateM3 - 1.54 * 4 / 7) < 1e-9);
});

test('concreteMix: a bad ratio is rejected', () => {
  assert.throws(() => C.concreteMix({ wetVolume: 1, ratio: '1:2' }), /three positive numbers/);
  assert.throws(() => C.concreteMix({ wetVolume: 1, ratio: '1:2:x' }), /three positive numbers/);
});

test('blockEstimate: 20 m2 wall with the 450 x 225 block and 5% waste = 208 blocks', () => {
  const r = C.blockEstimate({ wallArea: 20 });
  assert.equal(r.value, 208);
});

test('blockEstimate: openings are subtracted', () => {
  const r = C.blockEstimate({ wallLength: 10, wallHeight: 3, openingsArea: 6, wastePercent: 0 });
  assert.equal(r.value, Math.ceil(24 / 0.10125));
});

test('steelWeight: 12 mm bar, 10 m = 8.88 kg (8.878)', () => {
  const r = C.steelWeight({ diameter: 12, length: 10 });
  assert.ok(Math.abs(r.value - 8.878) < 0.01);
  assert.ok(Math.abs(r.kgPerMetre - 144 / 162.2) < 1e-9);
});

test('costEstimate: items plus 10% contingency', () => {
  const r = C.costEstimate({ items: [
    { name: 'cement', qty: 7, unitCost: 5000 },
    { name: 'sand', qty: 1, unitCost: 15000 },
  ]});
  assert.equal(r.subtotal, 50000);
  assert.ok(Math.abs(r.value - 55000) < 1e-6);
});

test('civil: missing inputs throw', () => {
  assert.throws(() => C.steelWeight({ diameter: 12 }), /required/);
  assert.throws(() => C.concreteVolume({ elements: [] }), /At least one/);
});
