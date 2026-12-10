# ENGINOVA — Global Engineering Intelligence

A modular engineering platform: solar design, electrical calculations, house wiring,
power systems, mechanical, civil/structural and electronics — over one shared,
tested calculation engine.

**Status: Stage 1 (foundation) live.** Two engineering modules are live with tested
calculations. The remaining departments are under construction and labelled honestly
in the interface. See `docs/DEVELOPMENT-CHECKLIST.md`.

## What is in this repository

| Path | What it is |
| --- | --- |
| `index.html` | Professional homepage with module status |
| `solar.html` | Solar module: load assessment, inverter, battery, array, PV strings, controller |
| `electrical.html` | Electrical module: Ohm's law, 3-phase power, voltage drop, breaker, power factor |
| `engine/` | Node calculation library — the source of truth for all formulas |
| `engine/tests/` | 30 automated tests (run: `npm test`) |
| `assets/js/engine.js` | Browser mirror of the engine (kept in step with `engine/`) |
| `assets/css/` | Design tokens + components (light and dark) |
| `sql/schema.sql` | Supabase schema with row-level security (Stage 3) |
| `data/equipment.schema.json` | Equipment record schema with mandatory verification fields |
| `.env.example` | Environment variable template (no secrets needed in Stage 1) |

## Run locally

```bash
npm install   # no dependencies required; installs nothing
npm test      # runs the 30 engine tests with Node's built-in runner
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
