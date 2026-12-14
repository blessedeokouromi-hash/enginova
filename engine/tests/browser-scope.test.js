'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const glob = ['units', 'validate', 'electrical', 'solar', 'civil', 'electronics', 'mechanical', 'power', 'housewiring', 'diagrams', 'compatibility', 'quotation', 'roles'];

test('engine files never redeclare the same top-level binding (browser classic scripts share one scope)', () => {
  const top = {};
  for (const f of glob) {
    const src = fs.readFileSync('engine/' + f + '.js', 'utf8');
    for (const m of src.matchAll(/^(const|let)\s+([A-Za-z_$][\w$]*)/gm)) {
      const name = m[2];
      assert.ok(!top[name], 'engine/' + f + ".js redeclares top-level '" + name + "' already owned by " + top[name] + '; classic scripts share one scope, so the second file dies with a SyntaxError');
      top[name] = 'engine/' + f + '.js';
    }
  }
});

test('the shared validate helpers are var, so every calculator page can load two engine modules', () => {
  for (const f of ['electrical', 'solar', 'civil', 'electronics', 'mechanical', 'power', 'housewiring', 'compatibility', 'quotation']) {
    const src = fs.readFileSync('engine/' + f + '.js', 'utf8');
    assert.match(src, /^var validateMod = /m, f + '.js validateMod must be var');
    assert.match(src, /^var num = validateMod\.num/m, f + '.js num must be var');
    assert.ok(!/^const validateMod/m.test(src) && !/^const num = /m.test(src), f + '.js must not re-add const collisions');
  }
  assert.match(fs.readFileSync('engine/housewiring.js', 'utf8'), /^var breakerSizing = electricalMod\.breakerSizing/m);
});
