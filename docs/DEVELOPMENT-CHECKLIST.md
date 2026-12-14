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
- [ ] Authentication (Supabase) + project ownership
- [ ] Project management: create, save calculations, duplicate, history
- [ ] Equipment library with compatibility checking (solar first)
- [ ] SVG diagram generator (solar single-line diagram first)
- [ ] Quotation generator + PDF export
- [ ] Professional report generator with validation status and limitations stated
- [ ] Engineering AI assistant (modular, optional, never overrides validation)
- [ ] Country/standard selector wired through every module
- [ ] Rate limiting, monitoring hooks, backup strategy

## Standing rules
- Never invent data, equipment specs, prices or compliance claims.
- Every number shown carries formula, steps, assumptions.
- Ads stay modular and never touch calculation flows.
- Budget stays at $0: free tiers only.
