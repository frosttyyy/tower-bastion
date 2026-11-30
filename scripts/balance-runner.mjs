import { GameSimulation } from "../src/game/simulation/engine.ts";
import { MAPS_DATA, DIFFICULTIES } from "../src/data/maps.ts";

function readArgs(argv) {
  const args = { seeds: 5, rounds: 10, difficulty: "easy", map: MAPS_DATA[0].id, maxTicks: 180_000, loadout: ["archer", "archer", "cannon"] };
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key.startsWith("--")) continue;
    if (value === undefined || value.startsWith("--")) throw new Error(`Missing value for ${key}`);
    if (key === "--seeds") args.seeds = Number(value);
    else if (key === "--rounds") args.rounds = Number(value);
    else if (key === "--difficulty") args.difficulty = value;
    else if (key === "--map") args.map = value;
    else if (key === "--max-ticks") args.maxTicks = Number(value);
    else if (key === "--loadout") args.loadout = value.split(",").map((item) => item.trim()).filter(Boolean);
    index += 1;
  }
  for (const [name, value] of Object.entries({ seeds: args.seeds, rounds: args.rounds, maxTicks: args.maxTicks })) {
    if (!Number.isSafeInteger(value) || value < 1) throw new RangeError(`--${name} must be a positive integer`);
  }
  if (!DIFFICULTIES[args.difficulty]) throw new Error(`Unknown difficulty: ${args.difficulty}`);
  if (!MAPS_DATA.some((map) => map.id === args.map)) throw new Error(`Unknown map: ${args.map}`);
  if (args.loadout.length === 0) throw new Error("Loadout cannot be empty");
  return args;
}

function runScenario(options, seed) {
  const difficulty = DIFFICULTIES[options.difficulty];
  const map = MAPS_DATA.find((item) => item.id === options.map);
  const simulation = new GameSimulation({
    map,
    difficulty: difficulty.id,
    startingCash: difficulty.startingCash,
    startingLives: difficulty.startingLives,
    seed,
  });
  const placementCandidates = [
    [500, 200], [700, 300], [500, 500], [800, 300], [400, 250],
    [700, 500], [350, 500], [850, 300], [450, 100], [650, 100],
    [300, 250], [600, 500], [150, 350], [900, 100],
  ];
  const placements = [];
  let candidateIndex = 0;
  for (const towerDefId of options.loadout) {
    let placed = false;
    while (candidateIndex < placementCandidates.length && !placed) {
      const [x, y] = placementCandidates[candidateIndex++];
      const result = simulation.dispatch({ type: "place-tower", towerDefId, x, y });
      if (result.accepted) {
        placements.push({ towerDefId, x, y });
        placed = true;
      }
    }
  }

  const totals = { kills: 0, leaks: 0, damage: 0, wavesCleared: 0, peakEnemies: 0, ticks: 0 };
  let timedOut = false;
  for (let round = 0; round < options.rounds; round += 1) {
    const started = simulation.dispatch({ type: "start-wave" });
    if (!started.accepted) break;
    let waveTicks = 0;
    let waveCompleted = false;
    while (simulation.getSnapshot().waveActive && simulation.getSnapshot().status === "playing" && waveTicks < options.maxTicks) {
      const result = simulation.advance(600);
      waveTicks += 600;
      totals.ticks += 600;
      totals.kills += result.events.filter((event) => event.type === "enemy-killed").length;
      totals.leaks += result.events.filter((event) => event.type === "enemy-leaked").length;
      waveCompleted ||= result.events.some((event) => event.type === "wave-completed");
      totals.peakEnemies = Math.max(totals.peakEnemies, result.snapshot.enemies.length);
    }
    if (simulation.getSnapshot().waveActive) {
      timedOut = true;
      break;
    }
    if (waveCompleted || simulation.getSnapshot().status === "victory") totals.wavesCleared += 1;
    if (simulation.getSnapshot().status !== "playing") break;
  }
  const final = simulation.getSnapshot();
  totals.damage = final.towers.reduce((sum, tower) => sum + tower.totalDamage, 0);
  return {
    seed,
    result: final.status,
    roundReached: final.round,
    wavesCleared: totals.wavesCleared,
    livesRemaining: final.lives,
    cashRemaining: final.cash,
    placements,
    totals,
    timedOut,
  };
}

const options = readArgs(process.argv.slice(2));
const scenarios = Array.from({ length: options.seeds }, (_, index) => runScenario(options, index + 1));
const completed = scenarios.filter((scenario) => !scenario.timedOut);
const summary = {
  configuration: {
    map: options.map,
    difficulty: options.difficulty,
    seeds: options.seeds,
    roundsRequested: options.rounds,
    loadout: options.loadout,
    maxTicksPerWave: options.maxTicks,
  },
  aggregate: {
    completedScenarios: completed.length,
    timedOutScenarios: scenarios.length - completed.length,
    averageWavesCleared: scenarios.reduce((sum, item) => sum + item.wavesCleared, 0) / scenarios.length,
    averageLivesRemaining: scenarios.reduce((sum, item) => sum + item.livesRemaining, 0) / scenarios.length,
    averageDamage: scenarios.reduce((sum, item) => sum + item.totals.damage, 0) / scenarios.length,
    averageKills: scenarios.reduce((sum, item) => sum + item.totals.kills, 0) / scenarios.length,
    averageLeaks: scenarios.reduce((sum, item) => sum + item.totals.leaks, 0) / scenarios.length,
  },
  scenarios,
};
process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
if (scenarios.some((scenario) => scenario.timedOut)) process.exitCode = 2;
