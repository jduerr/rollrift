import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function writePreloadManifest(output, cacheName, files) {
  const paths = [...new Set([...files, 'js/PreloadManifest.js'])].sort();
  await writeFile(join(output, 'js/PreloadManifest.js'),
    `// Automatisch beim Build erzeugt. Nicht manuell bearbeiten.\n` +
    `export const PRELOAD_CACHE = ${JSON.stringify(cacheName)};\n` +
    `export const PRELOAD_FILES = ${JSON.stringify(paths, null, 2)};\n`);
}
