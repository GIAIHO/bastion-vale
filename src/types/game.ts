export type TowerType = 'archer' | 'mortar' | 'frost' | 'storm';
export type EnemyType = 'scout' | 'grunt' | 'ironclad' | 'mender' | 'boss';
export type TargetPriority = 'first' | 'strong' | 'close';
export type GamePhase = 'menu' | 'playing' | 'paused' | 'victory' | 'defeat';

export interface Vec2 {
  x: number;
  y: number;
}

export interface TowerLevelStats {
  cost: number;
  damage: number;
  range: number; // world units (tile = 60)
  fireRate: number; // shots per second
  splashRadius?: number;
  slowFactor?: number; // 0.35 means 35% slow
  slowDuration?: number;
  chainCount?: number;
  chainRange?: number;
  armorPierce?: number; // 0..1 fraction of armor ignored
}

export interface TowerDefinition {
  type: TowerType;
  name: string;
  shortName: string;
  role: string;
  description: string;
  accent: string;
  levels: [TowerLevelStats, TowerLevelStats, TowerLevelStats];
}

export interface EnemyDefinition {
  type: EnemyType;
  name: string;
  maxHp: number;
  speed: number; // world units per second
  armor: number; // 0..0.6 damage reduction against physical
  reward: number;
  lifeCost: number;
  radius: number;
  color: string;
  trimColor: string;
  healRadius?: number;
  healAmount?: number;
  healCooldown?: number;
  isBoss?: boolean;
}

export interface BuildPad {
  id: string;
  x: number;
  y: number;
}

export interface MapProp {
  kind: 'pine' | 'rock' | 'flower' | 'ruin';
  x: number;
  y: number;
  scale: number;
  seed: number;
}

export interface MapDefinition {
  id: string;
  name: string;
  subtitle: string;
  difficulty: 1 | 2 | 3;
  startingGold: number;
  startingLives: number;
  theme: {
    meadowBase: string;
    meadowLight: string;
    meadowDark: string;
    roadFill: string;
    roadEdge: string;
    cliffColor: string;
  };
  /** One or more waypoint paths in world coordinates (540 x 780). */
  paths: Vec2[][];
  pads: BuildPad[];
  props: MapProp[];
}

export interface WaveGroup {
  enemyType: EnemyType;
  count: number;
  interval: number;
  delay: number;
  pathIndex?: number;
}

export interface WaveDefinition {
  waveNumber: number;
  title: string;
  bonusGold: number;
  groups: WaveGroup[];
}

export interface TowerEntity {
  id: string;
  padId: string;
  type: TowerType;
  level: 0 | 1 | 2; // 0 = Lv.1, 1 = Lv.2, 2 = Lv.3
  x: number;
  y: number;
  angle: number;
  cooldown: number;
  recoil: number;
  priority: TargetPriority;
  totalInvested: number;
  kills: number;
  totalDamage: number;
}

export interface EnemyEntity {
  id: string;
  type: EnemyType;
  pathIndex: number;
  waypointIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  speed: number;
  armor: number;
  reward: number;
  lifeCost: number;
  radius: number;
  distanceTraveled: number;
  slowFactor: number;
  slowTimer: number;
  hitFlash: number;
  healTimer: number;
  animPhase: number;
  dead: boolean;
  reachedGoal: boolean;
  isBoss: boolean;
}

export interface ProjectileEntity {
  id: string;
  kind: 'arrow' | 'mortar' | 'frost';
  sourceTowerId: string;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetEnemyId: string | null;
  progress: number;
  duration: number;
  arcHeight: number;
  damage: number;
  splashRadius: number;
  slowFactor: number;
  slowDuration: number;
  armorPierce: number;
  angle: number;
}

export interface LightningArc {
  points: Vec2[];
  life: number;
  maxLife: number;
  color: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  ring?: boolean;
  maxRadius?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface MeteorStrikeEffect {
  x: number;
  y: number;
  progress: number; // 0..1 falling, explodes at 1
  radius: number;
  damage: number;
  exploded: boolean;
}

export type GameEventType =
  | 'build'
  | 'upgrade'
  | 'sell'
  | 'shoot_arrow'
  | 'shoot_mortar'
  | 'shoot_frost'
  | 'shoot_storm'
  | 'mortar_hit'
  | 'enemy_kill'
  | 'enemy_leak'
  | 'wave_start'
  | 'wave_clear'
  | 'meteor_cast'
  | 'meteor_hit'
  | 'victory'
  | 'defeat';

export interface GameEvent {
  type: GameEventType;
  value?: number;
}

export interface StageProgress {
  bestStars: number;
  bestWave: number;
  cleared: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  mapId: string;
  mapName: string;
  gold: number;
  lives: number;
  maxLives: number;
  wave: number;
  totalWaves: number;
  waveActive: boolean;
  nextWaveCountdown: number;
  canCallWaveEarly: boolean;
  earlyCallBonus: number;
  speedMultiplier: 1 | 2;
  meteorCooldown: number;
  meteorMaxCooldown: number;
  meteorReady: boolean;
  meteorTargeting: boolean;
  selectedPadId: string | null;
  selectedTower: TowerEntity | null;
  activeBuildType: TowerType | null;
  enemiesRemaining: number;
  kills: number;
  starsEarned: number;
  bannerText: string | null;
}
