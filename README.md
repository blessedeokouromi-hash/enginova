# ENGINOVA — Global Engineering Intelligence

A modular engineering platform: solar design, electrical calculations, house wiring,
power systems, mechanical, civil/structural and electronics — over one shared,
tested calculation engine.

**Status: Stages 1–2 live.** Seven departments run tested calculations: solar,
electrical, house wiring, power systems, mechanical, civil/structural and electronics.
The platform stages (accounts, projects, equipment library, quotations, reports, AI
assistant) follow. See `docs/DEVELOPMENT-CHECKLIST.md`.

## What is in this repository

| Path | What it is |
| --- | --- |
| `index.html` | Professional homepage with module status |
| `solar.html` | Solar module: load assessment, inverter, battery, array, PV strings, controller |
| `electrical.html` | Electrical module: Ohm's law, 3-phase power, voltage drop, breaker, power factor |
| `wiring.html` | House wiring: room loads, circuit schedule, main breaker, cable estimate, DB |
| `power.html` | Power systems: generator sizing, phase balance, transformer, earth rod |
| `mechanical.html` | Mechanical: force, torque, pressure, work/power, motion, pipe flow, heat, gases, pumps |
| `civil.html` | Civil/structural: areas, concrete quantities and mixes, blocks, rebar, cost estimate |
| `electronics.html` | Electronics: resistor/capacitor networks, divider, reactance, LED resistor, colour code |
| `projects.html` | Workspace: projects, saved calculations, equipment records, quotations, JSON export/import |
| `equipment.html` | Equipment library with datasheet-based records and compatibility checks |
| `quote.html` | Quotation generator: items, costs, margin/discount/tax, printable document |
| `report.html` | Printable engineering report per saved calculation with validation statement |
| `diagrams.html` | Diagram workspace: solar single-line, electrical, DB and electronics SVGs from user specs; zoom, save, SVG/PNG export |
| `engine/` | Node calculation library — the source of truth for all formulas, loaded directly by the pages |
| `engine/tests/` | 120 automated tests across 10 files (run: `npm test`) |
| `assets/css/` | Design tokens + components (light and dark) |
| `sql/schema.sql` | Supabase schema with row-level security (Stage 3) |
| `data/equipment.schema.json` | Equipment record schema with mandatory verification fields |
| `.env.example` | Environment variable template (no secrets needed in Stage 1) |

## Run locally

```bash
npm install   # no dependencies required; installs nothing
npm test      # runs the 120 engine tests with Node's built-in runner
```

Open any page directly in a browser — there is no build step.

## Deploy

The site is static and deploys to Vercel free tier: import the repository, framework
preset "Other", no environment variables required in Stage 1.

## Engineering integrity rules

1. Every result shows its formula, worked steps and assumptions.
2. Invalid inputs fail loudly with the reason; the engine never guesses.
3. Nothing on the platform is presented as a certified design or as compliance with
   a national standard. Standards support is country-selected, and unverified
   equipment data is labelled UNVERIFIED.
4. Test numbers were computed by hand and checked against the standard formulas
   (see `engine/tests/*`).
