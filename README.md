# Cunicoli di Orvieto — Tour Virtuale 360°

Applicazione standalone per esplorare i cunicoli di Orvieto tramite foto a 360°,
con editor integrato, mappe di navigazione (cunicoli, satellitare, visura e
sezione catastale) e gestione documenti PDF per scena.

Funziona **completamente in locale**: nessun backend, nessun servizio cloud.
I dati (scene, testi, coordinate) sono salvati nel browser (localStorage) e i
file (foto, PDF) in IndexedDB. È possibile esportare/importare "pacchetti dati"
per lavorare in gruppo.

## Sviluppo

```bash
npm install
npm run dev        # server di sviluppo Vite (http://localhost:5173)
npm run build      # build di produzione in dist/
npm run preview    # anteprima della build
```

## App desktop (Electron)

```bash
npm run electron:dev   # finestra desktop (avviare prima `npm run dev`)
npm run dist:mac       # DMG + ZIP per macOS in release/
npm run dist:win       # installer NSIS + ZIP per Windows in release/
npm run dist:all       # entrambe le piattaforme
```

## Ruoli

Login con account locali (prototipo): `admin` e `editor` (accesso all'editor),
`utente` (sola visualizzazione).

## Struttura dati

- `src/lib/db.js` — scene/panorami in localStorage
- `src/lib/fileStore.js` — file binari (PDF, immagini caricate) in IndexedDB
- `src/lib/assets.js` — riferimenti `idb://` agli asset locali e loro risoluzione
