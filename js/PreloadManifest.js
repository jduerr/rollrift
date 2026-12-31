// Nur für den Quellbaum. Web- und Desktop-Builds ersetzen dieses Modul durch
// eine fertige Liste und benötigen weder Verzeichniszugriff noch Netzwerk.
async function localLevels() {
  const directory = new URL('../levels/', import.meta.url);
  if (typeof window === 'undefined') {
    const { readdir } = await import('node:fs/promises');
    return (await readdir(directory, { withFileTypes: true }))
      .filter(entry => entry.isFile()).map(entry => entry.name);
  }
  // start.sh und python -m http.server liefern einen Verzeichnisindex.
  const response = await fetch(directory, { cache: 'no-store' });
  if (response.ok) {
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    const names = [...page.querySelectorAll('a[href]')]
      .map(link => new URL(link.getAttribute('href'), directory).href)
      .filter(url => url.startsWith(directory.href))
      .map(url => url.slice(directory.href.length));
    if (names.includes('level1.json')) return names;
  }
  // Einfacher statischer Server ohne Verzeichnisindex: fortlaufende Dateien.
  const names = [];
  for (let n = 1; ; n++) {
    const name = `level${n}.json`;
    const res = await fetch(new URL(name, directory), { method: 'HEAD', cache: 'no-store' });
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) break;
    names.push(name);
  }
  return names;
}

export const PRELOAD_CACHE = 'rollrift:preload:development';
export const PRELOAD_FILES = [
  'LICENSE',
  'artwork/RollRift-Splash-Logo.png',
  'artwork/RollRift-Splash-Logo.svg',
  'artwork/tracks/menu.mp3',
  'artwork/tracks/track1.mp3',
  'artwork/tracks/track2.mp3',
  'artwork/tracks/track3.mp3',
  'artwork/tracks/track4.mp3',
  'artwork/tracks/track5.mp3',
  'artwork/tracks/track6.mp3',
  'artwork/whileCoffee-logo.png',
  'artwork/whileCoffee-logo.svg',
  'assets/rollrift-cover.svg',
  'assets/rollrift-icon-192.png',
  'assets/rollrift-icon-512.png',
  'assets/rollrift-mark.svg',
  'css/style.css',
  'index.html',
  'js/AudioManager.js',
  'js/Camera.js',
  'js/ChipEngine.js',
  'js/Collision.js',
  'js/Config.js',
  'js/Editor.js',
  'js/Effects.js',
  'js/Game.js',
  'js/GameState.js',
  'js/i18n.js',
  'js/i18n.de.js',
  'js/i18n.en.js',
  'js/Input.js',
  'js/LevelManager.js',
  'js/LevelSchema.js',
  'js/MusicTracks.js',
  'js/Objects.js',
  'js/Pwa.js',
  'js/Physics.js',
  'js/Player.js',
  'js/PreloadManifest.js',
  'js/Preloader.js',
  'js/Renderer.js',
  'js/SaveManager.js',
  'js/Songs.js',
  'js/TiltControl.js',
  'js/UI.js',
  'js/Version.js',
  'js/main.js',
  ...(await localLevels()).filter(name => /^level[1-9]\d*\.json$/.test(name))
    .map(name => `levels/${name}`),
  'levels/testparcours.json',
  'manifest.webmanifest',
];
