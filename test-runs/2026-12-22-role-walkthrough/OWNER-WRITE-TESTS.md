# Owner write tests — sales and stock (dev database `tajarah_dev`)

Test data created: category **QA Test Category**, product **QA Test Product** (SKU 6B2A-F5F8), customer none.

| Step | Expected | Result |
|---|---|---|
| Create category | Saved and listed | Pass |
| Create product, Main Outlet, price 1500, cost 900, qty 10, min 2 | Saved with SKU | Pass |
| POS: sell 2 units, cash, ₦3,000 | Sale recorded, receipt shown, stock reduced | **Partial**: sale recorded, receipt shown, sales history correct. Stock reduced 10 → 8 on the POS and product list. |
| Receive stock 5 at ₦900 | On hand 8 + 5 = 13 | **Fail**: on hand shows 5 (value ₦4,500). See finding 1. |
| Adjust stock −1, Damage | Stock reduced by 1, recorded | Pass (message "Stock adjusted successfully"), but see finding 2. |
| Transfer 2 Main → Second Outlet | Stock moves out of Main and into Second | **Partial**: Main reduced, `TRANSFER_IN` 2 recorded at Second, but Second's stock list shows "No products found". See finding 3. |
| Sales history shows the sale | Listed | Pass |

## Findings

1. **Two stock records disagree (high).** Product creation sets the opening quantity on the product-outlet record. A sale reduces that record. Receiving stock writes to the inventory-balance record, which started at 0. The two are never reconciled, so the on-hand figure can drop when stock is received. This matches the register item C2 (`redesignedInventory` flag off). It is reproduced on dev data.
2. **Adjust Stock Reason lists movement types (medium).** The Reason field in `inventory-view.tsx` maps `MOVEMENT_TYPE_COLOR` keys (PURCHASE, SALE, TRANSFER IN …), not reasons. Choosing DAMAGE works, but the list is wrong.
3. **Transferred stock is invisible at the destination (medium).** The destination outlet has no product-outlet assignment for this product, so its Stock Levels list is empty, even though the movement is recorded.
4. **Sale failed with a misleading message (fixed in this round).** The dev business had no chart of accounts, so the sale returned "Revenue account not found." The UI showed "No account found with this email address." The error mapping is now anchored to user and sign-in lookups. The chart of accounts was created with `scripts/seed/init-test-coa.ts`.
5. **Sign-in rate limit** blocked the owner and admin for about 15 minutes during testing (10 attempts per email per window).

## Not tested
Customer create, outlet create, employee onboarding, stocktake, returns, swaps, PDF download, and the ledger and financial overview after these sales.

## Follow-up: open items closed

- **Stock records (finding 1):** fixed in `tajarah/src/services/shopmaster/InventoryService.ts` and `SaleService.ts`. Balances are seeded from the legacy quantity on first use, and legacy sales are mirrored into the balance. Regression tests: `tajarah/tests/inventory/legacy-balance.test.ts`. Re-run on a new product: 10 → sale 8 → receipt 13 → damage 12 → transfer 10 / 2. Correct.
- **Adjust Stock reasons (finding 2):** the dialog now lists real reasons (count correction, damaged, expired or spoiled, theft or loss, found stock, other).
- **Transfer visibility (finding 3):** a transfer into an outlet with no stock row now creates that row.
- **Old QA Test Product:** count corrected to 10 at Main Outlet with a +8 manual adjustment (reason: stock count correction). The dry-run reconciliation (`tajarah/scripts/reconcile/legacy-balance-sync.ts`) found no mismatches on dev.
- **Flag on (`FF_REDESIGNED_INVENTORY=true`):** inventory, sales, returns, swaps, ledger and stocktake tests pass (74 tests).
- **Customers:** created "qa test customer" → displayed "Qa Test Customer" (title case).
- **Receipt PDF:** download started from sales history.
- **Backend suite:** 65 files, 391 tests pass.

Still not browser-tested: outlet creation, employee onboarding (sends email), and browser runs of stocktake, returns and swaps. Their backend tests pass.
