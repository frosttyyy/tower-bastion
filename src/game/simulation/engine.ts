import { DIFFICULTIES } from "../../data/maps.ts";
import { TOWERS_DATA } from "../../data/towers.ts";
import {
  ENEMY_ARCHETYPES,
  generateWaveForRound,
  getBossHealthScalingMultiplier,
  getEnemyStatsForDifficulty,
  getKillRewardMultiplier,
  getMovementSpeedMultiplier,
} from "../../data/enemies.ts";
import type {
  DamageType,
  Difficulty,
  EnemyType,
  MapDefinition,
  TargetPriority,
  TowerDefinition,
  WaveEnemyGroup,
} from "../../types/game.ts";
import { compilePath, pointAtDistance, type CompiledPath } from "./path.ts";
import { createRandomSource } from "./rng.ts";

export const SIMULATION_HZ = 60;
const DT = 1 / SIMULATION_HZ;
const FIELD_WIDTH = 1000;
const FIELD_HEIGHT = 650;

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
  readonly color: string;
  readonly secondaryColor?: string;
  readonly isBossClass: boolean;
  readonly isElite: boolean;
  readonly isCamo: boolean;
  readonly isLead: boolean;
  readonly hasArmor: boolean;
  readonly armorReduction: number;
  readonly resistances: Partial<Record<DamageType, number>>;
  readonly stunResistance: number;
  readonly bossPhase: 1 | 2 | 3;
  readonly childCount: number;
  readonly childType?: EnemyType;
  readonly laneIndex: number;
  readonly distance: number;
  readonly x: number;
  readonly y: number;
  readonly slowTimer: number;
  readonly slowFactor: number;
  readonly burnTimer: number;
  readonly burnDps: number;
  readonly stunTimer: number;
}

export interface SimulationTower {
  readonly id: string;
  readonly towerDefId: string;
  readonly x: number;
  readonly y: number;
  readonly rotation: number;
  readonly targetPriority: TargetPriority;
  readonly tierPath1: number;
  readonly tierPath2: number;
  readonly tierPath3: number;
  readonly hasTier6: boolean;
  readonly damage: number;
  readonly attackSpeed: number;
  readonly range: number;
  readonly pierce: number;
  readonly projectileSpeed: number;
  readonly splashRadius: number;
  readonly camoDetection: boolean;
  readonly leadPop: boolean;
  readonly slowAmount: number;
  readonly stunDuration: number;
  readonly passiveIncome: number;
  readonly totalCostInvested: number;
  readonly totalDamage: number;
  readonly totalKills: number;
  readonly roundDamage: number;
  readonly roundKills: number;
  readonly nextAttackTick: number;
  readonly abilityReadyTick: number;
  readonly tier6ReadyTick: number;
}

export interface SimulationProjectile {
  readonly id: string;
  readonly sourceTowerId: string;
  readonly targetEnemyId: string;
  readonly hitEnemyIds: readonly string[];
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly speed: number;
  readonly damage: number;
  readonly damageType: DamageType;
  readonly pierceRemaining: number;
  readonly splashRadius: number;
  readonly canHitCamo: boolean;
  readonly canHitLead: boolean;
  readonly slowAmount: number;
  readonly stunDuration: number;
  readonly lifeTicks: number;
  readonly maxLifeTicks: number;
}

export interface DamageResolution {
  readonly hp: number;
  readonly shield: number;
  readonly damage: number;
  readonly applied: boolean;
}

/** Pure damage calculation shared by live combat and focused regression tests. */
export function resolveDamage(
  enemy: Pick<SimulationEnemy, "hp" | "shield" | "isLead" | "hasArmor" | "armorReduction" | "resistances">,
  rawDamage: number,
  damageType: DamageType,
  canHitLead: boolean,
): DamageResolution {
  if (!Number.isFinite(rawDamage) || rawDamage <= 0) {
    return { hp: enemy.hp, shield: enemy.shield, damage: 0, applied: false };
  }
  if (enemy.isLead && damageType === "physical" && !canHitLead) {
    return { hp: enemy.hp, shield: enemy.shield, damage: 0, applied: false };
  }

  let damage = rawDamage;
  if (enemy.hasArmor && damageType === "physical") {
    const reduction = Math.min(0.95, Math.max(0, enemy.armorReduction));
    damage *= 1 - reduction;
  }
  const resistance = Math.min(0.95, Math.max(0, enemy.resistances?.[damageType] ?? 0));
  damage *= 1 - resistance;

  const shieldDamage = Math.min(enemy.shield, damage);
  const shield = Math.max(0, enemy.shield - shieldDamage);
  damage -= shieldDamage;
  const hpDamage = Math.min(enemy.hp, damage);
  return {
    hp: Math.max(0, enemy.hp - hpDamage),
    shield,
    damage: shieldDamage + hpDamage,
    applied: true,
  };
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
  | { readonly type: "enemy-killed"; readonly enemyId: string; readonly enemyType: EnemyType; readonly reward: number; readonly sourceTowerId: string }
  | { readonly type: "enemy-leaked"; readonly enemyId: string; readonly damage: number; readonly livesRemaining: number }
  | { readonly type: "tower-placed"; readonly towerId: string; readonly towerDefId: string; readonly cost: number }
  | { readonly type: "tower-sold"; readonly towerId: string; readonly refund: number }
  | { readonly type: "tower-upgraded"; readonly towerId: string; readonly path: number; readonly tier: number; readonly cost: number }
  | { readonly type: "ability-used"; readonly towerId: string; readonly ability: "active" | "tier6"; readonly cashGranted: number }
  | { readonly type: "damage-dealt"; readonly sourceTowerId: string; readonly amount: number }
  | { readonly type: "tower-xp-earned"; readonly towerDefId: string; readonly amount: number; readonly totalXp: number }
  | { readonly type: "boss-phase-changed"; readonly enemyId: string; readonly phase: 2 | 3; readonly hpRatio: number }
  | { readonly type: "wave-completed"; readonly round: number; readonly bonus: number }
  | { readonly type: "game-over"; readonly result: "victory" | "defeat"; readonly round: number };

export type SimulationCommand =
  | { readonly type: "start-wave" }
  | { readonly type: "set-paused"; readonly paused: boolean }
  | { readonly type: "place-tower"; readonly towerDefId: string; readonly x: number; readonly y: number }
  | { readonly type: "sell-tower"; readonly towerId: string }
  | { readonly type: "upgrade-tower"; readonly towerId: string; readonly path: 0 | 1 | 2 }
  | { readonly type: "upgrade-tier6"; readonly towerId: string }
  | { readonly type: "set-target-priority"; readonly towerId: string; readonly priority: TargetPriority }
  | { readonly type: "trigger-active-ability"; readonly towerId: string }
  | { readonly type: "trigger-tier6-ability"; readonly towerId: string }
  | { readonly type: "continue-freeplay" };

export interface SimulationSnapshot {
  readonly tick: number;
  readonly round: number;
  readonly cash: number;
  readonly lives: number;
  readonly waveActive: boolean;
  readonly paused: boolean;
  readonly status: SimulationStatus;
  readonly enemies: readonly SimulationEnemy[];
  readonly towers: readonly SimulationTower[];
  readonly projectiles: readonly SimulationProjectile[];
  readonly queuedSpawns: number;
}

export interface SimulationConfig {
  readonly map: MapDefinition;
  readonly difficulty: Difficulty;
  readonly startingCash: number;
  readonly startingLives: number;
  readonly seed: number;
  readonly startingRound?: number;
  /** Persistent tower research XP available when this run starts. */
  readonly towerXp?: Readonly<Record<string, number>>;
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

export function getBossPhaseForHealth(hp: number, maxHp: number): 1 | 2 | 3 {
  if (!(maxHp > 0) || !Number.isFinite(hp) || !Number.isFinite(maxHp)) return 1;
  const ratio = Math.max(0, hp) / maxHp;
  return ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
}

function bossPhaseSpeedMultiplier(phase: 1 | 2 | 3): number {
  return phase === 3 ? 1.3 : phase === 2 ? 1.15 : 1;
}

export function getCombatStatsWithSupport(
  tower: Pick<SimulationTower, "id" | "towerDefId" | "x" | "y" | "damage" | "attackSpeed" | "pierce">,
  supports: readonly Pick<SimulationTower, "id" | "towerDefId" | "x" | "y" | "range" | "tierPath1">[],
): { damage: number; attackSpeed: number; pierce: number } {
  let damage = tower.damage;
  let attackSpeed = tower.attackSpeed;
  let pierce = tower.pierce;
  for (const support of supports) {
    if (support.id === tower.id || support.towerDefId !== "alchemist" || support.tierPath1 < 3) continue;
    if (Math.hypot(support.x - tower.x, support.y - tower.y) > support.range) continue;
    const advancedBrew = support.tierPath1 >= 4;
    damage += advancedBrew ? 2 : 1;
    pierce += advancedBrew ? 3 : 2;
    attackSpeed *= advancedBrew ? 1.25 : 1.15;
  }
  return { damage, attackSpeed, pierce };
}

function scaledCost(base: number, multiplier: number, step = 5): number {
  return Math.round((base * multiplier) / step) * step;
}

function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function towerCostMultiplier(difficulty: Difficulty): number {
  return DIFFICULTIES[difficulty].costMultiplier;
}

/** Deterministic 60 Hz gameplay core. It has no browser, React, canvas, or audio dependencies. */
export class GameSimulation {
  private readonly config: SimulationConfig;
  private readonly random: ReturnType<typeof createRandomSource>;
  private readonly paths: readonly CompiledPath[];
  private readonly spawnQueue: ScheduledSpawn[] = [];
  private enemies: SimulationEnemy[] = [];
  private towers: SimulationTower[] = [];
  private projectiles: SimulationProjectile[] = [];
  private tick = 0;
  private round = 1;
  private cash: number;
  private lives: number;
  private readonly towerXp: Record<string, number>;
  private paused = false;
  private waveActive = false;
  private status: SimulationStatus = "playing";
  private freeplay = false;
  private nextEntityId = 1;
  private spawnSequence = 0;

  constructor(config: SimulationConfig) {
    if (config.map.lanes.length === 0) throw new Error("The selected map has no routes");
    if (!Number.isFinite(config.startingCash) || config.startingCash < 0) throw new RangeError("startingCash must be non-negative");
    if (!Number.isSafeInteger(config.startingLives) || config.startingLives < 1) throw new RangeError("startingLives must be a positive integer");
    for (const [towerId, xp] of Object.entries(config.towerXp ?? {})) {
      if (!Number.isFinite(xp) || xp < 0) throw new RangeError(`towerXp[${towerId}] must be a non-negative finite number`);
    }
    this.config = config;
    this.random = createRandomSource(config.seed);
    this.paths = config.map.lanes.map((lane) => compilePath(lane.waypoints));
    this.cash = config.startingCash;
    this.lives = config.startingLives;
    this.towerXp = { ...(config.towerXp ?? {}) };
    if (config.startingRound !== undefined && (!Number.isSafeInteger(config.startingRound) || config.startingRound < 1)) {
      throw new RangeError("startingRound must be a positive integer");
    }
    this.round = config.startingRound ?? 1;
  }

  dispatch(command: SimulationCommand): CommandResult {
    if (command.type === "continue-freeplay") {
      if (this.status !== "victory") return this.reject("Freeplay is available after victory");
      this.freeplay = true;
      this.status = "playing";
      this.round += 1;
      return this.accept();
    }
    if (command.type === "set-paused") {
      if (this.status !== "playing") return this.reject("The run has ended");
      this.paused = command.paused;
      return this.accept();
    }

    if (this.status !== "playing") return this.reject("The run has ended");

    switch (command.type) {
      case "start-wave": {
        if (this.waveActive) return this.reject("A wave is already active");
        const wave = generateWaveForRound(this.round, this.paths.length, this.config.difficulty === "impossible");
        this.scheduleWave(wave.groups);
        this.waveActive = true;
        return this.accept([{
          type: "wave-started",
          round: this.round,
          scheduledEnemies: this.spawnQueue.length,
        }]);
      }
      case "place-tower":
        return this.placeTower(command.towerDefId, command.x, command.y);
      case "sell-tower":
        return this.sellTower(command.towerId);
      case "upgrade-tower":
        return this.upgradeTower(command.towerId, command.path);
      case "upgrade-tier6":
        return this.upgradeTier6(command.towerId);
      case "trigger-active-ability":
        return this.triggerActiveAbility(command.towerId);
      case "trigger-tier6-ability":
        return this.triggerTier6Ability(command.towerId);
      case "set-target-priority": {
        const tower = this.towers.find((item) => item.id === command.towerId);
        if (!tower) return this.reject("Tower not found");
        this.towers = this.towers.map((item) => item.id === tower.id ? { ...item, targetPriority: command.priority } : item);
        return this.accept();
      }
      default:
        return this.reject("Unknown command");
    }
  }

  advance(ticks: number): AdvanceResult {
    if (!Number.isSafeInteger(ticks) || ticks < 0) throw new RangeError("ticks must be a non-negative safe integer");
    const events: SimulationEvent[] = [];
    if (this.paused || this.status !== "playing" || ticks === 0) return { snapshot: this.getSnapshot(), events };

    for (let step = 0; step < ticks && this.status === "playing"; step += 1) {
      this.tick += 1;
      this.spawnDueEnemies(events);
      this.updateEnemyStatuses(events);
      this.updateTowers(events);
      this.updateProjectiles(events);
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
      towers: this.towers.map((tower) => ({ ...tower })),
      projectiles: this.projectiles.map((projectile) => ({ ...projectile })),
      queuedSpawns: this.spawnQueue.length,
    };
  }

  private accept(events: SimulationEvent[] = []): CommandResult {
    return { accepted: true, events };
  }

  private reject(reason: string): CommandResult {
    return { accepted: false, reason, events: [] };
  }

  private placeTower(towerDefId: string, x: number, y: number): CommandResult {
    const definition = TOWERS_DATA.find((tower) => tower.id === towerDefId);
    if (!definition) return this.reject("Unknown tower type");
    if (!Number.isFinite(x) || !Number.isFinite(y)) return this.reject("Placement coordinates must be finite");
    if (!this.isValidPlacement(x, y, definition.size)) return this.reject("Invalid placement location");

    const cost = scaledCost(definition.cost, towerCostMultiplier(this.config.difficulty));
    if (this.cash < cost) return this.reject("Insufficient cash");

    const id = `tower-${this.nextEntityId++}`;
    const tower: SimulationTower = {
      id,
      towerDefId,
      x,
      y,
      rotation: 0,
      targetPriority: "first",
      tierPath1: 0,
      tierPath2: 0,
      tierPath3: 0,
      hasTier6: false,
      damage: definition.damage,
      attackSpeed: definition.attackSpeed,
      range: definition.range,
      pierce: definition.pierce,
      projectileSpeed: definition.projectileSpeed,
      splashRadius: definition.splashRadius ?? 0,
      camoDetection: Boolean(definition.canSeeCamo),
      leadPop: Boolean(definition.canPopLead),
      slowAmount: definition.damageType === "ice" ? 0.25 : 0,
      stunDuration: 0,
      passiveIncome: 0,
      totalCostInvested: cost,
      totalDamage: 0,
      totalKills: 0,
      roundDamage: 0,
      roundKills: 0,
      nextAttackTick: this.tick + 1,
      abilityReadyTick: 0,
      tier6ReadyTick: 0,
    };
    this.cash -= cost;
    this.towers.push(tower);
    return this.accept([{ type: "tower-placed", towerId: id, towerDefId, cost }]);
  }

  private isValidPlacement(x: number, y: number, footprint: number): boolean {
    if (x < footprint + 10 || x > FIELD_WIDTH - footprint - 10 || y < footprint + 10 || y > FIELD_HEIGHT - footprint - 10) return false;
    for (const lane of this.config.map.lanes) {
      for (let i = 0; i < lane.waypoints.length - 1; i += 1) {
        const a = lane.waypoints[i];
        const b = lane.waypoints[i + 1];
        if (distanceToSegment(x, y, a.x, a.y, b.x, b.y) < footprint + 22) return false;
      }
    }
    for (const obstacle of this.config.map.obstacles) {
      const radius = obstacle.radius ?? Math.max(obstacle.width ?? 40, obstacle.height ?? 40) / 2;
      if (Math.hypot(x - obstacle.x, y - obstacle.y) < footprint + radius + 5) return false;
    }
    for (const placed of this.towers) {
      const definition = TOWERS_DATA.find((tower) => tower.id === placed.towerDefId);
      if (Math.hypot(x - placed.x, y - placed.y) < footprint + (definition?.size ?? 24) + 6) return false;
    }
    return true;
  }

  private sellTower(towerId: string): CommandResult {
    const tower = this.towers.find((item) => item.id === towerId);
    if (!tower) return this.reject("Tower not found");
    const refund = Math.round((tower.totalCostInvested * 0.7) / 5) * 5;
    this.cash += refund;
    this.towers = this.towers.filter((item) => item.id !== towerId);
    this.projectiles = this.projectiles.filter((projectile) => projectile.sourceTowerId !== towerId);
    return this.accept([{ type: "tower-sold", towerId, refund }]);
  }

  private upgradeTower(towerId: string, pathIndex: 0 | 1 | 2): CommandResult {
    const tower = this.towers.find((item) => item.id === towerId);
    if (!tower) return this.reject("Tower not found");
    const definition = this.getTowerDefinition(tower.towerDefId);
    const currentTier = pathIndex === 0 ? tower.tierPath1 : pathIndex === 1 ? tower.tierPath2 : tower.tierPath3;
    const upgrade = definition.paths[pathIndex].tiers[currentTier];
    if (!upgrade || currentTier >= 5) return this.reject("This upgrade path is already at maximum tier");

    const towerTiers = [tower.tierPath1, tower.tierPath2, tower.tierPath3];
    const towerXp = this.towerXp[tower.towerDefId] ?? 0;
    const requiredXp = upgrade.xpRequired ?? 0;
    if (towerXp < requiredXp) return this.reject(`Requires ${requiredXp} tower XP`);
    if (currentTier === 0 && towerTiers.filter((tier, index) => index !== pathIndex && tier > 0).length >= 2) {
      return this.reject("Only two upgrade paths may be used");
    }
    if (currentTier >= 2 && towerTiers.some((tier, index) => index !== pathIndex && tier >= 3)) {
      return this.reject("A secondary path is capped at tier 2");
    }
    if (currentTier === 4 && towerTiers.some((tier, index) => index !== pathIndex && tier >= 5)) {
      return this.reject("Only one tier 5 path is allowed");
    }

    const cost = scaledCost(upgrade.cost, towerCostMultiplier(this.config.difficulty));
    if (this.cash < cost) return this.reject("Insufficient cash");
    const boosts = upgrade.statBoosts ?? {};
    const updated: SimulationTower = {
      ...tower,
      tierPath1: pathIndex === 0 ? tower.tierPath1 + 1 : tower.tierPath1,
      tierPath2: pathIndex === 1 ? tower.tierPath2 + 1 : tower.tierPath2,
      tierPath3: pathIndex === 2 ? tower.tierPath3 + 1 : tower.tierPath3,
      damage: tower.damage + (boosts.damage ?? 0),
      attackSpeed: boosts.attackSpeed ? tower.attackSpeed * boosts.attackSpeed : tower.attackSpeed,
      range: tower.range + (boosts.range ?? 0),
      pierce: tower.pierce + (boosts.pierce ?? 0),
      projectileSpeed: boosts.projectileSpeed ? tower.projectileSpeed * boosts.projectileSpeed : tower.projectileSpeed,
      splashRadius: tower.splashRadius + (boosts.splashRadius ?? 0),
      camoDetection: tower.camoDetection || Boolean(boosts.camoDetection),
      leadPop: tower.leadPop || Boolean(boosts.leadPop),
      slowAmount: Math.max(tower.slowAmount, boosts.slowAmount ?? 0),
      stunDuration: Math.max(tower.stunDuration, boosts.stunDuration ?? 0),
      passiveIncome: tower.passiveIncome + (boosts.incomePerRound ?? 0),
      totalCostInvested: tower.totalCostInvested + cost,
    };
    if (!Number.isFinite(updated.attackSpeed) || updated.attackSpeed < 0 || !Number.isFinite(updated.damage) || updated.damage < 0) return this.reject("Upgrade produced invalid tower statistics");
    this.cash -= cost;
    this.towers = this.towers.map((item) => item.id === towerId ? updated : item);
    return this.accept([{ type: "tower-upgraded", towerId, path: pathIndex, tier: currentTier + 1, cost }]);
  }

  private upgradeTier6(towerId: string): CommandResult {
    const tower = this.towers.find((item) => item.id === towerId);
    if (!tower) return this.reject("Tower not found");
    if (tower.hasTier6) return this.reject("Tier 6 is already unlocked");
    const definition = this.getTowerDefinition(tower.towerDefId);
    const highestPathTier = Math.max(tower.tierPath1, tower.tierPath2, tower.tierPath3);
    if (highestPathTier < 5) return this.reject("A tier 5 upgrade is required before tier 6");
    const requiredXp = definition.tier6.xpRequired || 15000;
    const towerXp = this.towerXp[tower.towerDefId] ?? 0;
    if (towerXp < requiredXp) return this.reject(`Requires ${requiredXp} tower XP`);
    const cost = scaledCost(definition.tier6.cost, towerCostMultiplier(this.config.difficulty), 50);
    if (this.cash < cost) return this.reject("Insufficient cash");
    const boosts = definition.tier6.statBoosts;
    const updated: SimulationTower = {
      ...tower,
      hasTier6: true,
      damage: tower.damage + (boosts.damage ?? 0),
      attackSpeed: boosts.attackSpeed ? tower.attackSpeed * boosts.attackSpeed : tower.attackSpeed,
      range: tower.range + (boosts.range ?? 0),
      pierce: tower.pierce + (boosts.pierce ?? 0),
      splashRadius: tower.splashRadius + (boosts.splashRadius ?? 0),
      camoDetection: true,
      leadPop: true,
      totalCostInvested: tower.totalCostInvested + cost,
    };
    this.cash -= cost;
    this.towers = this.towers.map((item) => item.id === towerId ? updated : item);
    return this.accept([{ type: "tower-upgraded", towerId, path: 3, tier: 6, cost }]);
  }

  private triggerActiveAbility(towerId: string): CommandResult {
    const tower = this.towers.find((item) => item.id === towerId);
    if (!tower) return this.reject("Tower not found");
    const definition = this.getTowerDefinition(tower.towerDefId);
    let pathIndex = -1;
    let abilityTier = 0;
    for (let index = 0; index < 3; index += 1) {
      const tier = [tower.tierPath1, tower.tierPath2, tower.tierPath3][index];
      const path = definition.paths[index];
      const candidateTier = tier >= 5 && path.tiers[4]?.hasActiveAbility ? 5 : tier >= 4 && path.tiers[3]?.hasActiveAbility ? 4 : 0;
      if (candidateTier > abilityTier) {
        abilityTier = candidateTier;
        pathIndex = index;
      }
    }
    if (abilityTier < 4 || pathIndex < 0) return this.reject("This tower has no unlocked active ability");
    if (this.tick < tower.abilityReadyTick) return this.reject("Active ability is recharging");
    const abilityDef = definition.paths[pathIndex].tiers[abilityTier - 1];
    const cooldown = Math.max(1, abilityDef.abilityCooldown ?? 35);
    const events: SimulationEvent[] = [];
    let cashGranted = 0;

    if (tower.towerDefId === "archer") {
      for (const enemy of [...this.enemies]) this.damageEnemy(enemy.id, 400, "physical", tower.id, events, true);
    } else if (tower.towerDefId === "frost_sorcerer") {
      for (const enemy of [...this.enemies]) {
        this.damageEnemy(enemy.id, 200, "ice", tower.id, events, true, 0.95);
        this.enemies = this.enemies.map((item) => item.id === enemy.id ? { ...item, slowTimer: Math.max(item.slowTimer, 8), slowFactor: Math.min(item.slowFactor, 0.05) } : item);
      }
    } else if (tower.towerDefId === "flamethrower") {
      this.enemies = this.enemies.map((enemy) => ({ ...enemy, burnDps: Math.max(enemy.burnDps, 350), burnTimer: Math.max(enemy.burnTimer, 10) }));
    } else if (tower.towerDefId === "gold_mine") {
      cashGranted = 8000;
      this.cash += cashGranted;
    } else {
      for (const enemy of [...this.enemies]) this.damageEnemy(enemy.id, 500, "energy", tower.id, events, true);
    }

    this.towers = this.towers.map((item) => item.id === towerId ? { ...item, abilityReadyTick: this.tick + Math.ceil(cooldown * SIMULATION_HZ) } : item);
    events.push({ type: "ability-used", towerId, ability: "active", cashGranted });
    return this.accept(events);
  }

  private triggerTier6Ability(towerId: string): CommandResult {
    const tower = this.towers.find((item) => item.id === towerId);
    if (!tower) return this.reject("Tower not found");
    if (!tower.hasTier6) return this.reject("Tier 6 is not unlocked");
    if (this.tick < tower.tier6ReadyTick) return this.reject("Tier 6 ability is recharging");
    const definition = this.getTowerDefinition(tower.towerDefId);
    const cooldown = Math.max(1, definition.tier6.ultimateAbility.cooldown);
    const events: SimulationEvent[] = [];
    for (const enemy of [...this.enemies]) {
      this.damageEnemy(enemy.id, 15000, "energy", tower.id, events, true);
      this.enemies = this.enemies.map((item) => item.id === enemy.id ? {
        ...item,
        shield: 0,
        slowFactor: Math.min(item.slowFactor, 0.1),
        slowTimer: Math.max(item.slowTimer, 5),
      } : item);
    }
    let cashGranted = 0;
    if (tower.towerDefId === "gold_mine") {
      cashGranted = 15000;
      this.cash += cashGranted;
    }
    this.towers = this.towers.map((item) => item.id === towerId ? { ...item, tier6ReadyTick: this.tick + Math.ceil(cooldown * SIMULATION_HZ) } : item);
    events.push({ type: "ability-used", towerId, ability: "tier6", cashGranted });
    return this.accept(events);
  }

  private getTowerDefinition(id: string): TowerDefinition {
    const definition = TOWERS_DATA.find((tower) => tower.id === id);
    if (!definition) throw new Error(`Missing tower definition: ${id}`);
    return definition;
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

  private createEnemy(type: EnemyType, laneIndex: number, isEliteSpawn: boolean, distance: number): SimulationEnemy {
    const archetype = ENEMY_ARCHETYPES[type];
    const stats = getEnemyStatsForDifficulty(type, this.round, this.config.difficulty);
    const isBossClass = Boolean(archetype.isBossClass);
    const isElite = isEliteSpawn || (!isBossClass && this.round >= 81);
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
    const point = pointAtDistance(this.paths[laneIndex], distance);
    return {
      id: `enemy-${this.nextEntityId++}`,
      type,
      name: archetype.name,
      hp,
      maxHp: hp,
      shield,
      maxShield: shield,
      speed,
      reward: Math.max(1, Math.round(stats.reward * getKillRewardMultiplier(this.round))),
      radius: archetype.radius,
      color: archetype.color,
      secondaryColor: archetype.secondaryColor,
      isBossClass,
      isElite,
      isCamo: Boolean(archetype.isCamo),
      isLead: Boolean(archetype.isLead),
      hasArmor: Boolean(archetype.hasArmor),
      armorReduction: stats.armorReduction,
      resistances: archetype.resistances ?? {},
      stunResistance: archetype.stunResistance ?? (isBossClass ? 0.65 : 0),
      bossPhase: 1,
      childCount: archetype.childCount ?? 0,
      childType: archetype.childType,
      laneIndex,
      distance,
      x: point.x,
      y: point.y,
      slowTimer: 0,
      slowFactor: 1,
      burnTimer: 0,
      burnDps: 0,
      stunTimer: 0,
    };
  }

  private spawnDueEnemies(events: SimulationEvent[]): void {
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].spawnTick <= this.tick) {
      const scheduled = this.spawnQueue.shift()!;
      const enemy = this.createEnemy(scheduled.type, scheduled.laneIndex, scheduled.isElite, 0);
      this.enemies.push(enemy);
      events.push({ type: "enemy-spawned", enemyId: enemy.id, enemyType: enemy.type, laneIndex: enemy.laneIndex });
    }
  }

  private updateEnemyStatuses(events: SimulationEvent[]): void {
    for (const enemy of [...this.enemies]) {
      if (enemy.burnTimer > 0 && enemy.burnDps > 0) {
        const damage = enemy.burnDps * DT;
        this.damageEnemy(enemy.id, damage, "fire", "", events, false, 0, 0, false);
      }
      this.enemies = this.enemies.map((item) => item.id === enemy.id ? {
        ...item,
        slowTimer: Math.max(0, item.slowTimer - DT),
        slowFactor: item.slowTimer <= DT ? 1 : item.slowFactor,
        burnTimer: Math.max(0, item.burnTimer - DT),
        burnDps: item.burnTimer <= DT ? 0 : item.burnDps,
        stunTimer: Math.max(0, item.stunTimer - DT),
      } : item);
    }
  }

  private getCombatTower(tower: SimulationTower): SimulationTower {
    return { ...tower, ...getCombatStatsWithSupport(tower, this.towers) };
  }

  private updateTowers(events: SimulationEvent[]): void {
    for (const tower of this.towers) {
      const definition = this.getTowerDefinition(tower.towerDefId);
      if (definition.id === "gold_mine" || this.tick < tower.nextAttackTick) continue;
      const combatTower = this.getCombatTower(tower);
      if (combatTower.damage <= 0 || combatTower.attackSpeed <= 0) continue;
      const target = this.findTarget(combatTower);
      if (!target) continue;
      const nextAttackTick = this.tick + Math.max(1, Math.ceil(SIMULATION_HZ / combatTower.attackSpeed));
      const rotation = Math.atan2(target.y - tower.y, target.x - tower.x);
      this.towers = this.towers.map((item) => item.id === tower.id ? { ...item, nextAttackTick, rotation } : item);
      if (definition.id === "frost_sorcerer") {
        this.applyFrostPulse(combatTower, events);
      } else if (combatTower.projectileSpeed <= 0 || definition.id === "laser_turret" || definition.id === "tesla_coil") {
        this.damageEnemy(target.id, combatTower.damage, definition.damageType, tower.id, events, combatTower.leadPop, combatTower.slowAmount, combatTower.stunDuration);
        if (definition.id === "tesla_coil") this.applyChainDamage(combatTower, target, events);
      } else {
        this.createProjectile(combatTower, definition, target);
      }
    }
  }

  private findTarget(tower: SimulationTower): SimulationEnemy | undefined {
    const candidates = this.enemies.filter((enemy) =>
      (!enemy.isCamo || tower.camoDetection) &&
      Math.hypot(enemy.x - tower.x, enemy.y - tower.y) <= tower.range
    );
    if (candidates.length === 0) return undefined;
    switch (tower.targetPriority) {
      case "last": return candidates.reduce((a, b) => b.distance < a.distance ? b : a);
      case "strong": return candidates.reduce((a, b) => b.hp + b.shield > a.hp + a.shield ? b : a);
      case "close": return candidates.reduce((a, b) => Math.hypot(b.x - tower.x, b.y - tower.y) < Math.hypot(a.x - tower.x, a.y - tower.y) ? b : a);
      case "first":
      default: return candidates.reduce((a, b) => b.distance > a.distance ? b : a);
    }
  }

  private createProjectile(tower: SimulationTower, definition: TowerDefinition, target: SimulationEnemy): void {
    const angle = Math.atan2(target.y - tower.y, target.x - tower.x);
    const speed = Math.max(1, tower.projectileSpeed);
    const id = `projectile-${this.nextEntityId++}`;
    const projectile: SimulationProjectile = {
      id,
      sourceTowerId: tower.id,
      targetEnemyId: target.id,
      hitEnemyIds: [],
      x: tower.x + Math.cos(angle) * (definition.size + 4),
      y: tower.y + Math.sin(angle) * (definition.size + 4),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      speed,
      damage: tower.damage,
      damageType: definition.damageType,
      pierceRemaining: Math.max(1, Math.floor(tower.pierce)),
      splashRadius: tower.splashRadius,
      canHitCamo: tower.camoDetection,
      canHitLead: tower.leadPop,
      slowAmount: tower.slowAmount,
      stunDuration: tower.stunDuration,
      lifeTicks: 0,
      maxLifeTicks: Math.max(1, Math.ceil((tower.range * 1.5 / speed) * SIMULATION_HZ)),
    };
    this.projectiles.push(projectile);
  }

  private updateProjectiles(events: SimulationEvent[]): void {
    const remaining: SimulationProjectile[] = [];
    for (const projectile of this.projectiles) {
      const target = this.enemies.find((enemy) => enemy.id === projectile.targetEnemyId);
      let vx = projectile.vx;
      let vy = projectile.vy;
      // Arcane projectiles track their marked target while it remains alive.
      const source = this.towers.find((tower) => tower.id === projectile.sourceTowerId);
      if (source?.towerDefId === "arcane_mage" && target) {
        const angle = Math.atan2(target.y - projectile.y, target.x - projectile.x);
        vx = Math.cos(angle) * projectile.speed;
        vy = Math.sin(angle) * projectile.speed;
      }
      const x = projectile.x + vx * DT;
      const y = projectile.y + vy * DT;
      const lifeTicks = projectile.lifeTicks + 1;
      const updated = { ...projectile, x, y, vx, vy, lifeTicks };
      const hit = this.enemies
        .filter((enemy) =>
          (!enemy.isCamo || updated.canHitCamo) &&
          !updated.hitEnemyIds.includes(enemy.id) &&
          Math.hypot(enemy.x - x, enemy.y - y) <= enemy.radius + 5
        )
        .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      if (hit) {
        if (updated.splashRadius > 0) {
          const victims = this.enemies.filter((enemy) => Math.hypot(enemy.x - hit.x, enemy.y - hit.y) <= updated.splashRadius);
          for (const victim of victims) this.damageEnemy(victim.id, updated.damage, updated.damageType, updated.sourceTowerId, events, updated.canHitLead, updated.slowAmount, updated.stunDuration);
          remaining.length;
        } else {
          this.damageEnemy(hit.id, updated.damage, updated.damageType, updated.sourceTowerId, events, updated.canHitLead, updated.slowAmount, updated.stunDuration);
        }
        if (updated.pierceRemaining > 1 && updated.splashRadius <= 0) {
          remaining.push({ ...updated, targetEnemyId: "", hitEnemyIds: [...updated.hitEnemyIds, hit.id], pierceRemaining: updated.pierceRemaining - 1 });
        }
        continue;
      }
      if (lifeTicks < updated.maxLifeTicks && x > -80 && x < FIELD_WIDTH + 80 && y > -80 && y < FIELD_HEIGHT + 80) remaining.push(updated);
    }
    this.projectiles = remaining;
  }

  private applyFrostPulse(tower: SimulationTower, events: SimulationEvent[]): void {
    const victims = this.enemies.filter((enemy) =>
      (!enemy.isCamo || tower.camoDetection) && Math.hypot(enemy.x - tower.x, enemy.y - tower.y) <= tower.range
    );
    for (const enemy of victims) {
      this.damageEnemy(enemy.id, tower.damage, "ice", tower.id, events, tower.leadPop, Math.max(tower.slowAmount, 0.25));
      this.enemies = this.enemies.map((item) => item.id === enemy.id ? {
        ...item,
        slowTimer: Math.max(item.slowTimer, 1.5),
        slowFactor: Math.min(item.slowFactor, 1 - Math.max(tower.slowAmount, 0.25)),
      } : item);
    }
  }

  private applyChainDamage(tower: SimulationTower, primary: SimulationEnemy, events: SimulationEvent[]): void {
    const hit = new Set([primary.id]);
    let current = primary;
    for (let jump = 0; jump < Math.max(0, Math.min(8, Math.floor(tower.pierce) - 1)); jump += 1) {
      const next = this.enemies.find((enemy) => !hit.has(enemy.id) && Math.hypot(enemy.x - current.x, enemy.y - current.y) <= 140);
      if (!next) break;
      hit.add(next.id);
      this.damageEnemy(next.id, Math.max(1, tower.damage - 1), "energy", tower.id, events, true, tower.slowAmount);
      current = next;
    }
  }

  private damageEnemy(
    enemyId: string,
    rawDamage: number,
    damageType: DamageType,
    sourceTowerId: string,
    events: SimulationEvent[],
    canHitLead: boolean,
    slowAmount = 0,
    stunDuration = 0,
    applyOnHitEffects = true,
  ): number {
    const enemy = this.enemies.find((item) => item.id === enemyId);
    if (!enemy || rawDamage <= 0) return 0;
    const resolution = resolveDamage(enemy, rawDamage, damageType, canHitLead);
    if (!resolution.applied) return 0;
    const { hp, shield, damage: actualDamage } = resolution;
    if (sourceTowerId && actualDamage > 0) {
      this.towers = this.towers.map((tower) => tower.id === sourceTowerId ? {
        ...tower,
        totalDamage: tower.totalDamage + actualDamage,
        roundDamage: tower.roundDamage + actualDamage,
      } : tower);
      events.push({ type: "damage-dealt", sourceTowerId, amount: actualDamage });
    }
    this.enemies = this.enemies.map((item) => item.id === enemyId ? {
      ...item,
      shield,
      hp,
      slowTimer: slowAmount > 0 ? Math.max(item.slowTimer, 1.5) : item.slowTimer,
      slowFactor: slowAmount > 0 ? Math.min(item.slowFactor, 1 - Math.min(0.9, slowAmount)) : item.slowFactor,
      burnTimer: applyOnHitEffects && damageType === "fire" ? Math.max(item.burnTimer, 3) : item.burnTimer,
      burnDps: applyOnHitEffects && damageType === "fire" ? Math.max(item.burnDps, rawDamage * 0.5) : item.burnDps,
      stunTimer: applyOnHitEffects && stunDuration > 0 ? Math.max(item.stunTimer, stunDuration * (1 - Math.min(0.95, item.stunResistance))) : item.stunTimer,
    } : item);
    const damagedEnemy = this.enemies.find((item) => item.id === enemyId);
    if (damagedEnemy && damagedEnemy.type === "boss" && damagedEnemy.hp > 0) {
      const nextPhase = getBossPhaseForHealth(damagedEnemy.hp, damagedEnemy.maxHp);
      if (nextPhase > damagedEnemy.bossPhase) {
        const previousPhase = damagedEnemy.bossPhase;
        const speed = damagedEnemy.speed / bossPhaseSpeedMultiplier(previousPhase) * bossPhaseSpeedMultiplier(nextPhase);
        this.enemies = this.enemies.map((item) => item.id === enemyId ? { ...item, bossPhase: nextPhase, speed } : item);
        events.push({ type: "boss-phase-changed", enemyId, phase: nextPhase as 2 | 3, hpRatio: damagedEnemy.hp / damagedEnemy.maxHp });
      }
    }
    if (hp <= 0) this.killEnemy(enemyId, sourceTowerId, events);
    return actualDamage;
  }

  private killEnemy(enemyId: string, sourceTowerId: string, events: SimulationEvent[]): void {
    const enemy = this.enemies.find((item) => item.id === enemyId);
    if (!enemy) return;
    this.enemies = this.enemies.filter((item) => item.id !== enemyId);
    this.cash += enemy.reward;
    if (sourceTowerId) {
      this.towers = this.towers.map((tower) => tower.id === sourceTowerId ? {
        ...tower,
        totalKills: tower.totalKills + 1,
        roundKills: tower.roundKills + 1,
      } : tower);
    }
    events.push({ type: "enemy-killed", enemyId, enemyType: enemy.type, reward: enemy.reward, sourceTowerId });
    if (enemy.childType && enemy.childCount > 0) {
      for (let index = 0; index < enemy.childCount; index += 1) {
        this.enemies.push(this.createEnemy(enemy.childType, enemy.laneIndex, enemy.isElite, Math.max(0, enemy.distance - index * 5)));
      }
    }
  }

  private advanceEnemies(events: SimulationEvent[]): void {
    const survivors: SimulationEnemy[] = [];
    for (const enemy of this.enemies) {
      if (enemy.stunTimer > 0) {
        survivors.push(enemy);
        continue;
      }
      const path = this.paths[enemy.laneIndex];
      const distance = enemy.distance + enemy.speed * (enemy.slowTimer > 0 ? enemy.slowFactor : 1) * DT;
      if (distance >= path.totalLength) {
        const damage = enemy.isBossClass ? 25 : enemy.isElite ? 5 : 1;
        this.lives = Math.max(0, this.lives - damage);
        events.push({ type: "enemy-leaked", enemyId: enemy.id, damage, livesRemaining: this.lives });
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
    const xpUpdates = new Map<string, number>();
    this.towers = this.towers.map((tower) => {
      const xp = tower.roundDamage > 0 || tower.roundKills > 0
        ? Math.max(20, Math.round((tower.roundDamage * Math.max(1, tower.roundKills)) / 50))
        : 0;
      if (xp > 0) {
        const totalXp = (this.towerXp[tower.towerDefId] ?? 0) + xp;
        this.towerXp[tower.towerDefId] = totalXp;
        xpUpdates.set(tower.towerDefId, (xpUpdates.get(tower.towerDefId) ?? 0) + xp);
      }
      return { ...tower, roundDamage: 0, roundKills: 0 };
    });
    for (const [towerDefId, amount] of xpUpdates) {
      events.push({ type: "tower-xp-earned", towerDefId, amount, totalXp: this.towerXp[towerDefId] });
    }
    const passiveIncome = this.towers.reduce((sum, tower) => sum + tower.passiveIncome + (tower.hasTier6 && tower.towerDefId === "gold_mine" ? 25000 : 0), 0);
    const bonus = 100 + completedRound * 5 + passiveIncome;
    this.cash += bonus;
    this.waveActive = false;
    events.push({ type: "wave-completed", round: completedRound, bonus });
    if (!this.freeplay && completedRound >= DIFFICULTIES[this.config.difficulty].maxRounds) {
      this.status = "victory";
      events.push({ type: "game-over", result: "victory", round: completedRound });
    } else {
      this.round += 1;
    }
  }
}
