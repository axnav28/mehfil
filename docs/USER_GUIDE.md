# Mehfil — user guide

## The website, section by section
- **Landing page (`#home`)**
  - **Hero:** what Mehfil does, with live numbers from a sample wedding solved in your browser. "Start my seating plan" begins a new wedding; "Try the sample wedding" opens a 128-guest example in a 15-table banquet hall.
  - **How it works:** the four steps (name the wedding → pick a venue → add guests and seat → share).
  - **Start from a venue like yours:** banquet hall (15 tables), lawn marquee (44 tables) or haveli courtyard (13 tables). "Use this venue" starts a new plan with that layout picked.
  - **Before / after slider:** drag to compare a messy hand-made chart with Mehfil's plan.
  - **Move one family, not the whole hall:** what happens on a late RSVP or a failed heater (live comparison numbers).
  - **Guests scan the card:** the guest's phone experience; the invite's QR really opens a guest page.
  - **FAQ** and footer.
- **Planner (`#plan`)**
  - **Left bar:** New (start another wedding) · Weddings (switch between saved plans) · Guests · Rules · Print · Help · Home.
  - **Top right:** 3D view · Export (spreadsheet) · Share with guests (QR codes and WhatsApp messages).
  - **Guest list (left panel):** To seat / Seated / All tabs, search, quick filters. Drag a name onto a table to fix their seat. "Add guest" and "Import list" are at the bottom. Click « to hide the list and give the plan the whole screen; the button at the top left brings it back.
  - **Floor plan (middle):** drag tables and heaters; the colours show warm (red) and cold (blue) areas. "+ Add" adds round tables, banquet tables, heaters or a guest. "Dots / Initials" shows names on chairs. Scroll to zoom; "Fit" shows everything.
  - **The bar at the bottom always shows the next step:** "Seat all guests" → then "Something changed?" (Late RSVP · Heater stopped · Re-seat all). After you edit the venue or guests, it offers "Update the plan". After a change, only a few guests move, and they're highlighted with arrows.
  - **3D view (top right):** see the whole venue in 3D: the warmth map on the floor, glowing heaters, and every guest as a figure coloured by type (moved guests have a yellow ring, new ones green). Drag to turn, right-drag to move, scroll to zoom, Angle / Top / From entrance for quick views, click a guest to see why they sit there. Click 3D again to go back to editing. It needs an internet connection the first time (it loads three.js).
  - **Status pill above the plan:** "All good · 400/400 seated · 40/40 elders warm…". Click it for the full plan check, the colour key, "How it was solved" (the solver steps, Step Functions on AWS) and "History" to go back to an earlier version. While solving, it shows each step live.
  - **Click any chair, table or heater** to open a small card with details: for a guest, *why* they sit there, plus their phone view and QR.
  - **Share with guests:** a QR card and a WhatsApp message for each guest, plus "Print all cards".
- **Guest page (`#/g/...`, on the guest's phone):** greeting, table and seat, a map with the route, walking directions, and **Find my seat** (the arrow and metres countdown).

## Plan another wedding or function
1. In the planner, click **New** in the left bar (or **Start my seating plan** on the home page).
2. **Your wedding:** couple's names, function (Reception, Sangeet, Mehendi…), date.
3. **Venue:** pick a layout, or **Empty venue**. Tables are added automatically to fit your guest count; tick "Add patio heaters" for an outdoor winter function.
4. **Guests:** paste names (one per line, an empty line between families, `(elder)` `(child)` `(wheelchair)` after a name, a line saying `Groom's side` to switch sides), or upload a CSV saved from Excel or Google Sheets (`name, family, side, age, wheelchair`).
5. **Create plan and seat everyone.** Then add keep-apart rules in **Rules** (or paste a family WhatsApp message there) and click **Update the plan**.
6. Switch between functions any time under **Weddings**.
