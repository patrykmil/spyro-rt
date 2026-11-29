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

Gdy porty 3000/3001 są zajęte (np. równoległa praca w innym worktree), wybierz własne i
ustaw `API_ORIGIN`, żeby `next.config.ts` przepisywał `/api/*` na wybrany API:

```bash
pnpm db:migrate && pnpm db:seed
PORT=4317 pnpm --filter @spyrosoft/api start
PORT=5317 API_ORIGIN=http://127.0.0.1:4317 pnpm --filter @spyrosoft/web dev
```

## Struktura

| Katalog | Co |
|---|---|
| `frontend/` | Next.js 16 + React 19 + shadcn (preset `b7C9wTmD2`, base `aria`, Tailwind v4); 4 panele, PL/EN, jasny/ciemny motyw |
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

Testy API (health, OpenAPI, walidacja, algorytm okna) przechodzą przez `app.request()`
bez podnoszenia serwera; test zapisu rezerwacji używa realnej bazy `TEST_DATABASE_URL`
i sprawdza 201/409 oraz anulowanie tylko przez właściciela. Testy frontendu (Vitest + RTL + MSW) pokrywają 3 dni miksu i
wyróżnienie najczystszego, wybór godzin i wypełnienie formularza, mapowanie kodu błędu
`CHARGER_BUSY` na komunikat, anulowanie rezerwacji i kalendarz. Największe ryzyko to
logika wyboru okna i integralność rezerwacji — stąd testy jednostkowe algorytmu oraz
kontraktu API; E2E świadomie pominięte.

## Frontend

Cztery stałe panele (bez przesuwania i zmiany rozmiaru przez użytkownika): miks 3 dni,
najczystsze okno 1-6 h, formularz i „moje rezerwacje", oraz panel 04 z zakładkami
kalendarz 3 dni × 24 h i mapa ładowarek. Przycisk „Wybierz na mapie" w panelu 03
otwiera mapę; „Użyj mojej lokalizacji" (oraz automatycznie przy pierwszym otwarciu mapy)
sortuje listę ładowarek według odległości i pokazuje ją przy każdej ładowarce. Mapa
używa Leaflet i darmowych kafelków OpenStreetMap (bez klucza API); w motywie
ciemnym te same kafelki są przyciemniane filtrem CSS, więc nie potrzeba żadnego
dostawcy z kluczem. Panel 04 ma stałą wysokość w obu zakładkach. Współrzędne ładowarek są w bazie,
a zgoda/localizacja jest zapisywana w `localStorage`.
Układ jest jednowierszowy na telefonie i siatką 12 kolumn od `lg`. Dane idą przez
TanStack Query do względnych `/api/...`, więc w produkcji nie ma CORS-u.

PL/EN przełącza się w nagłówku (`locales/*.json`, domyślnie język przeglądarki, zapis w
`localStorage`); daty, liczby i procenty formatuje `Intl`, a czasy są wyświetlane w strefie
przeglądarki z jawną etykietą. Komunikaty błędów UI tłumaczone są z `error.code` API —
treść angielskiego `error.message` nie jest używana. Motyw jasny/ciemny jest w
`next-themes` (przełącznik lub klawisz `d`).

## Neon

`neon init` + `neon deploy` zapisują do `.env.local` (ignorowany): `DATABASE_URL` (pooled — API),
`DATABASE_URL_UNPOOLED` (direct — migracje `pnpm db:migrate`) i `NEON_BRANCH*` (potrzebne przez
`neon.ts`). Te same zmienne ustaw w projekcie Vercel `api`. Powłoka devenv nadpisuje lokalnie
`DATABASE_URL` bazą lokalną — żeby użyć Neon, uruchom API z env z `.env.local`:

```bash
set -a; . ./.env.local; set +a
pnpm api
```