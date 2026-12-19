# Mehfil — seating charts for Indian winter weddings

**Seat every guest in under a second. Re-plan a late RSVP by moving a handful of people, not the whole hall. Guests scan a QR and their phone points to their chair.**

Built for **WeMakeDevs Winter Hacks 2026** (problem statement: *Shaadi Seating Solver*).

![Planner](docs/screenshots/planner.png)

## What it does
- **Seats everyone in one click** with a constraint solver: elders and wheelchair users go near heaters and away from door draughts; wheelchairs only at wheelchair-clear tables (max 2 per table); households sit together; "keep apart" rules (the two uncles) are never broken; "seat together" requests are honoured.
- **Minimal-change re-planning.** A late family of 5 (Nani in a wheelchair) is seated together at a warm, clear table by moving ~3 guests, against ~115 in a fresh solve. A failed heater moves only the elders now in the cold, with their families. Moved guests are highlighted.
- **Explains every seat.** Click any chair for "why here?" (warmth, distance from the door, family, rules).
- **Warmth map + 3D view.** Heaters warm nearby tables and doors let in draughts; see it as a colour map or walk the hall in 3D.
- **Guest seat finder.** Each guest gets a QR code or a WhatsApp message. Their phone shows the table, a map and directions, plus **Find my seat**: an AirTag-style arrow and metres countdown using the compass and step counter from the entrance.
- **Any wedding.** A three-step setup (details → venue → guests by paste or CSV), several weddings saved side by side, and Excel export and printing.

| | |
|---|---|
| ![Late RSVP](docs/screenshots/late-rsvp.png) | ![3D](docs/screenshots/planner-3d.png) |
| ![Guest page](docs/screenshots/guest-page.png) | ![Find my seat](docs/screenshots/find-my-seat.png) |

## Run it
```bash
npm ci          # one dependency: qrcode-generator (MIT)
npm test        # solver tests (hard rules, minimal moves, heater failure)
npm run build   # -> dist/index.html (single self-contained file)
npm start       # serve dist/ locally
```
Routes: `#home` landing · `#plan` planner · `#new` new-wedding setup · `#/g/<payload>` guest seat page.

## Deploy (AWS Amplify)
Push this repo and connect it in **AWS Amplify → Create new app → GitHub**. `amplify.yml` installs, tests and builds, then serves `dist/`. Or drag `dist/index.html` (zipped) into **Deploy without Git**. Full steps, including phone testing: [docs/DEPLOY.md](docs/DEPLOY.md).

## How it's built
- `src/solver.js`: the seating engine (greedy family insertion → simulated annealing → family consolidation; re-plans use make-room insertion, local search restricted to affected tables, and a pass that reverts any move that doesn't pay for itself). Pure JS, so it runs unchanged in the browser and in AWS Lambda.
- `src/app.js`: planner, setup flow, sharing, guest page and Find my seat. `src/landing.js`: landing page. `src/view3d.js`: 3D view (three.js r128, loaded on demand).
- The AWS backend plan (API Gateway → Step Functions → Lambda → DynamoDB/S3, Bedrock for parsing family messages): [docs/MASTER_PLAN.md](docs/MASTER_PLAN.md). Set `window.MEHFIL_CONFIG = { apiBase }` and the planner sends solves to the API instead of solving locally.

## Docs
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md): what each part does and how to plan another wedding
- [docs/DEPLOY.md](docs/DEPLOY.md): Amplify hosting and using it on phones
- [docs/MASTER_PLAN.md](docs/MASTER_PLAN.md): full build plan, AWS architecture, demo-video script

## Credits
qrcode-generator by Kazuhiko Arase (MIT) · three.js (MIT) · fonts Fraunces, Inter, Space Grotesk, JetBrains Mono, Caveat (SIL OFL, Google Fonts) · visual style inspired by seatplan.io; all code, copy and illustrations are original. Sample guests are fictional.

**AI coding tools used:** _fill in before submitting (e.g. Claude, Codex)_.

MIT licence.
