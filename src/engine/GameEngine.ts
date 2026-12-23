import { ENEMIES } from '../data/enemies';
import { getMapById, PAD_RADIUS, WORLD_HEIGHT, WORLD_WIDTH } from '../data/maps';
import { SELL_REFUND_RATIO, TOWERS } from '../data/towers';
import { WAVES } from '../data/waves';
import type {
  BuildPad,
  EnemyEntity,
  EnemyType,
  FloatingText,
  GameEvent,
  GamePhase,
  HudSnapshot,
  LightningArc,
  MapDefinition,
  MeteorStrikeEffect,
  Particle,
  ProjectileEntity,
  TargetPriority,
  TowerEntity,
  TowerType,
  Vec2,
} from '../types/game';

interface PendingSpawn {
  enemyType: EnemyType;
  timeRemaining: number;
  pathIndex: number;
}

const METEOR_COOLDOWN = 26;
const METEOR_RADIUS = 92;
const WAVE_INTERMISSION = 14;

export class GameEngine {
  public map: MapDefinition;
  public phase: GamePhase = 'menu';

  public gold = 0;
  public lives = 0;
  public maxLives = 20;
  public wave = 0; // 1-indexed once started; 0 before wave 1
  public waveActive = false;
  public nextWaveCountdown = 0;
  public speedMultiplier: 1 | 2 = 1;
  public elapsedTime = 0;

  public towers: TowerEntity[] = [];
  public enemies: EnemyEntity[] = [];
  public projectiles: ProjectileEntity[] = [];
  public lightningArcs: LightningArc[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public meteors: MeteorStrikeEffect[] = [];

  public selectedPadId: string | null = null;
  public activeBuildType: TowerType | null = null;
  public meteorTargeting = false;
  public meteorCooldown = 0;

  public kills = 0;
  public screenShake = 0;
  public bannerText: string | null = null;
  public bannerTimer = 0;

  private pendingSpawns: PendingSpawn[] = [];
  private nextId = 1;
  private eventQueue: GameEvent[] = [];
  private laneRoundRobin = 0;

  constructor(mapId = 'greenvale') {
    this.map = getMapById(mapId);
    this.resetStage(mapId, 'menu');
  }

  public resetStage(mapId: string, initialPhase: GamePhase = 'playing'): void {
    this.map = getMapById(mapId);
    this.phase = initialPhase;
    this.gold = this.map.startingGold;
    this.lives = this.map.startingLives;
    this.maxLives = this.map.startingLives;
    this.wave = 0;
    this.waveActive = false;
    this.nextWaveCountdown = 0;
    this.speedMultiplier = 1;
    this.elapsedTime = 0;

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.lightningArcs = [];
    this.particles = [];
    this.floatingTexts = [];
    this.meteors = [];
    this.pendingSpawns = [];
    this.eventQueue = [];

    this.selectedPadId = null;
    this.activeBuildType = null;
    this.meteorTargeting = false;
    this.meteorCooldown = 0;

    this.kills = 0;
    this.screenShake = 0;
    this.laneRoundRobin = 0;
    this.bannerText = initialPhase === 'playing' ? `${this.map.name} — 방어선을 구축하세요` : null;
    this.bannerTimer = initialPhase === 'playing' ? 2.8 : 0;
  }

  public consumeEvents(): GameEvent[] {
    if (this.eventQueue.length === 0) return [];
    const copy = this.eventQueue;
    this.eventQueue = [];
    return copy;
  }

  private emit(type: GameEvent['type'], value?: number): void {
    this.eventQueue.push({ type, value });
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
    }
  }

  public toggleSpeed(): void {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
  }

  public getTowerOnPad(padId: string): TowerEntity | null {
    return this.towers.find((t) => t.padId === padId) ?? null;
  }

  public getSelectedTower(): TowerEntity | null {
    if (!this.selectedPadId) return null;
    return this.getTowerOnPad(this.selectedPadId);
  }

  public getPadById(padId: string): BuildPad | null {
    return this.map.pads.find((p) => p.id === padId) ?? null;
  }

  public findPadAt(worldX: number, worldY: number, hitSlop = 12): BuildPad | null {
    let best: BuildPad | null = null;
    let bestDist = PAD_RADIUS + hitSlop;
    for (const pad of this.map.pads) {
      const dist = Math.hypot(worldX - pad.x, worldY - pad.y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = pad;
      }
    }
    return best;
  }

  public selectBuildType(type: TowerType | null): boolean {
    if (this.phase !== 'playing') return false;
    this.meteorTargeting = false;

    // If an empty pad is already selected, immediately build on it.
    if (type && this.selectedPadId && !this.getTowerOnPad(this.selectedPadId)) {
      return this.buildTower(this.selectedPadId, type);
    }

    if (this.activeBuildType === type) {
      this.activeBuildType = null;
      return false;
    }

    this.selectedPadId = null;
    this.activeBuildType = type;
    return true;
  }

  public toggleMeteorTargeting(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.meteorCooldown > 0) return false;
    this.meteorTargeting = !this.meteorTargeting;
    if (this.meteorTargeting) {
      this.activeBuildType = null;
      this.selectedPadId = null;
    }
    return this.meteorTargeting;
  }

  public handleFieldTap(worldX: number, worldY: number): boolean {
    if (this.phase !== 'playing') return false;

    if (this.meteorTargeting) {
      return this.castMeteor(worldX, worldY);
    }

    const pad = this.findPadAt(worldX, worldY);
    if (!pad) {
      this.selectedPadId = null;
      this.activeBuildType = null;
      return false;
    }

    const existing = this.getTowerOnPad(pad.id);
    if (existing) {
      this.activeBuildType = null;
      this.selectedPadId = this.selectedPadId === pad.id ? null : pad.id;
      return true;
    }

    if (this.activeBuildType) {
      return this.buildTower(pad.id, this.activeBuildType);
    }

    this.selectedPadId = this.selectedPadId === pad.id ? null : pad.id;
    return true;
  }

  public buildTower(padId: string, type: TowerType): boolean {
    if (this.phase !== 'playing') return false;
    const pad = this.getPadById(padId);
    if (!pad || this.getTowerOnPad(padId)) return false;

    const cost = TOWERS[type].levels[0].cost;
    if (this.gold < cost) return false;

    this.gold -= cost;
    const tower: TowerEntity = {
      id: `t-${this.nextId++}`,
      padId: pad.id,
      type,
      level: 0,
      x: pad.x,
      y: pad.y,
      angle: -Math.PI / 2,
      cooldown: 0.15,
      recoil: 0,
      priority: 'first',
      totalInvested: cost,
      kills: 0,
      totalDamage: 0,
    };
    this.towers.push(tower);
    this.activeBuildType = null;
    this.selectedPadId = null;
    this.spawnBuildBurst(pad.x, pad.y, TOWERS[type].accent);
    this.spawnFloatingText(pad.x, pad.y - 24, `-${cost}G`, '#f3d27a', 0.95);
    this.emit('build', cost);
    return true;
  }

  public upgradeSelectedTower(): boolean {
    const tower = this.getSelectedTower();
    if (!tower || this.phase !== 'playing') return false;
    if (tower.level >= 2) return false;

    const nextLevel = (tower.level + 1) as 1 | 2;
    const cost = TOWERS[tower.type].levels[nextLevel].cost;
    if (this.gold < cost) return false;

    this.gold -= cost;
    tower.level = nextLevel;
    tower.totalInvested += cost;
    this.spawnBuildBurst(tower.x, tower.y, '#f2c14e');
    this.spawnFloatingText(tower.x, tower.y - 26, `Lv.${nextLevel + 1}!`, '#ffe38f', 1.12);
    this.emit('upgrade', cost);
    return true;
  }

  public sellSelectedTower(): boolean {
    const tower = this.getSelectedTower();
    if (!tower || this.phase !== 'playing') return false;

    const refund = Math.round(tower.totalInvested * SELL_REFUND_RATIO);
    this.gold += refund;
    this.towers = this.towers.filter((t) => t.id !== tower.id);
    this.selectedPadId = null;
    this.spawnBuildBurst(tower.x, tower.y, '#c8b594');
    this.spawnFloatingText(tower.x, tower.y - 24, `+${refund}G`, '#f5d76e', 1.05);
    this.emit('sell', refund);
    return true;
  }

  public cycleSelectedTowerPriority(): TargetPriority | null {
    const tower = this.getSelectedTower();
    if (!tower) return null;
    const order: TargetPriority[] = ['first', 'strong', 'close'];
    const idx = order.indexOf(tower.priority);
    tower.priority = order[(idx + 1) % order.length];
    return tower.priority;
  }

  public castMeteor(worldX: number, worldY: number): boolean {
    if (this.phase !== 'playing' || this.meteorCooldown > 0) return false;

    const clampedX = Math.max(24, Math.min(WORLD_WIDTH - 24, worldX));
    const clampedY = Math.max(24, Math.min(WORLD_HEIGHT - 24, worldY));
    const damage = 165 + Math.max(1, this.wave) * 20;

    this.meteors.push({
      x: clampedX,
      y: clampedY,
      progress: 0,
      radius: METEOR_RADIUS,
      damage,
      exploded: false,
    });
    this.meteorCooldown = METEOR_COOLDOWN;
    this.meteorTargeting = false;
    this.emit('meteor_cast');
    return true;
  }

  public startNextWave(): boolean {
    if (this.phase !== 'playing') return false;
    if (this.waveActive) return false;
    if (this.wave >= WAVES.length) return false;

    const earlyBonus = this.getEarlyCallBonus();
    if (earlyBonus > 0) {
      this.gold += earlyBonus;
      const startPos = this.map.paths[0][0];
      this.spawnFloatingText(
        Math.max(70, Math.min(WORLD_WIDTH - 70, startPos.x)),
        76,
        `조기 호출 +${earlyBonus}G`,
        '#ffe07a',
        1.08,
      );
    }

    this.wave += 1;
    this.waveActive = true;
    this.nextWaveCountdown = 0;

    const waveDef = WAVES[this.wave - 1];
    this.bannerText = `WAVE ${this.wave} · ${waveDef.title}`;
    this.bannerTimer = 2.6;

    const pathCount = this.map.paths.length;
    for (const group of waveDef.groups) {
      for (let i = 0; i < group.count; i++) {
        const chosenPath =
          group.pathIndex !== undefined
            ? group.pathIndex % pathCount
            : pathCount > 1
              ? (this.laneRoundRobin++ % pathCount)
              : 0;
        this.pendingSpawns.push({
          enemyType: group.enemyType,
          timeRemaining: group.delay + i * group.interval,
          pathIndex: chosenPath,
        });
      }
    }

    this.emit('wave_start', this.wave);
    return true;
  }

  public getEarlyCallBonus(): number {
    if (this.wave === 0 || this.waveActive || this.wave >= WAVES.length) return 0;
    return Math.max(0, Math.round(this.nextWaveCountdown * 1.6));
  }

  public getStarsEarned(): number {
    if (this.lives <= 0) return 0;
    const ratio = this.lives / this.maxLives;
    if (ratio >= 0.85) return 3;
    if (ratio >= 0.5) return 2;
    return 1;
  }

  public step(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05) * (this.phase === 'playing' ? this.speedMultiplier : 0);
    if (this.phase !== 'playing' || dt <= 0) return;

    this.elapsedTime += dt;
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - rawDt);
      if (this.bannerTimer === 0) this.bannerText = null;
    }
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - rawDt * 18);
    }
    if (this.meteorCooldown > 0) {
      this.meteorCooldown = Math.max(0, this.meteorCooldown - dt);
    }

    // Inter-wave countdown after wave 1
    if (!this.waveActive && this.wave > 0 && this.wave < WAVES.length) {
      this.nextWaveCountdown -= dt;
      if (this.nextWaveCountdown <= 0) {
        this.startNextWave();
      }
    }

    this.updateSpawns(dt);
    this.updateEnemies(dt);
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.updateMeteors(dt);
    this.updateVisualEffects(dt);
    this.checkWaveOrMatchEnd();
  }

  private updateSpawns(dt: number): void {
    if (this.pendingSpawns.length === 0) return;
    const stillPending: PendingSpawn[] = [];
    for (const spawn of this.pendingSpawns) {
      spawn.timeRemaining -= dt;
      if (spawn.timeRemaining <= 0) {
        this.spawnEnemy(spawn.enemyType, spawn.pathIndex);
      } else {
        stillPending.push(spawn);
      }
    }
    this.pendingSpawns = stillPending;
  }

  private spawnEnemy(type: EnemyType, pathIndex: number): void {
    const def = ENEMIES[type];
    const path = this.map.paths[pathIndex] ?? this.map.paths[0];
    const origin = path[0];

    const difficultyScale = this.map.difficulty === 1 ? 1 : this.map.difficulty === 2 ? 1.12 : 1.24;
    const waveScale = 1 + (Math.max(1, this.wave) - 1) * 0.145;
    const maxHp = Math.round(def.maxHp * waveScale * difficultyScale);

    const enemy: EnemyEntity = {
      id: `e-${this.nextId++}`,
      type,
      pathIndex,
      waypointIndex: 1,
      x: origin.x,
      y: origin.y,
      vx: 0,
      vy: 1,
      hp: maxHp,
      maxHp,
      speed: def.speed,
      armor: def.armor,
      reward: def.reward,
      lifeCost: def.lifeCost,
      radius: def.radius,
      distanceTraveled: 0,
      slowFactor: 0,
      slowTimer: 0,
      hitFlash: 0,
      healTimer: def.healCooldown ? def.healCooldown * 0.7 : 0,
      animPhase: (this.nextId * 0.9) % (Math.PI * 2),
      dead: false,
      reachedGoal: false,
      isBoss: Boolean(def.isBoss),
    };
    this.enemies.push(enemy);
  }

  private updateEnemies(dt: number): void {
    for (const enemy of this.enemies) {
      if (enemy.dead || enemy.reachedGoal) continue;

      enemy.animPhase += dt * (enemy.speed / 12);
      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 6);
      if (enemy.slowTimer > 0) {
        enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
        if (enemy.slowTimer === 0) enemy.slowFactor = 0;
      }

      // Mender healing aura
      const def = ENEMIES[enemy.type];
      if (def.healCooldown && def.healRadius && def.healAmount) {
        enemy.healTimer -= dt;
        if (enemy.healTimer <= 0) {
          enemy.healTimer = def.healCooldown;
          let healedAny = false;
          for (const ally of this.enemies) {
            if (ally.dead || ally.reachedGoal || ally.hp >= ally.maxHp) continue;
            if (Math.hypot(ally.x - enemy.x, ally.y - enemy.y) <= def.healRadius) {
              ally.hp = Math.min(ally.maxHp, ally.hp + def.healAmount);
              healedAny = true;
            }
          }
          if (healedAny) {
            this.particles.push({
              x: enemy.x,
              y: enemy.y,
              vx: 0,
              vy: 0,
              radius: 10,
              maxRadius: def.healRadius,
              color: '#5ed39c',
              life: 0.45,
              maxLife: 0.45,
              gravity: 0,
              ring: true,
            });
          }
        }
      }

      const path = this.map.paths[enemy.pathIndex] ?? this.map.paths[0];
      const effectiveSpeed = enemy.speed * (1 - enemy.slowFactor);
      let remainingMove = effectiveSpeed * dt;

      while (remainingMove > 0 && enemy.waypointIndex < path.length) {
        const target = path[enemy.waypointIndex];
        const dx = target.x - enemy.x;
        const dy = target.y - enemy.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= remainingMove) {
          enemy.x = target.x;
          enemy.y = target.y;
          enemy.distanceTraveled += dist;
          remainingMove -= dist;
          enemy.waypointIndex += 1;
        } else {
          const nx = dx / dist;
          const ny = dy / dist;
          enemy.vx = nx;
          enemy.vy = ny;
          enemy.x += nx * remainingMove;
          enemy.y += ny * remainingMove;
          enemy.distanceTraveled += remainingMove;
          remainingMove = 0;
        }
      }

      if (enemy.waypointIndex >= path.length) {
        enemy.reachedGoal = true;
        this.lives = Math.max(0, this.lives - enemy.lifeCost);
        this.screenShake = Math.max(this.screenShake, enemy.isBoss ? 11 : 5);
        this.spawnFloatingText(enemy.x, enemy.y - 24, `-${enemy.lifeCost} ♥`, '#ef675b', 1.15);
        this.emit('enemy_leak', enemy.lifeCost);
        if (this.lives <= 0) {
          this.phase = 'defeat';
          this.emit('defeat');
          return;
        }
      }
    }

    this.enemies = this.enemies.filter((e) => !e.dead && !e.reachedGoal);
  }

  private updateTowers(dt: number): void {
    for (const tower of this.towers) {
      if (tower.recoil > 0) tower.recoil = Math.max(0, tower.recoil - dt * 5);
      if (tower.cooldown > 0) {
        tower.cooldown = Math.max(0, tower.cooldown - dt);
      }

      const stats = TOWERS[tower.type].levels[tower.level];
      const target = this.pickTarget(tower, stats.range);
      if (!target) continue;

      tower.angle = Math.atan2(target.y - tower.y, target.x - tower.x);
      if (tower.cooldown > 0) continue;

      tower.cooldown = 1 / stats.fireRate;
      tower.recoil = 1;

      if (tower.type === 'storm') {
        this.fireChainLightning(tower, target);
      } else {
        this.fireProjectile(tower, target);
      }
    }
  }

  private pickTarget(tower: TowerEntity, range: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    for (const enemy of this.enemies) {
      if (enemy.dead || enemy.reachedGoal) continue;
      const dist = Math.hypot(enemy.x - tower.x, enemy.y - tower.y);
      if (dist > range) continue;

      if (!best) {
        best = enemy;
        continue;
      }

      if (tower.priority === 'first') {
        if (enemy.distanceTraveled > best.distanceTraveled) best = enemy;
      } else if (tower.priority === 'strong') {
        if (enemy.hp > best.hp) best = enemy;
      } else {
        const bestDist = Math.hypot(best.x - tower.x, best.y - tower.y);
        if (dist < bestDist) best = enemy;
      }
    }
    return best;
  }

  private fireProjectile(tower: TowerEntity, target: EnemyEntity): void {
    const stats = TOWERS[tower.type].levels[tower.level];
    const dist = Math.hypot(target.x - tower.x, target.y - tower.y);
    const kind: ProjectileEntity['kind'] =
      tower.type === 'mortar' ? 'mortar' : tower.type === 'frost' ? 'frost' : 'arrow';

    const speed = kind === 'arrow' ? 470 : kind === 'frost' ? 320 : 230;
    const duration = Math.max(0.11, dist / speed);

    // Light lead prediction for mortar shells
    const leadX = kind === 'mortar' ? target.x + target.vx * target.speed * (1 - target.slowFactor) * duration * 0.55 : target.x;
    const leadY = kind === 'mortar' ? target.y + target.vy * target.speed * (1 - target.slowFactor) * duration * 0.55 : target.y;

    this.projectiles.push({
      id: `p-${this.nextId++}`,
      kind,
      sourceTowerId: tower.id,
      x: tower.x,
      y: tower.y - 10,
      startX: tower.x,
      startY: tower.y - 10,
      targetX: leadX,
      targetY: leadY,
      targetEnemyId: kind === 'mortar' ? null : target.id,
      progress: 0,
      duration,
      arcHeight: kind === 'mortar' ? Math.min(72, 26 + dist * 0.22) : kind === 'arrow' ? 10 : 8,
      damage: stats.damage,
      splashRadius: stats.splashRadius ?? 0,
      slowFactor: stats.slowFactor ?? 0,
      slowDuration: stats.slowDuration ?? 0,
      armorPierce: stats.armorPierce ?? 0,
      angle: tower.angle,
    });

    this.emit(kind === 'mortar' ? 'shoot_mortar' : kind === 'frost' ? 'shoot_frost' : 'shoot_arrow');
  }

  private fireChainLightning(tower: TowerEntity, firstTarget: EnemyEntity): void {
    const stats = TOWERS[tower.type].levels[tower.level];
    const maxChains = stats.chainCount ?? 2;
    const chainRange = stats.chainRange ?? 96;
    const hitIds = new Set<string>();
    const chainPoints: Vec2[] = [{ x: tower.x, y: tower.y - 16 }];

    let current: EnemyEntity | null = firstTarget;
    let damage = stats.damage;

    for (let i = 0; i < maxChains && current; i++) {
      hitIds.add(current.id);
      chainPoints.push({ x: current.x, y: current.y });
      this.applyDamage(current, damage, stats.armorPierce ?? 0.85, tower);

      // Find next nearest enemy
      let next: EnemyEntity | null = null;
      let bestDist = chainRange;
      for (const candidate of this.enemies) {
        if (candidate.dead || candidate.reachedGoal || hitIds.has(candidate.id)) continue;
        const d = Math.hypot(candidate.x - current.x, candidate.y - current.y);
        if (d <= bestDist) {
          bestDist = d;
          next = candidate;
        }
      }
      current = next;
      damage *= 0.82;
    }

    this.lightningArcs.push({
      points: chainPoints,
      life: 0.19,
      maxLife: 0.19,
      color: '#ffe378',
    });

    this.emit('shoot_storm');
  }

  private updateProjectiles(dt: number): void {
    const active: ProjectileEntity[] = [];
    for (const p of this.projectiles) {
      if (p.targetEnemyId) {
        const tracked = this.enemies.find((e) => e.id === p.targetEnemyId && !e.dead);
        if (tracked) {
          p.targetX = tracked.x;
          p.targetY = tracked.y;
        }
      }

      const prevX = p.x;
      const prevY = p.y;
      p.progress = Math.min(1, p.progress + dt / p.duration);

      const linearX = p.startX + (p.targetX - p.startX) * p.progress;
      const linearY = p.startY + (p.targetY - p.startY) * p.progress;
      const arcOffset = Math.sin(p.progress * Math.PI) * p.arcHeight;
      p.x = linearX;
      p.y = linearY - arcOffset;
      p.angle = Math.atan2(p.y - prevY, p.x - prevX);

      if (p.progress >= 1) {
        this.resolveProjectileImpact(p);
      } else {
        active.push(p);
      }
    }
    this.projectiles = active;
  }

  private resolveProjectileImpact(p: ProjectileEntity): void {
    const sourceTower = this.towers.find((t) => t.id === p.sourceTowerId) ?? null;

    if (p.splashRadius > 0) {
      for (const enemy of this.enemies) {
        if (enemy.dead || enemy.reachedGoal) continue;
        const d = Math.hypot(enemy.x - p.targetX, enemy.y - p.targetY);
        if (d <= p.splashRadius + enemy.radius * 0.5) {
          const falloff = p.kind === 'mortar' ? Math.max(0.55, 1 - (d / p.splashRadius) * 0.42) : 1;
          this.applyDamage(enemy, p.damage * falloff, p.armorPierce, sourceTower);
          if (p.slowFactor > 0) {
            this.applySlow(enemy, p.slowFactor, p.slowDuration);
          }
        }
      }

      if (p.kind === 'mortar') {
        this.screenShake = Math.max(this.screenShake, 4.2);
        this.spawnExplosion(p.targetX, p.targetY, p.splashRadius, '#e07a3d', '#f5cb75');
        this.emit('mortar_hit');
      } else if (p.kind === 'frost') {
        this.spawnFrostNova(p.targetX, p.targetY, p.splashRadius);
      }
      return;
    }

    const direct =
      (p.targetEnemyId && this.enemies.find((e) => e.id === p.targetEnemyId && !e.dead)) ||
      this.enemies.find((e) => !e.dead && Math.hypot(e.x - p.targetX, e.y - p.targetY) <= e.radius + 14);
    if (direct) {
      this.applyDamage(direct, p.damage, p.armorPierce, sourceTower);
      this.spawnSpark(direct.x, direct.y, '#f5e6c8', 4);
    }
  }

  private applySlow(enemy: EnemyEntity, slowFactor: number, duration: number): void {
    enemy.slowFactor = Math.max(enemy.slowFactor, slowFactor);
    enemy.slowTimer = Math.max(enemy.slowTimer, duration);
  }

  private applyDamage(
    enemy: EnemyEntity,
    rawDamage: number,
    armorPierce: number,
    sourceTower: TowerEntity | null,
  ): void {
    if (enemy.dead || enemy.reachedGoal) return;
    const effectiveArmor = Math.max(0, enemy.armor * (1 - armorPierce));
    const finalDamage = Math.max(1, Math.round(rawDamage * (1 - effectiveArmor)));
    enemy.hp -= finalDamage;
    enemy.hitFlash = 1;

    if (sourceTower) {
      sourceTower.totalDamage += finalDamage;
    }

    if (enemy.hp <= 0) {
      enemy.dead = true;
      this.gold += enemy.reward;
      this.kills += 1;
      if (sourceTower) sourceTower.kills += 1;
      this.spawnExplosion(enemy.x, enemy.y, enemy.isBoss ? 48 : 18, ENEMIES[enemy.type].color, '#f4d98c');
      this.spawnFloatingText(enemy.x, enemy.y - 12, `+${enemy.reward}G`, '#f7dc79', enemy.isBoss ? 1.25 : 0.9);
      this.emit('enemy_kill', enemy.reward);
    }
  }

  private updateMeteors(dt: number): void {
    const remaining: MeteorStrikeEffect[] = [];
    for (const meteor of this.meteors) {
      meteor.progress += dt / 0.42;
      if (meteor.progress >= 1 && !meteor.exploded) {
        meteor.exploded = true;
        this.screenShake = Math.max(this.screenShake, 12);
        this.spawnExplosion(meteor.x, meteor.y, meteor.radius, '#d9502c', '#ffd66b');
        for (const enemy of this.enemies) {
          if (enemy.dead || enemy.reachedGoal) continue;
          const dist = Math.hypot(enemy.x - meteor.x, enemy.y - meteor.y);
          if (dist <= meteor.radius + enemy.radius) {
            this.applyDamage(enemy, meteor.damage, 0.85, null);
          }
        }
        this.emit('meteor_hit');
      } else if (!meteor.exploded) {
        remaining.push(meteor);
      }
    }
    this.meteors = remaining;
  }

  private updateVisualEffects(dt: number): void {
    this.lightningArcs = this.lightningArcs.filter((arc) => {
      arc.life -= dt;
      return arc.life > 0;
    });

    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      if (p.life <= 0) return false;
      if (!p.ring) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
      }
      return true;
    });

    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.life -= dt;
      ft.y += ft.vy * dt;
      return ft.life > 0;
    });
  }

  private checkWaveOrMatchEnd(): void {
    if (this.phase !== 'playing') return;
    if (!this.waveActive) return;

    if (this.pendingSpawns.length === 0 && this.enemies.length === 0) {
      this.waveActive = false;
      const waveDef = WAVES[this.wave - 1];
      if (waveDef) {
        this.gold += waveDef.bonusGold;
        this.spawnFloatingText(
          WORLD_WIDTH / 2,
          120,
          `WAVE ${this.wave} 클리어! +${waveDef.bonusGold}G`,
          '#ffe68a',
          1.15,
        );
      }
      this.emit('wave_clear', this.wave);

      if (this.wave >= WAVES.length) {
        this.phase = 'victory';
        this.emit('victory');
      } else {
        this.nextWaveCountdown = WAVE_INTERMISSION;
      }
    }
  }

  private spawnBuildBurst(x: number, y: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 12,
      maxRadius: 36,
      color,
      life: 0.34,
      maxLife: 0.34,
      gravity: 0,
      ring: true,
    });
    this.spawnSpark(x, y, color, 8);
  }

  private spawnSpark(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (i % 2) * 0.25;
      const speed = 35 + (i % 4) * 26;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 18,
        radius: 2.6 + (i % 3),
        color,
        life: 0.28 + (i % 3) * 0.08,
        maxLife: 0.44,
        gravity: 110,
      });
    }
  }

  private spawnExplosion(x: number, y: number, radius: number, primary: string, secondary: string): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 8,
      maxRadius: radius,
      color: primary,
      life: 0.32,
      maxLife: 0.32,
      gravity: 0,
      ring: true,
    });
    const count = Math.min(18, Math.max(8, Math.round(radius / 5)));
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const speed = 45 + (i % 5) * 28;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 22,
        radius: 3 + (i % 4) * 1.1,
        color: i % 2 === 0 ? primary : secondary,
        life: 0.32 + (i % 3) * 0.1,
        maxLife: 0.52,
        gravity: 130,
      });
    }
  }

  private spawnFrostNova(x: number, y: number, radius: number): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 8,
      maxRadius: radius,
      color: '#7cd7ef',
      life: 0.36,
      maxLife: 0.36,
      gravity: 0,
      ring: true,
    });
    this.spawnSpark(x, y, '#bceeff', 7);
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -26,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale,
    });
  }

  public getHudSnapshot(): HudSnapshot {
    return {
      phase: this.phase,
      mapId: this.map.id,
      mapName: this.map.name,
      gold: this.gold,
      lives: this.lives,
      maxLives: this.maxLives,
      wave: this.wave,
      totalWaves: WAVES.length,
      waveActive: this.waveActive,
      nextWaveCountdown: this.nextWaveCountdown,
      canCallWaveEarly: !this.waveActive && this.wave < WAVES.length,
      earlyCallBonus: this.getEarlyCallBonus(),
      speedMultiplier: this.speedMultiplier,
      meteorCooldown: this.meteorCooldown,
      meteorMaxCooldown: METEOR_COOLDOWN,
      meteorReady: this.meteorCooldown <= 0,
      meteorTargeting: this.meteorTargeting,
      selectedPadId: this.selectedPadId,
      selectedTower: this.getSelectedTower(),
      activeBuildType: this.activeBuildType,
      enemiesRemaining: this.enemies.length + this.pendingSpawns.length,
      kills: this.kills,
      starsEarned: this.getStarsEarned(),
      bannerText: this.bannerText,
    };
  }
}
