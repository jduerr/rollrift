'use strict';

const { cp, mkdir, readdir, rm, stat } = require('node:fs/promises');
const path = require('node:path');

const storeRoot = path.resolve(__dirname, '..');
const projectRoot = path.resolve(storeRoot, '..');
const appDirectory = path.join(storeRoot, 'app');

// Nur die Runtime des Spiels. Dadurch bleiben Repository-, Test- und Build-Dateien
// ebenso ausgeschlossen wie store-builds selbst, .git und node_modules.
const GAME_ENTRIES = [
  'index.html',
  'manifest.webmanifest',
  'LICENSE',
  'css',
  'js',
  'levels',
  'assets',
  'artwork',
];

async function listFiles(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relativePath = path.join(prefix, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listFiles(path.join(directory, entry.name), relativePath));
    } else if (entry.isFile()) {
      files.push(relativePath);
    }
  }
  return files;
}

async function syncGame() {
  const { isRuntimeArtwork } = await import('../../tools/runtime_artwork.mjs');
  await rm(appDirectory, { recursive: true, force: true });
  await mkdir(appDirectory, { recursive: true });

  for (const entry of GAME_ENTRIES) {
    const source = path.join(projectRoot, entry);
    await stat(source);
    await cp(source, path.join(appDirectory, entry), {
      recursive: true,
      dereference: true,
      filter: entry === 'artwork' ? isRuntimeArtwork : undefined,
    });
  }

  const files = await listFiles(appDirectory);
  if (!files.includes('index.html')) throw new Error('index.html wurde nicht kopiert.');
  const { writePreloadManifest } = await import('../../tools/preload_manifest.mjs');
  const { VERSION } = await import('../../js/Version.js');
  await writePreloadManifest(appDirectory, `rollrift:preload:desktop:${VERSION}`,
    files.map(file => file.split(path.sep).join('/')));
  console.log(`JD's RockRift Roller synchronisiert: ${files.length} Dateien nach ${appDirectory}`);
  console.log(`Quelle: ${projectRoot}`);
}

syncGame().catch((error) => {
  console.error(`Sync fehlgeschlagen: ${error.message}`);
  process.exitCode = 1;
});
