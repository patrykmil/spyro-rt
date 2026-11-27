# Green Charging

Monorepo zadania rekrutacyjnego Codibly Academy 26/27: miks energetyczny UK, okno ładowania
i rezerwacje ładowarek.

## Start

```bash
direnv allow          # albo: devenv shell
pnpm install          # devenv robi to sam przy wejściu, gdy zmieni się lockfile
devenv up             # postgres + API (:3001) + web (:3000)
```

- Web: http://localhost:3000
- API + Swagger UI: http://localhost:3001/api/docs
- OpenAPI JSON: http://localhost:3001/api/openapi.json
- Bazy: `spyrosoft`, `spyrosoft_test` (użytkownik `spyrosoft`); `DATABASE_URL` i
  `TEST_DATABASE_URL` są ustawiane w powłoce devenv.

## Struktura

| Katalog | Co |
|---|---|
| `frontend/` | Next.js 16 + React 19 + shadcn (preset `b7C9wTmD2`, base `aria`, Tailwind v4) |
| `backend/` | Hono + `@hono/zod-openapi`; `src/app.ts` (wspólna logika), `src/server.ts` (Node), `api/index.ts` (Vercel) |
| `database/` | Drizzle + `pg`, `drizzle.config.ts`; schema i migracje w Kroku 2 |
| `shared/` | schematy Zod i stałe współdzielone przez FE/BE |

## Komendy

`pnpm dev`, `pnpm build`, `pnpm test`, `pnpm typecheck`, `pnpm lint`,
`pnpm db:generate`, `pnpm db:migrate`, `pnpm db:seed` — uruchamiane z roota (przez pnpm
workspaces). W powłoce devenv są też skróty `web`, `api`, `db-generate`, `db-migrate`, `db-seed`.
`db:migrate` używa `DATABASE_URL_UNPOOLED` (direct), `db:seed` jest idempotentny i wkłada 3
ładowarki. Tabele: `chargers`, `reservations` z `CHECK` na 1-6 h i `EXCLUDE USING gist`
(brak nakładania się rezerwacji na tej samej ładowarce).

Testy setupu API (health + spec OpenAPI) przechodzą przez `app.request()` bez podnoszenia
serwera. Frontend ma Vitest + RTL + MSW skonfigurowane; testy aplikacji dojdą wraz z ekranami.

## Neon

`neon init` + `neon deploy` zapisują do `.env.local` (ignorowany): `DATABASE_URL` (pooled — API),
`DATABASE_URL_UNPOOLED` (direct — migracje `pnpm db:migrate`) i `NEON_BRANCH*` (potrzebne przez
`neon.ts`). Te same zmienne ustaw w projekcie Vercel `api`. Powłoka devenv nadpisuje lokalnie
`DATABASE_URL` bazą lokalną — żeby użyć Neon, uruchom API z env z `.env.local`:

```bash
set -a; . ./.env.local; set +a
pnpm api
```