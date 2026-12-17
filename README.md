<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/f05cbd0d-cafb-4adb-b04d-d03852d61402

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Integrated Navapack and ERP

Run this frontend and `Navapack-backend`; the sibling ERP projects are no longer
needed at runtime. The main login at `/login` offers **ERP Login**, which opens
`/erp/login`. Successful ERP authentication opens the existing role-specific ERP
dashboard at `/erp/`. ERP pages, providers, styles and helpers live in `src/erp`.
ERP navigation and refreshes remain under `/erp`, including AccountERP, inventory,
production, quotations and sales workflows.

Local development and production default to
`https://api.navapacksolutions.com/api`. Set `VITE_API_BASE_URL` to override the
base API URL (do not append `/erp`; ERP adds that namespace automatically).
The backend must allow the frontend origin in CORS settings.

HR/Marketing and ERP retain their existing account types and passwords. Use an
existing ERP username or email in ERP Login. The HR account's department does not
grant an ERP role. Both account sets can be managed through the combined Django
admin. ERP sessions use their own access/refresh tokens and do not clear the
HR/Marketing token on sign-out. Demo login remains disabled unless explicitly
enabled using `VITE_ENABLE_MOCK_LOGIN=true`.

Validation: `npm run lint`, `npm run build`, and `npm run test:reports`.

Job Cards → Create Job Card lets Admin/Receptionist prepare production for a new
product or replenish an existing finished-goods variant at any stock balance.
Choose a saved production model, quantity, date and process steps; the saved card
opens its planned costing sheet using the model recipe and production routing.
Production quantity is additional output, independent of current stock. Creating
the card does not post inventory movements. Backend role checks remain required.

Existing products also include saved Costing → Mixing products, with their colour
and stable mix ID. Selecting one loads its Kgs and Actual Mixing rows directly;
choose the recipe basis, link positive rows to exact kg raw-material records and
enter the expected output from that mix. The card scales those requirements to
the requested kg output and saves an immutable mix/version snapshot on its costing
tab. It does not need a duplicate production model. Reloading is required if the
saved mix changes before submission. Costing product selection does not create a
Finished Goods variant or invent a kg-to-carton conversion.

Inventory now includes **Machine Production & Waste** at `/erp/machine-production`.
It saves daily machine/shift usage, individual output measurements, roll weights,
waste and operator details through the integrated backend. Date and machine
filters update the register and totals. Apply backend inventory migrations 0013
and 0014 before use. Stock movements remain separate from production reporting.

**Inventory → Machines** (`/erp/machines`) adds and edits the shared machine
master, including department, type, supported processes, notes and active status.
The Department dropdown uses the existing Masters → Departments list. Active machines appear automatically
in the new production entry dropdown; selecting one fills its supported process.
Existing Configuration machines appear in this register too. Backend migrations
0015 and 0016 add the production-entry relationship and machine permissions.
This integration retains the source ERP's workflow limitations: some modules
still include session-only/sample state. It does not enable external Frappe SSO,
Finance gateway access, email or WhatsApp delivery without server configuration.

Machines link to existing Masters departments by ID. Administrators can add,
rename and delete unused departments in `/erp/masters?section=departments`;
linked machines must be reassigned before deleting their department. Selecting
a machine in daily production shows its department automatically.
Only Waste (kg) is required in daily production; all other fields are optional,
with the date defaulting to today. Apply backend migrations 0017 and 0018.

Daily entries now receive an automatic `ROLL-YYYYMMDD-NNNN` roll number on save.
Machines offers Add / edit supported processes without losing the machine draft.
Apply backend migrations 0019 and 0020 before using these features.

**Inventory → Spares → Monthly ledger & Excel** opens the monthly spares report:
opening + IN − OUT = closing, with automatic carry-forward, effective-date unit
prices and closing amounts. Download Excel exports all matching spare rows and
dated transactions. Add Spare includes Quantity date for historical opening
quantities. Apply backend migration 0021 and deploy the updated frontend/backend.

Spares Quantity now initializes stock immediately when adding an item. Admin can
also initialize existing spares through Edit → Quantity or Stock IN without
opening-request permissions or independent approval. The previous authority
notice is removed. Deploy backend migration 0022 and rebuild the frontend.

Recycling Module 2 supports **Bag options & monthly rates**: configure multiple
kg-per-bag sizes and per-kg prices by material, month and currency. Selecting an
option copies its weight and price into a bag entry; later option edits do not
reprice saved entries. Entries without a saved bag weight retain the original
40 kg default. Reports and Excel separate bag sizes and sum actual entry weights.
This uses versioned shared entries and requires no database migration.

Module 2 bag entries automatically fill price per kg from saved monthly rates
when material, entry month, bag size or currency changes. Missing or ambiguous
rates clear the previous price; users can select a monthly option or enter a
manual price. Opening a saved entry preserves its original price.

Costing now shows RM Prices only. Admin and Accounts can add or edit material labels and VAT-inclusive bag prices. A separate saved bag weight setting (kg) is reused for all RM prices; changing it recalculates every per-kg price. Per Kg is bag price divided by bag weight; Per Kg Without VAT is Per Kg divided by 1.18. RM prices use the shared-entry save workflow; deploy the matching backend update to enable the rm-prices and rm-price-settings scopes. Other costing components remain in the source but are not shown on this page.

Import Purchases now saves a separate exchange rate and import cost settings, plus item description, quantity (MT) and USD/MT. Initial settings come from the supplied sample and must be saved before adding items. IFL, excise, transport and offloading are calculated per kg. Added charges/kg are shown separately from total landed cost/MT; NET VAT/kg includes CFR plus charges without dividing by 1.18. Bag prices can use either landed cost or CFR, selected in import settings. Changes to settings recalculate all import rows. Deploy the matching backend import-prices and import-price-settings scopes. Formula regression checks: node --import tsx --test tests/importCosting.test.ts.

Costing has separate RM Prices, Mixing and Product Prices tabs. Product Prices selects a saved mix and calculates production cost and margin-based selling prices from entered material prices and costs. Clicking a tab switches the visible section and retains unfinished form inputs. Local Purchases and Import Purchases remain together under RM Prices. Each saved product/colour has an independent editable material list with Kgs, optional Actual Mixing (kg), and column totals. Material names can be selected from local/import RM prices or typed. Kgs and actual quantities are separate inputs pending further mixing formula requirements; blank actual values remain unknown. Admin and Accounts can save through the costing-mixing shared-entry scope, which requires the matching backend deployment.

Product Prices normalizes Actual Mixing: pricing Kgs = material Actual Mixing kg / total Actual Mixing kg x 100. All actual values must be entered and their total must be positive. Saved manual Mixing Kgs are not used for pricing. VAT per material is an entered UGX/kg amount added to price/kg before multiplying by Kgs. Material total is divided by the fixed normalized batch weight of 100 kg. Waste is a percentage of material cost/kg; printing and overheads are added in UGX/kg. LED remains a manual input. For mixes with production levels, overheads are the sum of the current saved level rates; printing is included as a level and is not added separately. Products without selected levels must be edited in Mixing before Product Prices can calculate overheads. Overheads is read-only: selected production level total minus the editable per-product OH deduction (UGX/kg). OH defaults to 0 and is saved with product pricing. For example, 2,800 minus 100 gives 2,700. Margin scenarios add a percentage of production cost; selling VAT applies to production cost plus margin plus LED. Values display two decimals without rounding intermediate calculations. Cost summaries require all inputs, including explicit zeros for unused charges. Pricing is saved separately per product mix through product-prices; new/renamed materials require new prices. Deploy the matching backend scope. Regression checks: node --import tsx --test tests/productPricing.test.ts.

Mixing includes fixed production level rate settings (UGX/kg): Extruder 1,800; Printing 500; Slitting 500; Bag Making 500 as initial example values requiring save. Each product selects one or more levels separately from its material rows. Rates can be edited centrally; updated rates recalculate Product Prices for products using those levels. All four total 3,300 UGX/kg. Deploy the production-level-rates backend scope. Checks: node --import tsx --test tests/productionLevels.test.ts tests/productPricing.test.ts.

Sales Orders includes **Add Sales Order** for Admin and Receptionist users. It opens
`/erp/sales-orders/new` and saves a direct order without requiring or generating a
quotation. Select a saved customer, sales representative, currency, item sources
and pricing. Direct orders start as drafts; Project Manager, Production Manager or Admin approval
creates manufacturing Job Cards. The existing quotation-based workflow remains
available through **Start with quotation**.

Project Manager and Production Manager logins include Sales Orders in navigation.
The Sales Order approvals queue lists saved orders awaiting approval, with review
and confirmation actions. Approval records the manager and date, and creates the
manufacturing Job Card once. Deploy backend migration erp.0022.
