/* ENGINOVA workspace: projects, saved calculations, equipment records and
   quotations, stored locally in the browser. The shape matches the Supabase
   schema (sql/schema.sql) so the same records can sync to a database later
   without changing the interface. No data leaves the device. */
'use strict';
(function () {
  var KEY = 'enginova:ws:v1';

  function data() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (d && typeof d === 'object') {
        d.projects = d.projects || []; d.equipment = d.equipment || []; d.quotes = d.quotes || [];
        return d;
      }
    } catch (e) {}
    return { projects: [], equipment: [], quotes: [] };
  }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
    if (typeof window !== 'undefined' && window.ENGINOVA && window.ENGINOVA.sync) { try { window.ENGINOVA.sync.queue(); } catch (e) {} }
  }
  function uid() { return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  var WS = {
    version: 1,
    /* projects ---------------------------------------------------------- */
    createProject: function (name) {
      var d = data();
      var p = { id: uid(), name: String(name).trim() || 'Untitled project', createdAt: new Date().toISOString(), calcs: [], quotes: [] };
      d.projects.unshift(p); save(d); return p;
    },
    projects: function () { return data().projects; },
    project: function (id) { return data().projects.filter(function (p) { return p.id === id; })[0] || null; },
    deleteProject: function (id) { var d = data(); d.projects = d.projects.filter(function (p) { return p.id !== id; }); save(d); },
    renameProject: function (id, name) { var d = data(); d.projects.forEach(function (p) { if (p.id === id) p.name = name; }); save(d); },
    duplicateProject: function (id) {
      var d = data(); var src = null; d.projects.forEach(function (p) { if (p.id === id) src = p; });
      if (!src) return null;
      var copy = JSON.parse(JSON.stringify(src));
      copy.id = uid(); copy.name = src.name + ' (copy)'; copy.createdAt = new Date().toISOString();
      d.projects.unshift(copy); save(d); return copy;
    },
    /* saved calculations ------------------------------------------------- */
    addCalc: function (projectId, calc) {
      var d = data();
      var p = null; d.projects.forEach(function (x) { if (x.id === projectId) p = x; });
      if (!p) throw new Error('Project not found');
      calc.id = uid(); calc.savedAt = new Date().toISOString();
      p.calcs.unshift(calc); save(d); return calc;
    },
    removeCalc: function (projectId, calcId) {
      var d = data(); d.projects.forEach(function (p) { if (p.id === projectId) p.calcs = p.calcs.filter(function (c) { return c.id !== calcId; }); }); save(d);
    },
    findCalc: function (projectId, calcId) {
      var p = WS.project(projectId);
      if (!p) return null;
      return p.calcs.filter(function (c) { return c.id === calcId; })[0] || null;
    },
    allCalcs: function () { var out = []; data().projects.forEach(function (p) { p.calcs.forEach(function (c) { out.push({ project: p, calc: c }); }); }); return out; },
    /* equipment ---------------------------------------------------------- */
    addEquipment: function (rec) {
      var d = data();
      var e = { id: uid(), type: rec.type, name: rec.name, brand: rec.brand || '', specs: rec.specs || {}, verified: false, addedAt: new Date().toISOString() };
      d.equipment.unshift(e); save(d); return e;
    },
    equipment: function () { return data().equipment; },
    deleteEquipment: function (id) { var d = data(); d.equipment = d.equipment.filter(function (e) { return e.id !== id; }); save(d); },
    /* diagrams ------------------------------------------------------------ */
    addDiagram: function (projectId, diag) {
      var d = data(); var p = null; d.projects.forEach(function (x) { if (x.id === projectId) p = x; });
      if (!p) throw new Error('Project not found');
      diag.id = uid(); diag.savedAt = new Date().toISOString();
      p.diags = p.diags || []; p.diags.unshift(diag); save(d); return diag;
    },
    diagramsOf: function (projectId) { var p = WS.project(projectId); return p ? (p.diags || []) : []; },
    allDiagrams: function () { var out = []; data().projects.forEach(function (p) { (p.diags || []).forEach(function (x) { out.push({ project: p, diag: x }); }); }); return out; },
    findDiagram: function (projectId, diagId) {
      var p = WS.project(projectId); if (!p) return null;
      return (p.diags || []).filter(function (x) { return x.id === diagId; })[0] || null;
    },
    removeDiagram: function (projectId, diagId) {
      var d = data(); d.projects.forEach(function (p) { if (p.id === projectId) p.diags = (p.diags || []).filter(function (x) { return x.id !== diagId; }); }); save(d);
    },
    /* quotations ---------------------------------------------------------- */
    addQuote: function (q) {
      var d = data();
      var n = 'Q-' + String(d.quotes.length + 1).padStart(4, '0');
      var quote = { id: uid(), number: n, title: q.title || 'Untitled quotation', client: q.client || '', status: 'draft', data: q.data || {}, createdAt: new Date().toISOString() };
      d.quotes.unshift(quote); save(d); return quote;
    },
    quotes: function () { return data().quotes; },
    setQuoteStatus: function (id, status) {
      var d = data(); d.quotes.forEach(function (q) { if (q.id === id) q.status = status; }); save(d);
    },
    deleteQuote: function (id) { var d = data(); d.quotes = d.quotes.filter(function (q) { return q.id !== id; }); save(d); },
    /* import / export ------------------------------------------------------ */
    exportAll: function () { return JSON.stringify(data(), null, 2); },
    importAll: function (text, merge) {
      var incoming = JSON.parse(text);
      if (!incoming || typeof incoming !== 'object' || !Array.isArray(incoming.projects)) throw new Error('Not an ENGINOVA workspace export');
      var d = merge ? data() : { projects: [], equipment: [], quotes: [] };
      if (merge) {
        incoming.projects.forEach(function (p) { p.id = uid(); d.projects.unshift(p); });
        (incoming.equipment || []).forEach(function (e) { e.id = uid(); d.equipment.unshift(e); });
        (incoming.quotes || []).forEach(function (q) { q.id = uid(); d.quotes.unshift(q); });
      } else { d = incoming; }
      save(d); return true;
    },
    wipe: function () { save({ projects: [], equipment: [], quotes: [] }); },
    /* sync plumbing (used by assets/js/sync.js when an account is signed in) */
    _data: data,
    _mark: function (item) { save(data()); return item; },
    _addRemoteProject: function (p) { var d = data(); d.projects.unshift(p); save(d); return p; },
    _addRemoteEquipment: function (e) { var d = data(); d.equipment.unshift(e); save(d); return e; },
    _addRemoteQuote: function (q) { var d = data(); d.quotes.unshift(q); save(d); return q; }
  };

  /* ---------------- save-to-project bar on calculator pages ------------- */
  function lastResult() { return window.__enginovaLast || null; }

  function buildSaveBar() {
    var bar = document.createElement('div');
    bar.className = 'wsbar';
    bar.style.cssText = 'margin-top:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:14px';
    var sel = document.createElement('select');
    sel.id = 'ws-project';
    sel.style.cssText = 'background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:8px 10px';
    var projects = WS.projects();
    var o0 = document.createElement('option'); o0.value = ''; o0.textContent = projects.length ? 'Save to project…' : 'Save to a project…'; sel.appendChild(o0);
    projects.forEach(function (p) { var o = document.createElement('option'); o.value = p.id; o.textContent = p.name; sel.appendChild(o); });
    var onew = document.createElement('option'); onew.value = '__new'; onew.textContent = '+ New project…'; sel.appendChild(onew);
    var nameInput = document.createElement('input');
    nameInput.id = 'ws-newname'; nameInput.placeholder = 'New project name';
    nameInput.style.cssText = 'display:none;background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:8px 10px';
    var btn = document.createElement('button');
    btn.className = 'btn ghost'; btn.id = 'ws-save'; btn.textContent = 'Save calculation'; btn.style.padding = '8px 14px';
    var note = document.createElement('span'); note.id = 'ws-note'; note.style.cssText = 'color:var(--muted);font-size:13px';
    bar.appendChild(sel); bar.appendChild(nameInput); bar.appendChild(btn); bar.appendChild(note);
    sel.addEventListener('change', function () { nameInput.style.display = sel.value === '__new' ? '' : 'none'; });
    btn.addEventListener('click', function () {
      var r = lastResult();
      if (!r) { note.textContent = 'Run a calculation first.'; return; }
      var pid = sel.value;
      try {
        if (!pid) { note.textContent = 'Pick a project (or + New project…) first.'; return; }
        if (pid === '__new') {
          var p = WS.createProject(nameInput.value || 'Untitled project');
          pid = p.id;
          var opt = document.createElement('option'); opt.value = pid; opt.textContent = p.name;
          sel.insertBefore(opt, onew); sel.value = pid; nameInput.style.display = 'none';
        }
        var panel = document.querySelector('.panel.on');
        var tab = document.querySelector('.tabs button.on');
        var inputs = {};
        if (panel) {
          panel.querySelectorAll('input,select,textarea').forEach(function (el) {
            if (el.id && el.id.indexOf('ws-') === 0) return;
            var label = el.closest('.field') ? el.closest('.field').querySelector('label') : null;
            inputs[(label ? label.textContent.trim() : el.id)] = el.value;
          });
        }
        WS.addCalc(pid, {
          page: document.title.replace(' — ENGINOVA', ''),
          panel: tab ? tab.textContent : '',
          inputs: inputs,
          result: { value: r.value, unit: r.unit, formula: r.formula, steps: r.steps, assumptions: r.assumptions },
          extras: Object.assign({}, r, { value: undefined, unit: undefined, formula: undefined, steps: undefined, assumptions: undefined })
        });
        note.textContent = 'Saved ✓';
      } catch (e) { note.textContent = 'Could not save: ' + e.message; }
    });
    return bar;
  }

  function watchOut() {
    var out = document.getElementById('out');
    if (!out || document.getElementById('ws-watch')) { return; }
    var flag = document.createElement('span'); flag.id = 'ws-watch'; flag.style.display = 'none';
    document.body.appendChild(flag);
    var mo = new MutationObserver(function () {
      var has = out.querySelector('.result');
      var bar = out.querySelector('.wsbar');
      if (has && !bar) out.appendChild(buildSaveBar());
      if (!has && bar) bar.remove();
    });
    mo.observe(out, { childList: true, subtree: false });
  }

  if (document.readyState !== 'loading') watchOut();
  else document.addEventListener('DOMContentLoaded', watchOut);

  window.ENGINOVA_WS = WS;
})();
