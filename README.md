# Bunter Haufen – Gildenseite (WoW)

Vue 3 + Vite + TypeScript. Getrennte Bereiche für WoW: Retail und WoW: Forever.

## Starten

```bash
npm install
npm run dev      # Entwicklung
npm run build    # Type-Check und Produktionsbuild nach dist/
npm start        # Build und Server
```

## Konfiguration

Die Zugangsdaten stehen in `.env` (Vorlage: `.env.example`). Die Datei wird nicht versioniert und bleibt auf dem Server. Benötigt werden:

- Blizzard-API-Zugang (Roster und Wappen)
- Twitch-API-Zugang (Streamer-Status), optional
- Passwort für den Admin-Bereich

Ohne Twitch-Zugang werden Streamer ohne Live-Daten angezeigt.

## Struktur

- `src/data/`: Raid-Vorlagen je Version
- `src/config/versions.ts`: Gildennamen, Links und Farben je Version
- `data/`: Laufzeitdaten des Servers (wird nicht versioniert)
- `server/roster.mjs`: API-Server, der die externen Dienste anspricht

## Bekannte Einschränkungen

- Die Admin-Anmeldung wird im Browser gespeichert und gilt nur dort.
- Die Armory-Seite von Blizzard kann nicht eingebettet werden.
