import { basename } from 'node:path';

// Druck- und Store-Vorlagen gehören nicht in die Offline-Pakete.
export function isRuntimeArtwork(path) {
  const name = basename(path);
  return name !== 'app-icon.png' && !name.startsWith('snap-store-');
}
