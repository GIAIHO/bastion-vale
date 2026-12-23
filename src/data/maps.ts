import type { MapDefinition, MapProp, Vec2 } from '../types/game';

export const WORLD_WIDTH = 540;
export const WORLD_HEIGHT = 780;
export const ROAD_WIDTH = 48;
export const PAD_RADIUS = 23;

/** Deterministic seeded props positioned cleanly away from roads and pads. */
function makeProps(
  paths: Vec2[][],
  pads: { x: number; y: number }[],
  seedOffset: number,
): MapProp[] {
  const props: MapProp[] = [];
  let s = 1337 + seedOffset * 97;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const distToSegment = (px: number, py: number, a: Vec2, b: Vec2): number => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lenSq));
    return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
  };

  const isClear = (x: number, y: number, margin: number): boolean => {
    for (const path of paths) {
      for (let i = 0; i < path.length - 1; i++) {
        if (distToSegment(x, y, path[i], path[i + 1]) < ROAD_WIDTH * 0.65 + margin) {
          return false;
        }
      }
    }
    for (const pad of pads) {
      if (Math.hypot(x - pad.x, y - pad.y) < PAD_RADIUS + margin + 10) {
        return false;
      }
    }
    for (const existing of props) {
      if (Math.hypot(x - existing.x, y - existing.y) < margin + 18) {
        return false;
      }
    }
    return true;
  };

  const kinds: MapProp['kind'][] = ['pine', 'pine', 'pine', 'rock', 'flower', 'flower', 'ruin'];
  for (let i = 0; i < 160 && props.length < 34; i++) {
    const x = 24 + rand() * (WORLD_WIDTH - 48);
    const y = 26 + rand() * (WORLD_HEIGHT - 52);
    const kind = kinds[Math.floor(rand() * kinds.length)];
    const margin = kind === 'pine' ? 16 : kind === 'ruin' ? 18 : 10;
    if (isClear(x, y, margin)) {
      props.push({
        kind,
        x,
        y,
        scale: 0.78 + rand() * 0.45,
        seed: rand() * Math.PI * 2,
      });
    }
  }
  return props;
}

const greenvalePaths: Vec2[][] = [
  [
    { x: 110, y: -24 },
    { x: 110, y: 120 },
    { x: 425, y: 120 },
    { x: 425, y: 295 },
    { x: 115, y: 295 },
    { x: 115, y: 475 },
    { x: 420, y: 475 },
    { x: 420, y: 645 },
    { x: 270, y: 645 },
    { x: 270, y: 744 },
  ],
];

const greenvalePads = [
  { id: 'gv-1', x: 215, y: 55 },
  { id: 'gv-2', x: 345, y: 55 },
  { id: 'gv-3', x: 215, y: 205 },
  { id: 'gv-4', x: 335, y: 205 },
  { id: 'gv-5', x: 486, y: 205 },
  { id: 'gv-6', x: 52, y: 385 },
  { id: 'gv-7', x: 215, y: 385 },
  { id: 'gv-8', x: 335, y: 385 },
  { id: 'gv-9', x: 215, y: 560 },
  { id: 'gv-10', x: 335, y: 560 },
  { id: 'gv-11', x: 155, y: 655 },
  { id: 'gv-12', x: 380, y: 720 },
];

const twinPaths: Vec2[][] = [
  [
    { x: 270, y: -24 },
    { x: 270, y: 110 },
    { x: 105, y: 165 },
    { x: 105, y: 370 },
    { x: 210, y: 455 },
    { x: 210, y: 590 },
    { x: 270, y: 645 },
    { x: 270, y: 744 },
  ],
  [
    { x: 270, y: -24 },
    { x: 270, y: 110 },
    { x: 435, y: 165 },
    { x: 435, y: 370 },
    { x: 330, y: 455 },
    { x: 330, y: 590 },
    { x: 270, y: 645 },
    { x: 270, y: 744 },
  ],
];

const twinPads = [
  { id: 'tw-1', x: 170, y: 66 },
  { id: 'tw-2', x: 370, y: 66 },
  { id: 'tw-3', x: 270, y: 205 },
  { id: 'tw-4', x: 200, y: 295 },
  { id: 'tw-5', x: 340, y: 295 },
  { id: 'tw-6', x: 270, y: 375 },
  { id: 'tw-7', x: 44, y: 265 },
  { id: 'tw-8', x: 496, y: 265 },
  { id: 'tw-9', x: 115, y: 495 },
  { id: 'tw-10', x: 425, y: 495 },
  { id: 'tw-11', x: 270, y: 525 },
  { id: 'tw-12', x: 165, y: 682 },
  { id: 'tw-13', x: 375, y: 682 },
];

const bastionPaths: Vec2[][] = [
  [
    { x: -20, y: 120 },
    { x: 395, y: 120 },
    { x: 395, y: 255 },
    { x: 135, y: 255 },
    { x: 135, y: 405 },
    { x: 415, y: 405 },
    { x: 415, y: 555 },
    { x: 160, y: 555 },
    { x: 160, y: 675 },
    { x: 295, y: 675 },
    { x: 295, y: 744 },
  ],
];

const bastionPads = [
  { id: 'bs-1', x: 150, y: 54 },
  { id: 'bs-2', x: 290, y: 54 },
  { id: 'bs-3', x: 265, y: 188 },
  { id: 'bs-4', x: 470, y: 188 },
  { id: 'bs-5', x: 58, y: 325 },
  { id: 'bs-6', x: 240, y: 330 },
  { id: 'bs-7', x: 355, y: 330 },
  { id: 'bs-8', x: 265, y: 480 },
  { id: 'bs-9', x: 485, y: 480 },
  { id: 'bs-10', x: 78, y: 505 },
  { id: 'bs-11', x: 280, y: 615 },
  { id: 'bs-12', x: 78, y: 640 },
  { id: 'bs-13', x: 400, y: 695 },
];

export const MAPS: MapDefinition[] = [
  {
    id: 'greenvale',
    name: '초원 협곡',
    subtitle: '굽이치는 고원 길목 · 기본 진형 수호',
    difficulty: 1,
    startingGold: 220,
    startingLives: 20,
    theme: {
      meadowBase: '#51784a',
      meadowLight: '#618b56',
      meadowDark: '#3f613b',
      roadFill: '#cbb896',
      roadEdge: '#8b795c',
      cliffColor: '#365034',
    },
    paths: greenvalePaths,
    pads: greenvalePads,
    props: makeProps(greenvalePaths, greenvalePads, 1),
  },
  {
    id: 'twincrossing',
    name: '쌍갈래 개울',
    subtitle: '좌우 2갈래 진격로 · 중앙 요충지 방어',
    difficulty: 2,
    startingGold: 245,
    startingLives: 18,
    theme: {
      meadowBase: '#496f55',
      meadowLight: '#5a8466',
      meadowDark: '#395944',
      roadFill: '#c7bda3',
      roadEdge: '#7d7561',
      cliffColor: '#2e4838',
    },
    paths: twinPaths,
    pads: twinPads,
    props: makeProps(twinPaths, twinPads, 2),
  },
  {
    id: 'ironbastion',
    name: '철의 성채',
    subtitle: '험준한 고산 요새 · 대규모 공성전 방어',
    difficulty: 3,
    startingGold: 265,
    startingLives: 16,
    theme: {
      meadowBase: '#5c6b53',
      meadowLight: '#6d7d63',
      meadowDark: '#475440',
      roadFill: '#bfb5a2',
      roadEdge: '#776f61',
      cliffColor: '#3d4539',
    },
    paths: bastionPaths,
    pads: bastionPads,
    props: makeProps(bastionPaths, bastionPads, 3),
  },
];

export function getMapById(id: string): MapDefinition {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}
