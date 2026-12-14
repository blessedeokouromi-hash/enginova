'use strict';
const test = require('node:test');
const assert = require('node:assert');
const D = require('../diagrams');

const solarSpecs = {
  classification: 'preliminary',
  panelName: 'Test 450 W panel', panelW: 450, panelVoc: 50, panelVmp: 41, panelIsc: 11,
  panelsPerString: 4, parallelStrings: 2, arrayWp: 3600,
  controllerName: 'MPPT 100A', mpptMinVoltage: 120, mpptMaxVoltage: 250, maxInputCurrent: 100, maxPvWatts: 6000,
  inverterName: 'Hybrid 5k', continuousW: 5000, dcVoltage: 48, chargerCurrentA: 60,
  batteryName: 'LiFePO4 48V', batteryVoltage: 48, capacityAh: 200, maxChargeA: 100, maxDischargeA: 100,
  dcProtectionA: 63, batteryBreakerA: 125, acBreakerA: 32,
};

test('solarSingleLine: returns an svg with the disclaimer and classification', () => {
  const r = D.solarSingleLine(solarSpecs);
  assert.equal(r.svg.indexOf('<svg'), 0);
  assert.ok(r.svg.includes(D.DISCLAIMER));
  assert.ok(r.svg.includes('PRELIMINARY DESIGN'));
});

test('solarSingleLine: deterministic, same input twice gives byte-identical svg', () => {
  assert.equal(D.solarSingleLine(solarSpecs).svg, D.solarSingleLine(solarSpecs).svg);
});

test('solarSingleLine: missing specs read "not specified", never an invented value', () => {
  const r = D.solarSingleLine({ classification: 'educational' });
  assert.ok(r.svg.includes('not specified'));
  assert.ok(r.svg.includes('EDUCATIONAL'));
  const v = D.validateDiagram(r);
  assert.equal(v.valid, true, JSON.stringify(v.errors));
});

test('solarSingleLine: user-supplied ratings appear verbatim', () => {
  const r = D.solarSingleLine(solarSpecs);
  assert.ok(r.svg.includes('63 A'));
  assert.ok(r.svg.includes('48 V'));
  assert.ok(r.svg.includes('Test 450 W panel'));
});

test('electricalCircuit: breaker and cable labelled only when provided', () => {
  const full = D.electricalCircuit({ classification: 'preliminary', breakerA: 20, cableSize: 2.5, loadW: 3000, supplyVoltage: 230 });
  assert.ok(full.svg.includes('20 A'));
  assert.ok(full.svg.includes('2.5 mm²'));
  const bare = D.electricalCircuit({ classification: 'educational' });
  assert.ok(bare.svg.includes('rating not specified'));
  assert.ok(bare.svg.includes('not specified'));
  assert.equal(D.validateDiagram(bare).valid, true, JSON.stringify(D.validateDiagram(bare).errors));
});

test('dbLayout: lists only the circuits the user entered', () => {
  const r = D.dbLayout({ classification: 'preliminary', dbName: 'House DB', mainSwitchA: 63, rcd: true, rcdA: 40, circuits: [{ label: 'Lighting', rating: 10 }, { label: 'Sockets', rating: 16 }] });
  assert.ok(r.svg.includes('Lighting — 10 A'));
  assert.ok(r.svg.includes('Sockets — 16 A'));
  assert.equal(r.meta.counts.circuits, 2);
  const empty = D.dbLayout({ classification: 'educational', circuits: [] });
  assert.ok(empty.svg.includes('No circuits entered'));
});

test('electronicsSchematic: resistor and LED labels come from the spec only', () => {
  const r = D.electronicsSchematic({ classification: 'preliminary', supplyVoltage: 12, resistance: 350, ledVf: 2, ledIf: 20 });
  assert.ok(r.svg.includes('R = 350 Ω'));
  assert.ok(r.svg.includes('Vf 2 V'));
  assert.equal(D.validateDiagram(r).valid, true);
});

test('validateDiagram: fails on a missing classification', () => {
  const r = D.solarSingleLine(solarSpecs);
  r.meta.classification = 'validated';
  assert.equal(D.validateDiagram(r).valid, false);
});

test('validateDiagram: fails when a number is not in the provided specs', () => {
  const r = D.solarSingleLine(solarSpecs);
  r.svg = r.svg.replace('<text', '<text>9.9 V</text><text');
  const v = D.validateDiagram(r);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some(e => e.includes('9.9')));
});

test('validateDiagram: fails when the disclaimer is stripped or NaN present', () => {
  const r = D.solarSingleLine(solarSpecs);
  r.svg = r.svg.replace(D.DISCLAIMER, '');
  assert.equal(D.validateDiagram(r).valid, false);
  const r2 = D.solarSingleLine(solarSpecs);
  r2.svg = r2.svg.replace('DC bus', 'NaN bus');
  assert.equal(D.validateDiagram(r2).valid, false);
});

test('every generator validates clean with full realistic specs', () => {
  const all = [
    D.solarSingleLine(solarSpecs),
    D.electricalCircuit({ classification: 'preliminary', breakerA: 20, cableSize: 2.5, cableLength: 18, loadW: 3000, loadName: 'Water pump', supplyVoltage: 230, supplyType: 'AC' }),
    D.dbLayout({ classification: 'preliminary', dbName: '2-bedroom flat', mainSwitchA: 63, rcd: true, rcdA: 40, circuits: [{ label: 'Lights', rating: 10 }] }),
    D.electronicsSchematic({ classification: 'preliminary', supplyVoltage: 12, resistance: 350, ledVf: 2, ledIf: 20 }),
  ];
  for (const r of all) {
    const v = D.validateDiagram(r);
    assert.equal(v.valid, true, JSON.stringify(v.errors));
  }
});

test('classification is sanitised: anything other than educational becomes preliminary', () => {
  const r = D.solarSingleLine(Object.assign({}, solarSpecs, { classification: 'professionally validated' }));
  assert.equal(r.meta.classification, 'preliminary');
  assert.ok(r.svg.includes('PRELIMINARY DESIGN'));
  assert.equal(D.validateDiagram(r).valid, true);
});
