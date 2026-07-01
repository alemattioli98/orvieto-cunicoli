# Cunicoli di Orvieto — Tour Virtuale 360° (handoff per Claude)

App **standalone** (nessun backend/cloud) per tour 360° dei cunicoli di Orvieto,
con editor integrato e build desktop (Electron) con auto-update da GitHub.
Repo: **github.com/alemattioli98/orvieto-cunicoli** (branch `master`).

## Stack
Vite + React 18 + Three.js + TailwindCSS + shadcn/ui + TanStack Query + Leaflet
+ pdfjs-dist/pdf-lib (PDF) + Electron + electron-builder/electron-updater.

## Comandi
```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # dist/
npm run electron:dev   # finestra desktop (avviare prima `npm run dev`)
npm run dist:mac       # DMG macOS
npm run dist:win       # installer Windows NSIS
npm run dist:all       # mac + win in un colpo (no publish)
```
Release GitHub (richiede `gh` CLI — installa con `brew install gh` e poi `gh auth login`):
```bash
# 1. bump "version" in package.json (e aggiorna "Stato attuale" in CLAUDE.md), poi:
GH_TOKEN="$(gh auth token)" npx electron-builder --mac --win --x64 --publish always
# 2. electron-builder crea la release come BOZZA → renderla pubblica:
gh release edit vX.Y.Z -R alemattioli98/orvieto-cunicoli --draft=false --latest
```
electron-builder crea una release **bozza** → va resa pubblica con `gh release edit ... --draft=false`, altrimenti electron-updater la ignora.

## Architettura dati (tutto locale)
- `src/lib/db.js` — scene/panorami in **localStorage** (`orvieto_panoramas`); `replaceAll`/`upsertMany` per l'import.
- `src/lib/fileStore.js` — file binari (foto, PDF) in **IndexedDB** (db `orvieto`, store `files`).
- `src/lib/assets.js` — immagini caricate referenziate come `idb://<key>`; `resolveAsset`/`resolvePanoramaMedia` → object URL (passthrough per URL/dataURL esterni). Il Viewer risolve `rawPanoramas`→`panoramas` (stato async) prima del render.
- `src/lib/dataPackage.js` — **Esporta/Importa pacchetto** (`.orvieto.json`: scene + tutti i file IndexedDB in base64, inclusi image/pdf dei pop-up) per collaborazione di gruppo. Pulsanti in `Admin.jsx`.
- I dati creati nell'app NON stanno nel repo: per spostarli tra computer usare Esporta/Importa pacchetto.

## Auth (prototipo lato-client, non sicurezza reale)
`src/lib/auth.js` — 3 account seed in localStorage: `admin/admin123`, `editor/editor123`, `utente/utente123`. `AuthContext` + guardie in `App.jsx`: `RequireAuth` (tutti → viewer), `RequireEditor` (admin|editor → /admin).

## Funzioni chiave
- Editor mappa percorsi (`/admin`) + editor scena (`/admin/scene/:id`, `SceneEditor.jsx`).
- Menù mappe fisso a destra **ridimensionabile a trascinamento** (`NavMenu.jsx`): 3 mappe che tracciano la scena (cunicoli `tunnel_x/y`, satellitare `lat/lng`, visura/sezione). Click cunicoli → fullscreen con leggenda (`TunnelMapModal`, placeholder `public/tunnel-legend.png`). 
- PDF per scena: **visura** (`visura_pdf_key/name`) e **sezione** (`sezione_pdf_key/name`) → `PdfViewerModal` (naviga/annota/esporta con pdf-lib).
- Pop-up info (`InfoHotspotPopup`) con **immagine + PDF** per pin (campi `image_url` idb-ref, `pdf_key/pdf_name`).
- Orientamento **Nord** per scena (`north_offset`) + coordinate GPS manuali in `LocationPicker`.

## GOTCHA / note critiche (leggere prima di modificare)
- **Convenzione angolare:** gli hotspot salvano `yaw = atan2(dir.x, dir.z)`; la camera del viewer usa `lon` complementare → per puntare un hotspot serve **`lon = 90 − yaw`**. `initial_yaw`/`view_sequence`/`north_offset` sono invece già in convenzione `lon`.
- **Transizione tipo Street View** (`PanoramaViewer.jsx`): macchina a stati approach→settle (ruota verso la freccia, dolly avanti, crossfade). I bottoni hotspot resettano `hasDragged.current=false` su mousedown (bug fix: dopo un drag i click sulle frecce restavano bloccati).
- **Preview di Claude:** `requestAnimationFrame` gira a ~1fps → transizioni/crossfade NON avanzano nel preview; verificarle a fps reali, non concludere che siano rotte.
- **Modali in `position:fixed`** dentro NavMenu/popup vanno renderizzati con `createPortal(..., document.body)` perché il `backdrop-filter` crea un containing block.

## Tema (system light/dark)
`src/index.css`: `:root` = **chiaro**, `@media (prefers-color-scheme: dark)` = scuro; `tailwind.config` `darkMode: 'media'`. Le superfici "documento" (login? no — login resta scuro; admin/editor/404) seguono il sistema via token. La chrome del **tour 360°** e i **modali fullscreen** restano a **vetro scuro** in entrambi i temi (leggibili sopra le foto): usano le utility `.glass`/`.glass-strong`/`.glass-pill` (sempre scure). Le top-bar editor usano `.surface-bar` (theme-aware). I callout admin hanno varianti `dark:` per restare leggibili in chiaro.

## Desktop / auto-update
- `electron/main.cjs`: serve `dist/` via scheme custom **`app://local`** (SPA fallback) → offline ok. `setupAutoUpdate()` (electron-updater, GitHub) controlla all'avvio e mostra un dialog "Riavvia e aggiorna".
- NSIS **oneClick** (silenzioso) per-utente → l'update si applica senza wizard (fix del "ti chiede di reinstallare").
- **macOS NON firmato** → su Mac l'auto-update non parte (serve Apple Developer ID + notarizzazione); il DMG si installa a mano. Windows x64 aggiorna in automatico. macOS build è **x64** (gira su Apple Silicon via Rosetta); per arm64/universale o Windows arm64 aggiungere i flag arch.

## Stato attuale
Versione **2.3.2** — pubblicata su GitHub come latest release ✓.
Novità recenti:
- **2.3.0** — leggenda simboli cunicoli nella mappa (`TunnelMapModal`, immagine `public/tunnel-legend.png`)
- **2.3.1** — tema chiaro/scuro di sistema (`prefers-color-scheme`); superfici documento seguono OS, chrome tour e modali restano vetro scuro
- **2.3.2** — pulizia repo: rimossa cartella residua `base44` (piattaforma di origine, non usata dall'app); aggiunti `description`/`author` in package.json (silenzia i warning del build); README allineato (niente più ZIP)

Le app Windows con versioni precedenti trovano l'aggiornamento automaticamente al prossimo avvio.

**Note tecniche per il build:** `electron` in devDependencies va pinnato alla versione **esatta** (es. `"33.4.11"`, non `"^33.4.11"`) altrimenti electron-builder non riesce a calcolare la versione. Il `vite build` va eseguito **prima** di electron-builder (o usare i `npm run dist:*` che lo fanno già).
