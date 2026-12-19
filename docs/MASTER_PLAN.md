# MEHFIL — Shaadi Seating Solver · Master Build Plan

> **Repo layout note:** the working app now lives at the repo root (`src/`, `build.mjs`, `dist/`, `amplify.yml`); wherever this plan says `prototype/`, read the repo root.

> **For the coding agent (Codex / Claude Code):** read this whole file before writing code. Build in the phase order in §12, and don't skip the acceptance checks at the end of each phase. A **working prototype already exists in `prototype/`** (planner, solver, late-RSVP re-plan, QR codes, phone seat finder, all tested). **Do not rewrite it in React or any other framework.** Your job is to split it into modules, put the solver behind AWS (API Gateway → Step Functions → Lambda → DynamoDB/S3), host it on Amplify, make guest links live (short codes), and add Bedrock rule parsing. Working beats polished.

---

## 0. Hard facts and the deadline

| Item | Value |
|---|---|
| Event | WeMakeDevs **Winter Hacks** (Bharat Builds #3) × AWS Builder Center |
| Deadline | **Sun 20 Dec 2026, 23:59 IST.** Target "submitted" by **21:00 IST** to leave buffer. |
| Submit | Public GitHub repo + short write-up (problem, build, where AWS fits, **AI coding tools used**) + **YouTube video < 3:00**, public or unlisted, that **opens when signed out** |
| Judging | 1) Idea & impact this season 2) **Built on AWS: must be visible in the video**, naming it in the write-up doesn't count 3) Design & usability 4) Execution ("does it work?") 5) Demo video |
| Originality | All commits after 17 Dec 2026, 08:00 IST. Credit libraries + licences (qrcode-generator, MIT). List AI tools in the write-up. |
| No live demo | **The video is the product.** Everything below serves the 3-minute video. |
| Team | 3 people: **A = Backend/AWS**, **B = Frontend/Product**, **C = Demo/Video/Write-up + QA on real phones** |

What judges rewarded last time: *"a small problem solved well"*, products that felt real (piloted), and demos that show the product **handling something going wrong**. Over 330 teams used Bedrock, so AI is not our differentiator. **Our differentiators are the solver quality, "why is Dadaji at T25?" explanations, minimal-change re-planning, and the AirTag-style seat finder on a real phone.**

---

## 1. Product in one paragraph

**Mehfil** seats 400 guests at a winter Indian wedding. You drag tables, heaters and doors onto a floor plan (seatplan.io-style editor) and see a live **warmth map**. One click seats everyone, under constraints: elders and wheelchair users get warm seats away from door draughts, wheelchairs go only at wheelchair-clear tables (max 2 per table), families stay together, "keep apart" pairs (the two uncles) are never at one table, and "seat together" requests are honoured. When a family RSVPs late or a heater fails, Mehfil **re-plans with the fewest moves** and highlights exactly who moved and why. Every guest gets a **QR code** that opens their seat on their own phone: a venue map, walking directions, and a **Precision Find** screen (big arrow + metres countdown, like finding an AirTag) driven by the phone's compass and step counter from the entrance.

### The three demo "hero moments" (all already work in the prototype)
1. **Auto-seat 395 guests in ~0.3 s**: 0 hard rules broken, 39/39 elders warm, 115/115 families together.
2. **Late RSVP**: the Gupta family of 5 (Nani, 82, wheelchair) are all seated together at a warm wheelchair-clear table; **only 5–6 guests move** (one family shifted as a block) vs **~370 in a fresh solve**. Moves are highlighted with arrows.
3. **Heater 6 fails**: warmth is recomputed; **only ~3–7 guests move** (an elder with family) and every elder is warm again.
Plus: **Guest scans QR → Precision Find → "You're here"** on a real phone.

---

## 2. What is already built (`prototype/`)

```
prototype/
  src/solver.js        # pure JS solver (browser + Node/Lambda). solve, replan, explainGuest, scorePlan, tableSeatPositions, warmthAt
  src/solver.test.js   # node tests: hard=0, everyone seated, late RSVP moves<=12, heater fail, explanations
  src/data.js          # deterministic demo wedding: 395 guests, 44 tables (436 chairs), 10 heaters, 3 doors, 3 rules, late Gupta family
  src/app.js           # planner UI + guest phone view + precision find (vanilla JS, no framework)
  src/landing.js       # landing page (#home): seatplan-style, illustrations, live solver numbers, templates
  src/landing.css
  src/icons.js         # hand-drawn line icon set (no emoji icons anywhere in the UI)
  src/styles.css
  src/index.template.html
  build.py             # inlines everything into dist/index.html (single file, 184 KB, works offline)
  dist/index.html      # built app
```

Run: `cd prototype && npm i && node src/solver.test.js && python3 build.py && open dist/index.html`.

Routing: `#home` (or empty) = landing page; `#plan` = planner; `#/g/<payload>` = guest view. Today `<payload>` is the seat data itself (base64url JSON, ~280 chars), so links work with **no backend**. Production adds **short live links** `/s/<code>` (§7.4). **Keep the payload mode as an offline fallback.**

`window.MEHFIL_CONFIG = { apiBase }`: when `apiBase` is set, the planner already calls `POST {apiBase}/solve` and `POST {apiBase}/replan` instead of the local solver (see `runPipeline()` / `remote()` in app.js). The header chip switches from "⚡ Local engine" to "☁ AWS: Step Functions".

---

## 3. Final architecture

```
                         ┌──────────────────────── AWS (ap-south-1, Mumbai) ────────────────────────┐
 Planner (browser) ──►   │ Amplify Hosting (static: index.html + assets, HTTPS, custom domain opt.) │
 Guest phone      ──►    │                                                                           │
                         │ API Gateway (HTTP API)                                                    │
                         │   POST /events/{id}/solve   ─┐                                            │
                         │   POST /events/{id}/replan  ─┼─► Step Functions EXPRESS (StartSyncExecution)│
                         │                              │    Validate λ → Solve λ → Improve λ →        │
                         │                              │    Explain λ → Persist (DynamoDB SDK task)   │
                         │                              │    → Publish λ (guest codes + S3 manifest)   │
                         │   GET  /events/{id}          ──► api λ (read event, latest plan)           │
                         │   PUT  /events/{id}          ──► api λ (save venue/guests/rules)           │
                         │   GET  /s/{code}             ──► guest λ (live seat for a guest code)      │
                         │   POST /rules/parse          ──► rules λ → Amazon Bedrock (Claude Haiku)   │
                         │                                    (falls back to regex parser on error)  │
                         │ DynamoDB  mehfil (single table)   S3  mehfil-artifacts (QR pack PDF/JSON) │
                         │ CloudWatch Logs + X-Ray on the state machine                              │
                         └───────────────────────────────────────────────────────────────────────────┘
```

**Why this shape (say this in the video):** Step Functions makes each stage of the solve **visible and retryable**. In the video we show the execution graph turning green: *Validate → Solve → Improve → Explain → Persist → Publish*. A stage that fails retries without re-running the whole solve. Express workflows plus Lambda scale to zero, so the whole build costs ≈ $0 when idle.

**IaC:** AWS SAM (`template.yaml`), one `sam deploy`. Amplify Hosting is set up by connecting the GitHub repo in the console (2 minutes) or with manual zip deploy. Don't spend time on Amplify Gen 2 backends; the backend is SAM.

Runtime: **Node.js 20.x, arm64**, 512 MB memory (the solver is CPU-bound; 512 MB gives a faster CPU than 128 MB), timeout 15 s.

---

## 4. Repository layout (final)

```
mehfil/
  README.md                    # what/why, architecture diagram, run locally, deploy, demo video link, credits
  WRITEUP.md                   # submission write-up (§13)
  LICENSE                      # MIT
  .github/workflows/ci.yml     # node tests + build on push
  frontend/
    src/ (moved from prototype/src: app.js split into modules, see §8)
    build.py → or build.mjs     # keep single-file output: dist/index.html
    dist/
  solver/
    solver.js                  # SAME FILE used by frontend (copied at build) and Lambda
    data.js
    solver.test.js
    package.json
  backend/
    template.yaml              # SAM
    statemachine/solve.asl.json
    functions/
      validate/index.mjs
      solve/index.mjs
      improve/index.mjs
      explain/index.mjs
      publish/index.mjs
      api/index.mjs            # GET/PUT event
      guest/index.mjs          # GET /s/{code}
      rules/index.mjs          # POST /rules/parse (Bedrock)
    shared/                    # ddb.mjs, http.mjs, codes.mjs (+ copy of solver.js at build)
    events/                    # sample event JSON for `sam local invoke`
    tests/
  docs/
    architecture.png           # exported diagram for README + video
    demo-script.md
    screenshots/
```

The solver must be **one source of truth**: `solver/solver.js`. The build copies it into `frontend` (inlined) and into each Lambda's bundle (`backend/shared/solver.js`) via a `scripts/sync-solver.sh`. CI fails if the copies differ.

---

## 5. Data model

### 5.1 Domain objects (JSON, identical in browser, API and Lambda)

```ts
Venue  = { name, w, h,                               // metres
           entrance:{x,y,name}, stage:{x,y,w,h,name}, dance:{...}, buffet:{...},
           heaters:[{id,name,x,y,on:boolean}],
           doors:[{id,name,x,y,strength:0..1}],     // draught sources
           tables:[{id,name,x,y,shape:'round'|'rect',seats,r?,w?,h?,accessible:boolean,disabled?}] }
Guest  = { id, name, short?, party, side:'bride'|'groom', age:'elder'|'adult'|'child',
           wheelchair:boolean, rsvp:'yes'|'no'|'maybe', pinned:boolean, late?:boolean, code? }
Rule   = { id, type:'apart'|'together', a:guestId, b:guestId, note? }
Plan   = { assignments:{ [guestId]:{tableId, seat} }, metrics, moves:[{guestId,from,to}], added:[guestId] }
Event  = { id, couple, title, date, city, venue, guests, rules, latestVersion }
```

### 5.2 DynamoDB single table `mehfil` (on-demand billing)

| PK | SK | Attributes |
|---|---|---|
| `EVENT#<eventId>` | `META` | couple, title, date, city, venue (map), rules (list), latestVersion (number), updatedAt |
| `EVENT#<eventId>` | `GUESTS` | guests (list). 400 guests ≈ 60 KB, under the 400 KB item limit. Fine for the hackathon. |
| `EVENT#<eventId>` | `PLAN#0001` … | assignments, metrics, moves, added, label, createdAt, executionArn |
| `CODE#<code>` | `CODE` | eventId, guestId (one item per guest; code = 7 chars base32, unguessable) |

GSI: none needed. Guest lookup = `GetItem(CODE#x)` → `GetItem(EVENT#…, META)` → `GetItem(EVENT#…, PLAN#<latest>)`. Three reads, cheap. Cache the latest plan in Lambda memory for 10 s.

**Demo event id:** `ananya-rohan-2027`. Seed it with `backend/scripts/seed.mjs`, which uses `solver/data.js`.

---

## 6. Solver specification (already implemented; do not change behaviour without re-running the tests)

**Model.** Guests are grouped by `party` (household). Tables have capacity and an `accessible` flag. Warmth for each table centre:
`warmth = clamp(0.28 + 0.72·min(1, Σ_heaters_on exp(−d²/(2·2.6²))) − max_doors strength·exp(−d²/(2·4.2²)), 0, 1)`.

**Cost (minimise).** Weights live in `W` in solver.js.

| Term | Weight | Type |
|---|---|---|
| Table over capacity, keep-apart pair at the same table, wheelchair at a non-accessible table, >2 wheelchairs at a table | 100 000 each | hard |
| Elder or wheelchair user at a table with warmth < 0.5 (draught zone) | 400 | near-hard |
| Warmth: `10 × need × (1 − warmth)`, need = elder 10 (+4 if wheelchair), wheelchair 8, child 3, adult 1 | 10 | soft |
| Family split: 60 × (tables used − minimum tables possible) | 60 | soft |
| Seat-together rule broken | 60 | soft |
| Bride/groom side mixing: 1.5 × minority count | 1.5 | soft |
| Re-plan only: each moved guest 25 (+15 if elder) | 25 | change |

**Algorithm.**
1. `solve`: pinned guests are locked → greedy party insertion (hardest parties first: wheelchair, elders, apart-rules, size) → simulated annealing (≈ 220 × n iterations; moves are single move / swap / whole-family block move with random eviction) → `consolidateParties` (reunites split families when that strictly lowers cost). ~0.25 s for 400 guests.
2. `replan(input, prevPlan)` = **minimal change**: start from the previous plan; un-seat only guests who are new, on removed tables, or now break hard rules; insert them with **make-room insertion** (try every table, bump the cheapest family block from it to tables with room, pick the lowest total Δcost including move penalties); elders now in the cold get a make-room move with their family; annealing is **restricted to guests on touched tables** at low temperature; `polishMoves` reverts any move that doesn't pay for itself. Seat numbers are kept for everyone who didn't change tables (seat cards stay valid). ~0.05–0.1 s.
3. `explainGuest` returns human sentences: warmth + nearest heater, door distance, family together, wheelchair-clear, kept apart from X (at T#), together with Y, side mix, "moved in last re-plan from T# to make room".

**Tests that must keep passing** (`node solver/solver.test.js`): hard = 0; all seated; seats unique; uncles apart; late RSVP hard = 0, 400 seated, **moves ≤ 12**, seat numbers kept; heater failure hard = 0. Add: a test that runs all 10 single-heater failures (each hard = 0, elders warm ≥ elders − 2), and a 1 000-guest scale test finishing in < 3 s in Lambda.

**Step Functions split of the solver** (all in the same solver.js; expose these extra pure functions):
- `validate(input)` → `{ok, issues[], counts}` (guests > chairs, unknown rule ids, wheelchairs > 2 × accessible tables, duplicate ids). If `ok=false`, the state machine goes to a `Fail` state with a readable cause; the UI shows it.
- `construct(input, prevPlan?)` → plan after greedy / make-room insertion (no annealing).
- `improve(input, plan, prevPlan?, opts)` → annealing + consolidate/polish.
- `explainAll(input, plan)` → `{guestId: string[]}` for the first 50 "interesting" guests (elders, wheelchair, moved, late) plus counts. The rest are computed on demand in `/s/{code}`.
Refactor `solve` and `replan` to call these, so local and cloud results are identical given the same seed.

---

## 7. Backend (Person A)

### 7.1 SAM template essentials (`backend/template.yaml`)
- `Globals.Function`: `Runtime: nodejs20.x`, `Architectures: [arm64]`, `MemorySize: 512`, `Timeout: 15`, `Tracing: Active`, env `TABLE=!Ref Table`, `BUCKET=!Ref Bucket`.
- `Table`: `AWS::DynamoDB::Table`, `PK`/`SK` strings, `PAY_PER_REQUEST`.
- `Bucket`: private S3 bucket; CORS GET from the Amplify domain.
- Functions: `ValidateFn, SolveFn (construct), ImproveFn, ExplainFn, PublishFn, ApiFn, GuestFn, RulesFn`. Least-privilege policies: `DynamoDBCrudPolicy`, `S3CrudPolicy` for Publish, and `bedrock:InvokeModel` on the chosen model ARN for RulesFn.
- `SolveStateMachine`: `AWS::Serverless::StateMachine`, `Type: EXPRESS`, `DefinitionUri: statemachine/solve.asl.json`, `DefinitionSubstitutions` for function ARNs and table name, logging to a CloudWatch log group (level ALL, include execution data: needed to show it in the console).
- `HttpApi`: `AWS::Serverless::HttpApi` with CORS `AllowOrigins: ['*']` for the hackathon (tighten to the Amplify domain if time allows). Routes:
  - `POST /events/{id}/solve` and `/replan` → **direct integration** `StepFunctions-StartSyncExecution` (`IntegrationSubtype`), `RequestParameters: { StateMachineArn, Input: $request.body }`, plus a role allowing `states:StartSyncExecution`. If the direct integration fights you for more than 30 minutes, fall back to a tiny `RunFn` Lambda that calls `StartSyncExecution` and unwraps `output`.
  - `GET/PUT /events/{id}` → ApiFn. `GET /s/{code}` → GuestFn. `POST /rules/parse` → RulesFn.
- Outputs: `ApiUrl`, `StateMachineArn`, `TableName`.

### 7.2 State machine `solve.asl.json` (Express)

```
StartAt: Validate
Validate (Task λ ValidateFn) → Choice IsValid?
   false → Fail {Error:"InvalidInput", Cause.$: "$.issues"}
   true  → Construct (Task λ SolveFn)            Retry: Lambda.ServiceException/TooManyRequests ×2, backoff 2
         → Improve   (Task λ ImproveFn)          Retry same; Catch States.ALL → UseConstructOnly (Pass: plan = constructed plan) → Explain
         → Explain   (Task λ ExplainFn)
         → Persist   (Task arn:aws:states:::dynamodb:putItem — PLAN#<version>, no Lambda)
         → Publish   (Task λ PublishFn: ensure CODE# items for new guests, bump META.latestVersion, write s3://…/events/<id>/v<ver>/manifest.json)
         → Succeed
```
Input: `{ eventId, mode:'solve'|'replan', venue, guests, rules, pins, prevPlan? , label }`. Each Lambda returns the input object merged with its own output (`$.plan`, `$.metrics`, `$.explanations`, `$.version`). Keep payloads < 256 KB: 400 guests ≈ 120 KB with plan. If it gets close, store guests in DynamoDB and pass only `eventId`.

The version number comes from an atomic counter: ValidateFn does `UpdateItem META SET latestVersion = latestVersion + 1` with ReturnValues and passes `$.version`. Publish makes it visible.

**Response to the browser:** `{ plan:{assignments, moves, added, metrics}, version, executionArn, stages:[{name, ms}] }`. Make the UI pipeline display the **real per-stage ms** from `stages` (each Lambda adds `{name, ms}`).

### 7.3 Lambdas (all ESM `.mjs`, AWS SDK v3, no other dependencies except the shared solver)
- `validate`: calls `solver.validate`, bumps the version counter.
- `solve` (construct), `improve`, `explain`: thin wrappers over the solver functions. Seed: fixed (`7`) so results reproduce.
- `publish`: for every guest without a code, generate `crypto.randomBytes`→base32 (7 chars), `BatchWriteItem` CODE items (25 per batch); add the code to the guest record; update META `latestVersion`; write the manifest to S3 (`{version, codes:{guestId:code}}`); return `codes`.
- `api`: `GET /events/{id}` returns META + GUESTS + latest PLAN; `PUT /events/{id}` saves venue/guests/rules (validate shape; reject > 2 000 guests).
- `guest` `GET /s/{code}`: resolve code → guest → latest plan → `{ event:{couple,title,date}, guest:{name, firstName}, table:{id,name}, seat, family:[firstNames at same table], warmth, accessible, version, updatedAt, venue (compact) }`. Header `Cache-Control: no-store`. **Unknown code → 404 JSON** (the UI shows "This seat link is damaged…"). This is what makes the printed QR **live**: if the seat changes, the same QR shows the new seat. Put this in the video.
- `rules` `POST /rules/parse` `{eventId, text}`: send Bedrock (Anthropic Claude Haiku via `InvokeModel` / Converse API, region ap-south-1 or us-east-1 if unavailable) the guest names list (names + short aliases only) and the text. Tool/JSON output schema: `[{type:'apart'|'together'|'wheelchair'|'elder', a:guestId, b?:guestId, quote}]`. **Validate every returned id exists.** On any error or empty result, run the regex parser (port `parseRulesOffline` from app.js to `solver/rules.js`) and return `{source:'fallback'}`. Never block the demo on Bedrock quota.

### 7.4 Seeding and local testing
- `backend/scripts/seed.mjs <ApiUrl>`: PUT the demo event from `solver/data.js`, then POST solve.
- `sam build && sam local invoke ValidateFn -e events/solve.json` for each function.
- `backend/tests/api.test.mjs`: after deploy, hit solve → replan with the late family → heater fail → GET /s/{code} of Nani; assert hard = 0 and moves ≤ 12.

### 7.5 Cost and safety
On-demand DynamoDB, Express SFN (~$0.000025 per execution), Lambda free tier: effectively $0. **Set an AWS Budget alarm at $5.** No PII beyond guest names; mention in the README that a real event would add Cognito sign-in for planners (out of scope).

**Acceptance (A):** `curl -X POST $API/events/ananya-rohan-2027/solve -d @events/solve.json` returns a plan with hard = 0 in < 3 s (warm). The Step Functions console shows a green execution graph. `GET /s/<code>` returns Nani's seat.

---

## 8. Frontend (Person B)

### 8.1 Restructure (no framework)
Split `app.js` into ES modules, bundled by the same single-file build (switch `build.py` to `esbuild --bundle --format=iife` if you prefer; output stays one `dist/index.html` plus optional assets):
`api.js` (fetch wrapper, apiBase from config, local fallback), `state.js`, `planner/{canvas,sidebar,inspector,modals,pipeline}.js`, `guest/{view,route,precision}.js`, `encode.js`, `ui.js` (h/sv helpers, toast, modal).

### 8.2 Connect to the backend
- `config.js` sets `window.MEHFIL_CONFIG = { apiBase: 'https://xxxx.execute-api.ap-south-1.amazonaws.com', eventId: 'ananya-rohan-2027' }` (generated at deploy from SAM outputs; Amplify env var `MEHFIL_API` injected by the build).
- On load (planner): `GET /events/{id}`. If it fails → local demo data with a small banner "Offline mode: local engine". **Every action must still work offline**: that's the safety net for recording.
- Solve / Re-plan / Late RSVP / Heater failed → `POST /events/{id}/solve|replan`. The pipeline card animates each stage with **real ms from `stages`**, plus a link "View execution in AWS console ↗" (`https://ap-south-1.console.aws.amazon.com/states/home?region=ap-south-1#/express-executions/details/<executionArn>`).
- Autosave: debounce `PUT /events/{id}` 1 s after venue/guests/rules change.
- Smart rules modal → `POST /rules/parse`; show a "via Amazon Bedrock" or "offline parser" badge from the response `source`.
- QR codes: use **`{origin}/#/s/<code>`** when `apiBase` is set (short, live), else the current payload link. Amplify rewrites aren't needed because it's hash routing.
- Guest view `#/s/<code>`: fetch `/s/{code}` → render the same view as the payload mode (map/directions/precision find are already written; feed them the response). Show "Updated <time> · plan v<ver>". Poll every 30 s while open; if the seat changes, show a banner "Your seat changed to T12 (the family re-planned)" with a soft vibration.

### 8.3 seatplan.io-grade polish checklist (in this order; stop when time runs out)
1. Undo/redo (Ctrl+Z / Ctrl+Shift+Z) for table/heater drag, add/remove and manual assignment (keep a stack of venue + plan snapshots).
2. Zoom and pan on the canvas (wheel + drag on empty floor; "Fit" button).
3. Drag a seated guest from one seat to another table on the canvas (pins them).
4. Multi-select tables + "Duplicate row of tables".
5. Templates: "Lawn marquee 400", "Banquet hall 250", "Small mehendi 80".
6. Print view: A3 floor plan + alphabetical guest → table index (the "escort card" list every wedding needs at the entrance).
7. Mobile planner: read-only canvas + guest search (for the wedding planner walking the venue).
8. Accessibility: keyboard focus for tables/guests, aria-labels, contrast ≥ 4.5:1.

### 8.4 Precision Find (already built; harden it on real phones with Person C)
- HTTPS is required (Amplify provides it). iOS: `DeviceOrientationEvent.requestPermission()` and `DeviceMotionEvent.requestPermission()` are called from the button tap (already done). Android Chrome: uses `deviceorientationabsolute`.
- Calibration: the guest faces the stage at the entrance and taps → heading offset. The entrance standee should say "Face the stage, then tap Find my seat".
- Steps: low-pass accel magnitude, peak > 10.8 m/s² and > 330 ms apart = 1 step = 0.7 m along the route when facing within 75° of the route direction. Tune thresholds on 2 real phones (one iPhone, one Android). Add a "stride" setting (short / normal / long = 0.55 / 0.7 / 0.8 m).
- Be honest in the UI and the video: browsers have no UWB, so this is compass + step counting from a known start point; "I'm at my table" and "+1 step" are there to correct drift.
- Arrival: green screen, vibration, "next to Kamla & Vinod".

**Acceptance (B):** Deployed Amplify URL; the planner loads the event from the API; all three hero moments run against AWS with the pipeline showing real per-stage ms; scanning a QR on a real phone opens `#/s/<code>`, and Precision Find works on iPhone and Android.

---

### 8.5 Landing page and design system (already built; keep it consistent)
- Visual language follows seatplan.io's style (not its brand: our own name, logo and copy). **Landing:** cream paper `#F5ECE0` / `#EFE3D1`, ink `#1A0F0C`, coral `#F07050`, mustard `#F2C85A`; **Fraunces** headlines with coral italic second lines, **Inter** body, **Space Grotesk** pill buttons with 3px ink borders, **JetBrains Mono** tracked eyebrow labels, cards with 2.5px ink borders and hard offset shadows. **Editor:** light, like seatplan.io's designer: canvas `#F7F6F3` with faint dots, white panels, coral `#E45C44` primary, pastel stage `#E6E0FA` / dance floor `#FCE7CF` / buffet `#D9F2F6`, beige tables `#E9E2D7`, grey numbered tiles for empty seats; the plan auto-fits the free area between toolbars (`renderCanvas`), icon rail on the left, floating "+ Add" menu, To seat / Seated / All tabs, zoom bar bottom right, wood tables `#E8D3A9`, purple stage, amber dance floor, cyan buffet. **Guest pages:** cream + coral + Fraunces.
- Landing sections: announcement bar → hero (illustrated "Exhibit A" card) → layout templates (Marquee 395, Banquet 235, Courtyard 108; "Use this layout" really loads them) → before/after slider (hand-drawn chaos vs the solved plan with initials) → late-RSVP comparison bars → invite card with a real QR + phone → features → AWS flow → pricing → FAQ → footer.
- **Honesty rules:** no invented usage stats, logos or testimonials. Hero stats and comparison bars are computed live by the solver on page load; label sample data as sample data.
- Icons come only from `icons.js`. Illustrations are hand-written SVG in `landing.js` (no stock photos, no copyrighted images).
- When the API is live, the hero can say "Live on AWS" and show the real per-stage ms from the Step Functions response.

### 8.6 Usability rules (judged under "Design and usability")
- First visit to the planner shows **Start your seating plan**: "Create a new wedding" (3-step setup: details → venue → guests) or "Explore the sample wedding". Each wedding is saved separately (**New**, **Weddings** in the left bar).
- The bottom bar always shows exactly one next step (Seat all → Something changed? → Update the plan). A guide line under the toolbar says what to do next. Every button has a plain-English label and a tooltip.
- The floor plan fills the screen (like seatplan.io's designer): no right column. A status pill above the plan summarises the plan check and opens a card with the checklist, colour key, "How it was solved" (open it in the demo video to show Step Functions) and history. Clicking a chair or table opens a floating details card ("why here?"). The guest list collapses with «.
- **3D view** (`src/view3d.js`, three.js r128 lazy-loaded from cdnjs): toggle top right; read-only orbit view of the live plan (warmth floor, heater lights, guests coloured by type, rings on moved/new guests, click to inspect). Use it for a 5-second shot in the demo video right after the late RSVP.
- Share = QR card + a ready WhatsApp message per guest. See USER_GUIDE.md and DEPLOY.md.

### 8.7 Sample wedding (demo data)
- The default sample is a realistic 15-table **banquet hall** (`makeVenueHall` in `src/data.js`): stage + family table at the top, dance floor in the centre, two columns of round tables each side, two tables by the entrance, buffet on the right wall, draughty windows on the left, 7 heaters. 128 guests (+5 late Gupta family). Solver result: 0 hard rules broken, all elders warm, all families together; late RSVP moves ~3–4 guests vs ~115 for a fresh solve.
- The 44-table marquee (395 guests) and the courtyard stay as templates; `solver.test.js` still tests the marquee.
- **Demo-video numbers change** with the hall: read them off the toast/status pill when recording rather than from §1/§11.

## 9. AWS deployment runbook (Person A, ~1 h)

1. Fresh AWS account → claim the $200 credits → **Budget alarm $5** → region **ap-south-1**.
2. Bedrock console → Model access → enable Anthropic Claude Haiku (if not available in Mumbai, use us-east-1 for RulesFn only via env `BEDROCK_REGION`).
3. `cd backend && sam build && sam deploy --guided` (stack `mehfil`, allow IAM role creation, save `samconfig.toml`).
4. `node scripts/seed.mjs $(aws cloudformation describe-stacks --stack-name mehfil --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" --output text)`.
5. Amplify Hosting → New app → GitHub repo → build settings: `cd frontend && npm ci && npm run build`, artifacts `frontend/dist`, env var `MEHFIL_API=<ApiUrl>`. Or for speed: Amplify → "Deploy without Git" → drag `dist/index.html` zipped.
6. Smoke test on 2 phones. Record the console screens you need for the video (§11) **before** you're tired.

---

## 10. Quality gates before recording (Person C runs, everyone fixes)

- [ ] `node solver/solver.test.js` green; CI green on GitHub.
- [ ] Cold start of solve < 4 s, warm < 1.5 s. If slow: provisioned concurrency 1 on ImproveFn for recording day only (then delete it).
- [ ] Fresh incognito browser → planner loads → Auto-seat → Late RSVP → Heater failed → QR → phone → Precision Find → "You're here". **No console errors.**
- [ ] Re-scan the same QR after the late RSVP: the guest who moved sees the new table (live link).
- [ ] Wrong / old link opens a friendly error page (judges like the "handles something going wrong" moment).
- [ ] Turn off Wi-Fi on the laptop → planner still works with the local engine (fallback banner).
- [ ] README renders, with the architecture diagram, a 30-second GIF, deploy steps, credits and AI tools used.

---

## 11. The 3-minute demo video (Person C owns; script is final)

Record the screen at 1440p, phone via a screen recorder (iOS Control Centre / Android) plus one handheld shot of walking in a real room (a college hall with chairs is perfect). Voice-over in English with natural Hindi words. Captions on. **Hard cut at 2:50.**

| Time | Picture | Voice-over (tight) |
|---|---|---|
| 0:00–0:12 | Real WhatsApp-style message: "Nani ko bhi le aa rahe hain, 5 log 🙏" → a messy Excel of 400 names | "Every winter wedding has this moment. Four hundred guests, one cold marquee, and a family that RSVPs at 9:47 pm." |
| 0:12–0:30 | 3 s on the landing page hero (live plan cycling), click **Plan my seating** → Mehfil planner: floor plan, drag Heater 3, **warmth map shifts**. Hover door: "draught" | "Mehfil is a seating planner built for that. Lay out your venue; heaters warm, doors are draughty, and you can see it." |
| 0:30–0:55 | Click **Auto-seat** → pipeline stages tick green → numbers: 0 broken, 39/39 elders warm, 115/115 families | "One click seats everyone: grandparents in warm seats away from the door, wheelchairs only at clear tables, families together, and Ramesh Mama and Suresh Chacha at separate tables." |
| 0:55–1:10 | Click Dadaji → **Why here?** list | "And it tells you why. Dadaji is at T25: 75% warm, eleven metres from the door, next to Dadi." |
| 1:10–1:45 | **Late RSVP** modal → Seat → arrows: 6 guests T25→T36 → toast "fresh solve would move 366" | "Now the hard part. Five more people, and Nani is in a wheelchair. Mehfil finds her a warm, wheelchair-clear table, keeps the family together, and moves just one family of six as a block. Re-solving from scratch would have shuffled 366 people." |
| 1:45–2:00 | **Heater 6 failed** → 3 guests move, 40/40 warm | "Something goes wrong mid-evening: a heater dies. Only the elder who's now cold moves, with his family." |
| 2:00–2:20 | Cut to **AWS console**: Step Functions execution graph green, click a state → input/output; DynamoDB PLAN#0003 item; Amplify app URL | "Under the hood: the planner on Amplify calls API Gateway, which runs a Step Functions workflow: validate, solve, improve, explain, save to DynamoDB, publish guest links. Every stage is visible and retryable." |
| 2:20–2:45 | Phone scans the QR → "Namaste, Shanti ji" → **Find my seat** → arrow + 6.4 m → walking → green **You're here** | "Guests just scan their invite. No app. Their phone points the way to their chair, like finding an AirTag, using the compass and their steps from the entrance. If the seat changes, the same QR shows the new one." |
| 2:45–2:55 | Logo + "Mehfil · on AWS" + repo URL | "Mehfil. Everyone warm, everyone seated, nobody reshuffled." |

Upload as **unlisted**, test in a signed-out window, and paste the link into the README and the form.

---

## 12. Timeline (IST) — 3 people, parallel

Now ≈ Sat 19 Dec 20:00. Sleep in shifts; **nobody codes past 03:00 without a teammate awake to review**.

| Slot | A — Backend/AWS | B — Frontend | C — Demo / QA / Write-up |
|---|---|---|---|
| Sat 20:00–21:00 | Create repo **(first commit now)**, add prototype, CI, AWS account + budget + Bedrock access | Split app.js into modules; keep the build green | Verify Builder Center student status + profile; draft README; storyboard the video |
| 21:00–00:30 | SAM: table, bucket, Lambdas (validate/solve/improve/explain/publish), ASL, HttpApi → deploy | api.js + config + offline fallback; pipeline with real stage ms | Find a hall/room for the phone shot; set up 2 test phones; write WRITEUP.md draft |
| 00:30–02:30 | GuestFn `/s/{code}`, ApiFn, seed script, api tests | Guest view `#/s/<code>` + live polling + "seat changed" banner | Test Precision Find on iPhone + Android against the prototype; log threshold tweaks |
| 02:30–08:00 | Sleep (A, B). C sleeps 03:00–09:00 | | |
| Sun 08:00–11:00 | RulesFn + Bedrock + fallback; X-Ray; console links | Undo/redo, zoom/pan, print escort list (§8.3 items 1, 2, 6) | Quality gates §10 pass #1; file bugs |
| 11:00–14:00 | Amplify hosting wired to API; perf (cold start) | Polish + fixes from QA; mobile guest view final | Record phone walk-through and console screens |
| 14:00–17:00 | Bug fixes; README architecture section; **code freeze 17:00** | Bug fixes; screenshots/GIF | Record the planner screens; edit the video |
| 17:00–20:00 | Final deploy, tag `v1.0` | Final QA on deployed URL | Finish the edit, upload unlisted, signed-out check |
| 20:00–21:00 | **Submit form** (all three check), Builder Center write-up post | | |
| 21:00–23:59 | Buffer only. No new features. | | |

**Cut list if late (in order):** zoom/pan → undo/redo → Bedrock (keep fallback parser) → S3 manifest (keep codes in DynamoDB only) → live polling. **Never cut:** Step Functions graph in the video, the late-RSVP moment, the real-phone QR → Precision Find.

---

## 13. Write-up (WRITEUP.md, ~300 words, also post on AWS Builder Center)

**Problem.** Winter weddings in North India seat 300–500 guests in marquees where a few tables near the heaters are warm and the ones by the door are freezing. Families want grandparents warm, wheelchairs need space, two uncles can't share a table, and then a family RSVPs at the last minute, and re-doing a 400-person chart by hand takes hours and upsets everyone who gets moved.

**What we built.** Mehfil: a seatplan-style floor-plan editor with a live warmth map, a constraint solver that seats everyone in under a second, **minimal-change re-planning** (a late family of 5 moves only one other family; a fresh solve would move ~370), explanations for every seat, and guest QR codes that open a live seat finder with an AirTag-style arrow on the guest's own phone.

**Where AWS fits.** Amplify Hosting serves the app. API Gateway (HTTP API) starts a Step Functions Express workflow: Validate → Solve → Improve → Explain (Lambda, Node 20 arm64), Persist (direct DynamoDB integration) → Publish (guest codes + S3 manifest). Guest QR links resolve through Lambda + DynamoDB, so a printed code always shows the latest seat. Amazon Bedrock turns family WhatsApp messages into rules the planner confirms (with an offline fallback). Region ap-south-1; costs ≈ $0 at rest.

**Hard parts.** Making re-plans *minimal* (make-room insertion + restricted local search + move-reverting polish); keeping solver results identical in browser and Lambda (one shared JS module); indoor guidance in a browser without UWB (compass + step counting from a calibrated start point).

**Built with.** AWS SAM, Step Functions, Lambda, API Gateway, DynamoDB, S3, Amplify, Bedrock. Libraries: qrcode-generator (MIT). **AI coding tools used:** <list exactly: e.g., Claude, Codex>.

**Team.** <names, colleges>.

---

## 14. Risks and fallbacks

| Risk | Fallback |
|---|---|
| HTTP API → StartSyncExecution direct integration is fiddly | `RunFn` Lambda proxy (15 lines) |
| Bedrock quota zero / model not enabled | regex parser (already built), badge says "offline parser" |
| Lambda cold start ruins the recording | warm-up call before recording; provisioned concurrency 1 for the day |
| Compass jumpy indoors (metal, phone cases) | "Re-centre (face stage)" button; map + directions always visible; film the walk in a big room |
| iOS permission denied | simulator controls appear automatically; directions still work |
| Payload > 256 KB in SFN | pass `eventId` only; Lambdas read guests from DynamoDB |
| Out of time | The prototype alone (on Amplify Hosting + one Lambda for `/solve`) is still a valid AWS entry. Record from it. |

## 15. Definition of done
Public repo with history after 17 Dec · CI green · deployed Amplify URL · Step Functions executions visible · demo event seeded · QR → phone → Precision Find works on 2 real phones · video < 3:00, unlisted, opens signed out · README + WRITEUP list AWS services, libraries and AI tools · form submitted before 21:00 IST Sunday.
