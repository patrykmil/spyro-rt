## Linki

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
# Uruchomienie
direnv allow                    # albo: devenv shell
pnpm install
devenv up                       # Postgres + API (:3001) + web (:3000)
pnpm db:migrate && pnpm db:seed

# Testy
pnpm test                       # backend + frontend

# Zatrzymanie
devenv processes down
```

### Docker Compose

```bash
# Uruchomienie
docker compose up --build

# Testy
docker compose exec api pnpm test && docker compose exec web pnpm test   # backend + frontend

# Zatrzymanie
docker compose down
```

Przy pierwszym starcie usługa `migrate` aplikuje migracje i robi seed. Kod jest podmontowany, więc zmiany przeładowują się na gorąco.

- Web: http://localhost:3000
- API + Swagger: http://localhost:3001/api/docs
- Postgres: `127.0.0.1:5432`, bazy `spyrosoft` i `spyrosoft_test`
- `docker compose down -v` zatrzymuje stack i czyści dane

Polecenia roota: `pnpm dev`, `pnpm build`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:seed`.

## Architektura i kluczowe decyzje

### `shared/` — wspólny kontrakt

- Schematy Zod i typy są współdzielone przez frontend i backend, więc zmiana kształtu
  danych nie rozjeżdża klienta z API.

### Frontend — Next.js

- Względne `/api/*` i rewrites w `next.config.ts`: przeglądarka zawsze woła tę samą
  domenę, więc nie ma CORS; `API_ORIGIN` wskazuje na wdrożone API.
- Cztery stałe panele na jednej stronie — układ jest przewidywalny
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

### Baza danych — Neon Postgres z Drizzle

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

## Sytuacje wyjątkowe

- **API Carbon Intensity niedostępne:** UI pokazuje lokalizowany komunikat i przycisk ponowienia.
- **Niepełna prognoza:** liczba dostępnych interwałów jest widoczna w panelu miksu;
  okno jest liczone tylko z pełnych bloków, brak bloku daje `NO_COMPLETE_WINDOW`.
- **Zajęty termin:** `CHARGER_BUSY` zamieniany jest na zrozumiały komunikat PL/EN.
- **Brak lokalizacji:** mapa i reszta aplikacji działają dalej; sortowanie według odległości
  jest dostępne po uzyskaniu zgody na HTTPS.
