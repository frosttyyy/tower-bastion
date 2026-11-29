import test from "node:test";
import assert from "node:assert/strict";
import { GameSimulation } from "../../src/game/simulation/engine.ts";
import { compilePath, pointAtDistance } from "../../src/game/simulation/path.ts";
import { createRandomSource } from "../../src/game/simulation/rng.ts";
import { MAPS_DATA, DIFFICULTIES } from "../../src/data/maps.ts";

function createSimulation(seed = 12345) {
  const difficulty = DIFFICULTIES.easy;
  return new GameSimulation({
    map: MAPS_DATA[0],
    difficulty: difficulty.id,
    startingCash: difficulty.startingCash,
    startingLives: difficulty.startingLives,
    seed,
  });
}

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
