let installPrompt;
let installed = false;
let updatePrompt;
let pwaRegistration;
let updateRequested = false;
let reloadPending = false;

function canReloadForUpdate() {
  return document.documentElement.dataset.loading !== 'true' &&
    (!window.__game || window.__game.appState === 'menu');
}

function reloadForUpdate() {
  if (reloadPending) return;
  reloadPending = true;
  window.location.reload();
}

function activateUpdate() {
  if (updateRequested || reloadPending) return;
  updateRequested = true;
  const waiting = pwaRegistration?.waiting;
  if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
  else reloadForUpdate();
}

function showUpdatePrompt(version) {
  if (updatePrompt || reloadPending) return;
  const root = document.createElement('div');
  root.className = 'pwaUpdate';
  root.setAttribute('role', 'status');
  const text = document.createElement('span');
  text.textContent = version ? `Rollrift ${version} ist bereit.` : 'Ein Rollrift-Update ist bereit.';
  const reload = document.createElement('button');
  reload.type = 'button';
  reload.className = 'menuBtn pwaUpdateButton';
  reload.textContent = 'Jetzt neu laden';
  reload.addEventListener('click', activateUpdate);
  root.append(text, reload);
  document.body.append(root);
  updatePrompt = root;
}

function handleUpdate(version) {
  if (reloadPending) return;
  // Nach einer Bestätigung bzw. automatische Aktivierung im Menü ist das
  // Neuladen der nächste Schritt, unabhängig vom aktuellen Spielzustand.
  if (updateRequested) {
    reloadForUpdate();
    return;
  }
  if (canReloadForUpdate()) activateUpdate();
  else showUpdatePrompt(version);
}

export function isInstalled() {
  return installed || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
}

export async function installApp() {
  if (isInstalled()) return 'Rollrift ist bereits als App installiert.';

  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null;
    try {
      const { outcome } = await prompt.prompt();
      if (outcome === 'accepted') {
        installed = true;
        return 'Rollrift wurde installiert.';
      }
      return 'Installation abgebrochen. Du kannst Rollrift auch über das Browsermenü installieren.';
    } catch (error) {
      console.warn('Installationsdialog konnte nicht geöffnet werden:', error);
    }
  }

  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (appleMobile) {
    return 'In Safari: „Teilen“ → „Zum Home-Bildschirm“ → „Als Web-App öffnen“, falls angeboten → „Hinzufügen“.';
  }
  return 'Wähle im Browsermenü „App installieren“ oder „Zum Startbildschirm hinzufügen“. Auf dem Mac geht auch Safari → „Ablage“ → „Zum Dock hinzufügen“.';
}

export async function registerPwa(afterPreload = null) {
  // Den Installationsdialog schon vor dem Titelbildschirm entgegennehmen.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    installPrompt = null;
  });

  if (document.documentElement.dataset.pwa !== 'on' || !('serviceWorker' in navigator)) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'ROLLRIFT_UPDATED') handleUpdate(event.data.version);
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) handleUpdate('');
  });

  // Der Preloader füllt zuerst denselben Cache. Der Service Worker kann dann
  // vorhandene Einträge übernehmen, statt jede Datei doppelt zu laden.
  if (afterPreload) await afterPreload;
  try {
    pwaRegistration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    const handleWaiting = () => {
      if (pwaRegistration.waiting && navigator.serviceWorker.controller) handleUpdate('');
    };
    pwaRegistration.addEventListener('updatefound', () => {
      const worker = pwaRegistration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed') handleWaiting();
      });
    });
    handleWaiting();
    const checkForUpdate = () => {
      if (navigator.onLine) pwaRegistration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkForUpdate();
    });
    window.addEventListener('online', checkForUpdate);
    window.setInterval(checkForUpdate, 60 * 60 * 1000);

    let readyTimeout;
    try {
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => {
          readyTimeout = setTimeout(() => reject(new Error('Service-Worker-Timeout')), 15000);
        }),
      ]);
    } finally {
      clearTimeout(readyTimeout);
    }
    checkForUpdate();
  } catch (error) {
    // Der sichtbare Preload-Cache bleibt auch dann nutzbar. Ein aktivieren-
    // problem der PWA soll das Spiel nicht unnötig blockieren.
    console.warn('Rollrift konnte nicht für Offline-Nutzung eingerichtet werden:', error);
  }
}
