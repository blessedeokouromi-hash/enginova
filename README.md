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
| `account.html` | Sign in, sign up, password reset, profile and roles (Supabase) |
| `api/config.js` | Serverless endpoint handing the browser only the public URL + anon key |
| `assets/js/auth.js` | Authentication client; friendly errors; no service-role key ever |
| `assets/js/sync.js` | Syncs the on-device workspace to the signed-in account’s own rows |
| `engine/` | Node calculation library — the source of truth for all formulas, loaded directly by the pages |
| `engine/tests/` | 129 automated tests across 12 files (calculators, compatibility, quotation, diagrams, authentication) |
| `assets/css/` | Design tokens + components (light and dark) |
| `sql/schema.sql` | Supabase schema with row-level security (Stage 3) |
| `data/equipment.schema.json` | Equipment record schema with mandatory verification fields |
| `.env.example` | Environment variable template (no secrets needed in Stage 1) |

## Run locally

```bash
npm install   # no dependencies required; installs nothing
npm test      # runs the 129 engine tests with Node's built-in runner
```

Open any page directly in a browser — there is no build step.

## Deploy

The site is static and deploys to Vercel free tier: import the repository, framework
preset "Other", no environment variables required in Stage 1.

## Accounts (Supabase authentication)

- `sql/002-auth.sql` (run after `sql/schema.sql` in the Supabase SQL editor) adds: account roles on profiles
  (customer, professional, company, supplier, student), a trigger creating a profile at signup, quotation fields the
  workspace stores, a `project_diagrams` table, and row level security on it.
- Environment variables on Vercel: `SUPABASE_URL` and `SUPABASE_ANON_KEY`. The anon key is the public, publishable
  key; access control is enforced by RLS, not by hiding the key. The service-role key is never used by the site.
- Until those are set, `/api/config` reports `configured: false`, the account page says accounts are not connected
  yet, and every feature keeps working with data on the device only.

## Engineering integrity rules

1. Every result shows its formula, worked steps and assumptions.
2. Invalid inputs fail loudly with the reason; the engine never guesses.
3. Nothing on the platform is presented as a certified design or as compliance with
   a national standard. Standards support is country-selected, and unverified
   equipment data is labelled UNVERIFIED.
4. Test numbers were computed by hand and checked against the standard formulas
   (see `engine/tests/*`).
