/* ENGINOVA account roles.
   Five user types from the master brief; one account system, role-based
   permissions. The role is a label and access level here — never a claim
   of professional certification. */
'use strict';

var ROLES = ['customer', 'professional', 'company', 'supplier', 'student'];

var ROLE_LABELS = {
  customer: 'Customer (needs engineering work)',
  professional: 'Professional (engineer, installer, electrician)',
  company: 'Engineering company',
  supplier: 'Supplier / manufacturer',
  student: 'Student / learner'
};

var ROLE_NOTES = {
  customer: 'Gets quotations and project reports; cannot claim to be a verified professional.',
  professional: 'Can offer services in the marketplace once identity checks exist; nothing here certifies competence.',
  company: 'A company account; employees and permissions arrive with team features.',
  supplier: 'Can list equipment; every listing starts unverified until its datasheet is confirmed.',
  student: 'Learning access; diagrams and reports stay educational for this role.'
};

function validateRole(role) {
  var r = String(role == null ? '' : role).trim().toLowerCase();
  if (ROLES.indexOf(r) === -1) return { ok: false, error: 'Choose one of the five account roles.' };
  return { ok: true, role: r };
}

function roleLabel(role) {
  var v = validateRole(role);
  if (!v.ok) return 'Unknown role';
  return ROLE_LABELS[v.role];
}

function roleNote(role) {
  var v = validateRole(role);
  if (!v.ok) return '';
  return ROLE_NOTES[v.role];
}

var roles = { ROLES: ROLES, ROLE_LABELS: ROLE_LABELS, ROLE_NOTES: ROLE_NOTES, validateRole: validateRole, roleLabel: roleLabel, roleNote: roleNote };
if (typeof module !== 'undefined' && module.exports) module.exports = roles;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { roles: roles });
