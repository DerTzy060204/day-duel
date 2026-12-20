import type { LetterState } from '../games/types';
import { formatClock, prettyDate } from './dates';
import { colorFor, initialsOf } from './demoData';

export interface ShareCardOptions {
  puzzleNumber: number;
  dateKey: string;
  displayName: string;
  avatarUrl: string | null;
  solved: boolean;
  attempts: number;
  timeMs: number;
  usedHint: boolean;
  streak: number;
  feedback: LetterState[][];
  highContrast: boolean;
  /** Short display URL shown in the footer. */
  url: string;
  maxAttempts?: number;
}

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const FONT = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function tileColors(highContrast: boolean): Record<LetterState, string> {
  return highContrast
    ? { correct: '#f97316', present: '#3b82f6', absent: '#475569' }
    : { correct: '#22c55e', present: '#eab308', absent: '#475569' };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawFlame(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.55);
  ctx.bezierCurveTo(s * 0.15, -s * 0.3, s * 0.5, -s * 0.15, s * 0.42, s * 0.18);
  ctx.bezierCurveTo(s * 0.38, s * 0.45, s * 0.18, s * 0.58, 0, s * 0.58);
  ctx.bezierCurveTo(-s * 0.2, s * 0.58, -s * 0.42, s * 0.42, -s * 0.4, s * 0.15);
  ctx.bezierCurveTo(-s * 0.38, -s * 0.05, -s * 0.2, -s * 0.1, -s * 0.12, -s * 0.28);
  ctx.bezierCurveTo(-s * 0.05, -s * 0.2, 0, -s * 0.4, 0, -s * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.3, s * 0.16, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function loadImage(url: string, timeoutMs = 3500): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    // anonymous CORS keeps the canvas exportable when the host allows it; otherwise we fall back to initials
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), timeoutMs);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function pill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  label: string,
  opts: { bg: string; fg: string; icon?: 'flame' | 'bulb' | 'none'; iconColor?: string },
): number {
  ctx.font = `700 30px ${FONT}`;
  const textW = ctx.measureText(label).width;
  const iconW = opts.icon && opts.icon !== 'none' ? 44 : 0;
  const w = textW + iconW + 56;
  const h = 58;
  const x = cx - w / 2;
  ctx.fillStyle = opts.bg;
  roundRect(ctx, x, cy - h / 2, w, h, h / 2);
  ctx.fill();
  let tx = x + 28;
  if (opts.icon === 'flame') {
    drawFlame(ctx, x + 28 + 16, cy, 30, opts.iconColor ?? '#fb923c');
    tx += iconW;
  } else if (opts.icon === 'bulb') {
    ctx.fillStyle = opts.iconColor ?? '#fde047';
    ctx.beginPath();
    ctx.arc(x + 28 + 14, cy - 3, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 28 + 8, cy + 8, 12, 6);
    tx += iconW;
  }
  ctx.fillStyle = opts.fg;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, tx, cy + 1);
  return w;
}

/** Crisp 1080×1350 share card rendered with the 2D canvas API. */
export async function renderShareCard(o: ShareCardOptions): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported in this browser');

  const max = o.maxAttempts ?? 6;
  const colors = tileColors(o.highContrast);
  const W = CARD_WIDTH;

  // background
  const bg = ctx.createLinearGradient(0, 0, W, CARD_HEIGHT);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(1, '#1e293b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, CARD_HEIGHT);
  const glow = ctx.createRadialGradient(W / 2, 330, 40, W / 2, 330, 700);
  glow.addColorStop(0, o.solved ? 'rgba(34,197,94,0.22)' : 'rgba(239,68,68,0.18)');
  glow.addColorStop(1, 'rgba(15,23,42,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, CARD_HEIGHT);

  // title + subtitle
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 70px ${FONT}`;
  ctx.fillText('DayDuel', W / 2, 108);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 30px ${FONT}`;
  ctx.fillText(`Puzzle #${o.puzzleNumber} · ${prettyDate(o.dateKey)}`, W / 2, 158);

  // avatar (image if available, else coloured initials)
  const avatarCy = 290;
  const avatarR = 62;
  const img = o.avatarUrl ? await loadImage(o.avatarUrl) : null;
  ctx.save();
  ctx.beginPath();
  ctx.arc(W / 2, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    ctx.drawImage(img, W / 2 - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
  } else {
    ctx.fillStyle = colorFor(o.displayName);
    ctx.fillRect(W / 2 - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 54px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(initialsOf(o.displayName), W / 2, avatarCy + 3);
  }
  ctx.restore();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(248,250,252,0.9)';
  ctx.beginPath();
  ctx.arc(W / 2, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `600 34px ${FONT}`;
  const name = o.displayName.length > 28 ? `${o.displayName.slice(0, 27)}…` : o.displayName;
  ctx.fillText(name, W / 2, 397);

  // score
  ctx.fillStyle = o.solved ? '#f8fafc' : '#fca5a5';
  ctx.font = `800 150px ${FONT}`;
  ctx.fillText(o.solved ? `${o.attempts}/${max}` : `X/${max}`, W / 2, 545);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(
    o.solved ? `Solved in ${formatClock(o.timeMs)}` : `Missed it · ${formatClock(o.timeMs)}`,
    W / 2,
    596,
  );

  // badges
  const badges: { label: string; bg: string; fg: string; icon?: 'flame' | 'bulb' | 'none'; iconColor?: string }[] = [];
  if (o.streak > 0) {
    badges.push({ label: `${o.streak} day streak`, bg: 'rgba(251,146,60,0.18)', fg: '#fdba74', icon: 'flame' });
  }
  badges.push(
    o.usedHint
      ? { label: 'Used Hint', bg: 'rgba(250,204,21,0.16)', fg: '#fde047', icon: 'bulb' }
      : { label: 'No Hint', bg: 'rgba(148,163,184,0.18)', fg: '#cbd5e1', icon: 'none' },
  );
  ctx.font = `700 30px ${FONT}`;
  const widths = badges.map((b) => ctx.measureText(b.label).width + (b.icon && b.icon !== 'none' ? 44 : 0) + 56);
  const gap = 20;
  const total = widths.reduce((a, b) => a + b, 0) + gap * (badges.length - 1);
  let cursor = W / 2 - total / 2;
  badges.forEach((b, i) => {
    pill(ctx, cursor + widths[i] / 2, 664, b.label, b);
    cursor += widths[i] + gap;
  });

  // emoji grid, drawn as crisp rounded tiles (no spoilers — colours only)
  const tile = 78;
  const tgap = 10;
  const rows = o.feedback.length;
  const gridH = rows * tile + (rows - 1) * tgap;
  const regionTop = 730;
  const regionBottom = 1235;
  const top = regionTop + (regionBottom - regionTop - gridH) / 2;
  const gridW = 5 * tile + 4 * tgap;
  const left = (W - gridW) / 2;
  o.feedback.forEach((row, r) => {
    row.forEach((state, c) => {
      ctx.fillStyle = colors[state];
      roundRect(ctx, left + c * (tile + tgap), top + r * (tile + tgap), tile, tile, 14);
      ctx.fill();
    });
  });

  // footer
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(o.url, W / 2, 1305);

  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not export image'))), 'image/png');
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Could not export image'));
    }
  });
}
