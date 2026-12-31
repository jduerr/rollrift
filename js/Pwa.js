let installPrompt;
let installed = false;
let updatePrompt;
let updateHandled = false;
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

function showUpdatePrompt(version) {
  if (updatePrompt) return;
  const root = document.createElement('div');
  root.className = 'pwaUpdate';
  root.setAttribute('role', 'status');
  const text = document.createElement('span');
  text.textContent = version ? `Rollrift ${version} ist bereit.` : 'Ein Rollrift-Update ist bereit.';
  const reload = document.createElement('button');
  reload.type = 'button';
  reload.className = 'menuBtn pwaUpdateButton';
  reload.textContent = 'Jetzt neu laden';
  reload.addEventListener('click', reloadForUpdate);
  root.append(text, reload);
  document.body.append(root);
  updatePrompt = root;
}

function handleUpdate(version) {
  if (updateHandled) return;
  updateHandled = true;
  if (canReloadForUpdate()) reloadForUpdate();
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
    const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    const checkForUpdate = () => {
      if (navigator.onLine) registration.update().catch(() => {});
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
