/* ENGINOVA input validation. Every engine function validates inputs and
   returns structured results; invalid input is an error, never a guess. */
'use strict';

function num(value, name, opts) {
  opts = opts || {};
  if (value === undefined || value === null || value === '') {
    if (opts.required === false) return null;
    throw new Error(name + ' is required');
  }
  const v = Number(value);
  if (!isFinite(v)) throw new Error(name + ' must be a finite number');
  if (opts.min !== undefined && v < opts.min) throw new Error(name + ' must be >= ' + opts.min);
  if (opts.max !== undefined && v > opts.max) throw new Error(name + ' must be <= ' + opts.max);
  if (opts.positive && v <= 0) throw new Error(name + ' must be > 0');
  return v;
}

function requireFields(obj, names) {
  const missing = names.filter(n => obj[n] === undefined || obj[n] === null || obj[n] === '');
  if (missing.length) throw new Error('Missing required inputs: ' + missing.join(', '));
}

function ratio(value, name) { return num(value, name, { min: 0, max: 1 }); }

const validateAPI = { num, requireFields, ratio };
if (typeof module !== 'undefined' && module.exports) module.exports = validateAPI;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { validate: validateAPI });
