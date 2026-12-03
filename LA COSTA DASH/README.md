# La Costa — Project Dashboard

Project-management dashboard for the La Costa hotel (516 La Costa Avenue), built from the
**Tasks, Goals & Milestones** working coordination plan dated Dec 2, 2026.

Static, single-file page — open `index.html` directly or serve the folder. No build step.

## What's on the page

- Status summary and KPI tiles (past target, dated, needs confirmation, in review, next review, gated)
- December timeline of dated milestones and task targets, with today's date and Cody's Dec 10–11 absence
- Task status by track (Pre-Construction, Permits & Civil, Design, Financing)
- Milestones with required results
- Task register grouped by track, with collapsible groups and track / status filters
- Owner decisions to close at the next review, and project goals
- Light mode by default; the toggle in the top-right switches to dark and is remembered per browser

## Updating the data

All data is embedded in `index.html` as `window.LC_DATA` (`tasks`, `milestones`, `goals`, `decisions`).
Edit those arrays to update the dashboard. Each task's `status` is one of:
`Past target`, `Dated`, `Needs confirmation`, `In review`, `Next review`, `Gated`.

Fonts (Josefin Sans, Lato, Merriweather) load from Google Fonts; charts use d3 v7 from cdnjs.
