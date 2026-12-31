import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { LEVEL_FILES } from '../js/Config.js';
import { EN } from '../js/i18n.en.js';
import { DE } from '../js/i18n.de.js';
import { buildCampaign, CAMPAIGN_SIZE, THEME_ORDER, LEVEL_NAMES } from '../tools/campaign.mjs';

const campaign = buildCampaign();

function levelFromDisk(index) {
  return JSON.parse(readFileSync(new URL(`../${LEVEL_FILES[index]}`, import.meta.url), 'utf8'));
}

test('Die Kampagne umfasst genau 18 Level in sechs Themen mit je drei Levels', () => {
  assert.equal(CAMPAIGN_SIZE, 18);
  assert.equal(campaign.length, 18);
  assert.equal(LEVEL_FILES.length, 18);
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
    const portals = ofType('teleporter');
    for (const p of portals) assert.equal(portals.filter(q => q.net === p.net).length, 2, level.id);
    for (const o of level.objects) {
      const dynamic = ['fragile', 'bridge'].includes(o.type);
      for (let y = o.y; y < o.y + (o.h ?? 1); y++) {
        for (let x = o.x; x < o.x + (o.w ?? 1); x++) {
          assert.ok((dynamic ? ' ' : '.i').includes(level.tiles[y][x]), `${level.id}: ${o.id}`);
        }
      }
    }
  }
});

test('Die ausgelieferten JSON-Dateien entsprechen exakt der Generatordefinition', () => {
  const files = readdirSync(new URL('../levels/', import.meta.url))
    .filter((file) => /^level\d+\.json$/.test(file))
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
