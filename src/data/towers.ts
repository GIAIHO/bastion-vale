import type { TowerDefinition, TowerType } from '../types/game';

export const TOWER_LIST: TowerType[] = ['archer', 'mortar', 'frost', 'storm'];

export const TOWERS: Record<TowerType, TowerDefinition> = {
  archer: {
    type: 'archer',
    name: '궁수 감시탑',
    shortName: '궁수',
    role: '고속 단일 사격',
    description: '긴 사거리와 빠른 연사로 척후병과 치유 사제를 저격합니다.',
    accent: '#c87d32',
    levels: [
      { cost: 60, damage: 22, range: 148, fireRate: 1.55, armorPierce: 0.1 },
      { cost: 85, damage: 38, range: 168, fireRate: 1.85, armorPierce: 0.15 },
      { cost: 135, damage: 64, range: 188, fireRate: 2.2, armorPierce: 0.25 },
    ],
  },
  mortar: {
    type: 'mortar',
    name: '공성 박격포',
    shortName: '박격포',
    role: '광역 폭발 포격',
    description: '포물선 포탄으로 뭉친 적 무리에 강력한 범위 피해를 줍니다.',
    accent: '#b9483b',
    levels: [
      { cost: 95, damage: 46, range: 155, fireRate: 0.56, splashRadius: 56, armorPierce: 0.2 },
      { cost: 120, damage: 78, range: 172, fireRate: 0.64, splashRadius: 66, armorPierce: 0.25 },
      { cost: 175, damage: 128, range: 192, fireRate: 0.74, splashRadius: 78, armorPierce: 0.35 },
    ],
  },
  frost: {
    type: 'frost',
    name: '서리 첨탑',
    shortName: '서리',
    role: '광역 둔화 제어',
    description: '냉기 수정탄으로 주변 적의 이동 속도를 크게 늦춥니다.',
    accent: '#3b8ea5',
    levels: [
      {
        cost: 80,
        damage: 14,
        range: 128,
        fireRate: 0.95,
        splashRadius: 44,
        slowFactor: 0.35,
        slowDuration: 2.4,
        armorPierce: 0.5,
      },
      {
        cost: 105,
        damage: 24,
        range: 144,
        fireRate: 1.1,
        splashRadius: 54,
        slowFactor: 0.45,
        slowDuration: 2.8,
        armorPierce: 0.6,
      },
      {
        cost: 150,
        damage: 38,
        range: 160,
        fireRate: 1.25,
        splashRadius: 64,
        slowFactor: 0.55,
        slowDuration: 3.3,
        armorPierce: 0.75,
      },
    ],
  },
  storm: {
    type: 'storm',
    name: '폭풍 코일',
    shortName: '번개',
    role: '연쇄 관통 전격',
    description: '중장갑을 관통하는 연쇄 번개로 철갑 기사와 보스를 제압합니다.',
    accent: '#d9a441',
    levels: [
      {
        cost: 115,
        damage: 34,
        range: 136,
        fireRate: 0.9,
        chainCount: 2,
        chainRange: 92,
        armorPierce: 0.85,
      },
      {
        cost: 145,
        damage: 58,
        range: 152,
        fireRate: 1.05,
        chainCount: 3,
        chainRange: 108,
        armorPierce: 0.9,
      },
      {
        cost: 210,
        damage: 94,
        range: 168,
        fireRate: 1.22,
        chainCount: 4,
        chainRange: 122,
        armorPierce: 1.0,
      },
    ],
  },
};

export const SELL_REFUND_RATIO = 0.75;
