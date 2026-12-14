/* ENGINOVA diagram generator. Deterministic SVG builders for solar single-line
   diagrams, electrical circuits, distribution boards and basic electronics
   schematics. Every rating shown comes from the specifications the user
   supplies; anything missing is drawn and labelled "not specified", never
   invented. Every diagram carries a classification (educational or
   preliminary) and a fixed disclaimer. validateDiagram() enforces all of it:
   if a number appears on the diagram that is not in the provided specs (or an
   index derived from a provided count), validation fails. */
'use strict';

var DISCLAIMER = 'ENGINOVA diagram: educational or preliminary. Not installation-ready. A qualified professional must verify before any installation.';

function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function has(v) { return v !== undefined && v !== null && v !== ''; }
function lab(v, suffix) { if (!has(v)) return 'not specified'; var s = String(v); return suffix ? s + ' ' + suffix : s; }

function txt(x, y, s, opts) {
  opts = opts || {};
  return '<text x="' + x + '" y="' + y + '" font-size="' + (opts.size || 12) + '" fill="' + (opts.fill || '#1f2937') + '"' +
    (opts.anchor ? ' text-anchor="' + opts.anchor + '"' : '') + (opts.bold ? ' font-weight="bold"' : '') + '>' + esc(s) + '</text>';
}
function box(x, y, w, h, lines, opts) {
  opts = opts || {};
  var out = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="8" fill="' + (opts.fill || '#eef2ff') + '" stroke="#6366f1" stroke-width="1.5"/>';
  lines.forEach(function (l, i) {
    out += txt(x + w / 2, y + 20 + i * 16, l, { anchor: 'middle', size: i === 0 ? 13 : 11, bold: i === 0, fill: i === 0 ? '#312e81' : '#475569' });
  });
  return out;
}
function wire(x1, y1, x2, y2) {
  return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#334155" stroke-width="2"/>';
}
function dot(x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="3" fill="#334155"/>'; }
function fuse(x, y, label) {
  return '<rect x="' + (x - 14) + '" y="' + (y - 8) + '" width="28" height="16" fill="#fff" stroke="#334155" stroke-width="1.5"/>' +
    '<line x1="' + (x - 14) + '" y1="' + y + '" x2="' + (x + 14) + '" y2="' + y + '" stroke="#334155" stroke-width="1.5"/>' +
    '<line x1="' + (x - 20) + '" y1="' + y + '" x2="' + (x - 14) + '" y2="' + y + '" stroke="#334155" stroke-width="2"/>' +
    '<line x1="' + (x + 14) + '" y1="' + y + '" x2="' + (x + 20) + '" y2="' + y + '" stroke="#334155" stroke-width="2"/>' +
    (label ? txt(x, y - 14, label, { anchor: 'middle', size: 10 }) : '');
}
function breaker(x, y, label) {
  return '<line x1="' + (x - 16) + '" y1="' + y + '" x2="' + (x - 4) + '" y2="' + y + '" stroke="#334155" stroke-width="2"/>' +
    '<line x1="' + (x + 4) + '" y1="' + y + '" x2="' + (x + 16) + '" y2="' + y + '" stroke="#334155" stroke-width="2"/>' +
    '<line x1="' + (x - 4) + '" y1="' + y + '" x2="' + (x + 4) + '" y2="' + (y - 10) + '" stroke="#334155" stroke-width="2"/>' +
    '<line x1="' + (x - 4) + '" y1="' + (y - 10) + '" x2="' + (x + 4) + '" y2="' + (y - 14) + '" stroke="#334155" stroke-width="2"/>' +
    (label ? txt(x, y - 22, label, { anchor: 'middle', size: 10 }) : '');
}
function panel(x, y, label) {
  return '<rect x="' + x + '" y="' + y + '" width="28" height="18" fill="#dcfce7" stroke="#16a34a" stroke-width="1.2"/>' +
    '<line x1="' + x + '" y1="' + y + '" x2="' + (x + 28) + '" y2="' + (y + 18) + '" stroke="#16a34a" stroke-width="1"/>' +
    (label ? txt(x + 14, y - 4, label, { anchor: 'middle', size: 9 }) : '');
}
function earth(x, y) {
  var out = '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y + 14) + '" stroke="#334155" stroke-width="2"/>';
  [12, 8, 4].forEach(function (w, i) {
    out += '<line x1="' + (x - w) + '" y1="' + (y + 14 + i * 5) + '" x2="' + (x + w) + '" y2="' + (y + 14 + i * 5) + '" stroke="#334155" stroke-width="2"/>';
  });
  return out;
}
function doc(w, h, title, body, classification) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' +
    '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="#ffffff"/>' +
    txt(w - 16, 24, classification === 'educational' ? 'EDUCATIONAL' : 'PRELIMINARY DESIGN', { anchor: 'end', size: 11, fill: classification === 'educational' ? '#b45309' : '#7c3aed', bold: true }) +
    txt(16, 24, title, { size: 14, bold: true }) +
    body +
    txt(16, h - 12, DISCLAIMER, { size: 10, fill: '#64748b' }) +
    '</svg>';
}
function meta(classification, specs, counts, missing) {
  classification = classification === 'educational' ? 'educational' : 'preliminary';
  return { classification: classification, specs: specs || {}, counts: counts || {}, missing: missing || [], disclaimer: DISCLAIMER };
}

/* collect every number the specs carry, so validation can allow exactly them */
function numbersIn(value, out) {
  out = out || [];
  if (typeof value === 'number' && isFinite(value)) out.push(value);
  else if (typeof value === 'string') { String(value).replace(/-?\d+(\.\d+)?/g, function (m) { out.push(Number(m)); }); }
  else if (Array.isArray(value)) value.forEach(function (v) { numbersIn(v, out); });
  else if (value && typeof value === 'object') Object.keys(value).forEach(function (k) { numbersIn(value[k], out); });
  return out;
}

function validateDiagram(res) {
  var errors = [];
  if (!res || typeof res.svg !== 'string' || res.svg.indexOf('<svg') !== 0) { errors.push('svg missing or malformed'); return { valid: false, errors: errors }; }
  var m = res.meta || {};
  if (m.classification !== 'educational' && m.classification !== 'preliminary') errors.push('classification must be educational or preliminary');
  if (res.svg.indexOf(DISCLAIMER) === -1) errors.push('disclaimer missing');
  ['undefined', 'NaN', 'Infinity'].forEach(function (bad) { if (res.svg.indexOf(bad) !== -1) errors.push('svg contains "' + bad + '"'); });
  var allowed = {};
  numbersIn(m.specs || {}).forEach(function (n) { allowed[String(n)] = true; });
  Object.keys(m.counts || {}).forEach(function (k) {
    var n = Number(m.counts[k]); if (isFinite(n) && n > 0) { for (var i = 1; i <= Math.min(n, 64); i++) allowed[String(i)] = true; }
  });
  var texts = res.svg.match(/<text[^>]*>([^<]*)</g) || [];
  texts.forEach(function (t) {
    var content = t.replace(/<text[^>]*>/, '').replace(/<$/, '');
    content.replace(/-?\d+(\.\d+)?/g, function (tok) {
      if (!allowed[tok] && !allowed[String(Number(tok))]) errors.push('number "' + tok + '" on the diagram is not in the provided specifications: "' + content + '"');
      return tok;
    });
  });
  return { valid: errors.length === 0, errors: errors };
}

/* ---------------- solar single-line ---------------- */
function solarSingleLine(input) {
  var s = input || {};
  var classification = s.classification;
  var strings = has(s.parallelStrings) ? Math.max(1, Math.min(6, Number(s.parallelStrings) || 1)) : 1;
  var perString = has(s.panelsPerString) ? Math.max(1, Math.min(10, Number(s.panelsPerString) || 1)) : 1;
  var panelName = s.panelName && String(s.panelName).trim();
  var body = '';
  var y0 = 78;
  var missing = [];
  for (var i = 1; i <= strings; i++) {
    var y = y0 + (i - 1) * 46;
    var shown = Math.min(perString, 8);
    body += txt(24, y - 8, 'String ' + i + ': ' + (panelName ? panelName : 'panel (name not specified)') + ', ' + (has(s.panelW) ? s.panelW + ' Wp each' : 'Wp not specified'), { size: 10 });
    for (var j = 0; j < shown; j++) body += panel(24 + j * 32, y);
    if (perString > shown) body += txt(24 + shown * 32 + 4, y + 13, '+' + (perString - shown) + ' more', { size: 9 });
    body += wire(24, y + 9, 210, y + 9) + dot(210, y + 9);
  }
  var chainY = y0 + strings * 46 + 34;
  body += wire(210, y0 + 9, 210, y0 + (strings - 1) * 46 + 9);
  body += wire(210, y0 + (strings - 1) * 46 + 9, 210, chainY) + wire(210, chainY, 250, chainY);
  body += fuse(266, chainY, 'DC protection ' + (has(s.dcProtectionA) ? lab(s.dcProtectionA, 'A') : '(rating not specified)'));
  body += breaker(306, chainY, 'DC isolator');
  body += wire(322, chainY, 350, chainY);
  var cLines = [(s.controllerName ? String(s.controllerName) : 'Charge controller / MPPT (name not specified)'),
    'MPPT window ' + lab(s.mpptMinVoltage, 'V') + ' to ' + lab(s.mpptMaxVoltage, 'V'),
    'Max input ' + lab(s.maxInputCurrent, 'A') + ' / ' + lab(s.maxPvWatts, 'W')];
  body += box(350, chainY - 36, 170, 72, cLines);
  var dcBusX = 560;
  body += wire(520, chainY, dcBusX, chainY) + dot(dcBusX, chainY);
  body += txt(dcBusX + 6, chainY - 6, 'DC bus ' + lab(s.dcVoltage, 'V'), { size: 10 });
  var invX = 620;
  var iLines = [(s.inverterName ? String(s.inverterName) : 'Inverter (name not specified)'),
    lab(s.continuousW, 'W continuous'), 'Charger ' + lab(s.chargerCurrentA, 'A')];
  body += box(invX, chainY - 36, 150, 72, iLines);
  body += wire(dcBusX, chainY, invX, chainY);
  var acX = 800;
  body += wire(invX + 150, chainY, acX, chainY) + breaker(acX, chainY, 'AC breaker ' + (has(s.acBreakerA) ? lab(s.acBreakerA, 'A') : '(rating not specified)'));
  body += wire(acX + 16, chainY, acX + 20, chainY) + box(acX + 20, chainY - 22, 64, 44, ['AC', 'loads']);
  var batY = chainY + 150;
  body += wire(dcBusX, chainY, dcBusX, batY) + breaker(dcBusX, chainY + 60, 'Battery breaker ' + (has(s.batteryBreakerA) ? lab(s.batteryBreakerA, 'A') : '(rating not specified)'));
  var bLines = [(s.batteryName ? String(s.batteryName) : 'Battery bank (name not specified)'),
    lab(s.batteryVoltage, 'V') + ' / ' + lab(s.capacityAh, 'Ah'),
    'Max charge ' + lab(s.maxChargeA, 'A') + ', max discharge ' + lab(s.maxDischargeA, 'A')];
  body += box(dcBusX - 85, batY, 170, 72, bLines) + txt(dcBusX - 77, batY - 10, '+', { size: 14, bold: true }) + txt(dcBusX + 71, batY - 10, '−', { size: 14, bold: true });
  if (s.gridConnected) {
    body += wire(invX + 75, chainY + 36, invX + 75, batY) + txt(invX + 83, batY - 14, 'Grid (if export enabled)', { size: 10 }) +
      box(invX + 30, batY, 90, 44, ['Grid', 'supply']);
  }
  ['panelVoc', 'panelVmp', 'panelIsc'].forEach(function (k) { if (!has(s[k])) missing.push(k); });
  var specLabels = txt(16, 40, 'Panel Voc/Vmp/Isc: ' + lab(s.panelVoc, 'V') + ' / ' + lab(s.panelVmp, 'V') + ' / ' + lab(s.panelIsc, 'A') + (has(s.arrayWp) ? ' · array ' + s.arrayWp + ' Wp' : ' · array Wp not specified'), { size: 11, fill: '#475569' });
  var svg = doc(920, batY + 110, 'Solar system single-line diagram', specLabels + body, classification);
  return { svg: svg, meta: meta(classification, s, { parallelStrings: strings, panelsPerString: perString }, missing) };
}

/* ---------------- electrical circuit (radial) ---------------- */
function electricalCircuit(input) {
  var s = input || {};
  var classification = s.classification;
  var body = '';
  var yL = 110, yN = 190;
  body += txt(16, 60, 'Radial circuit: supply ' + lab(s.supplyVoltage, 'V') + ' ' + (s.supplyType ? String(s.supplyType) : 'AC'), { size: 12, fill: '#475569' });
  body += wire(30, yL, 470, yL) + txt(38, yL - 8, 'L (line)', { size: 10 });
  body += breaker(140, yL, 'Isolator');
  body += breaker(260, yL, 'Overcurrent protection ' + (has(s.breakerA) ? lab(s.breakerA, 'A') : '(rating not specified)'));
  body += txt(300, yL - 24, 'Cable: ' + lab(s.cableSize, 'mm²') + (has(s.cableLength) ? ' × ' + s.cableLength + ' m' : ', length not specified'), { size: 10 });
  body += wire(30, yN, 470, yN) + txt(38, yN - 8, 'N (neutral)', { size: 10 });
  body += box(470, yL - 24, 150, 120, ['Load', lab(s.loadW, 'W'), lab(s.loadName, '')]);
  body += wire(470, yL, 470, yL) + wire(470, yN, 470, yN);
  body += wire(470, yN, 470, yN);
  body += wire(545, yN + 96, 545, yN + 120) + earth(545, yN + 120) + txt(560, yN + 136, 'PE (earth)', { size: 10 });
  var counts = {};
  if (has(s.breakerA)) counts.breaker = 1;
  var svg = doc(700, 340, 'Electrical radial circuit', body, classification);
  return { svg: svg, meta: meta(classification, s, counts, [!has(s.breakerA) && 'breakerA', !has(s.cableSize) && 'cableSize'].filter(Boolean)) };
}

/* ---------------- distribution board layout ---------------- */
function dbLayout(input) {
  var s = input || {};
  var classification = s.classification;
  var circuits = Array.isArray(s.circuits) ? s.circuits.filter(function (c) { return c && String(c.label || c).trim(); }).map(function (c, i) {
    return typeof c === 'string' ? { label: c } : c;
  }) : [];
  var rows = Math.max(1, circuits.length);
  var topY = 70, rowH = 34;
  var h = topY + 90 + rows * rowH + 70;
  var body = '';
  body += txt(16, 40, 'Distribution board ' + lab(s.dbName, '') + ' — main switch ' + (has(s.mainSwitchA) ? lab(s.mainSwitchA, 'A') : '(rating not specified)') + (s.rcd ? ', RCD present (rating as labelled by you: ' + lab(s.rcdA, 'A') + ')' : ', RCD: none entered'), { size: 11, fill: '#475569' });
  body += box(60, topY, 420, 60, [s.dbName ? String(s.dbName) : 'Distribution board', 'Main switch ' + (has(s.mainSwitchA) ? lab(s.mainSwitchA, 'A') : 'not specified')]);
  if (s.rcd) body += box(520, topY, 150, 60, ['RCD', has(s.rcdA) ? lab(s.rcdA, 'A') : 'rating not specified']);
  body += wire(270, topY + 60, 270, topY + 84) + txt(280, topY + 80, 'Busbar', { size: 10 });
  body += '<line x1="80" y1="' + (topY + 88) + '" x2="440" y2="' + (topY + 88) + '" stroke="#334155" stroke-width="3"/>';
  circuits.forEach(function (c, i) {
    var y = topY + 100 + i * rowH;
    body += '<rect x="100" y="' + (y - 12) + '" width="22" height="24" fill="#fff" stroke="#334155" stroke-width="1.5"/>' +
      '<line x1="122" y1="' + y + '" x2="150" y2="' + y + '" stroke="#334155" stroke-width="2"/>' +
      txt(160, y + 4, String(c.label) + (has(c.rating) ? ' — ' + c.rating + ' A' : ' — rating not specified'), { size: 11 });
  });
  if (!circuits.length) body += txt(100, topY + 110, 'No circuits entered — add circuit descriptions to fill the board.', { size: 11, fill: '#b45309' });
  var svg = doc(700, h, 'Distribution board layout', body, classification);
  return { svg: svg, meta: meta(classification, s, { circuits: circuits.length }, []) };
}

/* ---------------- basic electronics schematic ---------------- */
function electronicsSchematic(input) {
  var s = input || {};
  var classification = s.classification;
  var body = '';
  var yTop = 100;
  body += '<line x1="70" y1="' + (yTop + 40) + '" x2="70" y2="' + (yTop + 46) + '" stroke="#334155" stroke-width="3"/>' +
    '<line x1="58" y1="' + (yTop + 46) + '" x2="82" y2="' + (yTop + 46) + '" stroke="#334155" stroke-width="3"/>' +
    '<line x1="64" y1="' + (yTop + 54) + '" x2="76" y2="' + (yTop + 54) + '" stroke="#334155" stroke-width="3"/>' +
    '<line x1="70" y1="' + (yTop + 54) + '" x2="70" y2="' + (yTop + 60) + '" stroke="#334155" stroke-width="2"/>' +
    txt(40, yTop + 40, '+', { size: 14, bold: true }) + txt(96, yTop + 62, '−', { size: 14, bold: true }) +
    txt(70, yTop + 90, 'Supply ' + lab(s.supplyVoltage, 'V'), { anchor: 'middle', size: 11 });
  body += wire(70, yTop, 220, yTop) + txt(120, yTop - 8, 'V = ' + lab(s.supplyVoltage, 'V'), { size: 10 });
  body += '<rect x="220" y="' + (yTop - 10) + '" width="100" height="20" fill="#fff" stroke="#334155" stroke-width="1.5"/>' +
    '<line x1="244" y1="' + (yTop - 10) + '" x2="244" y2="' + (yTop + 10) + '" stroke="#334155" stroke-width="1.5"/>' +
    '<line x1="268" y1="' + (yTop - 10) + '" x2="268" y2="' + (yTop + 10) + '" stroke="#334155" stroke-width="1.5"/>' +
    '<line x1="292" y1="' + (yTop - 10) + '" x2="292" y2="' + (yTop + 10) + '" stroke="#334155" stroke-width="1.5"/>' +
    txt(270, yTop - 18, 'R = ' + lab(s.resistance, 'Ω') + ' (series resistor)', { anchor: 'middle', size: 10 });
  body += wire(320, yTop, 420, yTop);
  body += '<path d="M 420 ' + (yTop - 12) + ' L 452 ' + yTop + ' L 420 ' + (yTop + 12) + ' Z" fill="#fde68a" stroke="#b45309"/>' +
    '<line x1="452" y1="' + (yTop - 12) + '" x2="452" y2="' + (yTop + 12) + '" stroke="#b45309" stroke-width="2"/>' +
    '<line x1="444" y1="' + (yTop - 18) + '" x2="460" y2="' + (yTop - 18) + '" stroke="#b45309"/>' + '<line x1="450" y1="' + (yTop - 24) + '" x2="462" y2="' + (yTop - 24) + '" stroke="#b45309"/>' +
    txt(440, yTop + 30, 'LED: Vf ' + lab(s.ledVf, 'V') + ', If ' + lab(s.ledIf, 'mA'), { anchor: 'middle', size: 10 });
  body += wire(452, yTop, 520, yTop) + wire(520, yTop, 520, yTop + 90) + wire(70, yTop + 60, 70, yTop + 150) + wire(70, yTop + 150, 520, yTop + 150);
  body += txt(300, yTop + 144, 'Current ' + lab(s.ledIf, 'mA') + ' (from your specification)', { anchor: 'middle', size: 10, fill: '#475569' });
  var svg = doc(600, 280, 'Basic electronics schematic (series LED)', body, classification);
  return { svg: svg, meta: meta(classification, s, {}, [!has(s.resistance) && 'resistance', !has(s.ledVf) && 'ledVf'].filter(Boolean)) };
}

var diagrams = { solarSingleLine: solarSingleLine, electricalCircuit: electricalCircuit, dbLayout: dbLayout, electronicsSchematic: electronicsSchematic, validateDiagram: validateDiagram, DISCLAIMER: DISCLAIMER };
if (typeof module !== 'undefined' && module.exports) module.exports = diagrams;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { diagrams: diagrams });
