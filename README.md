<div align="center">

# Mehfil

### Seating charts for Indian winter weddings

Seat 128 guests in under a second. Re-plan a late RSVP by moving 3 people, not the whole hall.
Guests scan a QR code and their phone points them to their chair.

[![Live demo](https://img.shields.io/badge/Live%20demo-mehfil.amplify.app-F07050?style=for-the-badge)](https://mehfil.amplify.app/)
[![Hosted on AWS Amplify](https://img.shields.io/badge/Hosted%20on-AWS%20Amplify-FF9900?style=for-the-badge&logo=awsamplify&logoColor=white)](https://mehfil.amplify.app/)

[![CI](https://github.com/axnav28/mehfil/actions/workflows/ci.yml/badge.svg)](https://github.com/axnav28/mehfil/actions/workflows/ci.yml)
![Vanilla JS](https://img.shields.io/badge/vanilla-JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Dependencies](https://img.shields.io/badge/runtime%20dependencies-1-brightgreen)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**[Open the app](https://mehfil.amplify.app/)** · **[Watch the demo video](https://www.youtube.com/watch?v=61dQdww457M)** · **[User guide](docs/USER_GUIDE.md)**

Built for **WeMakeDevs Winter Hacks 2026 — Bharat Builds #3** · Problem statement: *Shaadi Seating Solver*

![Mehfil planner](docs/screenshots/planner.png)

</div>

---

## Contents

- [The problem](#the-problem)
- [What Mehfil does](#what-mehfil-does)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Architecture on AWS](#architecture-on-aws)
- [Quick start](#quick-start)
- [Deploy](#deploy)
- [Project structure](#project-structure)
- [Tests](#tests)
- [Roadmap](#roadmap)
- [AI coding tools used](#ai-coding-tools-used)
- [Credits and licence](#credits-and-licence)

## The problem

A December wedding in a marquee. About 400 guests. Nani can't sit by the door draught, Nana needs room for his wheelchair, and two uncles must never share a table. Families sit together, the bride's and groom's sides stay balanced, and on the morning of the wedding a family of five RSVPs late.

Most families plan this on paper and redraw it every time something changes. General seating tools treat every guest the same, and a late change usually means re-seating the whole hall.

## What Mehfil does

| | Feature | What it means |
|---|---|---|
| 🪑 | **One-click seating** | A constraint solver seats every guest with **zero broken rules**: households together, "keep apart" and "seat together" honoured, wheelchair users only at tables with clear space (max 2 per table). |
| 🔥 | **Warmth model** | Heaters warm nearby seats and doors let in draughts. Elders are kept in warm spots, and the warmth map shows the whole hall as a colour map. |
| 🔁 | **Minimal-change re-planning** | A late family of 5 is seated together by moving **about 3 guests**, against about 115 in a fresh solve. A failed heater moves only the elders now in the cold, with their families. Every version is saved and can be restored. |
| 💬 | **Explains every seat** | Click any chair to see why that guest is there: warmth, distance from the door, family and rules. |
| 🧊 | **3D view** | Walk the hall in 3D, orbit and pick seats. |
| 📱 | **Guest seat finder** | Each guest gets a QR code or a WhatsApp message with their table and seat. No app or login. **Find my seat** turns the phone into an AirTag-style guide, using the compass and step counter to point an arrow to the chair. |
| 🗂️ | **Any wedding** | A three-step setup (details → venue → guests). Banquet hall, marquee and courtyard venues; guest lists pasted or imported from CSV; several weddings saved side by side; CSV export and print. |

## Screenshots

| Late RSVP re-plan | 3D view |
|---|---|
| ![Late RSVP](docs/screenshots/late-rsvp.png) | ![3D view](docs/screenshots/planner-3d.png) |
| **Guest page** | **Find my seat** |
| ![Guest page](docs/screenshots/guest-page.png) | ![Find my seat](docs/screenshots/find-my-seat.png) |
| **Landing page** | **New wedding setup** |
| ![Landing page](docs/screenshots/landing.png) | ![New wedding](docs/screenshots/new-wedding.png) |

## How it works

**The solver** (`src/solver.js`, pure JavaScript, no dependencies):

1. **Greedy insertion.** Each family is placed, as a group, into the best open seats.
2. **Simulated annealing.** Guests are swapped and moved to lower a cost function that weighs hard rules (100,000), elders in the cold (400), split families (60), "together" requests (60), side balance and comfort.
3. **Family consolidation.** A final pass pulls split households back together.

**Re-planning** does not start from scratch. It makes room for new guests by inserting them where the fewest people need to move, runs local search only on the affected tables, then reverts any move that doesn't pay for itself. Each moved guest costs extra (more for an elder), so the plan stays close to what families were already told.

**The warmth model** treats each heater as a Gaussian heat source and each door as a draught, so every seat gets a warmth score. The solver uses it, the warmth map draws it, and "why here?" explains it.

**Find my seat** reads the phone's compass (calibrated by facing the stage) and counts steps with an adaptive step detector. It moves an arrow along an A* route on a 0.5 m grid from the entrance to the chair. Phones without sensors get a simulator mode.

## Architecture on AWS

**Live today.** The whole app is one self-contained `index.html`, built and tested by AWS Amplify and served worldwide through CloudFront. The solver runs in the guest's own browser, so the app still works when venue Wi-Fi is weak.

```mermaid
flowchart LR
  GH[GitHub repo] -->|push| AMP[AWS Amplify Hosting<br/>npm ci → test → build]
  AMP --> CF[Amazon CloudFront CDN]
  CF --> P[Planner<br/>laptop]
  CF --> G[Guest page<br/>phone via QR]
```

**Backend-ready.** The same solver code is written to run unchanged in AWS Lambda. Set `window.MEHFIL_CONFIG = { apiBase }`, and the planner sends solves and re-plans to `POST /solve` and `POST /replan` instead of solving locally. The planned backend is designed in [docs/MASTER_PLAN.md](docs/MASTER_PLAN.md): API Gateway → Step Functions → Lambda, with DynamoDB and S3 for plans and Amazon Bedrock to turn family WhatsApp messages into seating rules.

## Quick start

Needs Node.js 20 or later.

```bash
git clone https://github.com/axnav28/mehfil.git
cd mehfil
npm ci          # one dependency: qrcode-generator (MIT)
npm test        # solver tests
npm run build   # → dist/index.html, a single self-contained file
npm start       # serve dist/ locally
```

| Route | Page |
|---|---|
| `#home` | Landing page |
| `#plan` | Seating planner |
| `#new` | New wedding setup |
| `#/g/<payload>` | A guest's seat page (opened from their QR code) |

## Deploy

**AWS Amplify (recommended).** In the AWS Console, open **AWS Amplify → Create new app → GitHub**, pick this repo and the `main` branch. [`amplify.yml`](amplify.yml) installs, tests and builds, then serves `dist/`. Every push redeploys.

**Without Git.** Zip `dist/index.html` and drag it into **Amplify → Deploy without Git**.

Full steps, including testing on phones: [docs/DEPLOY.md](docs/DEPLOY.md).

## Project structure

```
mehfil/
├── src/
│   ├── solver.js         # seating engine: solve, re-plan, explain, warmth model
│   ├── solver.test.js    # solver tests
│   ├── data.js           # venue templates (hall, marquee, courtyard) and sample guests
│   ├── app.js            # planner, setup, sharing, guest page, Find my seat
│   ├── landing.js/.css   # landing page
│   ├── view3d.js         # 3D view (three.js r128, loaded on demand)
│   ├── icons.js          # icon set
│   ├── styles.css        # planner styles
│   └── index.template.html
├── dist/index.html       # built app (committed for drag-and-drop deploys)
├── docs/                 # user guide, deploy guide, build plan, screenshots
├── build.mjs             # inlines everything into one HTML file
├── amplify.yml           # AWS Amplify build settings
└── .github/workflows/    # CI: install, test, build on every push
```

## Tests

`npm test` runs the solver against the 395-guest marquee sample and checks that:

- no hard rule is broken and every guest has exactly one unique seat
- the two uncles are never at the same table
- a late RSVP moves at most 12 guests
- a failed heater still leaves zero hard-rule breaks

CI runs the tests and the build on every push.

| Sample venue | Guests | Hard-rule breaks | Elders warm | Families together |
|---|---|---|---|---|
| Banquet hall | 128 | 0 | 16 / 16 | 40 / 40 |
| Courtyard | 108 | 0 | 12 / 12 | 35 / 35 |
| Marquee | 395 | 0 | — | — |

## Roadmap

- [ ] Lambda + API Gateway backend, using the hooks already in the planner
- [ ] Plans saved in DynamoDB, so a guest's QR always shows their latest seat
- [ ] Amazon Bedrock to read family WhatsApp messages and propose rules
- [ ] Shared editing for the bride's and groom's families
- [ ] Hindi and regional language support for guest pages

## AI coding tools used

This project was built with **Claude (Anthropic)**, used for design, code, tests and documentation, with the team directing and reviewing the work.

## Credits and licence

- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT)
- [three.js](https://threejs.org/) (MIT)
- Fonts: Fraunces, Inter, Space Grotesk, JetBrains Mono, Caveat (SIL OFL, via Google Fonts)
- Visual style inspired by seatplan.io; all code, copy and illustrations are original
- All sample guests are fictional

Released under the [MIT licence](LICENSE). 
