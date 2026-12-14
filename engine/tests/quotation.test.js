'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Q = require('../quotation');

const items = [
  { description: 'panel 450 W', qty: 6, unitCost: 45000 },
  { description: 'inverter 5 kW', qty: 1, unitCost: 350000 },
];

test('buildQuote: materials only', () => {
  const r = Q.buildQuote({ items });
  assert.equal(r.subtotal, 6 * 45000 + 350000);
  assert.equal(r.value, r.subtotal);
});

test('buildQuote: labour, transport and margin stack on the cost base', () => {
  const r = Q.buildQuote({ items, labourCost: 100000, transportCost: 20000, marginPercent: 20 });
  const base = 620000 + 100000 + 20000; // 740000
  assert.equal(r.costBase, base);
  assert.equal(r.value, base * 1.2);
  assert.equal(r.marginAmount, 148000);
});

test('buildQuote: discount applies after margin, tax after discount', () => {
  const r = Q.buildQuote({ items, marginPercent: 10, discountPercent: 10, taxPercent: 5 });
  const base = 620000;
  const afterMargin = base * 1.1;            // 682000
  const afterDiscount = afterMargin * 0.9;   // 613800
  const total = afterDiscount * 1.05;        // 644490
  assert.equal(r.value, Math.round(total * 100) / 100);
  assert.equal(r.discountAmount, Math.round(afterMargin * 0.1 * 100) / 100);
});

test('buildQuote: every price comes from the caller', () => {
  const r = Q.buildQuote({ items, labourCost: 50000 });
  assert.equal(r.lines[0].description, 'panel 450 W');
  assert.equal(r.lines[0].total, 270000);
});

test('buildQuote: empty items throw; negative costs throw', () => {
  assert.throws(() => Q.buildQuote({ items: [] }), /At least one line item/);
  assert.throws(() => Q.buildQuote({ items: [{ description: 'x', qty: 1, unitCost: -5 }] }), /min 0|>= 0/);
  assert.throws(() => Q.buildQuote({ items: [{ description: 'x', qty: 1 }] }), /required/);
});

test('buildQuote: tax and discount bounded 0-100, margin 0-500', () => {
  assert.throws(() => Q.buildQuote({ items, discountPercent: 150 }), /discount percent/);
  assert.throws(() => Q.buildQuote({ items, taxPercent: 200 }), /tax percent/);
  assert.throws(() => Q.buildQuote({ items, marginPercent: -5 }), /margin percent/);
});

test('buildQuote: rounding stays at 2 decimals', () => {
  const r = Q.buildQuote({ items: [{ description: 'odd', qty: 3, unitCost: 33.335 }] });
  assert.equal(r.subtotal, 100.01);
});
