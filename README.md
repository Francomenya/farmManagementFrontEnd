# Farm Management System – React frontend

React 18 + Vite, axios, MUI (green theme, light/dark), React Router, TanStack Query, react-hook-form + zod, Recharts.

## Run it
```bash
npm install
cp .env.example .env      # optional; defaults work with the Flask dev server on :5000
npm run dev               # http://localhost:3000  (proxies /api -> VITE_PROXY_TARGET)
```
Make sure the backend's `CORS_ORIGINS` includes `http://localhost:3000` only if you bypass the proxy
(set `VITE_API_BASE_URL=http://127.0.0.1:5000/api/v1`). With the proxy no CORS setup is needed.

| Command | What it does |
|---|---|
| `npm test` | 102 unit/integration tests (Vitest, jsdom, mocked axios) |
| `npm run test:live` | Contract smoke test against your running backend: `FMS_USER=… FMS_PASS=… npm run test:live` |
| `npm run build` / `preview` | Production build / serve it |

## Batch F1 contents
Auth (login, remember me, forgot/reset password, forced change-password, session restore, cross-tab sign-out),
app shell (responsive sidebar filtered by permission, farm selector, notification bell, dark mode, user menu),
dashboard (KPIs, needs-attention panel, harvest trend, quality grades, cost breakdown, period filter),
notifications, profile (edit + photo upload). Menu items for later batches are visible to permitted roles and show a "coming in batch Fx" page.

## Batch F2 contents
* **Farms** – searchable, sortable list; create/edit (county picker with all 47 counties, GPS for weather); farm detail page with KPIs and tabs.
* **Blocks** – list across farms (follows the farm selector) or inside a farm; create, edit, soft-remove; click a row for the block's crop-cycle history.
* **Seasons** – create/edit per farm, with an in-progress / upcoming / ended indicator.
* **Team** (farm detail) – add or remove admins and agronomists on a farm.
* **Users** (owner) – create (generated temporary password shown once, with copy), edit, change role, activate / suspend / deactivate, reset password. Sessions of suspended users end immediately on the server.
Buttons and menu actions appear only when the signed-in role has the matching permission.

## Batch F3 contents
* **Crops** – catalogue list, crop detail with varieties and growth stages; owners can add or edit crops, varieties and stages.
* **Crop cycles** – list with status/crop filters; create/edit (block capacity, variety, season, seed and expected yield are validated by the server and shown inline); detail page with KPIs (days since planting, current stage, harvest to date, direct cost to date), only the legal status moves (Planned→Active, Active→Harvesting/Completed/Cancelled, …; cancelling needs a reason), growth-stage timeline with "expected now" markers and a stage log, and field observations.
* **Production records** – draft → submit → approve/reject workflow. Admins land on an **awaiting-approval inbox**; approving shows what it will do (issue stock, count costs); rejecting requires a reason; nobody can approve their own record. Agronomists create drafts or "save and submit". Approved records show costs as counted; deleting one explains that stock is returned.

Role behaviour worth knowing: agronomists have no access to the inventory screens, but with backend v1.1 they pick inputs from a read-only list (no costs) via `/inventory/lookup`. Against the older backend the picker is unavailable. Stock is only issued when an admin approves the record.

## How auth works
* Access token (30 min) lives in memory only; refresh token in `sessionStorage`, or `localStorage` when "keep me signed in" is ticked.
* `src/api/client.js` adds the Bearer header, and on a 401 refreshes **once** (single-flight, so parallel requests share it) and replays the request. A failed refresh signs the user out with a "session expired" notice.
* A 403 "must change your password" sends the user to `/change-password`.
* UI visibility uses `can('permission')` from the profile; the backend remains the authority.

## Structure
`src/api` axios client + endpoint modules · `src/auth` context and route guards · `src/farm` selected-farm context · `src/components` shared UI · `src/pages` screens · `src/nav.js` menu/route registry (`batch` field shows what ships when) · `src/utils` formatters and zod schemas.

## Known limits (F1)
* Profile photo: shows once the backend is v1.1 (it serves `GET /auth/profile/photo`). Against the older backend the avatar falls back to initials.
* Editing a farm cannot blank an optional field (blank values are not sent).
* Dashboard chart field names were taken from the backend source; run `npm run test:live` once to confirm against your data.

## Batch F4 contents (harvests and sales, inventory, expenses and revenue, finance)

| Route | Permission | What it does |
|---|---|---|
| `/harvests` | `harvest.view` | Harvest sessions with grades. Record or edit a harvest. Weight in kg is requested only for non-mass units (crates, bunches). With `sales.view`: sales per harvest, record a sale, record a payment, cancel a sale. |
| `/inventory` | `inventory.view` | Stock value, low stock and expiring KPIs (click to filter). Stock, Movements and Suppliers tabs. Movement types offered depend on `inventory.stock_in`, `inventory.issue` and `inventory.adjust`. |
| `/expenses` | `expenses.view` | Expenses (direct to a crop cycle, or overhead) and Revenue (non-crop income). |
| `/finance` | `finance.view_summary` | Revenue, production costs, **gross** profit, overheads, **net** profit, monthly chart, cost and revenue mix, unit economics and profitability by crop. |

Behaviour worth knowing:
- Payments are **cumulative**: enter the total received to date, not today's instalment.
- Expense categories that are inventory-backed cannot be saved here. They are recorded as stock received, so cost is counted when stock is used.
- Crop sales appear in Revenue automatically. Only by-products, services and grants are entered by hand.
- Gross profit = revenue - production costs. Net profit = gross profit - overheads.
- Sales figures are hidden for roles without `sales.view`.

Tests: `npm test` (102). Live contract check: `npm run test:live`.

## Batch F5 contents (weather, crop health, tasks, calendar)

| Route | Permission | What it does |
|---|---|---|
| `/weather` | `weather.view` | Current conditions, 7-day forecast, rule-based alerts (each labelled as based on observation or forecast), 30-day history summary. "Refresh now" needs `weather.refresh`. Shows a stale-data warning when the provider was unreachable, and never invents data when none is stored. |
| `/crop-health` | `pest_disease.view` | Tabs: **Scouting** (record, confirm or rule out), **Treatments** (record what was applied; pre-harvest interval tracking), **Product register** (read-only), **Pest and disease library** (read-only, unreviewed entries flagged). |
| `/tasks` | `tasks.view` | Managers assign, edit, cancel, re-open and delete. Assignees start and complete their own tasks, with optional completion notes. Non-managers only see tasks assigned to them (enforced by the API). |
| `/calendar` | `calendar.view` | Month agenda, overdue banner, activity-type filter. Managers (`calendar.manage`) schedule activities and mark them done or skipped. Planting, expected-harvest and task entries are automatic and are changed through their cycle or task. |

Safety behaviour:
- Scouting findings start as **suspected**. Confirming is a separate recorded step.
- Chemical treatments require the dose and unit exactly as on the label, and a pre-harvest interval (taken from the register when a registered product is chosen). Not following the label requires a reason.
- The app never recommends a dose or product. It records what was applied.

Not in F5 (needs more design or backend work): editing the pest/disease library and product register, per-growth-stage advisories, scouting photo upload, and managing weather locations.

Tests: `npm test` (102).

## Batch F6 contents (analytics and reports) and backend v1.1 wiring

| Route | Permission | What it does |
|---|---|---|
| `/analytics` | `dashboard.view` | Tabs, shown only where your role allows the data: Production, Harvest and sales, Crop performance, Inventory, Crop health. One period selector and the farm selector apply to all. Money tabs are on `/finance`. |
| `/reports` | `reports.view` | Catalogue of the backend reports. Preview on screen, or download PDF / Excel / CSV (`reports.export`). Downloads are fetched with the sign-in token and are recorded in the audit log. |

**Requires backend v1.1** (`farm_management_backend_v1.1.zip`), which adds two things the frontend now uses:
* `GET /auth/profile/photo`: the profile photo now shows in the top bar and on the profile page.
* `GET /inventory/lookup`: agronomists can now choose inputs on production records (read-only, no costs). Stock is still only deducted when an administrator approves the record.

**Financial year fix (applies to Finance, Analytics, Reports and Dashboard).** The finance and report endpoints treat a request with no period as *all time*. "Current financial year" now always sends `financial_year=YYYY` explicitly, and "All time" is a separate option. The year is assumed to start in July, the backend default; if the owner changes the `financial_year_start_month` setting, change `FY_START_MONTH` in `src/hooks/usePeriod.js` to match.

Tests: `npm test` (102).
# farmManagementFrontEnd
