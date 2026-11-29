import {
  DIFFICULTIES,
} from "../../data/maps.ts";
import {
  ENEMY_ARCHETYPES,
  generateWaveForRound,
  getBossHealthScalingMultiplier,
  getEnemyStatsForDifficulty,
  getKillRewardMultiplier,
  getMovementSpeedMultiplier,
} from "../../data/enemies.ts";
import type {
  Difficulty,
  EnemyType,
  MapDefinition,
  WaveEnemyGroup,
} from "../../types/game.ts";
import { compilePath, pointAtDistance, type CompiledPath } from "./path.ts";
import { createRandomSource } from "./rng.ts";

export const SIMULATION_HZ = 60;
const FIXED_DELTA_SECONDS = 1 / SIMULATION_HZ;

export type SimulationStatus = "playing" | "victory" | "defeat";

export interface SimulationEnemy {
  readonly id: string;
  readonly type: EnemyType;
  readonly name: string;
  readonly hp: number;
  readonly maxHp: number;
  readonly shield: number;
  readonly maxShield: number;
  readonly speed: number;
  readonly reward: number;
  readonly radius: number;
  readonly isBossClass: boolean;
  readonly isElite: boolean;
  readonly laneIndex: number;
  readonly distance: number;
  readonly x: number;
  readonly y: number;
}

interface ScheduledSpawn {
  readonly spawnTick: number;
  readonly sequence: number;
  readonly type: EnemyType;
  readonly laneIndex: number;
  readonly isElite: boolean;
}

export type SimulationEvent =
  | { readonly type: "wave-started"; readonly round: number; readonly scheduledEnemies: number }
  | { readonly type: "enemy-spawned"; readonly enemyId: string; readonly enemyType: EnemyType; readonly laneIndex: number }
  | { readonly type: "enemy-leaked"; readonly enemyId: string; readonly damage: number; readonly livesRemaining: number }
  | { readonly type: "wave-completed"; readonly round: number; readonly bonus: number }
  | { readonly type: "game-over"; readonly result: "victory" | "defeat"; readonly round: number };

export type SimulationCommand =
  | { readonly type: "start-wave" }
  | { readonly type: "set-paused"; readonly paused: boolean };

export interface SimulationSnapshot {
  readonly tick: number;
  readonly round: number;
  readonly cash: number;
  readonly lives: number;
  readonly waveActive: boolean;
  readonly paused: boolean;
  readonly status: SimulationStatus;
  readonly enemies: readonly SimulationEnemy[];
  readonly queuedSpawns: number;
}

export interface SimulationConfig {
  readonly map: MapDefinition;
  readonly difficulty: Difficulty;
  readonly startingCash: number;
  readonly startingLives: number;
  readonly seed: number;
}

export interface CommandResult {
  readonly accepted: boolean;
  readonly reason?: string;
  readonly events: readonly SimulationEvent[];
}

export interface AdvanceResult {
  readonly snapshot: SimulationSnapshot;
  readonly events: readonly SimulationEvent[];
}

/**
 * Headless, fixed-tick wave and movement foundation.
 * It intentionally has no DOM, React, Canvas, Web Audio, or wall-clock dependency.
 * Tower combat and economy commands are added in the next simulation increment.
 */
export class GameSimulation {
  private readonly config: SimulationConfig;
  private readonly random: ReturnType<typeof createRandomSource>;
  private readonly paths: readonly CompiledPath[];
  private readonly spawnQueue: ScheduledSpawn[] = [];
  private enemies: SimulationEnemy[] = [];
  private tick = 0;
  private round = 1;
  private cash: number;
  private lives: number;
  private paused = false;
  private waveActive = false;
  private status: SimulationStatus = "playing";
  private nextEntityId = 1;
  private spawnSequence = 0;

  constructor(config: SimulationConfig) {
    if (config.map.lanes.length === 0) throw new Error("The selected map has no routes");
    if (!Number.isFinite(config.startingCash) || config.startingCash < 0) {
      throw new RangeError("startingCash must be a non-negative finite number");
    }
    if (!Number.isSafeInteger(config.startingLives) || config.startingLives < 1) {
      throw new RangeError("startingLives must be a positive integer");
    }

    this.config = config;
    this.random = createRandomSource(config.seed);
    this.paths = config.map.lanes.map((lane) => compilePath(lane.waypoints));
    this.cash = config.startingCash;
    this.lives = config.startingLives;
  }

  dispatch(command: SimulationCommand): CommandResult {
    if (command.type === "set-paused") {
      if (this.status !== "playing") {
        return { accepted: false, reason: "The run has ended", events: [] };
      }
      this.paused = command.paused;
      return { accepted: true, events: [] };
    }

    if (command.type === "start-wave") {
      if (this.status !== "playing") {
        return { accepted: false, reason: "The run has ended", events: [] };
      }
      if (this.waveActive) {
        return { accepted: false, reason: "A wave is already active", events: [] };
      }

      const definition = generateWaveForRound(
        this.round,
        this.config.map.lanes.length,
        this.config.difficulty === "impossible",
      );
      this.scheduleWave(definition.groups);
      this.waveActive = true;

      return {
        accepted: true,
        events: [{
          type: "wave-started",
          round: this.round,
          scheduledEnemies: this.spawnQueue.length,
        }],
      };
    }

    return { accepted: false, reason: "Unknown command", events: [] };
  }

  advance(ticks: number): AdvanceResult {
    if (!Number.isSafeInteger(ticks) || ticks < 0) {
      throw new RangeError("ticks must be a non-negative safe integer");
    }

    const events: SimulationEvent[] = [];
    if (this.paused || this.status !== "playing" || ticks === 0) {
      return { snapshot: this.getSnapshot(), events };
    }

    for (let step = 0; step < ticks; step += 1) {
      if (this.status !== "playing") break;
      this.tick += 1;
      this.spawnDueEnemies(events);
      this.advanceEnemies(events);
      this.completeWaveIfClear(events);
    }

    return { snapshot: this.getSnapshot(), events };
  }

  getSnapshot(): SimulationSnapshot {
    return {
      tick: this.tick,
      round: this.round,
      cash: this.cash,
      lives: this.lives,
      waveActive: this.waveActive,
      paused: this.paused,
      status: this.status,
      enemies: this.enemies.map((enemy) => ({ ...enemy })),
      queuedSpawns: this.spawnQueue.length,
    };
  }

  private scheduleWave(groups: readonly WaveEnemyGroup[]): void {
    this.spawnQueue.length = 0;

    for (const group of groups) {
      for (let index = 0; index < group.count; index += 1) {
        const laneIndex = group.laneIndex ?? this.random.int(this.paths.length);
        this.spawnQueue.push({
          spawnTick: this.tick + Math.ceil((group.startDelay + index * group.delayBetween) * SIMULATION_HZ),
          sequence: this.spawnSequence++,
          type: group.type,
          laneIndex,
          isElite: Boolean(group.isElite),
        });
      }
    }

    this.spawnQueue.sort((a, b) => a.spawnTick - b.spawnTick || a.sequence - b.sequence);
  }

  private spawnDueEnemies(events: SimulationEvent[]): void {
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].spawnTick <= this.tick) {
      const scheduled = this.spawnQueue.shift()!;
      const archetype = ENEMY_ARCHETYPES[scheduled.type];
      const stats = getEnemyStatsForDifficulty(
        scheduled.type,
        this.round,
        this.config.difficulty,
      );
      const isBossClass = Boolean(archetype.isBossClass);
      const isElite = scheduled.isElite || this.round >= 81;

      let hp = stats.hp;
      let shield = stats.shield;
      let speed = stats.speed;

      if (isBossClass) {
        hp = Math.round(hp * getBossHealthScalingMultiplier(this.round));
        shield = Math.round(shield * (1 + this.round * 0.05));
      } else {
        hp = Math.round(hp * Math.pow(1.03, Math.max(0, this.round - 1)));
        if (isElite) hp += 2500;
      }

      if (isElite && !isBossClass) speed = Math.round(speed * 1.6);
      speed = Math.round(speed * getMovementSpeedMultiplier(this.round, isBossClass));

      const id = `enemy-${this.nextEntityId++}`;
      const point = pointAtDistance(this.paths[scheduled.laneIndex], 0);
      const enemy: SimulationEnemy = {
        id,
        type: archetype.type,
        name: archetype.name,
        hp,
        maxHp: hp,
        shield,
        maxShield: shield,
        speed,
        reward: Math.max(1, Math.round(stats.reward * getKillRewardMultiplier(this.round))),
        radius: archetype.radius,
        isBossClass,
        isElite,
        laneIndex: scheduled.laneIndex,
        distance: 0,
        x: point.x,
        y: point.y,
      };

      this.enemies.push(enemy);
      events.push({
        type: "enemy-spawned",
        enemyId: id,
        enemyType: enemy.type,
        laneIndex: enemy.laneIndex,
      });
    }
  }

  private advanceEnemies(events: SimulationEvent[]): void {
    const survivors: SimulationEnemy[] = [];

    for (const enemy of this.enemies) {
      const path = this.paths[enemy.laneIndex];
      const distance = enemy.distance + enemy.speed * FIXED_DELTA_SECONDS;

      if (distance >= path.totalLength) {
        const damage = enemy.isBossClass ? 25 : enemy.isElite ? 5 : 1;
        this.lives = Math.max(0, this.lives - damage);
        events.push({
          type: "enemy-leaked",
          enemyId: enemy.id,
          damage,
          livesRemaining: this.lives,
        });

        if (this.lives === 0) {
          this.status = "defeat";
          this.waveActive = false;
          this.spawnQueue.length = 0;
          events.push({ type: "game-over", result: "defeat", round: this.round });
          break;
        }
        continue;
      }

      const point = pointAtDistance(path, distance);
      survivors.push({ ...enemy, distance, x: point.x, y: point.y });
    }

    this.enemies = survivors;
  }

  private completeWaveIfClear(events: SimulationEvent[]): void {
    if (!this.waveActive || this.spawnQueue.length > 0 || this.enemies.length > 0) return;

    const completedRound = this.round;
    const bonus = 100 + completedRound * 5;
    this.cash += bonus;
    this.waveActive = false;
    events.push({ type: "wave-completed", round: completedRound, bonus });

    if (completedRound >= DIFFICULTIES[this.config.difficulty].maxRounds) {
      this.status = "victory";
      events.push({ type: "game-over", result: "victory", round: completedRound });
    } else {
      this.round += 1;
    }
  }
}
