# Pancerny Patrol

Przeglądarkowa gra zręcznościowa w stylu retro pixel art. Steruj czołgiem,
zestrzeliwuj samoloty, zdobywaj ulepszenia i przechodź kolejne fale.

## Sterowanie

- Strzałki w lewo i w prawo lub A/D — ruch czołgu.
- Strzałki w górę i w dół lub W/S — ustawienie kąta lufy.
- Spacja, Enter, Z lub X — strzał.
- Enter lub spacja — rozpoczęcie gry z menu lub ekranu końcowego.
- Esc lub P — pauza/wznowienie.
- Na ekranie dotykowym dostępne są przyciski sterowania.

## Technologie i wymagania

React, TypeScript, Vite, Tailwind CSS, HTML5 Canvas i Web Audio API.
Wymagany jest Node.js 22.12 lub nowszy (zalecany Node.js 22 LTS) oraz npm.
Gra nie wymaga backendu, bazy danych, kluczy API ani zmiennych środowiskowych.
Rekord jest przechowywany lokalnie w przeglądarce (LocalStorage).
Fonty są pobierane z Google Fonts; dostępne są również fonty zastępcze.

## Uruchomienie lokalne

```bash
git clone https://github.com/danekplct/Pancerny-Patrol.git
cd Pancerny-Patrol
npm ci
npm run dev
```

Otwórz http://localhost:3000.

## Sprawdzenie i kompilacja

```bash
npm run lint
npm test
npm run build
```

Testy jednostkowe obejmują obliczanie celności, dobór samolotów do fali,
etykiety ulepszeń i zapisywanie rekordów. Nie zastępują ręcznego testu
rozgrywki, grafiki ani dźwięku w przeglądarce.

Gotowa aplikacja znajduje się w katalogu `dist/`. Do lokalnej kontroli
kompilacji służy `npm run preview` (domyślnie http://localhost:4173).
Serwer podglądu Vite nie jest serwerem produkcyjnym.

## Wdrożenie w Coolify

Utwórz aplikację na podstawie repozytorium i gałęzi `main`.

| Ustawienie | Wartość |
| --- | --- |
| Build Pack | Railpack |
| Typ strony | Static site |
| Base Directory | `/` |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Publish Directory | `/dist` |
| Port wewnętrzny Nginx | `80` |

Wybierz Node.js 22 (co najmniej 22.12) lub 24. W produkcji gotowe pliki
obsługuje Nginx, a ruch z internetu powinien korzystać z reverse proxy
i Cloudflare Tunnel zamiast bezpośrednio publikowanego portu kontenera.

## Struktura

- `src/App.tsx` — menu, HUD i obsługa interfejsu.
- `src/game/` — silnik gry, sprite'y, typy i funkcje pomocnicze.
- `src/audio/` — synteza dźwięków.
- `tests/` — testy jednostkowe.
- `package-lock.json` — zablokowane wersje zależności.

GitHub Actions sprawdza typy, testy i kompilację na Node.js 22 i 24
przy zmianach w gałęzi głównej i pull requestach.

## iPhone / iPad (PWA)

W Safari otwórz grę, wybierz Udostępnij → Dodaj do ekranu początkowego
i włącz „Otwórz jako aplikację internetową”, jeśli opcja jest dostępna.
Gra używa własnej ikony, działa w trybie standalone i obsługuje obie
orientacje ekranu. W poziomie przyciski jazdy znajdują się po lewej,
a celowanie i ogień po prawej stronie pola bitwy.

Po pierwszej pełnej wizycie przez HTTPS i zakończeniu instalacji service
workera gra może również uruchamiać się offline (fonty zastępcze mogą
wyglądać inaczej). Pamięć offline zależy od polityki przeglądarki.
Każdy build ma osobną wersję cache; SW nie wymusza przełączenia podczas
trwającej rozgrywki. W przypadku aktualizacji zamknij wszystkie otwarte
okna gry i uruchom ją ponownie. Aby odświeżyć starą ikonę, usuń skrót
i dodaj go ponownie. W iOS zapis rekordów jest związany z pamięcią
konkretnej aplikacji/przeglądarki.
