# Green Charging

Monorepo zadania rekrutacyjnego Codibly Academy 26/27: miks energetyczny UK, okno ładowania
i rezerwacje ładowarek.

- Repozytorium: https://github.com/patrykmil/spyro-rt
- Działająca aplikacja: `https://spyro-delta.vercel.app/`
- API / Swagger UI: `https://spyro-rt.vercel.app/api/docs`
- Specyfikacja OpenAPI: `https://spyro-rt.vercel.app/api/openapi.json`

## Realizacja wymagań

| Wymaganie                            | Wykonanie                                                                                                                                                                                                        |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Osobny frontend i backend w monorepo | `frontend/` (Next.js 16, React 19, TypeScript) i `backend/` (Node.js, Hono), wspólny `shared/` z schematami Zod. pnpm workspaces.                                                                                |
| Relacyjna baza w chmurze             | Neon Postgres. Tabele i migracje w `database/` jako kod (Drizzle).                                                                                                                                               |
| Miks energetyczny 3 dni              | Dane z Carbon Intensity API w interwałach 30-minutowych. Dla każdego dnia (dziś, jutro, pojutrze — strefa `Europe/London`) średni udział każdego paliwa i suma paliw czystych.                                   |
| Paliwa czyste                        | `biomass`, `nuclear`, `hydro`, `wind`, `solar`. Pozostałe (`gas`, `coal`, `imports`, `other`) są brudne.                                                                                                         |
| Najlepsze okno ładowania             | Użytkownik wybiera 1-6 pełnych godzin. API szuka najczystszego ciągłego bloku `hours × 2` slotów w ciągu 48 godzin. Okno może przechodzić przez północ. Wynik: początek, koniec i średni udział czystej energii. |
| Rezerwacje                           | 6 dostępnych ładowarek. Rezerwacja 1-6 h, nie w przeszłości, tylko jedna na daną ładowarkę w danym czasie; różne ładowarki mogą być zajęte równolegle. Dane trwale w bazie.                                      |
| Zarządzanie rezerwacjami             | Lista "moje rezerwacje", anulowanie, kalendarz 3 dni × 24 h i komunikaty o błędach (np. zajęty termin).                                                                                                          |
| Testy FE i BE                        | Vitest: 50 testów frontendu (RTL + MSW) i 15 backendu, w tym testy zapisu na realnej bazie testowej.                                                                                                             |
| Wdrożenie online                     | Dwa projekty Vercel (web i API) oraz baza Neon. Zmienne środowiskowe i migracje opisane niżej.                                                                                                                   |

## Uruchomienie lokalnie

Wymagany Node 24 i pnpm.

### devenv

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

### Docker Compose (alternatywa dla devenv)

Jeśli nie używasz devenv, najpierw zatrzymaj go, żeby nie kolidował na portach:
`devenv processes down`. Potem:

```bash
docker compose up --build
```

- Web: http://localhost:3000, API + Swagger: http://localhost:3001/api/docs.
- Postgres na `127.0.0.1:5432` z bazami `spyrosoft` i `spyrosoft_test`.
- Przy pierwszym starcie usługa `migrate` aplikuje migracje i robi seed (3 ładowarki).
- Kod jest podmontowany, więc zmiany przeładowują się na gorąco; `pnpm install`
  w kontenerach korzysta z volumes `node_modules` i pnpm store.
- Testy: `docker compose exec api pnpm test` (test rezerwacji używa `spyrosoft_test`).
- `docker compose down -v` zatrzymuje wszystko i czyści dane bazy.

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

### Frontend — Next.js

- Względne `/api/*` i rewrites w `next.config.ts`: przeglądarka zawsze woła tę samą
  domenę, więc nie ma CORS; `API_ORIGIN` wskazuje na wdrożone API.
- Cztery stałe panele na jednej stronie — układ jest przewidywalny
  na telefonie i desktopie.
- PL/EN oparte na `error.code` API, a nie na treści angielskiego komunikatu.
- Kalendarz ogranicza liczbę torów i chowa nadmiar za `+N`, ale własne rezerwacje
  i wybrana ładowarka są zawsze widoczne.

### Backend — Hono

- `@hono/zod-openapi` daje typowane route'y oraz automatyczny OpenAPI i Swagger UI
  (`/api/docs`); `src/index.ts` jest entrypointem rozpoznawanym przez Vercel.
- Stabilny `error.code` z angielskim `message` — frontend tłumaczy kody na PL/EN,
  więc zmiana treści po angielsku nie psuje interfejsu.
- Anonimowy `clientId` zamiast logowania: UUID w `localStorage` identyfikuje "moje"
  rezerwacje, a serwer sprawdza właściciela przy anulowaniu.

`neon init` + `neon deploy` zapisują do `.env.local` (ignorowany): `DATABASE_URL` (pooled — API),
`DATABASE_URL_UNPOOLED` (direct — migracje `pnpm db:migrate`) i `NEON_BRANCH*` (potrzebne przez
`neon.ts`). Te same zmienne ustaw w projekcie Vercel `api`. Powłoka devenv nadpisuje lokalnie
`DATABASE_URL` bazą lokalną — żeby użyć Neon, uruchom API z env z `.env.local`:

- `EXCLUDE USING gist (charger_id, tstzrange(...))` pilnuje braku nakładania się
  rezerwacji tej samej ładowarki nawet przy współbieżnych zapytaniach — sama walidacja
  w aplikacji nie wystarczyłaby. `CHECK` ogranicza czas do 1-6 h.
- Migracje i seed są w kodzie (`database/`); `DATABASE_URL_UNPOOLED` służy tylko do
  migracji, a API używa pulowanego `DATABASE_URL`.

### Carbon Intensity API — dane o miksie

- 5 s timeout, 2 próby i 15-minutowe cache w pamięci ograniczają zależność
  od dostępności zewnętrznego serwisu.
- Dni grupowane są wg `Europe/London`; niepełna prognoza jest widoczna w UI,
  a najczystsze okno liczone jest tylko z kompletnych slotów.

### OpenStreetMap / Leaflet — mapa

- Darmowe kafelki OSM bez klucza API; w trybie ciemnym te same kafelki są
  przyciemniane filtrem CSS zamiast korzystania z płatnego dostawcy.
- Współrzędne ładowarek leżą w bazie, a zgoda na lokalizację jest zapisywana
  w `localStorage` przeglądarki.

## API

| Metoda | Ścieżka                                  | Opis                            |
| ------ | ---------------------------------------- | ------------------------------- |
| GET    | `/api/health`                            | Health check                    |
| GET    | `/api/chargers`                          | Lista ładowarek z współrzędnymi |
| GET    | `/api/energy/mix?days=1..3`              | Miks per dzień                  |
| GET    | `/api/energy/charging-window?hours=1..6` | Najczystsze okno                |
| GET    | `/api/reservations?from=&to=&clientId=`  | Rezerwacje w zakresie           |
| POST   | `/api/reservations`                      | Utworzenie rezerwacji           |
| DELETE | `/api/reservations/{id}?clientId=`       | Anulowanie własnej rezerwacji   |

Kody błędów: `VALIDATION_ERROR`, `CHARGER_NOT_FOUND`, `RESERVATION_NOT_FOUND`, `CHARGER_BUSY`, `UPSTREAM_UNAVAILABLE`, `NO_COMPLETE_WINDOW`, `UNKNOWN`.

## Testy

- **Backend (15):** algorytm okna (czyste sloty, przejście przez północ, luki w danych,
  grupowanie dni), kontrakt API i walidacja. Osobny test integracyjny na `TEST_DATABASE_URL`
  sprawdza `201`, `409` przy nakładaniu, niezależność ładowarek i anulowanie tylko przez
  właściciela. To największe ryzyka: zła rekomendacja okna i utrata integralności rezerwacji.
- **Frontend (50):** render 3 dni miksu, wybór godzin, wypełnienie formularza,
  mapowanie kodu błędu na komunikat, anulowanie, kalendarz (w tym nakładania i limit torów),
  eksport, geolokalizacja i regex-y wrażliwe na strefy czasowe. Użyto RTL + MSW.

## Dodatki poza wymaganiami

- Jasny/ciemny motyw, responsywny układ, PL/EN.
- Mapa ładowarek z wyborem punktu i automatyczną prośbą o lokalizację przy pierwszym
  otwarciu; sortowanie od najbliższej i odległości przy ładowarkach.
- Eksport moich rezerwacji do CSV, ICS (Apple Calendar i inne aplikacje) oraz linki
  do Google Maps, Waze i Apple Maps.
- Kalendarz z limitem torów i przyciskiem `+N`, własne rezerwacje zawsze widoczne
  i wyróżnione pasami.

## Wdrożenie

1. Neon: branch `production` z migracjami `0000` i `0001` oraz 6 ładowarkami.
2. Vercel — dwa projekty z tego samego repo:
   - API: Root Directory `backend`, preset Hono, `DATABASE_URL` (pooled Neon).
   - Web: Root Directory `frontend`, `API_ORIGIN=https://<api-url>` ustawione przed buildem.
3. `DATABASE_URL_UNPOOLED` służy tylko do migracji (`pnpm db:migrate`), nie do runtime API.
4. Zmiana `API_ORIGIN` wymaga ponownego deployu webu.

## Sytuacje wyjątkowe

- **API Carbon Intensity niedostępne:** UI pokazuje lokalizowany komunikat i przycisk ponowienia.
- **Niepełna prognoza:** liczba dostępnych interwałów jest widoczna w panelu miksu;
  okno jest liczone tylko z pełnych bloków, brak bloku daje `NO_COMPLETE_WINDOW`.
- **Zajęty termin:** `CHARGER_BUSY` zamieniany jest na zrozumiały komunikat PL/EN.
- **Brak lokalizacji:** mapa i reszta aplikacji działają dalej; sortowanie według odległości
  jest dostępne po uzyskaniu zgody na HTTPS.
