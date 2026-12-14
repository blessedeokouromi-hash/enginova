# ENGINOVA development checklist

Staged build order from the master brief. Stage status: [x] done · [~] started · [ ] todo

## Stage 1 — Foundation (done 2026-12-10)
- [x] Repository, folder structure, README with setup + deploy instructions
- [x] Design system: tokens.css (light/dark), main.css components, professional homepage
- [x] Shared calculation engine `/engine`: units, validation, electrical, solar
- [x] 30 automated tests (node --test) against hand-verified reference values — all passing
- [x] Solar calculator page (live module): load assessment, inverter, battery bank, array, PV strings, charge controller
- [x] Electrical calculator page (live module): Ohm's law, three-phase power, voltage drop + cable selection, breaker sizing, power factor correction
- [x] Database schema `sql/schema.sql` (Supabase, RLS) and equipment record schema
- [x] Honest status labels: live modules marked live, the rest marked in build / planned
- [x] Engineering disclosure on every page: estimates, never certified designs, never invented standards

## Stage 2 — Departments on the engine (done 2026-12-14)
- [x] House wiring: room-by-room loads, circuit schedule, main breaker, cable estimate, DB sizing
- [x] Power systems: generator sizing with starting loads, phase balance, transformer sizing, earth-rod estimate
- [x] Mechanical: force, torque, pressure, work, power, motion, pipe flow, Reynolds, heat, gas law, pump power
- [x] Civil/structural: areas, concrete volumes, mix materials, block counts, rebar weight, cost estimate (labelled estimates)
- [x] Electronics: resistor/capacitor networks, divider, reactance/impedance, LED resistor, RC time constant, 4-band colour code
- [x] Each module shipped with its own test file before its page went live: 91 passing tests across 7 files
- [x] Architecture fix: /engine files are now directly browser-loadable (UMD footers); the hand-maintained mirror assets/js/engine.js was removed, so pages run the exact tested source

## Stage 3 — Platform
- [~] Project management (DONE 2026-12-14: projects.html — create/duplicate/delete/rename, saved calculations from all 7 calculator pages via the save bar in assets/js/workspace.js, JSON export/import; stored in browser localStorage, shape matches sql/schema.sql so Supabase sync can drop in later)
- [~] Equipment library with compatibility checking (DONE 2026-12-14: equipment.html + engine/compatibility.js — PV string window, input current, array power, battery voltage/charge/discharge checks; every spec comes from the user, missing specs report "unknown", records start unverified; engine tested in engine/tests/compatibility.test.js)
- [~] Quotation generator (DONE 2026-12-14: quote.html + engine/quotation.js — line items, labour/transport/other, margin, discount, tax, printable document, saved drafts with status draft/sent/approved/rejected; PDF via browser print; tested in engine/tests/quotation.test.js)
- [~] Professional report generator (DONE 2026-12-14: report.html — printable per-calculation report with inputs, result, formula, steps, assumptions and an explicit validation statement; reachable from every saved calculation)
- [~] Authentication (Supabase) + project ownership — client shipped 2026-12-14: account.html (sign in / sign up with the five account roles / forgot + reset password / profile), assets/js/auth.js (public keys only, from api/config.js server env; honest "not connected" state until then), assets/js/sync.js (workspace → signed-in user's own rows, RLS-protected), sql/002-auth.sql (roles on profiles, profile trigger at signup, quotation fields, project_diagrams table + RLS), 9 new tests, suite 129/129; plus a browser-scope regression fix: engine modules redeclared top-level const validateMod/num, which killed every calculator page in real browsers since Stage 2 (found by opening the live solar page, fixed to var, 2 new tests, suite 131/131). **PENDING USER:** create the dedicated ENGINOVA Supabase project, run sql/schema.sql then sql/002-auth.sql in its SQL editor, set SUPABASE_URL + SUPABASE_ANON_KEY as Vercel environment variables, set Auth → URL config (Site URL https://enginova-ten.vercel.app, redirect https://enginova-ten.vercel.app/account.html). Then live-verify signup, email confirmation, login, logout, recovery and RLS isolation before the item is marked done.
- [~] SVG diagram generator (DONE 2026-12-14: engine/diagrams.js + diagrams.html workspace — solar single-line, electrical radial circuit, distribution-board layout, basic electronics schematic; every rating comes from the user's specs or equipment records, missing specs are drawn and labelled "not specified"; classification limited to educational/preliminary — the app can never mark a diagram professionally validated; validateDiagram() rejects any number not in the provided specs, missing disclaimers, NaN/undefined; zoom, pan, save to project, SVG/PNG export; tested in engine/tests/diagrams.test.js)
- [ ] Engineering AI assistant (modular, optional, never overrides validation)
- [ ] Country/standard selector wired through every module
- [ ] Rate limiting, monitoring hooks, backup strategy

## Standing rules
- Never invent data, equipment specs, prices or compliance claims.
- Every number shown carries formula, steps, assumptions.
- Ads stay modular and never touch calculation flows.
- Budget stays at $0: free tiers only.
