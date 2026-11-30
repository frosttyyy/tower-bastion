import test from "node:test";
import assert from "node:assert/strict";
import { GameSimulation, getBossPhaseForHealth, getCombatStatsWithSupport, resolveDamage } from "../../src/game/simulation/engine.ts";
import { compilePath, pointAtDistance } from "../../src/game/simulation/path.ts";
import { createRandomSource } from "../../src/game/simulation/rng.ts";
import { isValidTowerPlacement } from "../../src/game/geometry.ts";
import { screenToWorld } from "../../src/game/rendering/coordinates.ts";
import { MAPS_DATA, DIFFICULTIES } from "../../src/data/maps.ts";

function createSimulation(seed = 12345) {
  const difficulty = DIFFICULTIES.easy;
  return new GameSimulation({
    map: MAPS_DATA[0],
    difficulty: difficulty.id,
    startingCash: difficulty.startingCash,
    startingLives: difficulty.startingLives,
    seed,
    towerXp: { archer: 100_000, cannon: 100_000 },
  });
}


test("all map lanes converge on their declared Core endpoint", () => {
  for (const map of MAPS_DATA) {
    assert.ok(map.lanes.length > 0, map.id);
    for (const lane of map.lanes) assert.deepEqual(lane.waypoints.at(-1), map.core, `${map.id} lane ${lane.id}`);
    assert.ok(map.core.x >= 50 && map.core.x <= 950, `${map.id} Core x bounds`);
    assert.ok(map.core.y >= 50 && map.core.y <= 600, `${map.id} Core y bounds`);
  }
});

test("shared placement geometry excludes routes, obstacles, Core, bounds, and tower footprints", () => {
  const map = MAPS_DATA.find((item) => item.id === "verdant_crossway");
  assert.ok(map);
  assert.equal(isValidTowerPlacement(map, [], 500, 100, 20), true);
  assert.equal(isValidTowerPlacement(map, [], 100, 140, 20), false, "route corridor");
  assert.equal(isValidTowerPlacement(map, [], 180, 280, 20), false, "tree obstacle");
  assert.equal(isValidTowerPlacement(map, [], 500, 350, 20), false, "elliptical water obstacle");
  assert.equal(isValidTowerPlacement(map, [], map.core.x, map.core.y, 20), false, "Core platform");
  assert.equal(isValidTowerPlacement(map, [], 5, 5, 20), false, "world boundary");
  assert.equal(isValidTowerPlacement(map, [{ towerDefId: "archer", x: 500, y: 100 }], 540, 100, 20), false, "tower footprint overlap");
  const simulation = createSimulation();
  assert.equal(simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: map.core.x, y: map.core.y }).accepted, false);
});

test("pointer coordinates invert the exact letterboxed battlefield transform", () => {
  const tallRect = { left: 100, top: 50, width: 800, height: 800 };
  assert.deepEqual(screenToWorld({ x: 500, y: 450 }, tallRect, 1000, 650), { x: 500, y: 325 });
  assert.equal(screenToWorld({ x: 500, y: 100 }, tallRect, 1000, 650), null, "top letterbox is outside the world");
  assert.equal(screenToWorld({ x: 500, y: 800 }, tallRect, 1000, 650), null, "bottom letterbox is outside the world");
  const wideRect = { left: 20, top: 40, width: 1200, height: 600 };
  const center = screenToWorld({ x: 620, y: 340 }, wideRect, 1000, 650);
  assert.ok(center);
  assert.ok(Math.abs(center.x - 500) < 1e-9);
  assert.ok(Math.abs(center.y - 325) < 1e-9);
});

test("seeded random source repeats the same sequence", () => {
  const first = createRandomSource(42);
  const second = createRandomSource(42);
  assert.deepEqual(
    Array.from({ length: 20 }, () => first.next()),
    Array.from({ length: 20 }, () => second.next()),
  );
});

test("path interpolation follows cumulative route distance", () => {
  const path = compilePath([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]);
  assert.deepEqual(pointAtDistance(path, 0), { x: 0, y: 0 });
  assert.deepEqual(pointAtDistance(path, 50), { x: 50, y: 0 });
  assert.deepEqual(pointAtDistance(path, 150), { x: 100, y: 50 });
  assert.deepEqual(pointAtDistance(path, 999), { x: 100, y: 100 });
});

test("same seed and tick count produce the same wave state and events", () => {
  const first = createSimulation(77);
  const second = createSimulation(77);

  assert.equal(first.dispatch({ type: "start-wave" }).accepted, true);
  assert.equal(second.dispatch({ type: "start-wave" }).accepted, true);

  const firstResult = first.advance(300);
  const secondResult = second.advance(300);

  assert.deepEqual(firstResult.snapshot, secondResult.snapshot);
  assert.deepEqual(firstResult.events, secondResult.events);
});

test("wave spawns are driven by simulation ticks, not wall-clock time", () => {
  const simulation = createSimulation();
  simulation.dispatch({ type: "start-wave" });

  const beforeFirstSpawn = simulation.advance(29);
  assert.equal(beforeFirstSpawn.snapshot.enemies.length, 0);

  const firstSpawn = simulation.advance(1);
  assert.equal(firstSpawn.snapshot.enemies.length, 1);
  assert.equal(firstSpawn.events[0].type, "enemy-spawned");
});

test("pause freezes simulation ticks and enemy movement", () => {
  const simulation = createSimulation();
  simulation.dispatch({ type: "start-wave" });
  simulation.advance(30);
  const beforePause = simulation.getSnapshot();

  simulation.dispatch({ type: "set-paused", paused: true });
  const paused = simulation.advance(120);

  assert.equal(paused.snapshot.tick, beforePause.tick);
  assert.deepEqual(paused.snapshot.enemies, beforePause.enemies);
});

test("invalid duplicate wave start is rejected without changing state", () => {
  const simulation = createSimulation();
  simulation.dispatch({ type: "start-wave" });
  const before = simulation.getSnapshot();

  const result = simulation.dispatch({ type: "start-wave" });

  assert.equal(result.accepted, false);
  assert.deepEqual(simulation.getSnapshot(), before);
});

test("a wave completes after all scheduled enemies leak, awarding the round bonus", () => {
  const simulation = createSimulation();
  simulation.dispatch({ type: "start-wave" });

  const result = simulation.advance(2500);

  assert.equal(result.snapshot.waveActive, false);
  assert.equal(result.snapshot.round, 2);
  assert.equal(result.snapshot.lives, 144);
  assert.equal(result.snapshot.cash, 805);
  assert.ok(result.events.some((event) => event.type === "wave-completed"));
});

test("snapshots do not expose mutable internal enemy objects", () => {
  const simulation = createSimulation();
  simulation.dispatch({ type: "start-wave" });
  simulation.advance(30);
  const snapshot = simulation.getSnapshot();

  snapshot.enemies[0].hp = -999;

  assert.notEqual(simulation.getSnapshot().enemies[0].hp, -999);
});

test("tower placement validates the map and exact available cash", () => {
  const simulation = new GameSimulation({
    map: MAPS_DATA[0],
    difficulty: "easy",
    startingCash: 175,
    startingLives: 150,
    seed: 1,
  });

  const placed = simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 500, y: 200 });
  assert.equal(placed.accepted, true);
  assert.equal(simulation.getSnapshot().cash, 0);
  assert.equal(simulation.getSnapshot().towers.length, 1);

  const unaffordable = simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 400, y: 200 });
  assert.equal(unaffordable.accepted, false);
  assert.equal(simulation.getSnapshot().cash, 0);
});

test("invalid tower placement does not spend cash", () => {
  const simulation = createSimulation();
  const before = simulation.getSnapshot();
  const result = simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 220, y: 140 });

  assert.equal(result.accepted, false);
  assert.equal(simulation.getSnapshot().cash, before.cash);
  assert.equal(simulation.getSnapshot().towers.length, 0);
});

test("tower upgrades apply stat changes and selling refunds 70 percent of investment", () => {
  const simulation = createSimulation();
  const placed = simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 500, y: 200 });
  assert.equal(placed.accepted, true);
  const towerId = simulation.getSnapshot().towers[0].id;

  const upgrade = simulation.dispatch({ type: "upgrade-tower", towerId, path: 0 });
  assert.equal(upgrade.accepted, true);
  assert.equal(simulation.getSnapshot().towers[0].damage, 3);
  assert.equal(simulation.getSnapshot().cash, 425);

  const sold = simulation.dispatch({ type: "sell-tower", towerId });
  assert.equal(sold.accepted, true);
  assert.equal(simulation.getSnapshot().towers.length, 0);
  assert.equal(simulation.getSnapshot().cash, 620);
});

test("insufficient funds and invalid upgrades leave tower and cash unchanged", () => {
  const simulation = new GameSimulation({
    map: MAPS_DATA[0],
    difficulty: "easy",
    startingCash: 175,
    startingLives: 150,
    seed: 3,
  });
  simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 500, y: 200 });
  const towerId = simulation.getSnapshot().towers[0].id;
  const before = simulation.getSnapshot();

  const upgrade = simulation.dispatch({ type: "upgrade-tower", towerId, path: 0 });

  assert.equal(upgrade.accepted, false);
  assert.equal(simulation.getSnapshot().cash, before.cash);
  assert.deepEqual(simulation.getSnapshot().towers, before.towers);
});

test("a placed archer attacks enemies and earns kill rewards through simulation ticks", () => {
  const simulation = createSimulation(9);
  simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 500, y: 200 });
  simulation.dispatch({ type: "start-wave" });

  const result = simulation.advance(60 * 45);

  assert.ok(result.events.some((event) => event.type === "enemy-killed"));
  assert.ok(result.snapshot.cash > 525);
  assert.ok(result.snapshot.towers[0].totalDamage > 0);
});

test("targeting priority changes are validated and reflected in snapshots", () => {
  const simulation = createSimulation();
  simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 500, y: 200 });
  const towerId = simulation.getSnapshot().towers[0].id;

  const changed = simulation.dispatch({ type: "set-target-priority", towerId, priority: "strong" });
  assert.equal(changed.accepted, true);
  assert.equal(simulation.getSnapshot().towers[0].targetPriority, "strong");

  const invalid = simulation.dispatch({ type: "set-target-priority", towerId: "missing", priority: "first" });
  assert.equal(invalid.accepted, false);
});

test("physical damage is reduced by armor while explosive damage bypasses it", () => {
  const armored = { hp: 100, shield: 0, isLead: false, hasArmor: true, armorReduction: 0.4 };
  const physical = resolveDamage(armored, 10, "physical", false);
  const explosive = resolveDamage(armored, 10, "explosive", false);

  assert.equal(physical.hp, 94);
  assert.equal(physical.damage, 6);
  assert.equal(explosive.hp, 90);
  assert.equal(explosive.damage, 10);
});

test("lead blocks physical damage unless the attack has lead penetration", () => {
  const lead = { hp: 100, shield: 0, isLead: true, hasArmor: false, armorReduction: 0 };
  const blocked = resolveDamage(lead, 10, "physical", false);
  const penetrated = resolveDamage(lead, 10, "physical", true);
  const explosive = resolveDamage(lead, 10, "explosive", false);

  assert.equal(blocked.applied, false);
  assert.equal(blocked.hp, 100);
  assert.equal(penetrated.hp, 90);
  assert.equal(explosive.hp, 90);
});

test("shields absorb incoming damage before health", () => {
  const shielded = { hp: 100, shield: 8, isLead: false, hasArmor: false, armorReduction: 0 };
  const partial = resolveDamage(shielded, 5, "physical", false);
  const broken = resolveDamage(shielded, 12, "physical", false);

  assert.equal(partial.shield, 3);
  assert.equal(partial.hp, 100);
  assert.equal(partial.damage, 5);
  assert.equal(broken.shield, 0);
  assert.equal(broken.hp, 96);
  assert.equal(broken.damage, 12);
});

test("invalid damage values cannot change enemy health", () => {
  const enemy = { hp: 100, shield: 10, isLead: false, hasArmor: false, armorReduction: 0 };
  assert.equal(resolveDamage(enemy, -5, "physical", false).applied, false);
  assert.equal(resolveDamage(enemy, Number.NaN, "physical", false).hp, 100);
});


test("damage resistances apply after armor and before shield absorption", () => {
  const enemy = {
    hp: 100,
    shield: 20,
    isLead: false,
    hasArmor: true,
    armorReduction: 0.25,
    resistances: { physical: 0.2, fire: 0.5 },
  };
  const physical = resolveDamage(enemy, 100, "physical", false);
  assert.equal(physical.damage, 60);
  assert.equal(physical.shield, 0);
  assert.equal(physical.hp, 60);

  const fire = resolveDamage(enemy, 100, "fire", false);
  assert.equal(fire.damage, 50);
  assert.equal(fire.shield, 0);
  assert.equal(fire.hp, 70);
});

test("boss phase thresholds are stable and handle invalid health inputs", () => {
  assert.equal(getBossPhaseForHealth(100, 100), 1);
  assert.equal(getBossPhaseForHealth(66, 100), 2);
  assert.equal(getBossPhaseForHealth(33, 100), 3);
  assert.equal(getBossPhaseForHealth(0, 100), 3);
  assert.equal(getBossPhaseForHealth(100, 0), 1);
  assert.equal(getBossPhaseForHealth(Number.NaN, 100), 1);
});

test("Cannon concussion upgrades expose their stun duration to simulation state", () => {
  const simulation = new GameSimulation({
    map: MAPS_DATA[0],
    difficulty: "easy",
    startingCash: 3000,
    startingLives: 150,
    seed: 5,
    towerXp: { cannon: 100_000 },
  });
  const placed = simulation.dispatch({ type: "place-tower", towerDefId: "cannon", x: 500, y: 200 });
  assert.equal(placed.accepted, true);
  const towerId = simulation.getSnapshot().towers[0].id;
  assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 2 }).accepted, true);
  assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 2 }).accepted, true);
  assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 2 }).accepted, true);
  assert.equal(simulation.getSnapshot().towers[0].stunDuration, 1.2);
});


test("Alchemist stimulant aura applies tiered damage, pierce, and attack-speed bonuses", () => {
  const attacker = {
    id: "tower-attacker",
    towerDefId: "archer",
    x: 100,
    y: 100,
    damage: 2,
    attackSpeed: 1,
    pierce: 3,
  };
  const tierThreeAlchemist = {
    id: "tower-alchemist",
    towerDefId: "alchemist",
    x: 200,
    y: 100,
    range: 120,
    tierPath1: 3,
  };
  assert.deepEqual(getCombatStatsWithSupport(attacker, [tierThreeAlchemist]), {
    damage: 3,
    attackSpeed: 1.15,
    pierce: 5,
  });
  assert.deepEqual(getCombatStatsWithSupport(attacker, [{ ...tierThreeAlchemist, tierPath1: 4 }]), {
    damage: 4,
    attackSpeed: 1.25,
    pierce: 6,
  });
  assert.deepEqual(getCombatStatsWithSupport(attacker, [{ ...tierThreeAlchemist, x: 500 }]), {
    damage: 2,
    attackSpeed: 1,
    pierce: 3,
  });
});

test("fractional status damage remains fractional through the shared damage pipeline", () => {
  const enemy = {
    hp: 10,
    shield: 0,
    isLead: false,
    hasArmor: false,
    armorReduction: 0,
    resistances: {},
  };
  const result = resolveDamage(enemy, 0.5, "fire", false);
  assert.equal(result.damage, 0.5);
  assert.equal(result.hp, 9.5);
});


test("upgrade paths enforce the two-path limit and secondary tier cap", () => {
  const difficulty = DIFFICULTIES.easy;
  const simulation = new GameSimulation({
    map: MAPS_DATA[0],
    difficulty: difficulty.id,
    startingCash: 50_000,
    startingLives: difficulty.startingLives,
    seed: 31,
    towerXp: { archer: 100_000 },
  });
  simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 500, y: 200 });
  const towerId = simulation.getSnapshot().towers[0].id;

  assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 0 }).accepted, true);
  assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 1 }).accepted, true);
  const beforeThirdPath = simulation.getSnapshot();
  const thirdPath = simulation.dispatch({ type: "upgrade-tower", towerId, path: 2 });
  assert.equal(thirdPath.accepted, false);
  assert.deepEqual(simulation.getSnapshot(), beforeThirdPath);

  assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 1 }).accepted, true);
  assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 0 }).accepted, true);
  assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 0 }).accepted, true);
  const beforeCrossPath = simulation.getSnapshot();
  const crossPath = simulation.dispatch({ type: "upgrade-tower", towerId, path: 1 });
  assert.equal(crossPath.accepted, false);
  assert.deepEqual(simulation.getSnapshot(), beforeCrossPath);
});

test("tower XP requirements are enforced by the simulation, not only by the UI", () => {
  const simulation = new GameSimulation({
    map: MAPS_DATA[0],
    difficulty: "easy",
    startingCash: 10_000,
    startingLives: 150,
    seed: 32,
    towerXp: { archer: 0 },
  });
  simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 500, y: 200 });
  const towerId = simulation.getSnapshot().towers[0].id;
  assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 0 }).accepted, true);

  const before = simulation.getSnapshot();
  const locked = simulation.dispatch({ type: "upgrade-tower", towerId, path: 0 });
  assert.equal(locked.accepted, false);
  assert.match(locked.reason, /300 tower XP/);
  assert.deepEqual(simulation.getSnapshot(), before);
});

test("tier 6 requires a tier 5 branch, sufficient tower XP, and available cash", () => {
  const simulation = new GameSimulation({
    map: MAPS_DATA[0],
    difficulty: "easy",
    startingCash: 200_000,
    startingLives: 150,
    seed: 33,
    towerXp: { archer: 100_000 },
  });
  simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 500, y: 200 });
  const towerId = simulation.getSnapshot().towers[0].id;

  const early = simulation.dispatch({ type: "upgrade-tier6", towerId });
  assert.equal(early.accepted, false);
  assert.match(early.reason, /tier 5 upgrade/);

  for (let tier = 0; tier < 5; tier += 1) {
    assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 0 }).accepted, true);
  }
  const upgraded = simulation.dispatch({ type: "upgrade-tier6", towerId });
  assert.equal(upgraded.accepted, true);
  assert.equal(simulation.getSnapshot().towers[0].hasTier6, true);
});


test("active abilities are simulation commands with authoritative cooldowns", () => {
  const difficulty = DIFFICULTIES.easy;
  const simulation = new GameSimulation({
    map: MAPS_DATA[0],
    difficulty: difficulty.id,
    startingCash: 60_000,
    startingLives: difficulty.startingLives,
    seed: 401,
    towerXp: { archer: 100_000 },
  });
  assert.equal(simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 500, y: 200 }).accepted, true);
  const towerId = simulation.getSnapshot().towers[0].id;
  for (let tier = 0; tier < 5; tier += 1) {
    assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 1 }).accepted, true);
  }
  simulation.dispatch({ type: "start-wave" });
  simulation.advance(30);

  const used = simulation.dispatch({ type: "trigger-active-ability", towerId });
  assert.equal(used.accepted, true);
  assert.ok(used.events.some((event) => event.type === "ability-used" && event.ability === "active"));
  const cooldown = simulation.dispatch({ type: "trigger-active-ability", towerId });
  assert.equal(cooldown.accepted, false);
  assert.match(cooldown.reason, /recharging/);
});

test("Tier 6 ability requires mastery and enforces its own cooldown", () => {
  const difficulty = DIFFICULTIES.easy;
  const simulation = new GameSimulation({
    map: MAPS_DATA[0],
    difficulty: difficulty.id,
    startingCash: 250_000,
    startingLives: difficulty.startingLives,
    seed: 402,
    towerXp: { archer: 100_000 },
  });
  simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 500, y: 200 });
  const towerId = simulation.getSnapshot().towers[0].id;
  for (let tier = 0; tier < 5; tier += 1) {
    assert.equal(simulation.dispatch({ type: "upgrade-tower", towerId, path: 0 }).accepted, true);
  }
  assert.equal(simulation.dispatch({ type: "upgrade-tier6", towerId }).accepted, true);
  simulation.dispatch({ type: "start-wave" });
  simulation.advance(30);

  const used = simulation.dispatch({ type: "trigger-tier6-ability", towerId });
  assert.equal(used.accepted, true);
  assert.ok(used.events.some((event) => event.type === "ability-used" && event.ability === "tier6"));
  const cooldown = simulation.dispatch({ type: "trigger-tier6-ability", towerId });
  assert.equal(cooldown.accepted, false);
  assert.match(cooldown.reason, /recharging/);
});


test("simulation awards tower research XP from combat contribution at wave completion", () => {
  const difficulty = DIFFICULTIES.easy;
  const simulation = new GameSimulation({
    map: MAPS_DATA[0],
    difficulty: difficulty.id,
    startingCash: difficulty.startingCash,
    startingLives: difficulty.startingLives,
    seed: 511,
    towerXp: { archer: 0 },
  });
  assert.equal(simulation.dispatch({ type: "place-tower", towerDefId: "archer", x: 500, y: 200 }).accepted, true);
  simulation.dispatch({ type: "start-wave" });
  const result = simulation.advance(60 * 180);

  const earned = result.events.filter((event) => event.type === "tower-xp-earned" && event.towerDefId === "archer");
  assert.ok(earned.length > 0);
  assert.ok(earned.reduce((sum, event) => sum + event.amount, 0) > 0);
  assert.equal(result.snapshot.towers[0].roundDamage, 0);
  assert.equal(result.snapshot.towers[0].roundKills, 0);
});
