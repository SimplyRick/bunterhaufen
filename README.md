# Bunter Haufen – Gildenseite (WoW)

Vue 3 + Vite + TypeScript. Getrennte Bereiche für **WoW: Retail** und **WoW: Forever**.

## Starten

```bash
npm install
npm run dev      # Entwicklung
npm run build    # Type-Check + Produktionsbuild nach dist/
```

## Struktur der Daten

- `src/data/retail.ts` / `src/data/forever.ts`: Raid-Seeds je Version
- `data/streamers.json`: Streamer-Liste je Version (wird im Admin-Modus auf der Streamer-Seite gepflegt, Route `/<version>/streamer`, bewusst nicht in der Navigation)
- `src/config/versions.ts`: Gildennamen, Armory-URLs, Akzentfarben je Version
- Raids werden im **Admin-Modus** (Checkbox auf der Raid-Seite) angelegt und in `localStorage` gespeichert

## Live-Status (Twitch)

`.env.example` nach `.env` kopieren und `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` setzen.
Die Abfrage läuft über den Server (Zugangsdaten bleiben privat). Profilbild, Bio und Live-Status kommen von Twitch
und werden minütlich aktualisiert. Ohne diese Werte werden Streamer ohne Twitch-Daten angezeigt.

## Bekannte Einschränkungen

- Admin-Daten liegen im Browser. Für eine gemeinsame Raid-Planung braucht es ein Backend.
- Das Einbetten der Armory-Gildenseite hängt von Blizzard ab (X-Frame-Options).
- Das Armory-Pfadschema für Charaktere (`/character/{realm}/{name}`) ist nicht offiziell dokumentiert und muss einmal geprüft werden (`src/lib/armory.ts`).
