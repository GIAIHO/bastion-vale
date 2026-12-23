import type { WaveDefinition } from '../types/game';

export const WAVES: WaveDefinition[] = [
  {
    waveNumber: 1,
    title: '정찰대 접근',
    bonusGold: 20,
    groups: [
      { enemyType: 'scout', count: 7, interval: 0.9, delay: 0.2 },
    ],
  },
  {
    waveNumber: 2,
    title: '보병 선봉대',
    bonusGold: 24,
    groups: [
      { enemyType: 'grunt', count: 6, interval: 1.15, delay: 0.2 },
      { enemyType: 'scout', count: 5, interval: 0.75, delay: 4.5 },
    ],
  },
  {
    waveNumber: 3,
    title: '고블린 기습',
    bonusGold: 28,
    groups: [
      { enemyType: 'scout', count: 13, interval: 0.55, delay: 0.2 },
      { enemyType: 'grunt', count: 5, interval: 1.0, delay: 4.0 },
    ],
  },
  {
    waveNumber: 4,
    title: '철갑 선봉',
    bonusGold: 34,
    groups: [
      { enemyType: 'ironclad', count: 4, interval: 1.85, delay: 0.2 },
      { enemyType: 'grunt', count: 7, interval: 0.95, delay: 2.2 },
    ],
  },
  {
    waveNumber: 5,
    title: '치유 행군',
    bonusGold: 38,
    groups: [
      { enemyType: 'grunt', count: 8, interval: 0.85, delay: 0.2 },
      { enemyType: 'mender', count: 3, interval: 2.0, delay: 1.4 },
      { enemyType: 'scout', count: 9, interval: 0.5, delay: 5.5 },
    ],
  },
  {
    waveNumber: 6,
    title: '전초 공성 거인',
    bonusGold: 55,
    groups: [
      { enemyType: 'ironclad', count: 3, interval: 1.7, delay: 0.2 },
      { enemyType: 'boss', count: 1, interval: 1.0, delay: 2.8 },
      { enemyType: 'mender', count: 2, interval: 1.8, delay: 4.2 },
    ],
  },
  {
    waveNumber: 7,
    title: '이중 돌파조',
    bonusGold: 44,
    groups: [
      { enemyType: 'scout', count: 16, interval: 0.42, delay: 0.2, pathIndex: 0 },
      { enemyType: 'grunt', count: 10, interval: 0.85, delay: 1.5, pathIndex: 1 },
    ],
  },
  {
    waveNumber: 8,
    title: '강철 방진',
    bonusGold: 50,
    groups: [
      { enemyType: 'ironclad', count: 8, interval: 1.35, delay: 0.2 },
      { enemyType: 'mender', count: 4, interval: 1.8, delay: 1.6 },
    ],
  },
  {
    waveNumber: 9,
    title: '질풍 강습',
    bonusGold: 54,
    groups: [
      { enemyType: 'scout', count: 22, interval: 0.36, delay: 0.2 },
      { enemyType: 'ironclad', count: 6, interval: 1.25, delay: 3.0 },
      { enemyType: 'mender', count: 3, interval: 1.7, delay: 4.5 },
    ],
  },
  {
    waveNumber: 10,
    title: '혼성 대군',
    bonusGold: 62,
    groups: [
      { enemyType: 'grunt', count: 14, interval: 0.65, delay: 0.2 },
      { enemyType: 'ironclad', count: 7, interval: 1.2, delay: 2.0 },
      { enemyType: 'mender', count: 5, interval: 1.45, delay: 3.0 },
    ],
  },
  {
    waveNumber: 11,
    title: '폭풍 전야',
    bonusGold: 72,
    groups: [
      { enemyType: 'boss', count: 1, interval: 1.0, delay: 0.4, pathIndex: 0 },
      { enemyType: 'ironclad', count: 8, interval: 1.1, delay: 1.8 },
      { enemyType: 'scout', count: 18, interval: 0.36, delay: 4.5 },
      { enemyType: 'mender', count: 4, interval: 1.4, delay: 3.5 },
    ],
  },
  {
    waveNumber: 12,
    title: '최후의 공성전',
    bonusGold: 100,
    groups: [
      { enemyType: 'boss', count: 2, interval: 5.5, delay: 0.5 },
      { enemyType: 'ironclad', count: 9, interval: 1.05, delay: 1.4 },
      { enemyType: 'mender', count: 6, interval: 1.35, delay: 2.4 },
      { enemyType: 'scout', count: 16, interval: 0.35, delay: 7.0 },
    ],
  },
];
