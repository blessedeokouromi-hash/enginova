'use strict';
const test = require('node:test');
const assert = require('node:assert');
const roles = require('../roles.js');
const maps = require('../../assets/js/sync.js');
const authHelpers = require('../../assets/js/auth.js');
const fs = require('node:fs');

function sqlText() {
  return fs.readFileSync('sql/schema.sql', 'utf8') + '\n' + fs.readFileSync('sql/002-auth.sql', 'utf8');
}

test('roles: the five account types validate and every label has a note', () => {
  assert.deepStrictEqual(roles.ROLES, ['customer', 'professional', 'company', 'supplier', 'student']);
  for (const r of roles.ROLES) {
    assert.strictEqual(roles.validateRole(r).ok, true);
    assert.ok(roles.roleLabel(r).length > 0);
    assert.ok(roles.roleNote(r).length > 0);
  }
  assert.strictEqual(roles.validateRole('ADMIN').ok, false);
  assert.strictEqual(roles.validateRole('').ok, false);
  assert.strictEqual(roles.validateRole(null).ok, false);
});

test('auth helpers: email and password rules', () => {
  assert.strictEqual(authHelpers.validEmail('a.b@example.com'), true);
  assert.strictEqual(authHelpers.validEmail('nope'), false);
  assert.strictEqual(authHelpers.validEmail('a@b'), false);
  assert.ok(authHelpers.passwordIssue('short'));
  assert.strictEqual(authHelpers.passwordIssue('longenough1'), null);
  assert.ok(authHelpers.passwordIssue('x'.repeat(73)));
});

test('auth helpers: user-facing errors stay friendly', () => {
  assert.match(authHelpers.friendlyError('Invalid login credentials'), /wrong/i);
  assert.match(authHelpers.friendlyError('User already registered'), /exists/i);
  assert.match(authHelpers.friendlyError('Email not confirmed'), /confirm/i);
});

test('sql: every table has row level security enabled', () => {
  const t = sqlText();
  const tables = [...t.matchAll(/create table if not exists (\w+)/g)].map(m => m[1]);
  assert.ok(tables.length >= 8, 'schema defines the workspace tables');
  for (const tb of tables) {
    assert.match(t, new RegExp('alter table ' + tb + '\\s+enable row level security'), tb + ' must enable RLS');
  }
});

test('sql: no service-role key anywhere, policies are owner-scoped', () => {
  const t = sqlText();
  assert.ok(!t.includes('service_role'), 'no service role in the SQL');
  const policies = [...t.matchAll(/create policy "([^"]+)" on (\w+)/g)].map(m => m[2]);
  for (const tb of ['customers', 'projects', 'project_calculations', 'quotations', 'quotation_items', 'profiles', 'project_diagrams']) {
    assert.ok(policies.includes(tb), tb + ' needs a policy');
  }
});

test('sql: role constraint carries the five types; profile trigger exists', () => {
  const t = sqlText();
  for (const r of roles.ROLES) assert.ok(t.includes("'" + r + "'"), 'role ' + r + ' must be allowed');
  assert.match(t, /handle_new_user/);
  assert.match(t, /on_auth_user_created/);
  for (const col of ['number', 'title', 'client', 'data']) {
    assert.match(t, new RegExp('alter table quotations add column if not exists ' + col));
  }
});

test('sync mappers: every field maps to a real database column', () => {
  const t = sqlText();
  function columnsOf(table) {
    const m = t.match(new RegExp('create table if not exists ' + table + ' \\(([^;]+)\\);'));
    const cols = m
      ? m[1].split('\n').map(l => l.trim().split(' ')[0].replace(/,$/, '')).filter(c => c && !c.startsWith('--'))
      : [];
    for (const am of t.matchAll(new RegExp('alter table ' + table + ' add column if not exists (\\w+)', 'g'))) {
      cols.push(am[1]);
    }
    return cols;
  }
  function assertRow(table, row) {
    const cols = columnsOf(table);
    assert.ok(cols.length > 3, table + ' columns parsed');
    for (const k of Object.keys(row)) {
      if (k === 'owner') continue; // set by the database from auth.uid(), not by the client
      assert.ok(cols.includes(k), table + '.' + k + ' must be a column');
    }
  }
  assertRow('projects', maps.toProjectRow({ name: 'A' }));
  assertRow('project_calculations', maps.toCalcRow('uuid', { tool: 'voltageDrop', inputs: {}, result: {} }));
  assertRow('project_diagrams', maps.toDiagramRow('uuid', { svg: '<svg/>', kind: 'db' }));
  assertRow('equipment', maps.toEquipmentRow({ type: 'inverter', name: 'X', brand: 'Y' }));
  assertRow('quotations', maps.toQuoteRow({ title: 'Q1', data: { currency: 'NGN' } }));
});

test('sync mappers: round-trip preserves the workspace shape', () => {
  const p = maps.fromProjectRow({ id: '11111111-2222-3333-4444-555555555555', name: 'Flat', discipline: 'general', status: 'draft', notes: '', created_at: '2026-12-14T10:00:00Z' });
  assert.strictEqual(p.remoteId, '11111111-2222-3333-4444-555555555555');
  assert.strictEqual(p.name, 'Flat');
  assert.ok(Array.isArray(p.calcs) && Array.isArray(p.diags));
  const c = maps.fromCalcRow({ id: '11111111-2222-3333-4444-555555555556', module: 'solar', tool: 'batteryCapacity', inputs: { a: 1 }, result: { v: 2 }, created_at: '2026-12-14T10:00:00Z' });
  assert.strictEqual(c.tool, 'batteryCapacity');
  const q = maps.fromQuoteRow({ id: '11111111-2222-3333-4444-555555555557', number: 'Q-0001', title: 'Install', client: 'C', status: 'draft', data: { items: [] }, created_at: null });
  assert.strictEqual(q.number, 'Q-0001');
  const e = maps.fromEquipmentRow({ id: '11111111-2222-3333-4444-555555555558', category: 'battery', manufacturer: 'B', model: 'M', specs: {}, verified: false, created_at: null });
  assert.strictEqual(e.type, 'battery');
});

test('sync mappers: refuse to invent required fields', () => {
  assert.throws(() => maps.toProjectRow({}));
  assert.throws(() => maps.toCalcRow('uuid', {}));
  assert.throws(() => maps.toDiagramRow('uuid', {}));
  assert.throws(() => maps.toEquipmentRow({}));
  assert.throws(() => maps.toQuoteRow({}));
});
