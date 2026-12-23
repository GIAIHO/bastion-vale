import { ENEMIES } from '../data/enemies';
import { PAD_RADIUS, ROAD_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from '../data/maps';
import { TOWERS } from '../data/towers';
import type { GameEngine } from '../engine/GameEngine';
import type {
  BuildPad,
  EnemyEntity,
  MapDefinition,
  ProjectileEntity,
  TowerEntity,
  Vec2,
} from '../types/game';

export class CanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private terrainCache: HTMLCanvasElement | null = null;
  private cachedMapId: string | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.resize();
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(WORLD_WIDTH * this.dpr);
    this.canvas.height = Math.round(WORLD_HEIGHT * this.dpr);
    this.cachedMapId = null;
  }

  public clientToWorld(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * WORLD_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * WORLD_HEIGHT;
    return { x, y };
  }

  public render(engine: GameEngine, pointerWorld: Vec2 | null): void {
    if (this.cachedMapId !== engine.map.id || !this.terrainCache) {
      this.buildTerrainCache(engine.map);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Subtle screen shake
    if (engine.screenShake > 0.1) {
      const mag = engine.screenShake;
      const sx = Math.sin(engine.elapsedTime * 75) * mag * 0.65;
      const sy = Math.cos(engine.elapsedTime * 61) * mag * 0.65;
      ctx.translate(sx, sy);
    }

    // 1. Static cached terrain + road
    if (this.terrainCache) {
      ctx.drawImage(this.terrainCache, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }

    // 2. Animated subtle path flow chevrons before wave 1 or between waves
    if (!engine.waveActive && engine.phase === 'playing') {
      this.drawPathFlowChevrons(ctx, engine.map, engine.elapsedTime);
    }

    // 3. Spawn & Citadel landmarks
    this.drawLandmarks(ctx, engine.map, engine.elapsedTime);

    // 4. Build pads
    for (const pad of engine.map.pads) {
      const hasTower = Boolean(engine.getTowerOnPad(pad.id));
      const isSelected = engine.selectedPadId === pad.id;
      const isHighlighted = !hasTower && Boolean(engine.activeBuildType);
      this.drawBuildPad(ctx, pad, hasTower, isSelected, isHighlighted, engine.elapsedTime);
    }

    // 5. Selected tower or build preview range ring
    this.drawRangeOverlays(ctx, engine);

    // 6. Swaying ambient props
    this.drawProps(ctx, engine.map, engine.elapsedTime);

    // 7. Towers
    for (const tower of engine.towers) {
      this.drawTower(ctx, tower, engine.selectedPadId === tower.padId, engine.elapsedTime);
    }

    // 8. Enemies (sorted by y for clean depth overlap)
    const sortedEnemies = [...engine.enemies].sort((a, b) => a.y - b.y);
    for (const enemy of sortedEnemies) {
      this.drawEnemy(ctx, enemy);
    }

    // 9. Projectiles & Lightning
    for (const proj of engine.projectiles) {
      this.drawProjectile(ctx, proj);
    }
    this.drawLightningArcs(ctx, engine);

    // 10. Meteor strikes
    this.drawMeteors(ctx, engine);

    // 11. Particles & Floating Texts
    this.drawParticles(ctx, engine);
    this.drawFloatingTexts(ctx, engine);

    // 12. Meteor targeting reticle
    if (engine.meteorTargeting && pointerWorld) {
      this.drawMeteorReticle(ctx, pointerWorld, engine.elapsedTime);
    }

    ctx.restore();
  }

  private buildTerrainCache(map: MapDefinition): void {
    const offscreen = document.createElement('canvas');
    offscreen.width = Math.round(WORLD_WIDTH * this.dpr);
    offscreen.height = Math.round(WORLD_HEIGHT * this.dpr);
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    ctx.scale(this.dpr, this.dpr);

    // Rich sunlit meadow base gradient
    const bgGrad = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    bgGrad.addColorStop(0, map.theme.meadowLight);
    bgGrad.addColorStop(0.5, map.theme.meadowBase);
    bgGrad.addColorStop(1, map.theme.meadowDark);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Organic highland contour hills (soft tactile depth, zero grid lines)
    ctx.fillStyle = 'rgba(255, 248, 220, 0.06)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(
        70 + ((i * 113) % 420),
        90 + ((i * 147) % 620),
        115 + (i % 3) * 38,
        75 + (i % 2) * 32,
        i * 0.6,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(20, 34, 20, 0.08)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(
        100 + ((i * 139) % 360),
        120 + ((i * 163) % 580),
        95 + (i % 2) * 40,
        62 + (i % 3) * 20,
        -i * 0.4,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Subtle meadow grass tufts
    ctx.strokeStyle = 'rgba(32, 54, 30, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 75; i++) {
      const gx = (i * 73 + 29) % (WORLD_WIDTH - 24) + 12;
      const gy = (i * 97 + 41) % (WORLD_HEIGHT - 24) + 12;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 6);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 3, gy - 5);
      ctx.stroke();
    }

    // Draw winding highland roads (layered shadow -> cobble edge -> packed earth -> center highlight)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const tracePaths = () => {
      for (const path of map.paths) {
        ctx.beginPath();
        ctx.moveTo(path[0].x, path[0].y);
        for (let i = 1; i < path.length; i++) {
          ctx.lineTo(path[i].x, path[i].y);
        }
        ctx.stroke();
      }
    };

    // Road drop shadow
    ctx.save();
    ctx.translate(0, 4);
    ctx.strokeStyle = 'rgba(24, 34, 22, 0.32)';
    ctx.lineWidth = ROAD_WIDTH + 10;
    tracePaths();
    ctx.restore();

    // Stone border
    ctx.strokeStyle = map.theme.roadEdge;
    ctx.lineWidth = ROAD_WIDTH + 6;
    tracePaths();

    // Main packed sand/stone fill
    ctx.strokeStyle = map.theme.roadFill;
    ctx.lineWidth = ROAD_WIDTH - 2;
    tracePaths();

    // Subtle center cart-track highlight
    ctx.strokeStyle = 'rgba(247, 238, 218, 0.28)';
    ctx.lineWidth = ROAD_WIDTH * 0.42;
    tracePaths();

    // Scattered road pebbles
    ctx.fillStyle = 'rgba(116, 98, 72, 0.24)';
    for (const path of map.paths) {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        const steps = Math.max(2, Math.floor(segLen / 22));
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps;
          const px = a.x + (b.x - a.x) * t + Math.sin(i * 7 + s * 5) * 11;
          const py = a.y + (b.y - a.y) * t + Math.cos(i * 5 + s * 9) * 11;
          ctx.beginPath();
          ctx.ellipse(px, py, 3.2, 2.1, s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Soft diorama border vignette
    const vig = ctx.createRadialGradient(
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      WORLD_WIDTH * 0.35,
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      WORLD_HEIGHT * 0.65,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(18, 25, 18, 0.26)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    this.terrainCache = offscreen;
    this.cachedMapId = map.id;
  }

  private drawPathFlowChevrons(ctx: CanvasRenderingContext2D, map: MapDefinition, time: number): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(124, 96, 56, 0.45)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const path of map.paths) {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (len < 65) continue;
        const angle = Math.atan2(dy, dx);
        const t = ((time * 0.35 + i * 0.27) % 1) * 0.72 + 0.14;
        const cx = a.x + dx * t;
        const cy = a.y + dy * t;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(-5, -5);
        ctx.lineTo(2, 0);
        ctx.lineTo(-5, 5);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawLandmarks(ctx: CanvasRenderingContext2D, map: MapDefinition, time: number): void {
    const start = map.paths[0][0];
    const startNext = map.paths[0][1];
    const entryX = Math.max(30, Math.min(WORLD_WIDTH - 30, start.x));
    const entryY = Math.max(24, Math.min(WORLD_HEIGHT - 30, start.y + 30));

    // Enemy spawn war-banner marker
    ctx.save();
    const pulse = 0.85 + Math.sin(time * 3.5) * 0.15;
    ctx.fillStyle = 'rgba(185, 72, 59, 0.25)';
    ctx.beginPath();
    ctx.arc(entryX, entryY, 17 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b9483b';
    ctx.strokeStyle = '#2d1c19';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(entryX, entryY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const dirAngle = Math.atan2(startNext.y - start.y, startNext.x - start.x);
    ctx.translate(entryX, entryY);
    ctx.rotate(dirAngle);
    ctx.fillStyle = '#f8ecd6';
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-3.5, -4.5);
    ctx.lineTo(-3.5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Citadel Gatehouse at the end of the path
    const goal = map.paths[0][map.paths[0].length - 1];
    ctx.save();
    ctx.translate(goal.x, goal.y);

    // Shadow
    ctx.fillStyle = 'rgba(16, 22, 16, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 34, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone fortress walls
    ctx.fillStyle = '#dfd5c0';
    ctx.strokeStyle = '#33302a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-28, -16, 56, 30, 6);
    ctx.fill();
    ctx.stroke();

    // Crenellations
    for (let i = -24; i <= 16; i += 13) {
      ctx.fillStyle = '#ebe3d0';
      ctx.fillRect(i, -23, 9, 9);
      ctx.strokeRect(i, -23, 9, 9);
    }

    // Wooden arched gate
    ctx.fillStyle = '#5c402c';
    ctx.beginPath();
    ctx.arc(0, 14, 11, Math.PI, 0);
    ctx.lineTo(11, 14);
    ctx.lineTo(-11, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold bastion pennant
    const wave = Math.sin(time * 4.2) * 2.5;
    ctx.strokeStyle = '#3d342a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(0, -40);
    ctx.stroke();

    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(17, -36 + wave);
    ctx.lineTo(0, -30);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawProps(ctx: CanvasRenderingContext2D, map: MapDefinition, time: number): void {
    for (const prop of map.props) {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.scale(prop.scale, prop.scale);

      if (prop.kind === 'pine') {
        const sway = Math.sin(time * 1.4 + prop.seed) * 1.6;
        // Shadow
        ctx.fillStyle = 'rgba(20, 32, 20, 0.28)';
        ctx.beginPath();
        ctx.ellipse(3, 6, 13, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Layered alpine pine foliage
        ctx.fillStyle = '#2d4c31';
        ctx.beginPath();
        ctx.arc(sway * 0.4, 0, 12.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#3c663f';
        ctx.beginPath();
        ctx.arc(sway * 0.7 - 1.5, -2.5, 9.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#558253';
        ctx.beginPath();
        ctx.arc(sway - 2.5, -4.5, 5.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'rock') {
        ctx.fillStyle = 'rgba(20, 28, 20, 0.25)';
        ctx.beginPath();
        ctx.ellipse(2, 4, 10, 6.5, 0.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#7e837c';
        ctx.beginPath();
        ctx.ellipse(0, 0, 9.5, 7, -0.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#9ea49b';
        ctx.beginPath();
        ctx.ellipse(-2.5, -2, 5, 3.3, -0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'ruin') {
        ctx.fillStyle = 'rgba(20, 28, 20, 0.25)';
        ctx.fillRect(-7, -3, 18, 12);
        ctx.fillStyle = '#a89f8e';
        ctx.strokeStyle = '#544e44';
        ctx.lineWidth = 1.4;
        ctx.fillRect(-9, -6, 16, 10);
        ctx.strokeRect(-9, -6, 16, 10);
        ctx.fillStyle = '#bfb6a4';
        ctx.fillRect(-6, -4, 6, 4);
      } else {
        // Wildflowers
        ctx.fillStyle = '#f2e4a7';
        ctx.beginPath();
        ctx.arc(-3, -2, 2.1, 0, Math.PI * 2);
        ctx.arc(3, 2, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e89b6c';
        ctx.beginPath();
        ctx.arc(2, -3, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawBuildPad(
    ctx: CanvasRenderingContext2D,
    pad: BuildPad,
    hasTower: boolean,
    isSelected: boolean,
    isHighlighted: boolean,
    time: number,
  ): void {
    ctx.save();
    ctx.translate(pad.x, pad.y);

    // Subtle stone foundation socket
    ctx.fillStyle = 'rgba(24, 34, 24, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 3, PAD_RADIUS + 2, PAD_RADIUS - 1, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hasTower ? '#8d8676' : '#a79f8b';
    ctx.strokeStyle = isSelected || isHighlighted ? '#f0c75e' : '#5f594c';
    ctx.lineWidth = isSelected || isHighlighted ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, PAD_RADIUS - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!hasTower) {
      // Inner carved recess
      ctx.fillStyle = '#928a77';
      ctx.beginPath();
      ctx.arc(0, 0, PAD_RADIUS - 7, 0, Math.PI * 2);
      ctx.fill();

      // Plus chisel icon
      const pulse = isHighlighted || isSelected ? 0.8 + Math.sin(time * 6) * 0.2 : 0.55;
      ctx.strokeStyle = isHighlighted || isSelected ? `rgba(255, 232, 146, ${pulse})` : 'rgba(235, 227, 208, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 6);
      ctx.stroke();

      if (isHighlighted || isSelected) {
        ctx.strokeStyle = 'rgba(245, 207, 102, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, PAD_RADIUS + 3 + Math.sin(time * 5.5) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawRangeOverlays(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const selectedTower = engine.getSelectedTower();
    if (selectedTower) {
      const stats = TOWERS[selectedTower.type].levels[selectedTower.level];
      this.drawRangeCircle(ctx, selectedTower.x, selectedTower.y, stats.range, TOWERS[selectedTower.type].accent);
      return;
    }

    if (engine.selectedPadId && engine.activeBuildType) {
      const pad = engine.getPadById(engine.selectedPadId);
      if (pad) {
        const stats = TOWERS[engine.activeBuildType].levels[0];
        this.drawRangeCircle(ctx, pad.x, pad.y, stats.range, TOWERS[engine.activeBuildType].accent);
      }
    }
  }

  private drawRangeCircle(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    accent: string,
  ): void {
    ctx.save();
    ctx.fillStyle = 'rgba(248, 240, 218, 0.13)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawTower(
    ctx: CanvasRenderingContext2D,
    tower: TowerEntity,
    selected: boolean,
    time: number,
  ): void {
    ctx.save();
    ctx.translate(tower.x, tower.y);

    // Selection ring
    if (selected) {
      ctx.strokeStyle = '#f5d26b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, PAD_RADIUS + 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Tower plinth shadow
    ctx.fillStyle = 'rgba(20, 26, 20, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 5, 19, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone base tier styling
    const baseFill = tower.level === 2 ? '#e3d7bd' : tower.level === 1 ? '#cfc5b0' : '#b7ad98';
    ctx.fillStyle = baseFill;
    ctx.strokeStyle = '#2f2d28';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const kick = tower.recoil * 3.5;

    if (tower.type === 'archer') {
      // Timber/gilded inner deck
      ctx.fillStyle = tower.level === 2 ? '#9a6e38' : '#7b5432';
      ctx.beginPath();
      ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(tower.angle);
      ctx.translate(-kick, 0);
      // Crossbow / heavy bow limbs
      ctx.strokeStyle = tower.level === 2 ? '#f3c65f' : '#e6d3ad';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(4, 0, 11, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      // Rail & arrow
      ctx.strokeStyle = '#2c221b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(13, 0);
      ctx.stroke();
      ctx.fillStyle = '#f4efe2';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(10, -3.5);
      ctx.lineTo(10, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (tower.type === 'mortar') {
      ctx.fillStyle = '#574e47';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(tower.angle);
      ctx.translate(-kick * 1.4, 0);

      const drawBarrel = (offsetY: number, width: number) => {
        ctx.fillStyle = tower.level === 2 ? '#34383d' : '#4a433e';
        ctx.strokeStyle = '#1f1d1b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-7, offsetY - width / 2, 22, width, 3);
        ctx.fill();
        ctx.stroke();
        // Brass band
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(6, offsetY - width / 2, 4, width);
      };

      if (tower.level === 2) {
        drawBarrel(-4.5, 6.2);
        drawBarrel(4.5, 6.2);
      } else {
        drawBarrel(0, tower.level === 1 ? 10 : 8.5);
      }
      ctx.restore();
    } else if (tower.type === 'frost') {
      // Ice rune ring
      ctx.fillStyle = '#315463';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();

      const bob = Math.sin(time * 3.2 + tower.x) * 2;
      ctx.save();
      ctx.translate(0, -2 + bob);
      // Floating frost prism
      ctx.fillStyle = '#7bd3ec';
      ctx.strokeStyle = '#1d4554';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -12 - tower.level * 1.5);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#dff8ff';
      ctx.beginPath();
      ctx.moveTo(0, -9 - tower.level);
      ctx.lineTo(4, -1);
      ctx.lineTo(0, 4);
      ctx.lineTo(-4, -1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (tower.type === 'storm') {
      // Copper coil deck
      ctx.fillStyle = '#483b2c';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();

      // Concentric copper windings
      ctx.strokeStyle = '#c87c38';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();

      // Glowing gold-electric conductor orb
      const pulse = 5.5 + Math.sin(time * 7 + tower.y) * 1.1 + tower.level * 0.9;
      ctx.fillStyle = '#f5cc58';
      ctx.strokeStyle = '#2d2419';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -2, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(-1.5, -3.5, pulse * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    // Level indicator pips along bottom rim
    const pipCount = tower.level + 1;
    const pipSpacing = 7;
    const startX = -((pipCount - 1) * pipSpacing) / 2;
    for (let i = 0; i < pipCount; i++) {
      ctx.fillStyle = tower.level === 2 ? '#f7d263' : '#f4eee0';
      ctx.strokeStyle = '#2b2722';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(startX + i * pipSpacing, 15, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, enemy: EnemyEntity): void {
    const def = ENEMIES[enemy.type];
    const bob = Math.abs(Math.sin(enemy.animPhase)) * (enemy.isBoss ? 2.5 : 3.2);

    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    // Shadow
    ctx.fillStyle = 'rgba(18, 26, 18, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, enemy.radius * 0.55, enemy.radius * 0.95, enemy.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Frost ring if slowed
    if (enemy.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(116, 214, 240, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius + 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(0, -bob);

    // Main body
    ctx.fillStyle = enemy.hitFlash > 0.2 ? '#fff4d8' : enemy.slowTimer > 0 ? '#68b7cc' : def.color;
    ctx.strokeStyle = def.trimColor;
    ctx.lineWidth = enemy.isBoss ? 3 : 2.1;

    if (enemy.type === 'ironclad') {
      // Broad armored shield-knight silhouette
      ctx.beginPath();
      ctx.roundRect(-enemy.radius, -enemy.radius * 0.85, enemy.radius * 2, enemy.radius * 1.75, 5);
      ctx.fill();
      ctx.stroke();

      // Helmet visor slit
      ctx.fillStyle = '#1f2428';
      ctx.fillRect(-7, -3, 14, 3.2);
    } else if (enemy.type === 'boss') {
      // Crowned Siege Titan
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Golden war horns
      ctx.fillStyle = '#e5bd5a';
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.lineTo(-22, -20);
      ctx.lineTo(-7, -15);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(14, -8);
      ctx.lineTo(22, -20);
      ctx.lineTo(7, -15);
      ctx.closePath();
      ctx.fill();

      // Fierce eyes
      ctx.fillStyle = '#ffe588';
      ctx.beginPath();
      ctx.arc(-6, -2, 2.8, 0, Math.PI * 2);
      ctx.arc(6, -2, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.type === 'mender') {
      // Hooded emerald healer
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Healing cross emblem
      ctx.fillStyle = '#e6fff4';
      ctx.fillRect(-2, -6, 4, 12);
      ctx.fillRect(-6, -2, 12, 4);
    } else {
      // Scout or Grunt
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eyes facing movement direction
      const lookX = enemy.vx * 3;
      const lookY = enemy.vy * 3;
      ctx.fillStyle = '#f9f3dc';
      ctx.beginPath();
      ctx.arc(lookX - 3, lookY - 1, 2.1, 0, Math.PI * 2);
      ctx.arc(lookX + 3, lookY - 1, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // HP Bar (always shown for bosses or when damaged)
    if (enemy.hp < enemy.maxHp || enemy.isBoss) {
      const barW = enemy.isBoss ? 44 : 26;
      const barH = enemy.isBoss ? 5.5 : 4;
      const bx = -barW / 2;
      const by = -enemy.radius - 10;
      const pct = Math.max(0, enemy.hp / enemy.maxHp);

      ctx.fillStyle = 'rgba(20, 22, 20, 0.78)';
      ctx.beginPath();
      ctx.roundRect(bx - 1, by - 1, barW + 2, barH + 2, 2);
      ctx.fill();

      ctx.fillStyle = pct > 0.5 ? '#72c258' : pct > 0.25 ? '#e4b242' : '#d95448';
      ctx.fillRect(bx, by, barW * pct, barH);
    }

    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: ProjectileEntity): void {
    ctx.save();
    if (p.kind === 'mortar') {
      // Ground shadow showing parabolic elevation
      const groundX = p.startX + (p.targetX - p.startX) * p.progress;
      const groundY = p.startY + (p.targetY - p.startY) * p.progress;
      ctx.fillStyle = 'rgba(18, 22, 18, 0.28)';
      ctx.beginPath();
      ctx.ellipse(groundX, groundY, 6, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cannonball
      ctx.fillStyle = '#2d2926';
      ctx.strokeStyle = '#d9843b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'frost') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = '#9fe9ff';
      ctx.strokeStyle = '#2b6f85';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(0, -4.5);
      ctx.lineTo(-7, 0);
      ctx.lineTo(0, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Crisp arrow
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.strokeStyle = '#4e3521';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(6, 0);
      ctx.stroke();

      ctx.fillStyle = '#f6efe0';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(4, -2.8);
      ctx.lineTo(4, 2.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLightningArcs(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    for (const arc of engine.lightningArcs) {
      if (arc.points.length < 2) continue;
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const drawJagged = (width: number, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(arc.points[0].x, arc.points[0].y);
        for (let i = 1; i < arc.points.length; i++) {
          const prev = arc.points[i - 1];
          const curr = arc.points[i];
          const midX = (prev.x + curr.x) / 2 + Math.sin(i * 19 + arc.life * 60) * 10;
          const midY = (prev.y + curr.y) / 2 + Math.cos(i * 13 + arc.life * 60) * 10;
          ctx.lineTo(midX, midY);
          ctx.lineTo(curr.x, curr.y);
        }
        ctx.stroke();
      };

      drawJagged(5.5, arc.color);
      drawJagged(2.2, '#ffffff');
      ctx.restore();
    }
  }

  private drawMeteors(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    for (const meteor of engine.meteors) {
      ctx.save();
      // Impact warning zone
      ctx.fillStyle = `rgba(217, 74, 44, ${0.14 + meteor.progress * 0.22})`;
      ctx.strokeStyle = 'rgba(247, 198, 92, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(meteor.x, meteor.y, meteor.radius * (0.4 + meteor.progress * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Falling fireball
      const skyX = meteor.x + (1 - meteor.progress) * 150;
      const skyY = meteor.y - (1 - meteor.progress) * 320;

      const trailGrad = ctx.createLinearGradient(skyX, skyY, skyX + 46, skyY - 96);
      trailGrad.addColorStop(0, 'rgba(255, 212, 102, 0.95)');
      trailGrad.addColorStop(0.5, 'rgba(217, 82, 44, 0.65)');
      trailGrad.addColorStop(1, 'rgba(217, 82, 44, 0)');
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(skyX, skyY);
      ctx.lineTo(skyX + 44, skyY - 92);
      ctx.stroke();

      ctx.fillStyle = '#fff0b3';
      ctx.beginPath();
      ctx.arc(skyX, skyY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawMeteorReticle(ctx: CanvasRenderingContext2D, pos: Vec2, time: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(217, 80, 44, 0.18)';
    ctx.strokeStyle = '#f5c75d';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 28;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(pos.x - 14, pos.y);
    ctx.lineTo(pos.x + 14, pos.y);
    ctx.moveTo(pos.x, pos.y - 14);
    ctx.lineTo(pos.x, pos.y + 14);
    ctx.stroke();
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    for (const p of engine.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.ring && p.maxRadius) {
        const progress = 1 - alpha;
        const r = p.radius + (p.maxRadius - p.radius) * progress;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, 4 * alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of engine.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(14 * ft.scale)}px "Pretendard", "Noto Sans KR", system-ui, sans-serif`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(20, 24, 20, 0.85)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }
}
