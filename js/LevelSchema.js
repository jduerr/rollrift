import { CONFIG } from './Config.js';
import { t } from './i18n.js';

export const TARGET_TYPES = {
  open: ['door', 'polLock'], close: ['door', 'polLock'], toggle: ['door', 'polLock'],
  extend: ['bridge'], retract: ['bridge'], activate: ['magnet'], deactivate: ['magnet'],
  reverse: ['conveyor'],
};

const TYPES = new Set([
  'checkpoint', 'switch', 'plate', 'door', 'polLock', 'key', 'chip', 'energyOrb',
  'shop', 'spikes', 'acid', 'barrier', 'fan', 'conveyor', 'magnet', 'fragile',
  'bridge', 'movingPlatform', 'tube', 'teleporter', 'crate', 'ball', 'oneway',
  'bomb', 'destructible',
]);
const DIRECTIONS = ['up', 'down', 'left', 'right'];
const ENUMS = {
  switch: { mode: ['once', 'timed', 'auto'] },
  plate: { mode: ['hold', 'toggle'] },
  polLock: { require: ['pos', 'neg'] },
  magnet: { mode: ['pull', 'push', 'field'], polarity: ['pos', 'neg'] },
  fan: { dir: DIRECTIONS },
  conveyor: { dir: DIRECTIONS },
  oneway: { dir: DIRECTIONS },
};

export function levelErrors(level, playable = false) {
  if (!level || typeof level !== 'object' || Array.isArray(level)) return [t('editor.notAnObject')];
  const { width, height, tiles, objects = [] } = level;
  const errors = [];
  const size = (n) => Number.isInteger(n) && n > 0 && n <= 120;
  const inBounds = (x, y) => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < width && y < height;
  if (!size(width) || !size(height)) errors.push(t('editor.sizeRange'));
  if (!Array.isArray(tiles) || tiles.length !== height ||
      tiles.some((row) => typeof row !== 'string' || row.length !== width || /[\u0000-\u001f\u007f]/.test(row))) {
    errors.push(t('editor.tileMismatch'));
  }
  if (level.tileSize !== undefined && level.tileSize !== CONFIG.tileSize) errors.push(t('editor.tileSize'));
  if (!Array.isArray(objects)) errors.push(t('editor.objectsMissing'));
  if (errors.length) return errors;

  if (playable) {
    for (const [marker, field, key] of [['S', 'start', 'editor.needStart'], ['Z', 'goal', 'editor.needGoal']]) {
      const count = tiles.reduce((sum, row) => sum + row.split(marker).length - 1, 0);
      if (count !== 1 && (count !== 0 || !inBounds(level[field]?.x, level[field]?.y))) errors.push(t(key));
    }
  }

  const byId = new Map();
  for (const obj of objects) {
    if (!obj || typeof obj.id !== 'string' || !obj.id.trim() || !TYPES.has(obj.type)) {
      errors.push(t('editor.invalidObject'));
      continue;
    }
    const { id, x, y, w, h, path, timed, targets, items } = obj;
    if (byId.has(id)) errors.push(t('editor.duplicateId', { id }));
    byId.set(id, obj);
    if (!inBounds(x, y)) errors.push(t('editor.invalidPosition', { id }));
    if ([w, h].some((n) => n !== undefined && (!Number.isFinite(n) || n <= 0))) {
      errors.push(t('editor.invalidSize', { id }));
    } else if (obj.type !== 'movingPlatform' && (x + (w ?? 0) > width || y + (h ?? 0) > height)) {
      errors.push(t('editor.outOfBounds') + ` (${id})`);
    }
    if (path !== undefined && (!Array.isArray(path) || !path.length ||
        path.some((point) => !Array.isArray(point) || point.length !== 2 || !inBounds(...point)))) {
      errors.push(t('editor.invalidPath', { id }));
    }
    if (playable && obj.type === 'tube' && (!Array.isArray(path) || path.length < 2)) {
      errors.push(t('editor.tubePath', { id }));
    }
    for (const key of ['period', 'duration', 'speed', 'range', 'mass', 'radius', 'size', 'steps', 'fuse',
                       'strength', 'value', 'amount', 'open']) {
      const value = obj[key];
      const min = ['strength', 'value', 'amount', 'open'].includes(key) ? 0 : Number.MIN_VALUE;
      if (value !== undefined && (!Number.isFinite(value) || value < min)) {
        errors.push(t('editor.invalidValue', { id, label: key }));
      }
    }
    for (const [key, values] of Object.entries(ENUMS[obj.type] || {})) {
      const value = obj[key];
      const unitVector = key === 'dir' && Array.isArray(value) && value.length === 2 &&
        value.every(Number.isFinite) && Math.abs(Math.hypot(...value) - 1) < 1e-6;
      if (value !== undefined && !values.includes(value) && !unitVector) {
        errors.push(t('editor.invalidValue', { id, label: t(`editor.prop.${key === 'dir' ? 'direction' : key}`) }));
      }
    }
    if (targets !== undefined && targets !== '' && (!Array.isArray(targets) ||
        targets.some((target) => typeof target?.id !== 'string' || typeof target.action !== 'string'))) {
      errors.push(t('editor.invalidTargets', { id }));
    }
    if (items !== undefined && items !== '' && (!Array.isArray(items) ||
        items.some((item) => typeof item?.item !== 'string' || !Number.isFinite(item.price) || item.price < 0 ||
          (playable && !Object.hasOwn(CONFIG.items, item.item))))) errors.push(t('editor.invalidOffers', { id }));
    if (timed && (!Number.isFinite(timed.period) || timed.period <= 0 || !Number.isFinite(timed.open) || timed.open < 0)) {
      errors.push(t('editor.invalidDoorTimer', { id }));
    }
  }

  if (playable && !errors.length) {
    for (const obj of objects) {
      for (const { id, action } of obj.targets || []) {
        const target = byId.get(id);
        if (!target) errors.push(t('editor.targetMissing', { id: obj.id, target: id }));
        else if (!Object.hasOwn(TARGET_TYPES, action) || !TARGET_TYPES[action].includes(target.type)) {
          errors.push(t('editor.actionMismatch', { id: obj.id, action, target: id }));
        }
      }
    }
  }
  return errors;
}
