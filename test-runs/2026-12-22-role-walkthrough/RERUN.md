# Role walkthrough rerun — after the access and layout fixes

Accounts and environment are the same as `REPORT.md` (dev database `tajarah_dev`).
Screenshots from this rerun are in the conversation, not saved to disk.

## Result by role

### Sales rep (`salesrep@`) — all pass
- Sign-in lands on the POS. The catalog loads with no "Failed to fetch products" toast.
- Typed `/app/user`, `/app/settings` and `/app/financial-overview` redirect to `/app/sales`.
- Sales history shows only the rep's own sales.
- Audit trail shows only the rep's own entries, with the banner "Showing your own activity."

### Store executive (`executive@`) — pass
- Typed `/app/settings` redirects to `/app`.
- Employees lists only Main Outlet staff.

### Owner (`owner@`) — pass
- Business settings load.
- Employees shows both staff.
- Inventory: the outlet label sits above the selected outlet.
- Customers: empty state renders.
- Audit trail: the whole business.
- Notifications heading has its padding.

### Platform admin (`admin@`) — pass
- Businesses, users, approvals, audit, health, customers, plans, tickets, email (nothing sent), feature flags all render.
- Approvals: Approve and Reject stay visible on the right edge.
- Audit: rows are compact, details truncated with a tooltip.
- Health: the pending approval shows as a warning.
- Users: the Status filter label sits above its value.

## Still open
- Sign-in rate limit: 10 attempts per email per 15 minutes (`rateLimit.ts`). Repeated test sign-ins lock out an account. Consider a higher `LOGIN_MAX_ATTEMPTS` for dev.
- Inventory is hidden from sales reps in the sidebar, but the backend lets them view stock movements (as the use-case document says they can carry out inventory). Decide whether the sidebar should match.
- Slow first page loads (over 3 s) on some owner pages. Not reproduced on second visit.
