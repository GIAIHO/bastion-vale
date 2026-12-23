import { describe, expect, it } from 'vitest';
import { GameEngine } from '../src/engine/GameEngine';
import { TOWERS } from '../src/data/towers';

describe('GameEngine', () => {
  it('builds, upgrades, cycles targeting, and sells a tower with 75% refund', () => {
    const engine = new GameEngine('greenvale');
    engine.resetStage('greenvale', 'playing');
    const pad = engine.map.pads[0];
    const startGold = engine.gold;

    expect(engine.buildTower(pad.id, 'archer')).toBe(true);
    expect(engine.gold).toBe(startGold - TOWERS.archer.levels[0].cost);
    expect(engine.towers).toHaveLength(1);

    // Select tower and upgrade
    engine.handleFieldTap(pad.x, pad.y);
    expect(engine.getSelectedTower()?.padId).toBe(pad.id);
    expect(engine.upgradeSelectedTower()).toBe(true);
    expect(engine.getSelectedTower()?.level).toBe(1);

    // Cycle priority
    expect(engine.cycleSelectedTowerPriority()).toBe('strong');
    expect(engine.cycleSelectedTowerPriority()).toBe('close');
    expect(engine.cycleSelectedTowerPriority()).toBe('first');

    // Sell tower and check refund
    const totalInvested = TOWERS.archer.levels[0].cost + TOWERS.archer.levels[1].cost;
    const expectedRefund = Math.round(totalInvested * 0.75);
    const goldBeforeSell = engine.gold;
    expect(engine.sellSelectedTower()).toBe(true);
    expect(engine.towers).toHaveLength(0);
    expect(engine.gold).toBe(goldBeforeSell + expectedRefund);
  });

  it('spawns Wave 1 enemies and towers defeat them to clear the wave', () => {
    const engine = new GameEngine('greenvale');
    engine.resetStage('greenvale', 'playing');

    // Place 3 archer towers near the first bend
    expect(engine.buildTower('gv-1', 'archer')).toBe(true);
    expect(engine.buildTower('gv-2', 'archer')).toBe(true);
    expect(engine.buildTower('gv-3', 'archer')).toBe(true);

    expect(engine.startNextWave()).toBe(true);
    expect(engine.wave).toBe(1);
    expect(engine.waveActive).toBe(true);

    // Simulate up to 25 seconds at 20Hz
    for (let i = 0; i < 500 && engine.waveActive; i++) {
      engine.step(0.05);
    }

    expect(engine.waveActive).toBe(false);
    expect(engine.kills).toBe(7);
    expect(engine.lives).toBe(engine.maxLives);
    expect(engine.nextWaveCountdown).toBeGreaterThan(0);
  });

  it('casts meteor strike and damages enemies in impact radius', () => {
    const engine = new GameEngine('greenvale');
    engine.resetStage('greenvale', 'playing');
    engine.startNextWave();

    for (let i = 0; i < 40; i++) {
      engine.step(0.05);
    }
    expect(engine.enemies.length).toBeGreaterThan(0);
    const target = engine.enemies[0];

    expect(engine.toggleMeteorTargeting()).toBe(true);
    expect(engine.handleFieldTap(target.x, target.y)).toBe(true);
    expect(engine.meteorCooldown).toBeGreaterThan(0);

    // Let meteor land
    for (let i = 0; i < 15; i++) {
      engine.step(0.05);
    }
    expect(engine.kills).toBeGreaterThan(0);
  });

  it('supports split-path spawning on Twin Crossing map', () => {
    const engine = new GameEngine('twincrossing');
    engine.resetStage('twincrossing', 'playing');
    engine.startNextWave();

    for (let i = 0; i < 80; i++) {
      engine.step(0.05);
    }
    const pathIndices = new Set(engine.enemies.map((e) => e.pathIndex));
    expect(pathIndices.size).toBe(2);
  });
});
