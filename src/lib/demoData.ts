import { createRng } from './seedRng';
import type { RankableResult } from '../types';

export interface DemoPlayer {
  id: string;
  displayName: string;
  avatarUrl: string;
  isFriend: boolean;
}

const AVATAR_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899'];

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export function colorFor(seed: string): string {
  const rng = createRng(`avatar:${seed}`);
  return AVATAR_COLORS[Math.floor(rng() * AVATAR_COLORS.length)];
}

/** Self-contained SVG avatar (works offline, and is same-origin safe for <canvas>). */
export function makeAvatarDataUrl(name: string, seed: string = name): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">` +
    `<rect width="96" height="96" fill="${colorFor(seed)}"/>` +
    `<text x="48" y="48" dy=".35em" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="38" font-weight="700" fill="#fff">${initialsOf(name)}</text>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const NAMES = [
  'Maya Santos', 'Liam Chen', 'Sofia Reyes', 'Noah Patel', 'Ava Müller', 'Ethan Kim', 'Isla Novak',
  'Lucas Silva', 'Mia Johansson', 'Oliver Haddad', 'Zara Ahmed', 'Leo Rossi', 'Nina Kowalski', 'Kai Tanaka',
  'Ruby Okafor', 'Theo Dubois', 'Aria Lindqvist', 'Jonah Brooks', 'Luna Fernandez', 'Felix Bauer',
  'Chloe Nguyen', 'Mateo Garcia', 'Hana Sato', 'Owen Murphy', 'Priya Sharma', 'Elias Berg', 'Yara Khalil',
  'Finn Walsh', 'Camila Torres', 'Arjun Mehta', 'Freya Olsen', 'Diego Morales', 'Lena Fischer', 'Sami Aziz',
  'Ivy Thompson', 'Hugo Lambert', 'Tara Singh', 'Bruno Costa', 'Nora Eriksen', 'Jade Williams',
];

const FRIEND_COUNT = 7;

export const DEMO_PLAYERS: DemoPlayer[] = NAMES.map((name, i) => {
  const id = `demo-player-${i + 1}`;
  return { id, displayName: name, avatarUrl: makeAvatarDataUrl(name, id), isFriend: i < FRIEND_COUNT };
});

export const DEMO_FRIENDS = DEMO_PLAYERS.filter((p) => p.isFriend);

export function findDemoPlayer(id: string): DemoPlayer | undefined {
  return DEMO_PLAYERS.find((p) => p.id === id);
}

const ATTEMPT_WEIGHTS = [0.02, 0.1, 0.3, 0.32, 0.18, 0.08];

/** Deterministic mocked result for a demo player on a date (null = hasn't played yet). */
export function demoResultFor(player: DemoPlayer, dateKey: string): RankableResult | null {
  const rng = createRng(`demo-result:${player.id}:${dateKey}`);
  if (rng() > (player.isFriend ? 0.93 : 0.8)) return null;

  const solved = rng() < 0.9;
  let attempts = 6;
  if (solved) {
    let roll = rng();
    attempts = 1;
    for (let i = 0; i < ATTEMPT_WEIGHTS.length; i++) {
      roll -= ATTEMPT_WEIGHTS[i];
      if (roll <= 0) {
        attempts = i + 1;
        break;
      }
      attempts = i + 1;
    }
  }
  const seconds = solved ? 14 + attempts * 20 + rng() * 70 : 140 + rng() * 220;
  return {
    solved,
    attempts,
    timeMs: Math.round(seconds * 1000),
    usedHint: rng() < 0.22,
  };
}
