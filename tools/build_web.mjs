// Statische GitHub-Pages-Ausgabe mit inhaltsbasierter Offline-Version.
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
if (!process.argv[2]) throw new Error('Aufruf: node tools/build_web.mjs <neuer Zielordner>');
const output = resolve(process.argv[2]);
await mkdir(output);

for (const name of ['assets', 'css', 'js', 'levels', 'LICENSE', 'manifest.webmanifest']) {
  await cp(join(root, name), join(output, name), { recursive: true });
}
const html = await readFile(join(root, 'index.html'), 'utf8');
await writeFile(join(output, 'index.html'), html.replace('data-pwa="off"', 'data-pwa="on"'));

function digest(content, encoding) {
  return createHash('sha256').update(content).digest(encoding);
}

const paths = (await readdir(output, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => relative(output, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();
const files = await Promise.all(paths.map(async (path) => {
  const content = await readFile(join(output, path));
  return [path, `sha256-${digest(content, 'base64')}`];
}));
const worker = await readFile(new URL('./service_worker.js', import.meta.url), 'utf8');
const version = digest(JSON.stringify(files) + worker, 'hex');
await writeFile(join(output, 'sw.js'), `const RELEASE = ${JSON.stringify({ version, files })};\n\n${worker}`);
console.log(`Rollrift ${version.slice(0, 12)}: ${files.length} Dateien für Offline-Nutzung.`);
