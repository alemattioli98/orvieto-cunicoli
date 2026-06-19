const { app, BrowserWindow, protocol, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const isDev = process.env.ELECTRON_DEV === '1';
const SMOKE = process.env.SMOKE === '1';
const DIST = path.join(__dirname, '..', 'dist');

// ── Auto-update from GitHub Releases ──────────────────────────────────────
// On launch (when online) the app checks GitHub for a newer version, downloads
// it, and — once ready — asks the user to restart. The restart applies the
// update silently (NSIS oneClick), so it is NOT a manual reinstall.
// Guarded so it never crashes when updates aren't available/configured.
// NOTE: macOS auto-update requires a *signed* app; unsigned mac builds skip it.
function setupAutoUpdate(win) {
  if (isDev || SMOKE || !app.isPackaged) return;
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch (e) { console.log('[updater] unavailable:', e?.message); return; }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('error', (err) => console.log('[updater] error:', err?.message || err));
  autoUpdater.on('checking-for-update', () => console.log('[updater] checking…'));
  autoUpdater.on('update-available', (i) => console.log('[updater] available:', i?.version));
  autoUpdater.on('update-not-available', () => console.log('[updater] up to date'));
  autoUpdater.on('download-progress', (p) => console.log(`[updater] ${Math.round(p.percent)}%`));

  autoUpdater.on('update-downloaded', async (info) => {
    console.log('[updater] downloaded:', info?.version);
    const { response } = await dialog.showMessageBox(win, {
      type: 'info',
      buttons: ['Riavvia e aggiorna', 'Più tardi'],
      defaultId: 0,
      cancelId: 1,
      title: 'Aggiornamento disponibile',
      message: `È disponibile la versione ${info?.version}.`,
      detail: 'L’aggiornamento è stato scaricato. Riavvia l’app per installarlo automaticamente (nessuna reinstallazione manuale).',
    });
    if (response === 0) setImmediate(() => autoUpdater.quitAndInstall());
  });

  autoUpdater.checkForUpdates().catch((e) => console.log('[updater] check skipped:', e?.message || e));
}

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.pdf': 'application/pdf', '.wasm': 'application/wasm', '.map': 'application/json',
};

// Custom app:// scheme — a stable, secure origin so localStorage / IndexedDB
// persist across launches and the SPA router + absolute asset paths work offline.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

// Map a request path to a file inside dist, with SPA fallback to index.html.
function resolveFile(pathname) {
  let p = decodeURIComponent(pathname.split('?')[0].split('#')[0]);
  if (!p || p === '/') p = '/index.html';
  let filePath = path.normalize(path.join(DIST, p));
  if (!filePath.startsWith(DIST)) return path.join(DIST, 'index.html'); // no traversal
  const ext = path.extname(filePath);
  // Client-side routes (no file extension) → serve the app shell.
  if (!ext) return path.join(DIST, 'index.html');
  return filePath;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 940,
    minHeight: 620,
    backgroundColor: '#0a0e17',
    title: 'Cunicoli di Orvieto — Tour Virtuale',
    show: !SMOKE,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });

  if (typeof win.removeMenu === 'function') win.removeMenu();

  // Open external (http/https) links in the system browser, not in-app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
  });

  win.loadURL(isDev ? 'http://localhost:5173' : 'app://local/index.html');

  if (SMOKE) {
    win.webContents.on('did-finish-load', () => {
      console.log('SMOKE_LOADED_OK');
      setTimeout(() => app.quit(), 300);
    });
    win.webContents.on('did-fail-load', (_e, code, desc, url) => {
      console.log('SMOKE_FAIL', code, desc, url);
      app.exit(1);
    });
  }

  return win;
}

app.whenReady().then(() => {
  protocol.handle('app', (request) => {
    const { pathname } = new URL(request.url);
    const filePath = resolveFile(pathname);
    try {
      const data = fs.readFileSync(filePath);
      const ext = path.extname(filePath).toLowerCase();
      return new Response(data, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });

  const win = createWindow();
  setupAutoUpdate(win);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
