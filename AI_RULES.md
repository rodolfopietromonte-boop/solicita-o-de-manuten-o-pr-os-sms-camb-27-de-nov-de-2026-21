# AI Rules — Central de Manutenção (Cambé · Saúde)

## Tech Stack

- **React 19** + **TypeScript** (strict) — SPA frontend in `src/`, typed throughout.
- **Vite 8** — build tool and dev server; HMR disabled via `DISABLE_HMR` env var.
- **Tailwind CSS v4** (`@tailwindcss/vite`) — all styling via utility classes; no CSS modules or styled-components.
- **shadcn/ui** (Radix UI primitives) — accessible components in `src/components/ui/`; create new components in `src/components/` if customization is needed; never edit `src/components/ui/*` directly.
- **Vercel API única** (`api/[...path].ts`) — todas as rotas `/api/*`; persistência no Supabase. Sem servidor local legado.
- **Supabase** (`@supabase/supabase-js`) — email/password authentication and access-token verification on the server; replaces Firebase Auth entirely.
- **Auditoria** — server-side na tabela `maintenance_audit` do Supabase; Firebase/Firestore aposentados (não reintroduzir).
- **lucide-react** — icons only.
- **motion** — animations.
- **html2pdf.js** — PDF export for printable orders.
- **React Router** — routes defined in `src/App.tsx`.

## Library Rules

- **UI components**: use shadcn/ui from `src/components/ui/`; create new components in `src/components/` if customization is needed.
- **Styling**: Tailwind CSS utility classes only.
- **Icons**: lucide-react only.
- **Auth**: all authentication must go through Supabase (`src/lib/supabase.ts`); never add Firebase Auth code.
- **Server auth**: validate Supabase access tokens in `api/[...path].ts` with `supabase.auth.getUser()` using the public API key; never expose the service-role key to the frontend.
- **Data**: OS/C.I./equipe/auditoria no Supabase (`maintenance_*`), payload jsonb; exclusões sempre lógicas (`deletedAt` no payload), nunca delete físico. Fluxos públicos mínimos: nova solicitação, consulta por protocolo (visão reduzida) e contagens abertas.
- **Charts/visualizations**: none currently — add a library only if required.
- **File generation**: use `html2pdf.js` for printable orders.
- **Secrets**: never commit secrets; use `.env` for Supabase keys (gitignored via `.gitignore`).
- **Env vars**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `MASTER_ADMIN_EMAIL`.
- **Master user**: the master account (MASTER_ADMIN_EMAIL) is managed in Supabase Auth; never store its password in application source files.

## Git & Merge Policy

- **Auto-merge autorizado**: nos próximos pedidos, abrir branch + PR, validar `typecheck`, `test` e `build`, e fazer o **merge automático para `main`** assim que o CI ficar verde (sincronizando o `main` local em seguida).