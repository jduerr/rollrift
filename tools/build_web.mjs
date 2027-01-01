// Statische GitHub-Pages-Ausgabe mit inhaltsbasierter Offline-Version.
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../js/Version.js';
import { writePreloadManifest } from './preload_manifest.mjs';
import { isRuntimeArtwork } from './runtime_artwork.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
if (!process.argv[2]) throw new Error('Aufruf: node tools/build_web.mjs <neuer Zielordner>');
const output = resolve(process.argv[2]);
const entries = ['assets', 'artwork', 'css', 'js', 'levels', 'LICENSE', 'manifest.webmanifest', 'index.html'];
const outputRelative = relative(root, output).split(sep)[0];
if (!outputRelative || entries.includes(outputRelative) || root.startsWith(output + sep)) {
  throw new Error('Der Ausgabeordner darf den Projektquellbestand nicht überlappen.');
}
await mkdir(output, { recursive: true });

const directories = entries.slice(0, 5);
const paths = (await Promise.all(directories.map(async (directory) =>
  (await listFiles(join(root, directory)))
    .filter((path) => directory !== 'artwork' || isRuntimeArtwork(path))
    .map((path) => directory + '/' + path)))).flat()
  .concat(entries.slice(5)).sort();
const generated = new Set([...paths, 'sw.js']);
const existing = await listFiles(output);
if (existing.length) {
  const workerHeader = (await readFile(join(output, 'sw.js'), 'utf8').catch(() => '')).split('\n', 1)[0];
  const payload = /^const RELEASE = (.+);$/.exec(workerHeader)?.[1];
  if (!payload) throw new Error("Vorhandener Ausgabeordner stammt nicht aus einem Build von JD's RockRift Roller.");
  const previous = JSON.parse(payload);
  if (!previous.cacheName?.startsWith('rollrift:preload:') || !Array.isArray(previous.files)) {
    throw new Error('Unbekanntes Build-Manifest im Ausgabeordner.');
  }
  const managed = new Set(previous.files.map(([path]) => path));
  const unknown = existing.find((path) => !managed.has(path) && !generated.has(path));
  if (unknown) throw new Error(`Fremde Datei im Ausgabeordner: ${unknown}. Bitte einen leeren Ausgabeordner verwenden.`);
  for (const path of existing) {
    if (!generated.has(path)) await unlink(join(output, path));
  }
}

for (const name of entries) {
  await cp(join(root, name), join(output, name), {
    recursive: true,
    filter: name === 'artwork' ? isRuntimeArtwork : undefined,
  });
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

async function listFiles(directory) {
  const files = await readdir(directory, { recursive: true, withFileTypes: true });
  if (files.some((entry) => entry.isSymbolicLink())) throw new Error(`Symbolische Links sind im Web-Build nicht erlaubt: ${directory}`);
  return files
    .filter((entry) => entry.isFile())
    .map((entry) => relative(directory, join(entry.parentPath, entry.name)).split(sep).join('/'));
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
const initialPaths = paths.filter((path) => path !== manifestPath);
const initialFiles = await hashFiles(initialPaths);
const cacheBuild = digest(JSON.stringify(initialFiles) + worker, 'hex');
const cacheName = `rollrift:preload:${VERSION}:${cacheBuild}`;
await writePreloadManifest(output, cacheName, initialPaths);

// Ein alter sw.js ist kein Quellbestand und darf weder in den Preload noch in
// die Integritätsliste des neuen Releases geraten.
const files = [...initialFiles, ...await hashFiles([manifestPath])]
  .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
const build = digest(JSON.stringify(files) + worker, 'hex');
const release = { version: VERSION, build, cacheName, files };
await writeFile(join(output, 'sw.js'), `const RELEASE = ${JSON.stringify(release)};\n\n${worker}`);
console.log(`JD's RockRift Roller ${VERSION} (${build.slice(0, 12)}): ${files.length} Dateien für Offline-Nutzung und Splash-Preload.`);
