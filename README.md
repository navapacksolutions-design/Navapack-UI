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
This integration retains the source ERP's workflow limitations: some modules
still include session-only/sample state. It does not enable external Frappe SSO,
Finance gateway access, email or WhatsApp delivery without server configuration.
