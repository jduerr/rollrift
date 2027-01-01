'use strict';

const { app, BrowserWindow, protocol } = require('electron');
const { open, readFile, stat } = require('node:fs/promises');
const path = require('node:path');

const GAME_ORIGIN = 'https://rollrift.invalid';
const GAME_TITLE = "JD's RockRift Roller";
const IS_MAC = process.platform === 'darwin';
const appDirectory = path.join(__dirname, 'app');

// Der Anzeigename im App-Menü darf den bestehenden Electron-Profilpfad nicht ändern.
const userData = app.getPath('userData');
const sessionData = app.getPath('sessionData');
app.setName(GAME_TITLE);
app.setPath('userData', userData);
app.setPath('sessionData', sessionData);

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

async function responseForFile(request, filePath) {
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return new Response('Not found', { status: 404 });
    const headers = {
      'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
    };
    const range = request.headers.get('range');
    const head = request.method === 'HEAD';
    if (!range) {
      headers['Content-Length'] = String(info.size);
      return new Response(head ? null : await readFile(filePath), { headers });
    }

    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    const start = match?.[1] ? Number(match[1]) : Math.max(0, info.size - Number(match?.[2]));
    const end = match?.[1] && match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1;
    if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(start) || start >= info.size || end < start) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
    }
    const length = end - start + 1;
    headers['Content-Length'] = String(length);
    headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
    if (head) return new Response(null, { status: 206, headers });

    const data = Buffer.alloc(length);
    const file = await open(filePath);
    try {
      let offset = 0;
      while (offset < length) {
        const { bytesRead } = await file.read(data, offset, length - offset, start + offset);
        if (!bytesRead) throw new Error('Datei ist kürzer als erwartet');
        offset += bytesRead;
      }
    } finally {
      await file.close();
    }
    return new Response(data, { status: 206, headers });
  } catch {
    return new Response('Not found', { status: 404 });
  }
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
    title: GAME_TITLE,
    icon: path.join(appDirectory, 'assets', 'rollrift-icon-512.png'),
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
    console.error(`${GAME_TITLE} konnte nicht geladen werden: ${error.message}`);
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
