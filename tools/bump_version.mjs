// Erhöht die zentrale Spielversion ohne externe Abhängigkeiten.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const versionFile = fileURLToPath(new URL('../js/Version.js', import.meta.url));
const versionPattern = /export const VERSION = '(\d+)\.(\d+)\.(\d+)';/;

export function nextVersion(version, part = 'patch') {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Ungültige Version: ${version}`);
  const parts = match.slice(1).map(Number);
  if (part === 'major') {
    parts[0] += 1;
    parts[1] = 0;
    parts[2] = 0;
  } else if (part === 'minor') {
    parts[1] += 1;
    parts[2] = 0;
  } else if (part === 'patch') {
    parts[2] += 1;
  } else {
    throw new Error('Erlaubt sind major, minor oder patch.');
  }
  return parts.join('.');
}

export async function bumpVersion(part = 'patch') {
  const source = await readFile(versionFile, 'utf8');
  const match = versionPattern.exec(source);
  if (!match) throw new Error('VERSION in js/Version.js nicht gefunden.');
  const previous = match[0].match(/\d+\.\d+\.\d+/)[0];
  const next = nextVersion(previous, part);
  await writeFile(versionFile, source.replace(versionPattern, `export const VERSION = '${next}';`));
  return { previous, next, part };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const part = process.argv[2] || 'patch';
  try {
    const { previous, next } = await bumpVersion(part);
    console.log(`Rollrift-Version: ${previous} → ${next} (${part})`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
