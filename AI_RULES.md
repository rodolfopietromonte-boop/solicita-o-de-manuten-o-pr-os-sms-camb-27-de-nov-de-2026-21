# AI Rules — Central de Manutenção (Cambé · Saúde)

## Tech Stack

- **React 19** + **TypeScript** (strict) — SPA frontend in `src/`, typed throughout.
- **Vite 8** — build tool and dev server; HMR disabled via `DISABLE_HMR` env var.
- **Tailwind CSS v4** (`@tailwindcss/vite`) — all styling via utility classes; no CSS modules or styled-components.
- **shadcn/ui** (Radix UI primitives) — accessible components in `src/components/ui/`; create new components in `src/components/` if customization is needed; never edit `src/components/ui/*` directly.
- **Express** (`server.ts`) — API routes (`/api/orders`, `/api/admin/*`) and JSON file persistence in `data/`.
- **Supabase** (`@supabase/supabase-js`) — email/password authentication and access-token verification on the server; replaces Firebase Auth entirely.
- **Firebase/Firestore** — used **only** for the status audit trail (`status_audits` collection); no Firebase Auth.
- **lucide-react** — icons only.
- **motion** — animations.
- **html2pdf.js** — PDF export for printable orders.
- **React Router** — routes defined in `src/App.tsx`.

## Library Rules

- **UI components**: use shadcn/ui from `src/components/ui/`; create new components in `src/components/` if customization is needed.
- **Styling**: Tailwind CSS utility classes only.
- **Icons**: lucide-react only.
- **Auth**: all authentication must go through Supabase (`src/lib/supabase.ts`); never add Firebase Auth code.
- **Server auth**: validate Supabase access tokens in `server.ts` with `supabase.auth.getUser()` using the public API key; never expose or use the service-role key for ordinary token checks.
- **Data**: maintenance orders persist as JSON in `data/` via the Express API; audit logs go to Firestore.
- **Charts/visualizations**: none currently — add a library only if required.
- **File generation**: use `html2pdf.js` for printable orders.
- **Secrets**: never commit secrets; use `.env` for Supabase keys (gitignored via `.gitignore`).
- **Env vars**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `MASTER_ADMIN_EMAIL` (default: `manutencaosaude@cambe.pr.gov.br`).
- **Master user**: the email `manutencaosaude@cambe.pr.gov.br` is the master account; password `Almox123456` must be set in Supabase Auth (see `supabase/seed_master_user.sql`).