/* ENGINOVA workspace sync: connects the on-device workspace to the signed-in
   user's rows in Supabase. Only the anon key is used; RLS on the database
   (sql/schema.sql + sql/002-auth.sql) is the real access control, so every
   row an account can touch is its own. Local-only items are pushed and get a
   remote id; remote rows are pulled and merged by that id. */
'use strict';
(function () {
  /* ---------------- mappers (pure; tested in Node) ---------------------- */
  function toProjectRow(p) {
    if (!p || !p.name) throw new Error('Project needs a name');
    return { name: String(p.name).slice(0, 200), discipline: p.discipline || 'general', status: p.status || 'draft', notes: p.notes || null, created_at: p.createdAt || null };
  }
  function fromProjectRow(row) {
    return { remoteId: row.id, id: 'r' + row.id.slice(0, 8) + Math.random().toString(36).slice(2, 8), name: row.name, discipline: row.discipline, status: row.status, notes: row.notes || '', createdAt: row.created_at, calcs: [], diags: [], remote: true };
  }
  function toCalcRow(projectRemoteId, c) {
    if (!c || !c.tool) throw new Error('Calculation needs a tool name');
    return { project_id: projectRemoteId, module: c.module || 'workspace', tool: String(c.tool).slice(0, 120), inputs: c.inputs || {}, result: c.result || {}, created_at: c.savedAt || null };
  }
  function fromCalcRow(row) {
    return { remoteId: row.id, id: 'r' + row.id.slice(0, 8) + Math.random().toString(36).slice(2, 8), module: row.module, tool: row.tool, inputs: row.inputs, result: row.result, savedAt: row.created_at };
  }
  function toDiagramRow(projectRemoteId, d) {
    if (!d || !d.svg) throw new Error('Diagram needs its SVG');
    return { project_id: projectRemoteId, kind: d.kind || 'solar', title: d.title || null, classification: d.classification || 'educational', svg: d.svg, meta: d.meta || {}, created_at: d.savedAt || null };
  }
  function fromDiagramRow(row) {
    return { remoteId: row.id, id: 'r' + row.id.slice(0, 8) + Math.random().toString(36).slice(2, 8), kind: row.kind, title: row.title, classification: row.classification, svg: row.svg, meta: row.meta, savedAt: row.created_at };
  }
  function toEquipmentRow(e) {
    if (!e || !e.type) throw new Error('Equipment record needs a type');
    return { category: String(e.type).slice(0, 60), manufacturer: e.brand || null, model: e.name || null, specs: e.specs || {}, verified: !!e.verified, created_at: e.addedAt || null };
  }
  function fromEquipmentRow(row) {
    return { remoteId: row.id, id: 'r' + row.id.slice(0, 8) + Math.random().toString(36).slice(2, 8), type: row.category, name: row.model || '', brand: row.manufacturer || '', specs: row.specs || {}, verified: !!row.verified, addedAt: row.created_at };
  }
  function toQuoteRow(q) {
    if (!q || !q.title) throw new Error('Quotation needs a title');
    var d = q.data || {};
    return { number: q.number || null, title: String(q.title).slice(0, 200), client: q.client || null, status: q.status || 'draft', currency: d.currency || 'USD', data: d, created_at: q.createdAt || null };
  }
  function fromQuoteRow(row) {
    return { remoteId: row.id, id: 'r' + row.id.slice(0, 8) + Math.random().toString(36).slice(2, 8), number: row.number, title: row.title, client: row.client || '', status: row.status || 'draft', data: row.data || {}, createdAt: row.created_at };
  }

  /* ---------------- engine (browser) ------------------------------------- */
  var SYNC = {
    enabled: function () {
      var A = window.ENGINOVA && window.ENGINOVA.auth;
      return !!(A && A.state.configured && A.state.client && A.signedIn());
    },
    lastError: null,
    queue: function () { if (!SYNC.enabled()) return; clearTimeout(SYNC._t); SYNC._t = setTimeout(SYNC.pushAll, 2000); },

    pushAll: function () {
      if (!SYNC.enabled()) return Promise.resolve();
      var c = window.ENGINOVA.auth.state.client, WS = window.ENGINOVA.workspace, uid = window.ENGINOVA.auth.state.user.id;
      var d = WS ? WS._data() : null; if (!d) return Promise.resolve();
      var jobs = [];
      d.projects.forEach(function (p) {
        if (p.remoteId) { jobs.push(c.from('projects').update(toProjectRow(p)).eq('id', p.remoteId)); }
        else jobs.push(c.from('projects').insert(toProjectRow(p)).select().single().then(function (r) {
          if (r.error) throw new Error(r.error.message);
          p.remoteId = r.data.id; WS._mark(p);
          return Promise.all((p.calcs || []).map(function (cc) {
            if (cc.remoteId) return Promise.resolve();
            return c.from('project_calculations').insert(toCalcRow(p.remoteId, cc)).select().single().then(function (cr) {
              if (cr.error) throw new Error(cr.error.message); cc.remoteId = cr.data.id; WS._mark(cc);
            });
          }).concat((p.diags || []).map(function (dg) {
            if (dg.remoteId) return Promise.resolve();
            return c.from('project_diagrams').insert(toDiagramRow(p.remoteId, dg)).select().single().then(function (dr) {
              if (dr.error) throw new Error(dr.error.message); dg.remoteId = dr.data.id; WS._mark(dg);
            });
          })));
        }));
      });
      d.equipment.forEach(function (e) {
        if (e.remoteId) return;
        jobs.push(c.from('equipment').insert(toEquipmentRow(e)).select().single().then(function (r) {
          if (r.error) throw new Error(r.error.message); e.remoteId = r.data.id; WS._mark(e);
        }));
      });
      d.quotes.forEach(function (q) {
        if (q.remoteId) { jobs.push(c.from('quotations').update(toQuoteRow(q)).eq('id', q.remoteId)); }
        else jobs.push(c.from('quotations').insert(toQuoteRow(q)).select().single().then(function (r) {
          if (r.error) throw new Error(r.error.message); q.remoteId = r.data.id; WS._mark(q);
        }));
      });
      return Promise.allSettled(jobs).then(function (out) {
        out.forEach(function (r) { if (r.status === 'rejected') SYNC.lastError = String(r.reason && r.reason.message || r.reason); });
        return { pushed: true };
      });
    },

    pull: function () {
      if (!SYNC.enabled()) return Promise.resolve({ pulled: false });
      var c = window.ENGINOVA.auth.state.client, WS = window.ENGINOVA.workspace;
      return c.from('projects').select('*').then(function (r) {
        if (r.error) throw new Error(r.error.message);
        var rows = r.data || [];
        rows.forEach(function (row) {
          var local = (WS.projects() || []).filter(function (p) { return p.remoteId === row.id; })[0];
          if (!local) { var np = fromProjectRow(row); np.calcs = []; np.diags = []; WS._addRemoteProject(np); }
        });
        return Promise.all(rows.map(function (row) {
          return Promise.all([
            c.from('project_calculations').select('*').eq('project_id', row.id),
            c.from('project_diagrams').select('*').eq('project_id', row.id)
          ]).then(function (cs) {
            var lp = (WS.projects() || []).filter(function (p) { return p.remoteId === row.id; })[0];
            if (!lp) return;
            cs[0].data.forEach(function (cr) {
              if (!lp.calcs.some(function (x) { return x.remoteId === cr.id; })) lp.calcs.unshift(fromCalcRow(cr));
            });
            cs[1].data.forEach(function (dr) {
              if (!(lp.diags || []).some(function (x) { return x.remoteId === dr.id; })) { lp.diags = lp.diags || []; lp.diags.unshift(fromDiagramRow(dr)); }
            });
          });
        })).then(function () {
          return Promise.all([
            c.from('equipment').select('*').eq('owner', window.ENGINOVA.auth.state.user.id),
            c.from('quotations').select('*')
          ]).then(function (rest) {
            rest[0].data.forEach(function (er) {
              if (!WS.equipment().some(function (x) { return x.remoteId === er.id; })) WS._addRemoteEquipment(fromEquipmentRow(er));
            });
            rest[1].data.forEach(function (qr) {
              if (!WS.quotes().some(function (x) { return x.remoteId === qr.id; })) WS._addRemoteQuote(fromQuoteRow(qr));
            });
            return { pulled: true };
          });
        });
      });
    }
  };

  var MAP = { toProjectRow: toProjectRow, fromProjectRow: fromProjectRow, toCalcRow: toCalcRow, fromCalcRow: fromCalcRow, toDiagramRow: toDiagramRow, fromDiagramRow: fromDiagramRow, toEquipmentRow: toEquipmentRow, fromEquipmentRow: fromEquipmentRow, toQuoteRow: toQuoteRow, fromQuoteRow: fromQuoteRow };
  if (typeof module !== 'undefined' && module.exports) module.exports = MAP;
  else window.ENGINOVA = Object.assign(window.ENGINOVA || {}, { sync: SYNC, syncMaps: MAP });
})();
