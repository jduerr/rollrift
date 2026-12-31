// Generator für die 18 Level der ausgelieferten Kampagne.
// Die lesbare Kurs- und Gate-Definition liegt in tools/campaign.mjs;
// diese Datei schreibt ausschließlich die maßgeblichen JSON-Leveldateien.
//
// Aufruf: node tools/gen_levels.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCampaign } from './campaign.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const levelsDir = join(dir, '..', 'levels');
mkdirSync(levelsDir, { recursive: true });

const campaign = buildCampaign();
for (const { level } of campaign) {
  writeFileSync(join(levelsDir, level.id + '.json'), JSON.stringify(level, null, 2) + '\n');
  console.log(
    `erzeugt: levels/${level.id}.json (${level.width}x${level.height}, ` +
    `${level.objects.length} Objekte, Theme ${level.campaign.theme}, ` +
    `${level.campaign.gates} Gates)`,
  );
}
