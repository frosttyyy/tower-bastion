import { TOWERS_DATA } from "../../data/towers.ts";
import type { ActiveEnemy, PlacedTower, Projectile } from "../../types/game.ts";
import type { SimulationEnemy, SimulationProjectile, SimulationSnapshot, SimulationTower } from "./engine.ts";

/** Converts immutable simulation state into read-only renderer view models. */
export function toPlacedTower(tower: SimulationTower, tick: number): PlacedTower {
  return {
    id: tower.id,
    towerDefId: tower.towerDefId,
    x: tower.x,
    y: tower.y,
    rotation: tower.rotation,
    tierPath1: tower.tierPath1,
    tierPath2: tower.tierPath2,
    tierPath3: tower.tierPath3,
    hasTier6: tower.hasTier6,
    targetPriority: tower.targetPriority,
    totalKills: tower.totalKills,
    totalDamage: tower.totalDamage,
    roundKills: tower.roundKills,
    roundDamage: tower.roundDamage,
    totalCostInvested: tower.totalCostInvested,
    lastAttackTime: tower.nextAttackTick / 60,
    abilityCooldownRemaining: Math.max(0, tower.abilityReadyTick - tick) / 60,
    t6CooldownRemaining: Math.max(0, tower.tier6ReadyTick - tick) / 60,
    range: tower.range,
    attackSpeed: tower.attackSpeed,
    damage: tower.damage,
    pierce: tower.pierce,
    projectileSpeed: tower.projectileSpeed,
    splashRadius: tower.splashRadius,
    camoDetection: tower.camoDetection,
    leadPop: tower.leadPop,
    passiveIncome: tower.passiveIncome,
    recoilOffset: 0,
  };
}

export function toActiveEnemy(enemy: SimulationEnemy): ActiveEnemy {
  return {
    id: enemy.id,
    type: enemy.type,
    name: enemy.name,
    hp: enemy.hp,
    maxHp: enemy.maxHp,
    shield: enemy.shield,
    maxShield: enemy.maxShield,
    speed: enemy.speed,
    radius: enemy.radius,
    color: enemy.color,
    secondaryColor: enemy.secondaryColor,
    reward: enemy.reward,
    isCamo: enemy.isCamo,
    isLead: enemy.isLead,
    hasArmor: enemy.hasArmor,
    armorReduction: enemy.armorReduction,
    childCount: enemy.childCount,
    childType: enemy.childType,
    isBossClass: enemy.isBossClass,
    isElite: enemy.isElite,
    laneIndex: enemy.laneIndex,
    waypointIndex: 0,
    progress: enemy.distance,
    x: enemy.x,
    y: enemy.y,
    slowTimer: enemy.slowTimer,
    slowFactor: enemy.slowFactor,
    burnTimer: enemy.burnTimer,
    burnDps: enemy.burnDps,
    stunTimer: enemy.stunTimer,
    hitFlashTimer: 0,
  };
}

function toProjectile(projectile: SimulationProjectile, towerDefId: string | undefined): Projectile {
  const definition = TOWERS_DATA.find((tower) => tower.id === towerDefId);
  const damageType = projectile.damageType;
  return {
    id: projectile.id,
    sourceTowerId: projectile.sourceTowerId,
    x: projectile.x,
    y: projectile.y,
    vx: projectile.vx,
    vy: projectile.vy,
    damage: projectile.damage,
    damageType,
    pierceRemaining: projectile.pierceRemaining,
    hitsDealt: [...projectile.hitEnemyIds],
    maxLifeTime: projectile.maxLifeTicks / 60,
    currentLife: projectile.lifeTicks / 60,
    splashRadius: projectile.splashRadius,
    color: definition?.color ?? "#dbeafe",
    size: damageType === "explosive" ? 6 : damageType === "magic" ? 5 : 3.5,
    canHitCamo: projectile.canHitCamo,
    canHitLead: projectile.canHitLead,
    slowAmount: projectile.slowAmount,
    slowDuration: projectile.slowAmount > 0 ? 1.5 : undefined,
    targetEnemyId: projectile.targetEnemyId || undefined,
    isHoming: definition?.id === "arcane_mage",
    trailType: damageType === "fire" ? "fire" : damageType === "magic" ? "magic" : damageType === "energy" ? "electric" : "none",
  };
}

export function toPresentationState(snapshot: SimulationSnapshot): {
  towers: PlacedTower[];
  enemies: ActiveEnemy[];
  projectiles: Projectile[];
} {
  const definitions = new Map(snapshot.towers.map((tower) => [tower.id, tower.towerDefId]));
  return {
    towers: snapshot.towers.map((tower) => toPlacedTower(tower, snapshot.tick)),
    enemies: snapshot.enemies.map(toActiveEnemy),
    projectiles: snapshot.projectiles.map((projectile) => toProjectile(projectile, definitions.get(projectile.sourceTowerId))),
  };
}
