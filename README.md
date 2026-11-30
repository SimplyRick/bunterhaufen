# Bunter Haufen – Gildenseite (WoW)

Vue 3 + Vite + TypeScript. Getrennte Bereiche für **WoW: Retail** und **WoW: Forever**.

## Starten

```bash
npm install
npm run dev      # Entwicklung
npm run build    # Type-Check + Produktionsbuild nach dist/
```

## Struktur der Daten

- `src/data/retail.ts` / `src/data/forever.ts`: Streamer (und Raid-Seeds) je Version
- `src/config/versions.ts`: Gildennamen, Armory-URLs, Akzentfarben je Version
- Raids werden im **Admin-Modus** (Checkbox auf der Raid-Seite) angelegt und in `localStorage` gespeichert

## Live-Status (Twitch)

`.env.example` nach `.env` kopieren und `VITE_TWITCH_CLIENT_ID` / `VITE_TWITCH_TOKEN` setzen.
Ohne diese Werte werden Streamer ohne Live-Anzeige dargestellt.

## Bekannte Einschränkungen

- Admin-Daten liegen im Browser. Für eine gemeinsame Raid-Planung braucht es ein Backend.
- Das Einbetten der Armory-Gildenseite hängt von Blizzard ab (X-Frame-Options).
- Das Armory-Pfadschema für Charaktere (`/character/{realm}/{name}`) ist nicht offiziell dokumentiert und muss einmal geprüft werden (`src/lib/armory.ts`).
