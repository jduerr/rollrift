// Die Ergebnisgrafik enthält auch Bestzeiten, die im Dialog erst beim Scrollen sichtbar werden.
import { t } from './i18n.js';

export const HIGHSCORE_FILENAME = 'rockrift-highscore.png';
const GAME_URL = 'https://jduerr.github.io/rollrift/';

export async function makeHighscoreImage(records) {
  const width = 1200;
  const margin = 52;
  const gap = 16;
  const columns = records.length === 1 ? 1 : 2;
  const cardWidth = (width - 2 * margin - (columns - 1) * gap) / columns;
  const cardHeight = 96;
  const listTop = 320;
  const listBottom = listTop + Math.ceil(records.length / columns) * (cardHeight + gap) - gap;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = listBottom + 110;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const background = ctx.createLinearGradient(0, 0, width, canvas.height);
  background.addColorStop(0, '#14243d');
  background.addColorStop(.55, '#101327');
  background.addColorStop(1, '#201936');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, canvas.height);

  const cover = new Image();
  cover.src = new URL('../assets/rollrift-cover.svg', import.meta.url);
  await cover.decode().catch(() => {});
  if (cover.naturalWidth) {
    ctx.drawImage(cover, 372, 0, 828, 405);
    const fade = ctx.createLinearGradient(372, 0, 840, 0);
    fade.addColorStop(0, '#14213a');
    fade.addColorStop(1, '#14213a00');
    ctx.fillStyle = fade;
    ctx.fillRect(372, 0, 828, 405);
    const bottomFade = ctx.createLinearGradient(0, 240, 0, 405);
    bottomFade.addColorStop(0, '#13192f00');
    bottomFade.addColorStop(1, '#13192f');
    ctx.fillStyle = bottomFade;
    ctx.fillRect(372, 240, 828, 165);
  }

  function text(value, x, y, font, color, maxWidth) {
    ctx.font = font;
    ctx.fillStyle = color;
    if (maxWidth) ctx.fillText(value, x, y, maxWidth);
    else ctx.fillText(value, x, y);
  }
  const ice = '#a1edff';
  const ink = '#edf6ff';
  const muted = '#adc1db';
  text("JD's RockRift Roller", margin, 78, '700 32px system-ui', ice);
  text(t('stats.heading'), margin, 176, '800 88px system-ui', ink);
  text(t('stats.records'), margin, 263, '600 30px system-ui', muted);

  records.forEach(({ number, name, time }, index) => {
    const x = margin + (index % columns) * (cardWidth + gap);
    const y = listTop + Math.floor(index / columns) * (cardHeight + gap);
    ctx.beginPath();
    ctx.roundRect(x, y, cardWidth, cardHeight, 15);
    ctx.fillStyle = '#172741';
    ctx.fill();
    ctx.strokeStyle = '#3a5275';
    ctx.stroke();
    const nameX = x + (number ? 78 : 24);
    if (number) text(number, x + 23, y + 56, '700 24px monospace', ice, 44);
    text(name, nameX, y + 39, '650 28px system-ui', ink, x + cardWidth - 24 - nameX);
    text(time, nameX, y + 74, '700 25px monospace', ice, x + cardWidth - 24 - nameX);
  });

  ctx.fillStyle = '#4d6488';
  ctx.fillRect(margin, listBottom + 33, width - 2 * margin, 2);
  text(GAME_URL, margin, listBottom + 77, '600 28px system-ui', ink);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(new File([blob], HIGHSCORE_FILENAME, { type: 'image/png' }));
      else reject(new Error('PNG encoding failed'));
    }, 'image/png');
  });
}
