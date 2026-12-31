// Statische GitHub-Pages-Ausgabe mit inhaltsbasierter Offline-Version.
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../js/Version.js';
import { writePreloadManifest } from './preload_manifest.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
if (!process.argv[2]) throw new Error('Aufruf: node tools/build_web.mjs <neuer Zielordner>');
const output = resolve(process.argv[2]);
await mkdir(output, { recursive: true });

for (const name of ['assets', 'artwork', 'css', 'js', 'levels', 'LICENSE', 'manifest.webmanifest']) {
  await cp(join(root, name), join(output, name), { recursive: true });
}
const html = await readFile(join(root, 'index.html'), 'utf8');
const pwaHtml = html.replace('data-pwa="off"', `data-pwa="on" data-version="${VERSION}"`);
if (pwaHtml === html) throw new Error('PWA-Markierung in index.html nicht gefunden.');
await writeFile(join(output, 'index.html'), pwaHtml);
const manifest = JSON.parse(await readFile(join(root, 'manifest.webmanifest'), 'utf8'));
manifest.version = VERSION;
await writeFile(join(output, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');

function digest(content, encoding) {
  return createHash('sha256').update(content).digest(encoding);
}

// Ein wiederverwendeter Ausgabeordner kann noch entfernte Level enthalten.
const currentLevels = new Set((await readdir(join(root, 'levels'))).map(name => `levels/${name}`));
async function listFiles() {
  return (await readdir(output, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => relative(output, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .filter(path => !/^levels\/[^/]+\.json$/.test(path) || currentLevels.has(path))
    .sort();
}

async function hashFiles(paths) {
  return Promise.all(paths.map(async (path) => {
    const content = await readFile(join(output, path));
    return [path, `sha256-${digest(content, 'base64')}`];
  }));
}

const worker = await readFile(new URL('./service_worker.js', import.meta.url), 'utf8');
const manifestPath = 'js/PreloadManifest.js';
// Der Cache-Name darf nicht vom generierten Manifest selbst abhängen. Deshalb
// wird er aus allen übrigen Dateien und dem Service Worker berechnet.
const initialPaths = (await listFiles())
  .filter((path) => path !== manifestPath && path !== 'sw.js');
const initialFiles = await hashFiles(initialPaths);
const cacheBuild = digest(JSON.stringify(initialFiles) + worker, 'hex');
const cacheName = `rollrift:preload:${VERSION}:${cacheBuild}`;
await writePreloadManifest(output, cacheName, initialPaths);

// Ein alter sw.js ist kein Quellbestand und darf weder in den Preload noch in
// die Integritätsliste des neuen Releases geraten.
const paths = (await listFiles()).filter((path) => path !== 'sw.js');
const files = await hashFiles(paths);
const build = digest(JSON.stringify(files) + worker, 'hex');
const release = { version: VERSION, build, cacheName, files };
await writeFile(join(output, 'sw.js'), `const RELEASE = ${JSON.stringify(release)};\n\n${worker}`);
console.log(`Rollrift ${VERSION} (${build.slice(0, 12)}): ${files.length} Dateien für Offline-Nutzung und Splash-Preload.`);
