import { t } from './i18n.js';
import { PRELOAD_CACHE } from './PreloadManifest.js';

let installPrompt;
let installed = false;
let updatePrompt;
let pwaRegistration;
let updateRequested = false;
let reloadPending = false;
let offline = 'offlinePreparing';

export function offlineStatus() { return t(`pwa.${offline}`); }

function setOfflineStatus(status) {
  offline = status;
  window.dispatchEvent(new Event('rollrift-offline-status'));
}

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
  text.textContent = version ? t('pwa.updateReady', { version }) : t('pwa.updateReadyUnknown');
  const reload = document.createElement('button');
  reload.type = 'button';
  reload.className = 'menuBtn pwaUpdateButton';
  reload.textContent = t('pwa.reload');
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
  if (isInstalled()) return t('pwa.alreadyInstalled');

  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null;
    try {
      const { outcome } = await prompt.prompt();
      if (outcome === 'accepted') {
        installed = true;
        return t('pwa.installed');
      }
      return t('pwa.cancelled');
    } catch (error) {
      console.warn('Installationsdialog konnte nicht geöffnet werden:', error);
    }
  }

  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (appleMobile) {
    return t('pwa.appleInstructions');
  }
  return t('pwa.desktopInstructions');
}

export async function registerPwa() {
  // Den Installationsdialog schon vor dem Titelbildschirm entgegennehmen.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    installPrompt = null;
  });

  if (document.documentElement.dataset.pwa !== 'on') return;
  if (!('serviceWorker' in navigator)) {
    setOfflineStatus('offlineUnavailable');
    return;
  }
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'ROLLRIFT_UPDATED') handleUpdate(event.data.version);
    if (event.data?.type === 'ROLLRIFT_CACHE_STATUS') event.ports[0]?.postMessage(PRELOAD_CACHE);
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) handleUpdate('');
  });

  try {
    pwaRegistration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    const handleWaiting = () => {
      if (pwaRegistration.waiting && navigator.serviceWorker.controller) handleUpdate('');
    };
    pwaRegistration.addEventListener('updatefound', () => {
      const worker = pwaRegistration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed') handleWaiting();
        if (worker.state === 'redundant' && !pwaRegistration.active) setOfflineStatus('offlineUnavailable');
      });
    });
    handleWaiting();
    const checkForUpdate = () => {
      pwaRegistration.active?.postMessage({ type: 'ROLLRIFT_CLEAN_CACHES' });
      if (navigator.onLine) pwaRegistration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkForUpdate();
    });
    window.addEventListener('online', checkForUpdate);
    window.setInterval(checkForUpdate, 60 * 60 * 1000);

    await navigator.serviceWorker.ready;
    setOfflineStatus('offlineReady');
    checkForUpdate();
  } catch (error) {
    setOfflineStatus('offlineUnavailable');
    console.warn("JD's RockRift Roller konnte nicht für Offline-Nutzung eingerichtet werden:", error);
  }
}
