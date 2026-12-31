let installPrompt;
let installed = false;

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

  if (document.documentElement.dataset.pwa !== 'on' || !('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine) registration.update().catch(() => {});
    });
  } catch (error) {
    console.warn('Rollrift konnte nicht für Offline-Nutzung eingerichtet werden:', error);
  }
}
