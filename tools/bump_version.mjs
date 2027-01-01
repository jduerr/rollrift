// Erhöht die zentrale Spielversion und alle zugehörigen Paketversionen.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const versionFile = new URL('../js/Version.js', import.meta.url);
const packageFile = new URL('../store-builds/package.json', import.meta.url);
const lockFile = new URL('../store-builds/package-lock.json', import.meta.url);
const metainfoFile = new URL('../store-builds/flatpak/de.whilecoffee.rollrift.metainfo.xml', import.meta.url);
const versionPattern = /export const VERSION = '(\d+)\.(\d+)\.(\d+)';/;
const releasePattern = /<release version="(\d+)\.(\d+)\.(\d+)" date="[^"]*"/;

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

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

async function writeJson(file, data) {
  await writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
}

export async function bumpVersion(part = 'patch') {
  const source = await readFile(versionFile, 'utf8');
  const match = versionPattern.exec(source);
  if (!match) throw new Error('VERSION in js/Version.js nicht gefunden.');
  const previous = match.slice(1).join('.');
  const next = nextVersion(previous, part);

  const packageData = await readJson(packageFile);
  const lockData = await readJson(lockFile);
  if (packageData.version !== previous) {
    throw new Error(`store-builds/package.json hat Version ${packageData.version}, erwartet ${previous}.`);
  }
  if (lockData.version !== previous || lockData.packages?.['']?.version !== previous) {
    throw new Error('Die Version in store-builds/package-lock.json passt nicht zur Spielversion.');
  }

  const metainfo = await readFile(metainfoFile, 'utf8');
  const releaseMatch = releasePattern.exec(metainfo);
  if (!releaseMatch || releaseMatch.slice(1).join('.') !== previous) {
    throw new Error('Die Release-Version in der Flatpak-Metainfo passt nicht zur Spielversion.');
  }
  const date = new Date().toISOString().slice(0, 10);

  await writeFile(versionFile, source.replace(versionPattern, `export const VERSION = '${next}';`));
  packageData.version = next;
  await writeJson(packageFile, packageData);
  lockData.version = next;
  lockData.packages[''].version = next;
  await writeJson(lockFile, lockData);
  await writeFile(
    metainfoFile,
    metainfo.replace(releasePattern, `<release version="${next}" date="${date}"`),
  );

  return { previous, next, part };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const part = process.argv[2] || 'patch';
  try {
    const { previous, next } = await bumpVersion(part);
    console.log(`JD's RockRift Roller: ${previous} → ${next} (${part})`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
