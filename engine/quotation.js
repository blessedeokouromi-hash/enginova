/* ENGINOVA Quotation mathematics.
   Line items, labour, transport and other costs, an optional cost-plus margin,
   a discount and tax. Deterministic and validated; ENGINOVA never invents
   prices — every rate comes from the user. */
'use strict';

const validateMod = typeof require === 'function' ? require('./validate') : window.ENGINOVA.validate;
const num = validateMod.num, requireFields = validateMod.requireFields;

function result(value, unit, formula, steps, assumptions, extra) {
  return Object.assign({ value, unit, formula, steps: steps || [], assumptions: assumptions || [] }, extra || {});
}

const round2 = (x) => Math.round(x * 100) / 100;

function buildQuote(input) {
  if (!Array.isArray(input.items) || input.items.length === 0) throw new Error('At least one line item is required');
  let subtotal = 0;
  const lines = [];
  for (const it of input.items) {
    requireFields(it, ['description', 'qty', 'unitCost']);
    const q = num(it.qty, 'quantity (' + it.description + ')', { min: 0 });
    const c = num(it.unitCost, 'unit cost (' + it.description + ')', { min: 0 });
    const total = round2(q * c);
    subtotal += total;
    lines.push({ description: it.description, qty: q, unitCost: c, total });
  }
  subtotal = round2(subtotal);
  const labour = input.labourCost === undefined || input.labourCost === '' ? 0 : num(input.labourCost, 'labour cost', { min: 0 });
  const transport = input.transportCost === undefined || input.transportCost === '' ? 0 : num(input.transportCost, 'transport cost', { min: 0 });
  const other = input.otherCost === undefined || input.otherCost === '' ? 0 : num(input.otherCost, 'other costs', { min: 0 });
  const margin = input.marginPercent === undefined || input.marginPercent === '' ? 0 : num(input.marginPercent, 'margin percent', { min: 0, max: 500 });
  const discount = input.discountPercent === undefined || input.discountPercent === '' ? 0 : num(input.discountPercent, 'discount percent', { min: 0, max: 100 });
  const tax = input.taxPercent === undefined || input.taxPercent === '' ? 0 : num(input.taxPercent, 'tax percent', { min: 0, max: 100 });
  const costBase = round2(subtotal + labour + transport + other);
  const marginAmount = round2(costBase * margin / 100);
  const withMargin = round2(costBase + marginAmount);
  const discountAmount = round2(withMargin * discount / 100);
  const afterDiscount = round2(withMargin - discountAmount);
  const taxAmount = round2(afterDiscount * tax / 100);
  const total = round2(afterDiscount + taxAmount);
  const steps = [
    'Materials subtotal: ' + subtotal,
    'Labour ' + labour + ' + transport ' + transport + ' + other ' + other + ' → cost base ' + costBase,
  ];
  if (margin > 0) steps.push('Margin ' + margin + '%: +' + marginAmount + ' → ' + withMargin);
  if (discount > 0) steps.push('Discount ' + discount + '%: −' + discountAmount + ' → ' + afterDiscount);
  if (tax > 0) steps.push('Tax ' + tax + '%: +' + taxAmount + ' → total ' + total);
  steps.push('Total: ' + total);
  return result(total, '', 'total = (materials + labour + transport + other) × (1 + margin%) × (1 − discount%) × (1 + tax%)', steps, [
    'Every price comes from you; ENGINOVA never invents market prices.',
    'Taxes are whatever rate you enter for your jurisdiction; verify it before invoicing.',
    'Manufacturer warranties stay separate from installer warranties on the document itself.',
  ], { subtotal, labourCost: labour, transportCost: transport, otherCost: other, costBase, marginPercent: margin, marginAmount, discountPercent: discount, discountAmount, taxPercent: tax, taxAmount, lines });
}

const quotation = { buildQuote, round2 };
if (typeof module !== 'undefined' && module.exports) module.exports = quotation;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { quotation });
