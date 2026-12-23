import { MAPS } from '../data/maps';
import { SELL_REFUND_RATIO, TOWER_LIST, TOWERS } from '../data/towers';
import { SoundEngine } from '../audio/SoundEngine';
import { GameEngine } from '../engine/GameEngine';
import { platform } from '../platform/platform';
import { CanvasRenderer } from '../render/CanvasRenderer';
import type { HudSnapshot, StageProgress, TargetPriority, TowerType, Vec2 } from '../types/game';
import { TOWER_ICONS } from './towerIcons';

const PRIORITY_LABELS: Record<TargetPriority, string> = {
  first: '선두',
  strong: '강함',
  close: '근접',
};

const DIFFICULTY_LABELS: Record<1 | 2 | 3, string> = {
  1: '보통',
  2: '어려움',
  3: '격전',
};

export class GameController {
  private engine: GameEngine;
  private renderer: CanvasRenderer;
  private sound: SoundEngine;
  private progress: Record<string, StageProgress>;
  private selectedMapId = MAPS[0].id;
  private pointerWorld: Vec2 | null = null;
  private rafId = 0;
  private lastTimestamp = 0;
  private lastHudKey = '';

  // Cached DOM nodes
  private canvas: HTMLCanvasElement;
  private livesValue: HTMLElement;
  private goldValue: HTMLElement;
  private waveValue: HTMLElement;
  private btnSpeed: HTMLButtonElement;
  private btnMute: HTMLButtonElement;
  private btnPause: HTMLButtonElement;
  private waveBanner: HTMLElement;
  private targetingBanner: HTMLElement;
  private btnCancelMeteor: HTMLButtonElement;
  private menuOverlay: HTMLElement;
  private stageList: HTMLElement;
  private btnStartStage: HTMLButtonElement;
  private modalOverlay: HTMLElement;
  private modalStars: HTMLElement;
  private modalTitle: HTMLElement;
  private modalDesc: HTMLElement;
  private modalStats: HTMLElement;
  private btnModalPrimary: HTMLButtonElement;
  private btnModalRetry: HTMLButtonElement;
  private btnModalMenu: HTMLButtonElement;
  private buildPanel: HTMLElement;
  private inspectorPanel: HTMLElement;
  private btnNextWave: HTMLButtonElement;
  private btnMeteor: HTMLButtonElement;
  private meteorFill: HTMLElement;
  private meteorLabel: HTMLElement;
  private towerDock: HTMLElement;
  private deckHint: HTMLElement;
  private inspName: HTMLElement;
  private inspLevel: HTMLElement;
  private inspKills: HTMLElement;
  private inspStats: HTMLElement;
  private btnCloseInspector: HTMLButtonElement;
  private btnPriority: HTMLButtonElement;
  private btnUpgrade: HTMLButtonElement;
  private btnSell: HTMLButtonElement;

  private towerButtons = new Map<TowerType, HTMLButtonElement>();

  constructor() {
    this.canvas = this.requireEl<HTMLCanvasElement>('game-canvas');
    this.livesValue = this.requireEl('lives-value');
    this.goldValue = this.requireEl('gold-value');
    this.waveValue = this.requireEl('wave-value');
    this.btnSpeed = this.requireEl<HTMLButtonElement>('btn-speed');
    this.btnMute = this.requireEl<HTMLButtonElement>('btn-mute');
    this.btnPause = this.requireEl<HTMLButtonElement>('btn-pause');
    this.waveBanner = this.requireEl('wave-banner');
    this.targetingBanner = this.requireEl('targeting-banner');
    this.btnCancelMeteor = this.requireEl<HTMLButtonElement>('btn-cancel-meteor');
    this.menuOverlay = this.requireEl('menu-overlay');
    this.stageList = this.requireEl('stage-list');
    this.btnStartStage = this.requireEl<HTMLButtonElement>('btn-start-stage');
    this.modalOverlay = this.requireEl('modal-overlay');
    this.modalStars = this.requireEl('modal-stars');
    this.modalTitle = this.requireEl('modal-title');
    this.modalDesc = this.requireEl('modal-desc');
    this.modalStats = this.requireEl('modal-stats');
    this.btnModalPrimary = this.requireEl<HTMLButtonElement>('btn-modal-primary');
    this.btnModalRetry = this.requireEl<HTMLButtonElement>('btn-modal-retry');
    this.btnModalMenu = this.requireEl<HTMLButtonElement>('btn-modal-menu');
    this.buildPanel = this.requireEl('build-panel');
    this.inspectorPanel = this.requireEl('inspector-panel');
    this.btnNextWave = this.requireEl<HTMLButtonElement>('btn-next-wave');
    this.btnMeteor = this.requireEl<HTMLButtonElement>('btn-meteor');
    this.meteorFill = this.requireEl('meteor-fill');
    this.meteorLabel = this.requireEl('meteor-label');
    this.towerDock = this.requireEl('tower-dock');
    this.deckHint = this.requireEl('deck-hint');
    this.inspName = this.requireEl('insp-name');
    this.inspLevel = this.requireEl('insp-level');
    this.inspKills = this.requireEl('insp-kills');
    this.inspStats = this.requireEl('insp-stats');
    this.btnCloseInspector = this.requireEl<HTMLButtonElement>('btn-close-inspector');
    this.btnPriority = this.requireEl<HTMLButtonElement>('btn-priority');
    this.btnUpgrade = this.requireEl<HTMLButtonElement>('btn-upgrade');
    this.btnSell = this.requireEl<HTMLButtonElement>('btn-sell');

    this.engine = new GameEngine(this.selectedMapId);
    this.renderer = new CanvasRenderer(this.canvas);
    this.sound = new SoundEngine();
    this.progress = platform.loadProgress();

    this.buildTowerDock();
    this.renderStageList();
    this.bindEvents();
    this.syncUi(true);
    this.startLoop();
  }

  private requireEl<T extends HTMLElement>(id: string): T {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing required element #${id}`);
    return el as T;
  }

  private buildTowerDock(): void {
    this.towerDock.innerHTML = '';
    for (const type of TOWER_LIST) {
      const def = TOWERS[type];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `btn-tower-${type}`;
      btn.className = 'tower-card';
      btn.innerHTML = `
        <span class="tower-card-icon">${TOWER_ICONS[type]}</span>
        <span class="tower-card-name">${def.shortName}</span>
        <span class="tower-card-cost">${def.levels[0].cost}G</span>
      `;
      btn.addEventListener('click', () => {
        this.sound.unlock();
        if (this.engine.selectBuildType(type)) {
          platform.haptic('light');
        }
        this.syncUi(true);
      });
      this.towerDock.appendChild(btn);
      this.towerButtons.set(type, btn);
    }
  }

  private renderStageList(): void {
    this.stageList.innerHTML = '';
    for (const map of MAPS) {
      const saved = this.progress[map.id];
      const stars = saved?.bestStars ?? 0;
      const card = document.createElement('button');
      card.type = 'button';
      card.id = `stage-${map.id}`;
      card.className = `stage-card${map.id === this.selectedMapId ? ' selected' : ''}`;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', String(map.id === this.selectedMapId));

      const starHtml = [1, 2, 3]
        .map((n) => `<span class="${n <= stars ? '' : 'dim'}">★</span>`)
        .join('');

      card.innerHTML = `
        <span class="stage-card-main">
          <span class="stage-card-title">
            ${map.name}
            <span class="stage-diff">${DIFFICULTY_LABELS[map.difficulty]}</span>
          </span>
          <span class="stage-card-sub">${map.subtitle}</span>
        </span>
        <span class="stage-stars" aria-label="최고 별점 ${stars}개">${starHtml}</span>
      `;

      card.addEventListener('click', () => {
        this.selectedMapId = map.id;
        this.engine.resetStage(map.id, 'menu');
        this.renderStageList();
        this.syncUi(true);
      });
      this.stageList.appendChild(card);
    }
  }

  private bindEvents(): void {
    // Pointer events unify touch & mouse cleanly for both mobile and web testing
    this.canvas.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      const world = this.renderer.clientToWorld(e.clientX, e.clientY);
      this.pointerWorld = world;
      if (this.engine.handleFieldTap(world.x, world.y)) {
        platform.haptic('light');
      }
      this.syncUi(true);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.engine.meteorTargeting) {
        this.pointerWorld = this.renderer.clientToWorld(e.clientX, e.clientY);
      }
    });

    this.btnStartStage.addEventListener('click', () => {
      this.sound.unlock();
      this.engine.resetStage(this.selectedMapId, 'playing');
      platform.haptic('medium');
      this.syncUi(true);
    });

    this.btnNextWave.addEventListener('click', () => {
      this.sound.unlock();
      if (this.engine.startNextWave()) {
        platform.haptic('medium');
      }
      this.syncUi(true);
    });

    this.btnMeteor.addEventListener('click', () => {
      this.sound.unlock();
      this.engine.toggleMeteorTargeting();
      platform.haptic('light');
      this.syncUi(true);
    });

    this.btnCancelMeteor.addEventListener('click', () => {
      this.engine.meteorTargeting = false;
      this.syncUi(true);
    });

    this.btnSpeed.addEventListener('click', () => {
      this.engine.toggleSpeed();
      platform.haptic('light');
      this.syncUi(true);
    });

    this.btnMute.addEventListener('click', () => {
      const muted = this.sound.toggleMute();
      this.btnMute.textContent = muted ? '🔇' : '🔊';
    });

    this.btnPause.addEventListener('click', () => {
      if (this.engine.phase === 'playing' || this.engine.phase === 'paused') {
        this.engine.togglePause();
        this.syncUi(true);
      }
    });

    this.btnCloseInspector.addEventListener('click', () => {
      this.engine.selectedPadId = null;
      this.syncUi(true);
    });

    this.btnPriority.addEventListener('click', () => {
      this.engine.cycleSelectedTowerPriority();
      platform.haptic('light');
      this.syncUi(true);
    });

    this.btnUpgrade.addEventListener('click', () => {
      this.sound.unlock();
      if (this.engine.upgradeSelectedTower()) {
        platform.haptic('medium');
      }
      this.syncUi(true);
    });

    this.btnSell.addEventListener('click', () => {
      this.sound.unlock();
      if (this.engine.sellSelectedTower()) {
        platform.haptic('light');
      }
      this.syncUi(true);
    });

    this.btnModalPrimary.addEventListener('click', () => {
      if (this.engine.phase === 'paused') {
        this.engine.togglePause();
      } else {
        // Advance to next stage on victory, or retry on defeat
        const currentIndex = MAPS.findIndex((m) => m.id === this.engine.map.id);
        const nextMap =
          this.engine.phase === 'victory' && currentIndex >= 0 && currentIndex < MAPS.length - 1
            ? MAPS[currentIndex + 1]
            : this.engine.map;
        this.selectedMapId = nextMap.id;
        this.engine.resetStage(nextMap.id, 'playing');
      }
      this.syncUi(true);
    });

    this.btnModalRetry.addEventListener('click', () => {
      this.engine.resetStage(this.engine.map.id, 'playing');
      this.syncUi(true);
    });

    this.btnModalMenu.addEventListener('click', () => {
      this.engine.resetStage(this.selectedMapId, 'menu');
      this.renderStageList();
      this.syncUi(true);
    });

    window.addEventListener('resize', () => {
      this.renderer.resize();
    });

    // Pause cleanly if mobile app / tab moves to background
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.engine.phase === 'playing') {
        this.engine.togglePause();
        this.syncUi(true);
      }
    });
  }

  private startLoop(): void {
    const tick = (timestamp: number) => {
      if (this.lastTimestamp === 0) this.lastTimestamp = timestamp;
      const dt = Math.min(0.05, Math.max(0, (timestamp - this.lastTimestamp) / 1000));
      this.lastTimestamp = timestamp;

      this.engine.step(dt);
      this.processEngineEvents();
      this.renderer.render(this.engine, this.pointerWorld);
      this.syncUi(false);

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private processEngineEvents(): void {
    const events = this.engine.consumeEvents();
    for (const ev of events) {
      this.sound.play(ev.type);
      if (ev.type === 'meteor_hit' || ev.type === 'enemy_leak') {
        platform.haptic('heavy');
      }
      if (ev.type === 'victory') {
        this.progress = platform.saveStageResult(
          this.engine.map.id,
          this.engine.getStarsEarned(),
          this.engine.wave,
          true,
        );
        this.renderStageList();
        this.syncUi(true);
      } else if (ev.type === 'defeat') {
        this.progress = platform.saveStageResult(this.engine.map.id, 0, this.engine.wave, false);
        this.renderStageList();
        this.syncUi(true);
      }
    }
  }

  private syncUi(force: boolean): void {
    const snap = this.engine.getHudSnapshot();
    const key = [
      snap.phase,
      snap.gold,
      snap.lives,
      snap.wave,
      snap.waveActive,
      Math.ceil(snap.nextWaveCountdown),
      snap.speedMultiplier,
      Math.ceil(snap.meteorCooldown),
      snap.meteorTargeting,
      snap.selectedPadId ?? '',
      snap.selectedTower?.level ?? -1,
      snap.selectedTower?.priority ?? '',
      snap.selectedTower?.kills ?? -1,
      snap.activeBuildType ?? '',
      snap.enemiesRemaining,
      snap.bannerText ?? '',
    ].join('|');

    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    // Top HUD
    this.livesValue.textContent = String(snap.lives);
    this.goldValue.textContent = String(snap.gold);
    this.waveValue.textContent = `${snap.wave}/${snap.totalWaves}`;
    this.btnSpeed.textContent = `${snap.speedMultiplier}x`;
    this.btnSpeed.classList.toggle('active', snap.speedMultiplier === 2);

    // Banners
    if (snap.meteorTargeting) {
      this.targetingBanner.classList.remove('hidden');
      this.waveBanner.classList.add('hidden');
    } else {
      this.targetingBanner.classList.add('hidden');
      if (snap.bannerText && snap.phase === 'playing') {
        this.waveBanner.textContent = snap.bannerText;
        this.waveBanner.classList.remove('hidden');
      } else {
        this.waveBanner.classList.add('hidden');
      }
    }

    // Overlays
    this.menuOverlay.classList.toggle('hidden', snap.phase !== 'menu');
    const showModal = snap.phase === 'paused' || snap.phase === 'victory' || snap.phase === 'defeat';
    this.modalOverlay.classList.toggle('hidden', !showModal);
    if (showModal) {
      this.renderModal(snap);
    }

    // Bottom Deck: Inspector vs Build Dock
    if (snap.selectedTower) {
      this.buildPanel.classList.add('hidden');
      this.inspectorPanel.classList.remove('hidden');
      this.renderInspector(snap);
    } else {
      this.inspectorPanel.classList.add('hidden');
      this.buildPanel.classList.remove('hidden');
      this.renderBuildDock(snap);
    }
  }

  private renderBuildDock(snap: HudSnapshot): void {
    // Wave button
    if (snap.wave === 0) {
      this.btnNextWave.disabled = false;
      this.btnNextWave.classList.remove('early');
      this.btnNextWave.textContent = '▶ 웨이브 1 시작';
    } else if (snap.waveActive) {
      this.btnNextWave.disabled = true;
      this.btnNextWave.classList.remove('early');
      this.btnNextWave.textContent = `전투 중 · 적 ${snap.enemiesRemaining}`;
    } else if (snap.wave < snap.totalWaves) {
      this.btnNextWave.disabled = false;
      this.btnNextWave.classList.add('early');
      const sec = Math.max(1, Math.ceil(snap.nextWaveCountdown));
      this.btnNextWave.textContent = `⚡ 다음 웨이브 (${sec}s · +${snap.earlyCallBonus}G)`;
    } else {
      this.btnNextWave.disabled = true;
      this.btnNextWave.textContent = '최종 웨이브 완료';
    }

    // Meteor skill button
    this.btnMeteor.disabled = !snap.meteorReady;
    this.btnMeteor.classList.toggle('ready', snap.meteorReady && !snap.meteorTargeting);
    this.btnMeteor.classList.toggle('targeting', snap.meteorTargeting);
    const pct = snap.meteorReady
      ? 100
      : Math.round(((snap.meteorMaxCooldown - snap.meteorCooldown) / snap.meteorMaxCooldown) * 100);
    this.meteorFill.style.width = `${pct}%`;
    this.meteorLabel.textContent = snap.meteorTargeting
      ? '🎯 지점 탭'
      : snap.meteorReady
        ? '☄ 유성 포격'
        : `☄ 충전 ${Math.ceil(snap.meteorCooldown)}s`;

    // Tower cards
    for (const type of TOWER_LIST) {
      const btn = this.towerButtons.get(type);
      if (!btn) continue;
      const cost = TOWERS[type].levels[0].cost;
      btn.classList.toggle('selected', snap.activeBuildType === type);
      btn.classList.toggle('unaffordable', snap.gold < cost);
    }

    // Contextual mobile hint
    if (snap.selectedPadId) {
      this.deckHint.textContent = '선택한 석조 발판에 배치할 타워를 탭하세요';
    } else if (snap.activeBuildType) {
      const def = TOWERS[snap.activeBuildType];
      this.deckHint.textContent = `${def.name} 배치 모드 — 빈 발판을 탭하세요 (${def.role})`;
    } else {
      this.deckHint.textContent = '발판 탭 또는 타워 선택 후 배치 · 타워 탭 시 강화/판매';
    }
  }

  private renderInspector(snap: HudSnapshot): void {
    const tower = snap.selectedTower;
    if (!tower) return;

    const def = TOWERS[tower.type];
    const curr = def.levels[tower.level];
    const next = tower.level < 2 ? def.levels[tower.level + 1] : null;

    this.inspName.textContent = def.name;
    this.inspLevel.textContent = `Lv.${tower.level + 1}/3`;
    this.inspKills.textContent = `처치 ${tower.kills}`;

    const dmgDelta = next ? `<span class="insp-delta">+${next.damage - curr.damage}</span>` : '';
    const rngDelta = next ? `<span class="insp-delta">+${next.range - curr.range}</span>` : '';
    const spdDelta = next
      ? `<span class="insp-delta">+${(next.fireRate - curr.fireRate).toFixed(2)}</span>`
      : '';

    this.inspStats.innerHTML = `
      <div class="insp-stat-chip"><small>공격력</small><strong>${curr.damage} ${dmgDelta}</strong></div>
      <div class="insp-stat-chip"><small>사거리</small><strong>${curr.range} ${rngDelta}</strong></div>
      <div class="insp-stat-chip"><small>공속</small><strong>${curr.fireRate.toFixed(2)}/s ${spdDelta}</strong></div>
    `;

    this.btnPriority.textContent = `타겟: ${PRIORITY_LABELS[tower.priority]}`;

    if (next) {
      this.btnUpgrade.disabled = snap.gold < next.cost;
      this.btnUpgrade.textContent = `강화 ${next.cost}G`;
    } else {
      this.btnUpgrade.disabled = true;
      this.btnUpgrade.textContent = '최대 레벨';
    }

    const refund = Math.round(tower.totalInvested * SELL_REFUND_RATIO);
    this.btnSell.textContent = `판매 +${refund}G`;
  }

  private renderModal(snap: HudSnapshot): void {
    if (snap.phase === 'victory') {
      this.modalStars.classList.remove('hidden');
      this.modalStars.innerHTML = [1, 2, 3]
        .map((n) => `<span style="opacity:${n <= snap.starsEarned ? 1 : 0.2}">★</span>`)
        .join('');
      this.modalTitle.textContent = '성채 수호 성공!';
      this.modalDesc.textContent = `${snap.mapName}의 모든 공성 웨이브를 막아냈습니다.`;
      const idx = MAPS.findIndex((m) => m.id === snap.mapId);
      this.btnModalPrimary.textContent = idx < MAPS.length - 1 ? '다음 스테이지 출격' : '다시 정복하기';
    } else if (snap.phase === 'defeat') {
      this.modalStars.classList.add('hidden');
      this.modalTitle.textContent = '방어선 돌파됨';
      this.modalDesc.textContent = `웨이브 ${snap.wave}에서 성채가 함락되었습니다. 타워 조합을 조정해보세요!`;
      this.btnModalPrimary.textContent = '다시 도전하기';
    } else {
      this.modalStars.classList.add('hidden');
      this.modalTitle.textContent = '전투 일시정지';
      this.modalDesc.textContent = `${snap.mapName} · 웨이브 ${snap.wave}/${snap.totalWaves}`;
      this.btnModalPrimary.textContent = '전투 계속하기';
    }

    this.modalStats.innerHTML = `
      <div class="modal-stat-box"><span class="modal-stat-val">${snap.wave}/${snap.totalWaves}</span><span class="modal-stat-lbl">웨이브</span></div>
      <div class="modal-stat-box"><span class="modal-stat-val">${snap.kills}</span><span class="modal-stat-lbl">처치 수</span></div>
      <div class="modal-stat-box"><span class="modal-stat-val">${snap.lives}/${snap.maxLives}</span><span class="modal-stat-lbl">남은 체력</span></div>
    `;
  }

  public destroy(): void {
    window.cancelAnimationFrame(this.rafId);
  }
}
