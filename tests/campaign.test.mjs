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
  for (let index = 0; index < campaign.length; index++) {
    const { level } = campaign[index];
    assert.equal(level.campaign.order, index + 1);
    assert.equal(level.campaign.difficultyScore, level.campaign.gates * 10 + level.campaign.rows);
    assert.equal(level.campaign.gates, index + 2, 'Jedes Level hat ein Gate mehr als das vorherige');
    if (index > 0) {
      const previous = campaign[index - 1].level;
      assert.ok(level.campaign.difficultyScore > previous.campaign.difficultyScore);
      assert.ok(level.campaign.gates > previous.campaign.gates);
      assert.ok(level.campaign.rows >= previous.campaign.rows);
      assert.ok(difficultyRank[level.difficulty] >= difficultyRank[previous.difficulty]);
    }
    if (index % 3 === 0 && index > 0) {
      assert.equal(level.campaign.rows, campaign[index - 1].level.campaign.rows + 1);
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
