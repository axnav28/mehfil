# Deploy Mehfil and use it on phones (about 10 minutes)

The whole app builds to one file: `dist/index.html` (run `npm run build`; a built copy is included). It needs no server to run. Hosting it on AWS Amplify gives you a public HTTPS link, which phones need for the QR codes and for the compass arrow.

## Option A — Amplify drag-and-drop (fastest, no Git)
1. Sign in to the AWS console. Region: **Asia Pacific (Mumbai) ap-south-1**.
2. Set a budget alarm first: Billing → Budgets → Create → $5 monthly.
3. Open **AWS Amplify** → **Create new app** → **Deploy without Git**.
4. App name: `mehfil`, environment: `main`. Drag in **`mehfil-site.zip`** (it holds `index.html` at the top level). Click **Save and deploy**.
5. In about a minute you get a URL like `https://main.d1abc234xyz.amplifyapp.com`. Open it: that's your live site.
6. To update later: Amplify → your app → **Deploy updates** → drag the new zip.

## Option B — Amplify connected to GitHub (auto-deploys on every push)
1. Push the repo to GitHub (public, as the hackathon requires).
2. Amplify → **Create new app** → **GitHub** → pick the repo and branch.
3. Amplify detects `amplify.yml` (npm ci → npm test → npm run build → serve `dist/`). Nothing to type.
4. Save and deploy. Every `git push` redeploys.

## Make guest QR codes work on phones
1. Open your Amplify URL on a laptop → **Start my seating plan** (or open the sample).
2. Seat everyone → **Share with guests**. QR codes and WhatsApp messages automatically use the address the site is opened from, so open the planner from your Amplify URL. ("Link address" at the bottom is only for a custom domain.)
3. Scan a QR card with your phone's camera, or tap a WhatsApp link. The guest page opens with the table, map and directions.
4. Tap **Find my seat** at the entrance, face the stage, tap **I'm facing the stage**, and walk with the phone held flat in front of you. On iPhone, allow "Motion & Orientation" when Safari asks.
   Tip: test it in a real room (a classroom works). Use **Re-centre** if the arrow drifts, and **I'm at my table** to finish.

## Notes
- Plans are saved in the browser you used to make them (localStorage). Use the same laptop and browser, or use **Export** for a spreadsheet copy.
- Guest links carry their own seat data, so they work without a backend. In the full AWS build (MASTER_PLAN.md §7), links become short codes served by Lambda + DynamoDB, so a printed QR always shows the latest seat.
- The preview inside claude.ai blocks motion sensors, printing and downloads. Use the Amplify URL for the real thing.
- The 3D view loads three.js from cdnjs the first time it is opened, so it needs internet. Everything else works offline.
