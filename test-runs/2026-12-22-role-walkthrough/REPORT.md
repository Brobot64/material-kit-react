# Role walkthrough — 2026-12-22

**Environment:** dev database `tajarah_dev`, backend `localhost:3000`, frontend `localhost:3039`.
**Accounts:** created by `tajarah/scripts/seed/create-role-accounts.ts`. Passwords are in the gitignored `tajarah/scripts/seed/test-accounts.local.json`, not in this report.
**Method:** built-in browser, one role at a time. Screenshots are in `screenshots/`, named after what each shows. Video isn't available from the built-in browser, so the screenshots are the record.

## Phase 1 — Platform admin (`admin@shopmaster-test.local`)

| Page | Result | Screenshot |
|---|---|---|
| Sign-in → `/admin` | Pass. Lands on Overview. | admin-01-signin, admin-02-overview |
| Overview KPI cards | Pass with issue: MRR and ARR values wrap onto two lines in their cards. | admin-02-overview |
| Businesses | Pass. Table scrolls sideways. | admin-03-businesses |
| Users | Pass with issue: the "Status" filter label overlaps its select. | admin-04-users |
| Approvals | Pass with issue: the table runs past the right edge and cuts off the Approve button. "Requested by" shows "system admin". | admin-05-approvals |
| Customers | Pass. Phone and email masked. | admin-06-customers |
| Plans | Pass. Mixed currencies in the dev data (USD, EUR, NGN). | admin-07-plans |
| Tickets | Pass. Empty state. | admin-08-tickets |
| Audit trail | Pass with issue: rows are very tall because the columns are too narrow. | admin-09-audit |
| System health | Pass with issue: a pending approval shows as a red "Problem" chip. | admin-10-health |
| Email | Pass. Send stays disabled until subject and body are filled. **Nothing was sent.** | admin-11-email |
| Feature flags | Pass. | admin-12-feature-flags |

## Phase 2 — Owner (`owner@shopmaster-test.local`)

| Page | Result | Screenshot |
|---|---|---|
| Sign-in → `/app` | Pass. Financial analytics dashboard. No expiry banner, since the subscription is active. | owner-01-dashboard |
| Products | Pass. Empty catalogue. Import CSV and New Product buttons present. | owner-02-products |
| Categories | Pass. Empty. | owner-03-categories |
| POS (New sale) | Pass. Outlet selector, cart and payment panel. | owner-04-pos |
| Sales history | Pass. Empty. | owner-05-sales-history |
| Customers | Pass after a slow first load (over 3 s). Empty. | owner-06-customers-loading, owner-15-customers-recheck |
| Outlets | Pass. Main and Second Outlet. | owner-07-outlets |
| Inventory | Pass with issue: the "Outlet" label overlaps its select. Slow first load. | owner-08-inventory-loading |
| Receivables | Pass after a slow first load. Empty. | owner-09-receivables-loading, owner-17-receivables-recheck |
| Employees | Pass after the seed fix. Two staff listed. | owner-10-employees-empty (before fix), owner-18-employees (after) |
| Business settings | Pass after a slow first load. | owner-11-settings-loading, owner-14-settings |
| Audit trail | Pass after a slow first load. Shows the owner's login. | owner-12-audit-loading, owner-16-audit-recheck |
| Notifications | Pass. Heading sits flush against the left edge. | owner-13-notifications |

## Phase 3 — Store executive (`executive@shopmaster-test.local`, role `outlet_admin`)

| Page | Result | Screenshot |
|---|---|---|
| Sign-in → `/app` | Pass. Outlet selector is locked to Main Outlet. | exec-01-dashboard |
| Employees | Pass. Only Main Outlet staff are listed. "New employee" is visible. | exec-02-employees |
| POS | Pass. | exec-03-pos |
| Business settings | **Issue:** the form loads with editable fields. The server refuses the save (it needs `business.manage`), so the form should be read-only for this role. | exec-04-settings |
| Audit trail | Pass. Scoped to Main Outlet. | exec-05-audit |

## Phase 4 — Sales rep (`salesrep@shopmaster-test.local`, role `sales_rep`)

| Page | Result | Screenshot |
|---|---|---|
| Sign-in → `/app` | **Issue:** lands on the business-wide Financial analytics dashboard (income, expenses, receivables). | rep-01-dashboard |
| POS | Pass. | rep-02-pos |
| Sales history | Pass. Outlet-wide view. Whether it should be limited to the rep's own sales needs real sales data to confirm. | rep-03-sales-history |
| Employees | **Issue:** the page opens, the list is empty, and a "You do not have the required permissions" toast appears. The page shouldn't be reachable. | rep-04-employees-denied |
| Business settings | **Issue:** the form loads with editable fields. The server refuses the save, so the form should be read-only. | rep-05-settings |

## Findings

### High (access rules)
1. **Sales reps see outlet financials and the outlet audit log.** The backend grants `report.view.outlet` to `sales_rep` (`src/utils/actorContext.ts`), and `audit-logs` accepts it. The use-case document says sales reps see only their own stats and logs, so the code and the document disagree. **Decision needed:** keep the code's behaviour or follow the document.
2. **Business settings are editable-looking for non-owners.** The GET allows `pricing.manage` and `inventory.view`. The PUT requires `business.manage`, so saves fail. Fix: make the form read-only unless the user has `business.manage`.
3. **Employees page is reachable by sales reps** and shows a permission toast. Fix: hide the nav item and guard the route.

### Medium (UI)
4. KPI values wrap in the admin overview cards (MRR, ARR).
5. Admin Approvals table overflows and cuts off the Approve button.
6. Admin Audit trail rows are too tall (columns too narrow).
7. Admin Health shows a pending approval as "Problem" (red). It should be a warning.
8. Filter labels overlap their selects (admin Users, owner Inventory).

### Low
9. The sidebar renders list items nested inside list items. The console reports a hydration warning.
10. The Notifications heading has no left padding.
11. Several pages take more than 3 seconds on first load (Customers, Receivables, Inventory, Settings, Audit). This looks like cold-start latency on the dev database. Recheck after the first load: they all rendered.
12. The backend log showed repeated `AUTH_PERMISSION_MISSING` on `/v1/notifications` for the platform-admin account while the owner was signed in. The cause isn't confirmed. It may be a leftover poll from the admin session.

### Data (not code)
- The dev plans have mixed currencies (USD, EUR, NGN) and an EUR plan at 9999.99. Clean up the dev plans for a realistic demo.

## Not covered
- Owner write flows (create product, record a sale, onboard an employee). Writes were avoided to keep dev data stable.
- Sales rep and store executive write flows.
- Sales history with real sales data, which would confirm finding 1's scope.
- Offline behaviour.
- Expired-subscription read-only mode. It needs an expired test business, which these accounts don't use.

## Fixes made during this run
- The seed script now creates `Employee` records for staff. Without them, the Employees list stayed empty.
