import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { LEVEL_FILES, campaignFiles, campaignId } from '../js/Config.js';
import { Game } from '../js/Game.js';
import { EN } from '../js/i18n.en.js';
import { DE } from '../js/i18n.de.js';
import { buildCampaign, CAMPAIGN_SIZE, THEME_ORDER, LEVEL_NAMES } from '../tools/campaign.mjs';

const campaign = buildCampaign();

function levelFromDisk(index) {
  return JSON.parse(readFileSync(new URL(`../${LEVEL_FILES[index]}`, import.meta.url), 'utf8'));
}

test('Die generierte Basiskampagne umfasst 18 Level in sechs Themen mit je drei Levels', () => {
  assert.equal(CAMPAIGN_SIZE, 18);
  assert.equal(campaign.length, 18);
  assert.ok(LEVEL_FILES.length >= campaign.length);
  assert.deepEqual(THEME_ORDER, ['werkstatt', 'frost', 'wind', 'magnet', 'garten', 'kern']);
  for (const theme of THEME_ORDER) {
    assert.equal(campaign.filter(({ level }) => level.theme === theme).length, 3, theme);
  }
  for (let index = 0; index < campaign.length; index++) {
    const { level } = campaign[index];
    assert.equal(level.theme, THEME_ORDER[Math.floor(index / 3)], `Themenreihenfolge Level ${index + 1}`);
    assert.equal(level.id, `level${index + 1}`);
    assert.equal(LEVEL_FILES[index], `levels/level${index + 1}.json`);
  }
});

test('Schwierigkeit, Gates und Kurslänge steigen fortlaufend', () => {
  const difficultyRank = { leicht: 0, mittel: 1, schwer: 2 };
  let lastLength = 0, lastArea = 0;
  for (let index = 0; index < campaign.length; index++) {
    const { level, route } = campaign[index];
    const area = level.tiles.join('').match(/[.iSZ]/g).length;
    const length = route.reduce((sum, p, i) => {
      const prev = route[i - 1];
      if (!prev || prev.portal) return sum;
      return sum + Math.hypot(p.x - prev.x, p.y - prev.y);
    }, 0);
    assert.ok(length > lastLength, `${level.id}: längerer Lösungsweg`);
    assert.ok(area > lastArea, `${level.id}: größere befahrbare Fläche`);
    lastLength = length;
    lastArea = area;
    assert.equal(level.campaign.order, index + 1);
    assert.equal(level.campaign.difficultyScore, level.campaign.gates * 10 + level.campaign.rooms);
    assert.equal(level.campaign.gates, index + 2, 'Jedes Level hat ein Gate mehr als das vorherige');
    if (index > 0) {
      const previous = campaign[index - 1].level;
      assert.ok(level.campaign.difficultyScore > previous.campaign.difficultyScore);
      assert.ok(level.campaign.gates > previous.campaign.gates);
      assert.ok(level.campaign.rooms > previous.campaign.rooms, level.id);
      assert.ok(difficultyRank[level.difficulty] >= difficultyRank[previous.difficulty]);
    }
  }
});

test('Schlüssel sind eindeutig, Portale gepaart und alle Objekte haben Boden', () => {
  for (const { level } of campaign) {
    const ofType = type => level.objects.filter(o => o.type === type);
    const colors = ofType('key').map(o => o.color);
    assert.equal(new Set(colors).size, colors.length, level.id);
    assert.deepEqual(colors.sort(), ofType('door').map(o => o.color).sort(), level.id);
    if (level.campaign.order >= 4) {
      for (const key of ofType('key')) {
        const door = ofType('door').find(o => o.color === key.color);
        const dx = Math.max(0, Math.abs(door.x + (door.w - 1) / 2 - key.x) - (door.w - 1) / 2);
        const dy = Math.max(0, Math.abs(door.y + (door.h - 1) / 2 - key.y) - (door.h - 1) / 2);
        assert.ok(Math.hypot(dx, dy) >= 14, `${level.id}: ${key.color} zu nah am Tor`);
      }
    }
    const portals = ofType('teleporter');
    for (const p of portals) assert.equal(portals.filter(q => q.net === p.net).length, 2, level.id);
    for (const o of level.objects) {
      const dynamic = ['fragile', 'bridge'].includes(o.type);
      for (let y = o.y; y < o.y + (o.h ?? 1); y++) {
        for (let x = o.x; x < o.x + (o.w ?? 1); x++) {
          const expected = dynamic ? ' ' : o.type === 'destructible' ? 'x' : '.i';
          assert.ok(expected.includes(level.tiles[y][x]), `${level.id}: ${o.id}`);
        }
      }
    }
  }
});

test('Weitere Level werden numerisch einsortiert, Test- und Editor-Dateien bleiben außen vor', () => {
  const paths = campaignFiles([
    'levels/level100.json', 'levels/testparcours.json', 'levels/level20.json',
    'levels/level2.json', 'levels/custom/level3.json', 'levels/level1.json',
    'levels/level003.json', 'levels/level19.json', 'levels/level0.json',
    'levels/level1.json.bak', 'levels/level10.json',
  ]);
  assert.deepEqual(paths.map(campaignId), ['level1', 'level2', 'level10', 'level19', 'level20', 'level100']);
});

test('Nach einer Erweiterung gibt die Bestzeit des bisherigen Finales das nächste Level frei', () => {
  const game = Object.create(Game.prototype);
  const formerEnd = LEVEL_FILES.length - 1;
  const data = { unlocked: formerEnd, bestTimes: {}, game: { levelIndex: 0 } };
  game.saveManager = { data };
  assert.equal(game.unlockedCount(), formerEnd);
  data.bestTimes[campaignId(LEVEL_FILES[formerEnd - 1])] = 85.3;
  assert.equal(game.unlockedCount(), LEVEL_FILES.length);
  assert.equal(game.savedLevelIndex(), 0);
  data.game.levelFile = LEVEL_FILES.at(-1);
  assert.equal(game.savedLevelIndex(), formerEnd);
  data.game.levelFile = 'levels/entfernt.json';
  assert.equal(game.hasSave(), false);
});

test('Alle nummerierten Dateien sind registriert, die Basislevel entsprechen dem Generator', () => {
  const files = readdirSync(new URL('../levels/', import.meta.url))
    .filter((file) => /^level[1-9]\d*\.json$/.test(file))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  assert.deepEqual(files, LEVEL_FILES.map((path) => path.split('/').at(-1)));
  for (let index = 0; index < campaign.length; index++) {
    assert.deepEqual(levelFromDisk(index), campaign[index].level, `Level ${index + 1} ist veraltet`);
  }
});

test('Jede Testroute beginnt am Start und endet am Ziel', () => {
  for (let index = 0; index < campaign.length; index++) {
    const { level, route } = campaign[index];
    const first = route[0];
    const last = route.at(-1);
    assert.equal(level.tiles[first.y][first.x], 'S', `Level ${index + 1}: Start`);
    assert.equal(level.tiles[last.y][last.x], 'Z', `Level ${index + 1}: Ziel`);
    const ids = new Set(level.objects.map((object) => object.id));
    for (const point of route) {
      for (const event of point.events || []) assert.ok(ids.has(event.id), `Level ${index + 1}: ${event.id}`);
    }
  }
});

test('Alle 18 Levelnamen sind in beiden Sprachversionen synchron', () => {
  for (let index = 0; index < campaign.length; index++) {
    const id = `level${index + 1}`;
    assert.equal(campaign[index].level.name, LEVEL_NAMES[index][0]);
    assert.equal(DE[`level.${id}.name`], LEVEL_NAMES[index][0], `${id} Deutsch`);
    assert.equal(EN[`level.${id}.name`], LEVEL_NAMES[index][1], `${id} Englisch`);
  }
});
