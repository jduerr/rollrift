'use strict';

const { app, BrowserWindow, protocol } = require('electron');
const { readFile, stat } = require('node:fs/promises');
const path = require('node:path');

const GAME_ORIGIN = 'https://rollrift.invalid';
const IS_MAC = process.platform === 'darwin';
const appDirectory = path.join(__dirname, 'app');

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};

function responseForFile(request, filePath) {
  return stat(filePath).then((info) => {
    if (!info.isFile()) return new Response('Not found', { status: 404 });
    return readFile(filePath).then((data) => {
      const headers = {
        'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
      };
      const range = request.headers.get('range');
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (!match || (!match[1] && !match[2])) {
          return new Response('Invalid range', { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
        }
        let start = match[1] ? Number(match[1]) : Math.max(0, info.size - Number(match[2]));
        let end = match[2] && match[1] ? Number(match[2]) : info.size - 1;
        end = Math.min(end, info.size - 1);
        if (!Number.isFinite(start) || !Number.isFinite(end) || start >= info.size || end < start) {
          return new Response('Range not satisfiable', { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
        }
        start = Math.max(0, start);
        headers['Content-Length'] = String(end - start + 1);
        headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
        return new Response(data.subarray(start, end + 1), { status: 206, headers });
      }
      headers['Content-Length'] = String(info.size);
      return new Response(data, { status: 200, headers });
    });
  }).catch(() => new Response('Not found', { status: 404 }));
}

function handleGameRequest(request) {
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return Promise.resolve(new Response('Bad request', { status: 400 }));
  }
  if (url.protocol !== 'https:' || url.host !== 'rollrift.invalid') {
    // Auch fremde Requests werden blockiert: Das Spiel benötigt kein Netzwerk.
    return Promise.resolve(new Response('Network access is disabled', { status: 403 }));
  }

  let relativePath;
  try {
    relativePath = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
  } catch {
    return Promise.resolve(new Response('Bad request', { status: 400 }));
  }
  const filePath = path.resolve(appDirectory, relativePath);
  const relativeToApp = path.relative(appDirectory, filePath);
  if (relativeToApp.startsWith('..') || path.isAbsolute(relativeToApp)) {
    return Promise.resolve(new Response('Forbidden', { status: 403 }));
  }
  return responseForFile(request, filePath);
}

function createWindow() {
  const window = new BrowserWindow({
    title: 'Rollrift',
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: '#000000',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.setMenuBarVisibility(false);
  window.once('ready-to-show', () => window.show());
  window.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;

    const key = input.key.toLowerCase();
    const modifiers = input.modifiers || [];
    const command = ['meta', 'command', 'cmd'].some((modifier) => modifiers.includes(modifier));
    const control = ['control', 'ctrl'].some((modifier) => modifiers.includes(modifier));

    if (IS_MAC && key === 'q' && command) {
      event.preventDefault();
      app.quit();
      return;
    }

    const fullscreenShortcut = key === 'f11' || input.code === 'F11' ||
      (IS_MAC && key === 'f' && command && control);
    if (fullscreenShortcut) {
      event.preventDefault();
      window.setFullScreen(!window.isFullScreen());
    }
  });

  // app/index.html wird über ein abgefangenes HTTPS-Origin geladen.
  // fetch(), CacheStorage und Audio funktionieren so ohne file://-Einschränkung
  // und ohne Netzwerk-Server oder zusätzliche Sandbox-Rechte.
  window.loadURL(`${GAME_ORIGIN}/index.html`).catch((error) => {
    console.error(`Rollrift konnte nicht geladen werden: ${error.message}`);
    window.show();
  });
}

app.whenReady().then(() => {
  // Das eingebaute https-Protokoll wird abgefangen; kein Request verlässt den
  // lokalen App-Bestand.
  protocol.handle('https', handleGameRequest);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  // Unter macOS bleibt die App aktiv; activate erzeugt bei Bedarf ein neues Fenster.
  if (!IS_MAC) app.quit();
});
