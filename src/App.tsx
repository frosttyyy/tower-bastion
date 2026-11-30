import React, { useCallback, useEffect, useRef, useState } from "react";
import type {
  DifficultyConfig,
  GameChallenge,
  MapDefinition,
  PlacedTower,
  TargetPriority,
  TowerDefinition,
} from "./types/game";
import { TOWERS_DATA } from "./data/towers";
import { DIFFICULTIES, MAPS_DATA } from "./data/maps";
import {
  GameSettings,
  addCombatXpToTowers,
  loadGameSettings,
  loadPlayerProfile,
  recordGameStats,
  saveGameSettings,
  savePlayerProfile,
} from "./services/storage";
import { sound } from "./services/audio";
import { GameSimulation, type SimulationCommand, type SimulationEvent, type SimulationSnapshot } from "./game/simulation/engine";
import { toPresentationState } from "./game/simulation/presentation";

import { HUD } from "./components/HUD";
import { GameCanvas } from "./components/GameCanvas";
import { TowerTray } from "./components/TowerTray";
import { UpgradePanel } from "./components/UpgradePanel";
import { MainMenu } from "./components/MainMenu";
import { MapSelectModal } from "./components/MapSelectModal";
import { TowerAlmanac } from "./components/TowerAlmanac";
import { AchievementsModal } from "./components/AchievementsModal";
import { ChallengesModal } from "./components/ChallengesModal";
import { SettingsModal } from "./components/SettingsModal";
import { GameOverModal } from "./components/GameOverModal";
import { TowerUpgradesModal } from "./components/TowerUpgradesModal";
import { CosmeticsModal } from "./components/CosmeticsModal";
import { SpecialistSelectModal } from "./components/SpecialistSelectModal";
import { SkillTreeModal } from "./components/SkillTreeModal";
import { WaveWarningBanner } from "./components/WaveWarningBanner";

export default function App() {
  const [profile, setProfile] = useState(() => loadPlayerProfile());
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [screen, setScreen] = useState<"menu" | "playing">("menu");
  const [modal, setModal] = useState<
    | "map_select" | "specialists" | "research" | "knowledge" | "cosmetics"
    | "almanac" | "achievements" | "challenges" | "settings" | "game_over" | null
  >(null);

  const [currentMap, setCurrentMap] = useState<MapDefinition>(MAPS_DATA[0]);
  const [difficulty, setDifficulty] = useState<DifficultyConfig>(DIFFICULTIES.easy);
  const [activeChallenge, setActiveChallenge] = useState<GameChallenge | null>(null);

  const simulationRef = useRef<GameSimulation | null>(null);
  const snapshotRef = useRef<SimulationSnapshot | null>(null);
  const previousTowerTotalsRef = useRef<Record<string, { damage: number; kills: number }>>({});
  const dpsHistoryRef = useRef<Array<{ time: number; towerId: string; amount: number }>>([]);
  const lastDpsUpdateRef = useRef(0);
  const runStatsRef = useRef({
    enemiesPopped: 0,
    goldEarned: 0,
    hasUnlockedT6: false,
    earnedCommanderCash: 0,
  });

  // These React values are read-only projections of the authoritative simulation snapshot.
  const [round, setRound] = useState(1);
  const [lives, setLives] = useState(150);
  const [cash, setCash] = useState(850);
  const [isWaveActive, setIsWaveActive] = useState(false);
  const [isFreeplay, setIsFreeplay] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [placedTowers, setPlacedTowers] = useState<PlacedTower[]>([]);
  const [activeEnemies, setActiveEnemies] = useState<ReturnType<typeof toPresentationState>["enemies"]>([]);
  const [activeProjectiles, setActiveProjectiles] = useState<ReturnType<typeof toPresentationState>["projectiles"]>([]);

  const [gameSpeed, setGameSpeed] = useState(1);
  const [autoStartWave, setAutoStartWave] = useState(false);
  const [selectedTowerId, setSelectedTowerId] = useState<string | null>(null);
  const [towerDefToPlace, setTowerDefToPlace] = useState<TowerDefinition | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [totalDps, setTotalDps] = useState(0);
  const [towerDpsMap, setTowerDpsMap] = useState<Record<string, number>>({});
  const [warningBannerRound, setWarningBannerRound] = useState<number | null>(1);

  const syncSnapshot = useCallback((snapshot: SimulationSnapshot) => {
    snapshotRef.current = snapshot;
    const presentation = toPresentationState(snapshot);
    setRound(snapshot.round);
    setLives(snapshot.lives);
    setCash(snapshot.cash);
    setIsWaveActive(snapshot.waveActive);
    setIsPaused(snapshot.paused);
    setPlacedTowers(presentation.towers);
    setActiveEnemies(presentation.enemies);
    setActiveProjectiles(presentation.projectiles);
  }, []);

  const dispatch = useCallback((command: SimulationCommand) => {
    const simulation = simulationRef.current;
    if (!simulation) return { accepted: false, reason: "No active simulation", events: [] as readonly SimulationEvent[] };
    const result = simulation.dispatch(command);
    if (result.accepted) syncSnapshot(simulation.getSnapshot());
    return result;
  }, [syncSnapshot]);

  const handleStartGame = (map: MapDefinition, diff: DifficultyConfig, challenge?: GameChallenge) => {
    const startingCash = challenge ? challenge.startingCash : diff.startingCash;
    const simulation = new GameSimulation({
      map,
      difficulty: diff.id,
      startingCash,
      startingLives: diff.startingLives,
      seed: Math.floor(Math.random() * 2_147_483_647) + 1,
      towerXp: profileRef.current.towerXp,
    });
    simulationRef.current = simulation;
    previousTowerTotalsRef.current = {};
    dpsHistoryRef.current = [];
    runStatsRef.current = { enemiesPopped: 0, goldEarned: 0, hasUnlockedT6: false, earnedCommanderCash: 0 };
    setCurrentMap(map);
    setDifficulty(diff);
    setActiveChallenge(challenge ?? null);
    setIsFreeplay(false);
    setGameSpeed(1);
    setTotalDps(0);
    setTowerDpsMap({});
    setSelectedTowerId(null);
    setTowerDefToPlace(null);
    setDragPos(null);
    setWarningBannerRound(1);
    syncSnapshot(simulation.getSnapshot());
    setModal(null);
    setScreen("playing");
  };

  const handleStartNextWave = useCallback(() => {
    const result = dispatch({ type: "start-wave" });
    if (!result.accepted) return;
    sound.playClick();
    const currentRound = snapshotRef.current?.round ?? 1;
    if ([40, 60, 80, 100].includes(currentRound)) sound.playBossSpawn();
    if ([1, 3, 12, 14, 20, 40, 60, 80, 81, 100].includes(currentRound)) setWarningBannerRound(currentRound);
  }, [dispatch]);

  const handleTogglePause = useCallback(() => {
    const paused = snapshotRef.current?.paused ?? false;
    dispatch({ type: "set-paused", paused: !paused });
  }, [dispatch]);

  const handlePlaceTower = useCallback((x: number, y: number) => {
    if (!towerDefToPlace) return;
    const result = dispatch({ type: "place-tower", towerDefId: towerDefToPlace.id, x, y });
    if (!result.accepted) return;
    const placed = result.events.find((event) => event.type === "tower-placed");
    if (placed?.type === "tower-placed") {
      setSelectedTowerId(placed.towerId);
      sound.playUpgrade();
    }
    setTowerDefToPlace(null);
    setDragPos(null);
  }, [dispatch, towerDefToPlace]);

  const handleUpgradePath = useCallback((path: 0 | 1 | 2) => {
    if (!selectedTowerId) return;
    const result = dispatch({ type: "upgrade-tower", towerId: selectedTowerId, path });
    if (result.accepted) sound.playUpgrade();
  }, [dispatch, selectedTowerId]);

  const handleUpgradeTier6 = useCallback(() => {
    if (!selectedTowerId) return;
    const result = dispatch({ type: "upgrade-tier6", towerId: selectedTowerId });
    if (result.accepted) {
      runStatsRef.current.hasUnlockedT6 = true;
      sound.playUpgrade();
    }
  }, [dispatch, selectedTowerId]);

  const handleTriggerActiveAbility = useCallback(() => {
    if (!selectedTowerId) return;
    const result = dispatch({ type: "trigger-active-ability", towerId: selectedTowerId });
    if (result.accepted) sound.playAbility();
  }, [dispatch, selectedTowerId]);

  const handleTriggerT6Ability = useCallback(() => {
    if (!selectedTowerId) return;
    const result = dispatch({ type: "trigger-tier6-ability", towerId: selectedTowerId });
    if (result.accepted) sound.playAbility();
  }, [dispatch, selectedTowerId]);

  const handleSellTower = useCallback(() => {
    if (!selectedTowerId) return;
    const result = dispatch({ type: "sell-tower", towerId: selectedTowerId });
    if (result.accepted) {
      setSelectedTowerId(null);
      sound.playCoin();
    }
  }, [dispatch, selectedTowerId]);

  const handleChangePriority = useCallback((priority: TargetPriority) => {
    if (!selectedTowerId) return;
    dispatch({ type: "set-target-priority", towerId: selectedTowerId, priority });
  }, [dispatch, selectedTowerId]);

  const handleNavigateTower = useCallback((direction: "prev" | "next") => {
    if (placedTowers.length === 0) return;
    const index = selectedTowerId ? placedTowers.findIndex((tower) => tower.id === selectedTowerId) : -1;
    const next = direction === "next"
      ? (index + 1 >= placedTowers.length ? 0 : index + 1)
      : (index - 1 < 0 ? placedTowers.length - 1 : index - 1);
    setSelectedTowerId(placedTowers[next]?.id ?? null);
  }, [placedTowers, selectedTowerId]);

  const handleContinueFreeplay = useCallback(() => {
    const result = dispatch({ type: "continue-freeplay" });
    if (!result.accepted) return;
    setIsFreeplay(true);
    setModal(null);
    window.setTimeout(() => {
      dispatch({ type: "start-wave" });
    }, 450);
  }, [dispatch]);

  const processEvents = useCallback((events: readonly SimulationEvent[], snapshot: SimulationSnapshot) => {
    const now = performance.now();
    for (const event of events) {
      if (event.type === "enemy-killed") {
        runStatsRef.current.enemiesPopped += 1;
        runStatsRef.current.goldEarned += event.reward;
        sound.playPop();
      } else if (event.type === "enemy-leaked") {
        // Leak feedback is represented by the authoritative lives counter.
      } else if (event.type === "damage-dealt") {
        dpsHistoryRef.current.push({ time: now, towerId: event.sourceTowerId, amount: event.amount });
      } else if (event.type === "ability-used") {
        runStatsRef.current.goldEarned += event.cashGranted;
      } else if (event.type === "wave-completed") {
        runStatsRef.current.goldEarned += event.bonus;
        sound.playCoin();

        const gains: Record<string, number> = {};
        for (const tower of snapshot.towers) {
          const previous = previousTowerTotalsRef.current[tower.id] ?? { damage: 0, kills: 0 };
          const damage = Math.max(0, tower.totalDamage - previous.damage);
          const kills = Math.max(0, tower.totalKills - previous.kills);
          if (damage > 0 || kills > 0) {
            gains[tower.towerDefId] = (gains[tower.towerDefId] ?? 0) + Math.max(20, Math.round((damage * Math.max(1, kills)) / 50));
          }
          previousTowerTotalsRef.current[tower.id] = { damage: tower.totalDamage, kills: tower.totalKills };
        }
        if (Object.keys(gains).length > 0) {
          const updated = addCombatXpToTowers(profileRef.current, gains);
          profileRef.current = updated;
          setProfile(updated);
        }

        if (autoStartWave) {
          window.setTimeout(() => {
            if (simulationRef.current?.getSnapshot().status === "playing") dispatch({ type: "start-wave" });
          }, 1400);
        }
      } else if (event.type === "game-over") {
        const { updatedProfile, commanderCashEarned } = recordGameStats(profileRef.current, {
          won: event.result === "victory",
          roundReached: event.round,
          enemiesPopped: runStatsRef.current.enemiesPopped,
          goldEarned: runStatsRef.current.goldEarned,
          mapId: currentMap.id,
          difficulty: difficulty.id,
          tier6Unlocked: runStatsRef.current.hasUnlockedT6,
        });
        profileRef.current = updatedProfile;
        runStatsRef.current.earnedCommanderCash = commanderCashEarned;
        setProfile(updatedProfile);
        setModal("game_over");
      }
    }

    if (now - lastDpsUpdateRef.current >= 200) {
      lastDpsUpdateRef.current = now;
      dpsHistoryRef.current = dpsHistoryRef.current.filter((entry) => now - entry.time <= 1000);
      const totals: Record<string, number> = {};
      let total = 0;
      for (const entry of dpsHistoryRef.current) {
        totals[entry.towerId] = (totals[entry.towerId] ?? 0) + entry.amount;
        total += entry.amount;
      }
      setTowerDpsMap(totals);
      setTotalDps(total);
    }
  }, [autoStartWave, currentMap.id, difficulty.id, dispatch]);

  // Fixed-step simulation scheduler. Render cadence and game outcomes are independent.
  useEffect(() => {
    if (screen !== "playing" || !simulationRef.current) return;
    let frameId = 0;
    let lastTime = 0;
    let accumulator = 0;
    let running = true;

    const frame = (timestamp: number) => {
      if (!running) return;
      if (lastTime === 0) lastTime = timestamp;
      const elapsed = Math.min(0.25, Math.max(0, (timestamp - lastTime) / 1000));
      lastTime = timestamp;

      const simulation = simulationRef.current;
      const current = snapshotRef.current;
      if (simulation && current && !current.paused && current.status === "playing") {
        accumulator += elapsed * gameSpeed;
        const ticks = Math.min(60, Math.floor(accumulator * 60));
        if (ticks > 0) {
          accumulator -= ticks / 60;
          const result = simulation.advance(ticks);
          processEvents(result.events, result.snapshot);
          syncSnapshot(result.snapshot);
        }
      } else {
        accumulator = 0;
      }

      frameId = requestAnimationFrame(frame);
    };

    frameId = requestAnimationFrame(frame);
    return () => {
      running = false;
      cancelAnimationFrame(frameId);
    };
  }, [screen, gameSpeed, processEvents, syncSnapshot]);

  useEffect(() => {
    sound.setVolume(settings.sfxVolume);
    sound.setMuted(settings.isMuted);
    saveGameSettings(settings);
  }, [settings]);

  useEffect(() => {
    savePlayerProfile(profile);
  }, [profile]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (screen !== "playing") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;

      if (modal !== null) {
        if (event.code === "Escape" && modal !== "game_over") {
          event.preventDefault();
          setModal(null);
        }
        return;
      }

      if (event.code === "Space") {
        event.preventDefault();
        if (isPaused) handleTogglePause();
        else if (!isWaveActive) handleStartNextWave();
        else handleTogglePause();
      } else if (event.code === "Escape") {
        event.preventDefault();
        handleTogglePause();
      } else if (event.code === "Backspace" || event.code === "Delete") {
        if (selectedTowerId) handleSellTower();
      } else if (event.key === "," || event.key === "<") {
        handleNavigateTower("prev");
      } else if (event.key === "." || event.key === ">") {
        handleNavigateTower("next");
      } else if (event.key >= "1" && event.key <= "9") {
        const index = Number.parseInt(event.key, 10) - 1;
        if (TOWERS_DATA[index]) {
          setTowerDefToPlace(TOWERS_DATA[index]);
          setSelectedTowerId(null);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [screen, modal, isPaused, isWaveActive, selectedTowerId, handleStartNextWave, handleTogglePause, handleSellTower, handleNavigateTower]);

  const selectedPlacedTower = placedTowers.find((tower) => tower.id === selectedTowerId) ?? null;
  const activeSpecialistDef = null;
  const placedSpecialist = null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-stone-950 font-sans flex flex-col">
      {/* 1. Main Menu View */}
      {screen === 'menu' && (
        <MainMenu
          profile={profile}
          onPlayClick={() => setModal('map_select')}
          onSpecialistsClick={() => setModal('specialists')}
          onResearchClick={() => setModal('research')}
          onKnowledgeClick={() => setModal('knowledge')}
          onCosmeticsClick={() => setModal('cosmetics')}
          onAlmanacClick={() => setModal('almanac')}
          onAchievementsClick={() => setModal('achievements')}
          onChallengesClick={() => setModal('challenges')}
          onSettingsClick={() => setModal('settings')}
        />
      )}

      {/* 2. Active Game View */}
      {screen === 'playing' && (
        <div className="flex-1 flex flex-col h-full overflow-hidden relative">
          <HUD
            lives={lives}
            cash={cash}
            commanderCash={profile.commanderCash}
            totalDps={totalDps}
            round={round}
            maxRounds={difficulty.maxRounds}
            isFreeplay={isFreeplay}
            difficulty={difficulty}
            isWaveActive={isWaveActive}
            isPaused={isPaused}
            gameSpeed={gameSpeed}
            autoStartWave={autoStartWave}
            onTogglePlay={handleTogglePause}
            onToggleSpeed={() => setGameSpeed((s) => (s === 1 ? 2 : s === 2 ? 3 : 1))}
            onToggleAutoStart={() => setAutoStartWave((a) => !a)}
            onOpenMenu={() => setScreen('menu')}
            onStartNextWave={handleStartNextWave}
            onOpenKnowledgeTree={() => setModal('knowledge')}
          />

          {/* Tactical Warning Banner for Milestone Rounds */}
          {warningBannerRound !== null && (
            <WaveWarningBanner
              round={warningBannerRound}
              onDismiss={() => setWarningBannerRound(null)}
            />
          )}

          <div className="flex-1 flex flex-col lg:flex-row relative overflow-hidden">
            {/* Left 80%: Strategic Battlefield Canvas */}
            <div
              className="w-full lg:w-[78%] xl:w-[80%] h-full relative flex items-center justify-center p-2 bg-stone-950 overflow-hidden"
            >
              <GameCanvas
                map={currentMap}
                towers={placedTowers}
                specialist={null}
                enemies={activeEnemies}
                projectiles={activeProjectiles}
                selectedTowerId={selectedTowerId}
                draggingTower={towerDefToPlace}
                draggingSpecialist={false}
                dragPos={dragPos}
                onSelectTower={(tower) => {
                  setSelectedTowerId(tower?.id ?? null);
                  setTowerDefToPlace(null);
                }}
                onDoubleClickTower={(tower) => setSelectedTowerId(tower.id)}
                onSelectSpecialist={() => undefined}
                onPlaceTower={handlePlaceTower}
                onPlaceSpecialist={() => undefined}
                onCanvasMouseMove={(x, y) => setDragPos({ x, y })}
                onCanvasMouseLeave={() => setDragPos(null)}
              />            </div>

            {/* Right 20%: Integrated Tower Command Dock (Switches cleanly between Tower Shop & Upgrade Inspector) */}
            <div className="w-full lg:w-[22%] xl:w-[20%] h-full bg-stone-900 border-l border-stone-800 flex flex-col overflow-hidden relative shadow-2xl z-10">
              {selectedPlacedTower ? (
                <UpgradePanel
                  tower={selectedPlacedTower}
                  allPlacedTowers={placedTowers}
                  profile={profile}
                  currentCash={cash}
                  costMultiplier={difficulty.costMultiplier}
                  realtimeDps={towerDpsMap[selectedPlacedTower.id] || 0}
                  onClose={() => setSelectedTowerId(null)}
                  onUpgradePath={handleUpgradePath}
                  onUpgradeTier6={handleUpgradeTier6}
                  onSellTower={handleSellTower}
                  onChangeTargetPriority={handleChangePriority}
                  onTriggerActiveAbility={handleTriggerActiveAbility}
                  onTriggerT6Ability={handleTriggerT6Ability}
                  onNavigateTower={handleNavigateTower}
                  onOpenResearchLab={() => setModal('research')}
                />
              ) : (
                <TowerTray
                  currentCash={cash}
                  costMultiplier={difficulty.costMultiplier}
                  selectedTowerDef={towerDefToPlace}
                  selectedTower={selectedPlacedTower}
                  placedTowers={placedTowers}
                  specialistDef={null}
                  placedSpecialist={null}
                  onSelectTowerToPlace={(def) => {
                    setTowerDefToPlace(def);
                                setSelectedTowerId(null);
                    sound.playClick();
                  }}
                  onSelectSpecialistToPlace={() => undefined}
                  onOpenUpgradeMenu={() => setModal('research')}
                  onNavigateTower={handleNavigateTower}
                  onOpenResearchTree={() => setModal('research')}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {screen === "playing" && isPaused && modal !== "game_over" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="pause-menu-title">
          <section className="w-full max-w-md rounded-2xl border border-stone-700 bg-stone-900 p-6 text-white shadow-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">Tower Bastion</p>
            <h2 id="pause-menu-title" className="mt-2 text-3xl font-black tracking-tight">Game Paused</h2>
            <p className="mt-1 text-sm text-stone-400">Wave {round} · {difficulty.name}</p>
            <div className="mt-6 flex flex-col gap-2">
              <button onClick={handleTogglePause} className="rounded-xl bg-cyan-500 px-4 py-3 text-sm font-black text-stone-950 transition hover:bg-cyan-400">RESUME</button>
              <button onClick={() => handleStartGame(currentMap, difficulty, activeChallenge || undefined)} className="rounded-xl border border-stone-700 bg-stone-800 px-4 py-3 text-sm font-bold text-stone-100 transition hover:bg-stone-700">RESTART MATCH</button>
              <div className="rounded-xl border border-stone-800 bg-stone-950 p-3">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="pause-volume" className="text-sm font-semibold text-stone-200">Sound volume</label>
                  <button
                    onClick={() => setSettings((current) => ({ ...current, isMuted: !current.isMuted }))}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${settings.isMuted ? "border-rose-700 bg-rose-950 text-rose-300" : "border-cyan-700 bg-cyan-950 text-cyan-300"}`}
                    aria-pressed={settings.isMuted}
                  >{settings.isMuted ? "MUTED" : "UNMUTED"}</button>
                </div>
                <input
                  id="pause-volume"
                  aria-label="Sound effects volume"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.sfxVolume}
                  onChange={(event) => setSettings((current) => ({ ...current, sfxVolume: Number(event.currentTarget.value) }))}
                  className="mt-3 w-full accent-cyan-400"
                />
                <div className="mt-1 text-right text-xs tabular-nums text-stone-500">{Math.round(settings.sfxVolume * 100)}%</div>
              </div>
              <button onClick={() => { setModal(null); setScreen("menu"); }} className="rounded-xl border border-stone-800 px-4 py-3 text-sm font-bold text-stone-400 transition hover:border-stone-600 hover:text-white">QUIT TO MAIN MENU</button>
            </div>
            <p className="mt-4 text-center text-xs text-stone-500">Press Esc to resume.</p>
          </section>
        </div>
      )}

      {/* Modals */}
      {modal === 'map_select' && (
        <MapSelectModal
          onClose={() => setModal(null)}
          onStartGame={(map, diff) => handleStartGame(map, diff)}
        />
      )}

      {modal === 'specialists' && (
        <SpecialistSelectModal
          profile={profile}
          onUpdateProfile={(p) => setProfile(p)}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'research' && (
        <TowerUpgradesModal profile={profile} onClose={() => setModal(null)} />
      )}

      {modal === 'knowledge' && (
        <SkillTreeModal
          profile={profile}
          onUpdateProfile={(p) => {
            setProfile(p);
            savePlayerProfile(p);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'cosmetics' && (
        <CosmeticsModal
          profile={profile}
          onUpdateProfile={(p) => setProfile(p)}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'almanac' && <TowerAlmanac onClose={() => setModal(null)} />}

      {modal === 'achievements' && (
        <AchievementsModal profile={profile} onClose={() => setModal(null)} />
      )}

      {modal === 'challenges' && (
        <ChallengesModal
          onClose={() => setModal(null)}
          onStartChallenge={(ch, map, diff) => handleStartGame(map, diff, ch)}
        />
      )}

      {modal === 'settings' && (
        <SettingsModal
          profile={profile}
          settings={settings}
          onUpdateSettings={(newS) => setSettings(newS)}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'game_over' && (
        <GameOverModal
          isVictory={lives > 0}
          roundReached={round}
          enemiesPopped={runStatsRef.current.enemiesPopped}
          goldEarned={runStatsRef.current.goldEarned}
          commanderCashEarned={runStatsRef.current.earnedCommanderCash}
          canEnterFreeplay={lives > 0}
          isAlreadyFreeplay={isFreeplay}
          onContinueFreeplay={handleContinueFreeplay}
          onRestartGame={() => handleStartGame(currentMap, difficulty, activeChallenge || undefined)}
          onReturnToMenu={() => {
            setModal(null);
            setScreen('menu');
          }}
        />
      )}
    </div>
  );
}
