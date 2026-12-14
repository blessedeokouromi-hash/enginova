/* ENGINOVA Equipment compatibility checks (solar first).
   Every check compares two specifications the user enters. Anything missing is
   reported as "unknown" — never assumed, never guessed. Deterministic and
   validated; results carry the arithmetic so a datasheet can be checked against
   them line by line. */
'use strict';

const validateMod = typeof require === 'function' ? require('./validate') : window.ENGINOVA.validate;
const num = validateMod.num, requireFields = validateMod.requireFields;

function result(value, unit, formula, steps, assumptions, extra) {
  return Object.assign({ value, unit, formula, steps: steps || [], assumptions: assumptions || [] }, extra || {});
}

function check(name, status, detail, requirement, actual) {
  return { name, status, detail, requirement: requirement === undefined ? null : requirement, actual: actual === undefined ? null : actual };
}

// Voc corrected down to the coldest expected temperature.
function vocCold(panelVoc, coeffPercent, minTempC) {
  const dt = 25 - minTempC;
  return panelVoc * (1 - (coeffPercent / 100) * dt);
}

// PV side: string window, current and array power against the inverter/MPPT.
function pvCompatibility(input) {
  const checks = [];
  const has = (v) => v !== undefined && v !== null && v !== '';
  if (!has(input.panelVoc) || !has(input.mpptMaxVoltage)) {
    checks.push(check('String voltage vs MPPT maximum', 'unknown', 'Needs panel Voc and the inverter MPPT maximum voltage.'));
  } else {
    const voc = num(input.panelVoc, 'panel Voc', { positive: true });
    const vmax = num(input.mpptMaxVoltage, 'MPPT max voltage', { positive: true });
    const coeff = has(input.vocTempCoefficientPercent) ? num(input.vocTempCoefficientPercent, 'Voc coefficient', { min: -2, max: 0 }) : -0.3;
    const minT = has(input.minTemperatureC) ? num(input.minTemperatureC, 'minimum temperature', { min: -50, max: 45 }) : 0;
    if (!has(input.panelsPerString)) {
      checks.push(check('String voltage vs MPPT maximum', 'unknown', 'Needs the number of panels per string to compute the string cold voltage.'));
    } else {
      const n = num(input.panelsPerString, 'panels per string', { positive: true });
      const vc = vocCold(voc, coeff, minT);
      const stringV = vc * n;
      if (stringV <= vmax) {
        checks.push(check('String voltage vs MPPT maximum', 'pass',
          n + ' × Voc at ' + minT + ' °C = ' + n + ' × ' + vc.toFixed(2) + ' = ' + stringV.toFixed(1) + ' V, within the ' + vmax + ' V maximum.', '≤ ' + vmax + ' V', stringV.toFixed(1) + ' V'));
      } else {
        const maxN = Math.floor(vmax / vc);
        checks.push(check('String voltage vs MPPT maximum', 'fail',
          'String cold voltage ' + stringV.toFixed(1) + ' V exceeds the ' + vmax + ' V MPPT maximum. At most ' + maxN + ' panels fit per string.', '≤ ' + vmax + ' V', stringV.toFixed(1) + ' V'));
      }
      if (has(input.mpptMinVoltage) && has(input.panelVmp)) {
        const vmp = num(input.panelVmp, 'panel Vmp', { positive: true });
        const vmin = num(input.mpptMinVoltage, 'MPPT min voltage', { positive: true });
        const vmpString = vmp * n;
        if (vmpString >= vmin) {
          checks.push(check('String Vmp vs MPPT minimum', 'pass', n + ' × Vmp = ' + vmpString.toFixed(1) + ' V, above the ' + vmin + ' V minimum for the MPPT to track.', '≥ ' + vmin + ' V', vmpString.toFixed(1) + ' V'));
        } else {
          checks.push(check('String Vmp vs MPPT minimum', 'fail', 'String Vmp ' + vmpString.toFixed(1) + ' V is below the ' + vmin + ' V MPPT minimum; the tracker may not start.', '≥ ' + vmin + ' V', vmpString.toFixed(1) + ' V'));
        }
      } else {
        checks.push(check('String Vmp vs MPPT minimum', 'unknown', 'Needs panel Vmp and the MPPT minimum voltage.'));
      }
    }
  }
  if (has(input.panelIsc) && has(input.maxInputCurrent)) {
    const isc = num(input.panelIsc, 'panel Isc', { positive: true });
    const imax = num(input.maxInputCurrent, 'max input current', { positive: true });
    const strings = has(input.parallelStrings) ? num(input.parallelStrings, 'parallel strings', { positive: true }) : 1;
    const current = isc * strings * 1.25;
    if (current <= imax) {
      checks.push(check('Input current', 'pass', strings + ' string(s) × Isc ' + isc + ' A × 1.25 = ' + current.toFixed(1) + ' A, within the ' + imax + ' A input limit.', '≤ ' + imax + ' A', current.toFixed(1) + ' A'));
    } else {
      checks.push(check('Input current', 'fail', strings + ' string(s) × Isc ' + isc + ' A × 1.25 = ' + current.toFixed(1) + ' A exceeds the ' + imax + ' A input limit.', '≤ ' + imax + ' A', current.toFixed(1) + ' A'));
    }
  } else {
    checks.push(check('Input current', 'unknown', 'Needs panel Isc (and parallel strings) and the device maximum input current.'));
  }
  if (has(input.arrayWp) && has(input.maxPvWatts)) {
    const wp = num(input.arrayWp, 'array Wp', { min: 0 });
    const maxW = num(input.maxPvWatts, 'max PV input', { positive: true });
    if (wp <= maxW) {
      checks.push(check('Array power vs PV input limit', 'pass', 'Array ' + wp + ' Wp within the ' + maxW + ' W input limit.', '≤ ' + maxW + ' W', wp + ' Wp'));
    } else {
      checks.push(check('Array power vs PV input limit', 'fail', 'Array ' + wp + ' Wp exceeds the ' + maxW + ' W input limit. Oversizing beyond the datasheet limit is the manufacturer\'s call, not a guess.', '≤ ' + maxW + ' W', wp + ' Wp'));
    }
  } else {
    checks.push(check('Array power vs PV input limit', 'unknown', 'Needs the array Wp and the device maximum PV input watts.'));
  }
  return checks;
}

// Battery side: DC voltage match, charge acceptance and discharge current.
function batteryCompatibility(input) {
  const checks = [];
  const has = (v) => v !== undefined && v !== null && v !== '';
  if (!has(input.batteryVoltage) || !has(input.inverterDcVoltage)) {
    checks.push(check('Battery voltage vs inverter DC input', 'unknown', 'Needs the battery nominal voltage and the inverter DC input voltage.'));
  } else {
    const bv = num(input.batteryVoltage, 'battery voltage', { positive: true });
    const iv = num(input.inverterDcVoltage, 'inverter DC voltage', { positive: true });
    if (bv === iv) {
      checks.push(check('Battery voltage vs inverter DC input', 'pass', 'Battery ' + bv + ' V matches the inverter DC input ' + iv + ' V.', iv + ' V', bv + ' V'));
    } else {
      checks.push(check('Battery voltage vs inverter DC input', 'fail', 'Battery ' + bv + ' V does not match the inverter DC input ' + iv + ' V. A different bank configuration or device is needed.', iv + ' V', bv + ' V'));
    }
  }
  if (has(input.chargerCurrentA) && has(input.batteryMaxChargeA)) {
    const chg = num(input.chargerCurrentA, 'charger current', { positive: true });
    const maxChg = num(input.batteryMaxChargeA, 'battery max charge current', { positive: true });
    if (chg <= maxChg) {
      checks.push(check('Charge acceptance', 'pass', 'Inverter charger ' + chg + ' A is within the battery maximum charge current ' + maxChg + ' A.', '≤ ' + maxChg + ' A', chg + ' A'));
    } else {
      checks.push(check('Charge acceptance', 'fail', 'Inverter charger ' + chg + ' A exceeds the battery maximum charge current ' + maxChg + ' A. Charging too fast damages batteries.', '≤ ' + maxChg + ' A', chg + ' A'));
    }
  } else {
    checks.push(check('Charge acceptance', 'unknown', 'Needs the inverter charger current and the battery maximum charge current.'));
  }
  if (has(input.inverterContinuousW) && has(input.batteryVoltage) && has(input.batteryMaxDischargeA)) {
    const w = num(input.inverterContinuousW, 'inverter continuous power', { positive: true });
    const bv = num(input.batteryVoltage, 'battery voltage', { positive: true });
    const maxDis = num(input.batteryMaxDischargeA, 'battery max discharge current', { positive: true });
    const draw = w / bv;
    if (draw <= maxDis) {
      checks.push(check('Discharge current', 'pass', 'Inverter draws ' + w + ' / ' + bv + ' = ' + draw.toFixed(1) + ' A, within the battery maximum discharge ' + maxDis + ' A.', '≤ ' + maxDis + ' A', draw.toFixed(1) + ' A'));
    } else {
      checks.push(check('Discharge current', 'fail', 'Full inverter load draws ' + w + ' / ' + bv + ' = ' + draw.toFixed(1) + ' A, above the battery maximum discharge ' + maxDis + ' A. Add strings in parallel or lower the load.', '≤ ' + maxDis + ' A', draw.toFixed(1) + ' A'));
    }
  } else {
    checks.push(check('Discharge current', 'unknown', 'Needs the inverter continuous watts, the battery voltage and the battery maximum discharge current.'));
  }
  return checks;
}

// Full check across both sides. Counts: pass, fail, unknown.
function systemCheck(input) {
  const pv = pvCompatibility(input);
  const bat = batteryCompatibility(input);
  const all = pv.concat(bat);
  const counts = { pass: 0, fail: 0, unknown: 0 };
  for (const c of all) counts[c.status]++;
  const steps = all.map(c => c.name + ' [' + c.status.toUpperCase() + '] ' + c.detail);
  return result(counts.pass + '/' + all.length, 'checks passed', 'every check compares two user-supplied specifications', steps, [
    'Every value comes from datasheets you enter; ENGINOVA never fills in a spec.',
    'A failed check blocks compatibility; an unknown check means a datasheet value is still needed.',
    'Compatibility on paper does not replace installation by a competent person.',
  ], { checks: all, pass: counts.pass, fail: counts.fail, unknown: counts.unknown });
}

const compatibility = { pvCompatibility, batteryCompatibility, systemCheck, vocCold };
if (typeof module !== 'undefined' && module.exports) module.exports = compatibility;
else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { compatibility });
