import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ActiveEnemy,
  DifficultyConfig,
  GameChallenge,
  MapDefinition,
  PlacedSpecialist,
  PlacedTower,
  Projectile,
  TargetPriority,
  TowerDefinition,
  WaveEnemyGroup,
} from './types/game';
import { TOWERS_DATA } from './data/towers';
import {
  ENEMY_ARCHETYPES,
  generateWaveForRound,
  getBossHealthScalingMultiplier,
  getKillRewardMultiplier,
  getMovementSpeedMultiplier,
  getEnemyStatsForDifficulty,
} from './data/enemies';
import { DIFFICULTIES, MAPS_DATA } from './data/maps';
import { SPECIALISTS_DATA } from './data/specialists';
import {
  GameSettings,
  addCombatXpToTowers,
  loadGameSettings,
  loadPlayerProfile,
  recordGameStats,
  saveGameSettings,
  savePlayerProfile,
} from './services/storage';
import { sound } from './services/audio';

import { HUD } from './components/HUD';
import { GameCanvas } from './components/GameCanvas';
import { TowerTray } from './components/TowerTray';
import { UpgradePanel } from './components/UpgradePanel';
import { MainMenu } from './components/MainMenu';
import { MapSelectModal } from './components/MapSelectModal';
import { TowerAlmanac } from './components/TowerAlmanac';
import { AchievementsModal } from './components/AchievementsModal';
import { ChallengesModal } from './components/ChallengesModal';
import { SettingsModal } from './components/SettingsModal';
import { GameOverModal } from './components/GameOverModal';
import { TowerUpgradesModal } from './components/TowerUpgradesModal';
import { CosmeticsModal } from './components/CosmeticsModal';
import { SpecialistSelectModal } from './components/SpecialistSelectModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { WaveWarningBanner } from './components/WaveWarningBanner';

interface QueuedSpawn {
  type: string;
  spawnTime: number;
  laneIndex: number;
  isElite: boolean;
}

export default function App() {
  // Persistence state
  const [profile, setProfile] = useState(() => loadPlayerProfile());
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());

  // Navigation & Screens
  const [screen, setScreen] = useState<'menu' | 'playing'>('menu');
  const [modal, setModal] = useState<
    | 'map_select'
    | 'specialists'
    | 'research'
    | 'knowledge'
    | 'cosmetics'
    | 'almanac'
    | 'achievements'
    | 'challenges'
    | 'settings'
    | 'game_over'
    | null
  >(null);

  // Active Game Session Config
  const [currentMap, setCurrentMap] = useState<MapDefinition>(MAPS_DATA[0]);
  const [difficulty, setDifficulty] = useState<DifficultyConfig>(DIFFICULTIES['easy']);
  const [activeChallenge, setActiveChallenge] = useState<GameChallenge | null>(null);

  // Gameplay Run State
  const [round, setRound] = useState<number>(1);
  const [lives, setLives] = useState<number>(150);
  const [cash, setCash] = useState<number>(850);
  const [isWaveActive, setIsWaveActive] = useState<boolean>(false);
  const [isFreeplay, setIsFreeplay] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [gameSpeed, setGameSpeed] = useState<number>(1);
  const [autoStartWave, setAutoStartWave] = useState<boolean>(false);

  // Live Game Entities
  const [placedTowers, setPlacedTowers] = useState<PlacedTower[]>([]);
  const [placedSpecialist, setPlacedSpecialist] = useState<PlacedSpecialist | null>(null);
  const [activeEnemies, setActiveEnemies] = useState<ActiveEnemy[]>([]);
  const [activeProjectiles, setActiveProjectiles] = useState<Projectile[]>([]);

  // Selection & Placement
  const [selectedTowerId, setSelectedTowerId] = useState<string | null>(null);
  const [isUpgradePanelOpen, setIsUpgradePanelOpen] = useState<boolean>(false);
  const [towerDefToPlace, setTowerDefToPlace] = useState<TowerDefinition | null>(null);
  const [isPlacingSpecialist, setIsPlacingSpecialist] = useState<boolean>(false);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);

  // Tactical Monitoring & Warnings
  const [totalDps, setTotalDps] = useState<number>(0);
  const [towerDpsMap, setTowerDpsMap] = useState<Record<string, number>>({});
  const [warningBannerRound, setWarningBannerRound] = useState<number | null>(1);

  // Run Stats
  const runStatsRef = useRef({
    enemiesPopped: 0,
    goldEarned: 0,
    hasUnlockedT6: false,
    earnedCommanderCash: 0,
  });

  const waveQueueRef = useRef<QueuedSpawn[]>([]);
  const waveStartTimeRef = useRef<number>(0);
  const waveCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const towerXpFlushIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const activeSpecialistDef =
    SPECIALISTS_DATA.find((s) => s.id === profile.selectedSpecialistId) || SPECIALISTS_DATA[0];

  useEffect(() => {
    sound.setVolume(settings.sfxVolume);
    sound.setMuted(settings.isMuted);
  }, [settings]);

  // Handle Game Setup / Restart
  const handleStartGame = (map: MapDefinition, diff: DifficultyConfig, challenge?: GameChallenge) => {
    setCurrentMap(map);
    setDifficulty(diff);
    setActiveChallenge(challenge || null);

    const startingCash = challenge ? challenge.startingCash : diff.startingCash;
    const startingLives = diff.startingLives;

    setRound(1);
    setLives(startingLives);
    setCash(startingCash);
    setPlacedTowers([]);
    setPlacedSpecialist(null);
    setActiveEnemies([]);
    setActiveProjectiles([]);
    setSelectedTowerId(null);
    setIsUpgradePanelOpen(false);
    setTowerDefToPlace(null);
    setIsPlacingSpecialist(false);
    setIsWaveActive(false);
    setIsFreeplay(false);
    setIsPaused(false);

    runStatsRef.current = {
      enemiesPopped: 0,
      goldEarned: 0,
      hasUnlockedT6: false,
      earnedCommanderCash: 0,
    };

    setModal(null);
    setScreen('playing');
  };

  // Start Next Round Wave
  const handleStartNextWave = useCallback(() => {
    if (isWaveActive) return;

    sound.playShoot('physical');
    setIsWaveActive(true);

    const isImpossible = difficulty.id === 'impossible';
    const waveDef = generateWaveForRound(round, currentMap.lanes.length, isImpossible);

    const newQueue: QueuedSpawn[] = [];
    const nowSec = performance.now() / 1000;
    waveStartTimeRef.current = nowSec;

    if (round === 40 || round === 60 || round === 80 || round === 100) {
      sound.playBossSpawn();
    }

    if ([1, 3, 12, 14, 20, 40, 60, 80, 81, 100].includes(round)) {
      setWarningBannerRound(round);
    }

    waveDef.groups.forEach((group: WaveEnemyGroup) => {
      for (let i = 0; i < group.count; i++) {
        const laneIdx =
          group.laneIndex !== undefined
            ? group.laneIndex
            : Math.floor(Math.random() * currentMap.lanes.length);
        const spawnDelay = group.startDelay + i * group.delayBetween;

        newQueue.push({
          type: group.type,
          spawnTime: nowSec + spawnDelay,
          laneIndex: laneIdx,
          isElite: !!group.isElite,
        });
      }
    });

    newQueue.sort((a, b) => a.spawnTime - b.spawnTime);
    waveQueueRef.current = newQueue;
  }, [isWaveActive, round, currentMap.lanes.length, difficulty.id]);

  // Wave Spawner Tick Loop
  useEffect(() => {
    if (screen !== 'playing' || !isWaveActive) return;

    // Start Tower XP flush interval (4Hz = every 250ms)
    if (!towerXpFlushIntervalRef.current) {
      towerXpFlushIntervalRef.current = setInterval(() => {
        if (isPaused) return;

        // Flush tower XP to profile
        setPlacedTowers((prev) => {
          const towerXpGains: Record<string, number> = {};
          const updated = prev.map((t) => {
            const combatXp = Math.max(20, Math.round((t.roundDamage * Math.max(1, t.roundKills)) / 50));
            towerXpGains[t.towerDefId] = (towerXpGains[t.towerDefId] || 0) + combatXp;
            return {
              ...t,
              roundDamage: 0,
              roundKills: 0,
            };
          });

          // Persist Tower XP
          if (Object.keys(towerXpGains).length > 0) {
            setProfile((prev) => addCombatXpToTowers(prev, towerXpGains));
          }

          return updated;
        });
      }, 250);
    }

    const interval = setInterval(() => {
      if (isPaused) return;

      const nowSec = performance.now() / 1000;

      while (waveQueueRef.current.length > 0 && waveQueueRef.current[0].spawnTime <= nowSec) {
        const item = waveQueueRef.current.shift()!;
        spawnEnemy(item.type as any, item.laneIndex, item.isElite, round);
      }

      if (waveQueueRef.current.length === 0 && activeEnemies.length === 0) {
        handleWaveCompleted();
      }
    }, 100);

    waveCheckIntervalRef.current = interval;
    return () => {
      clearInterval(interval);
      if (towerXpFlushIntervalRef.current) {
        clearInterval(towerXpFlushIntervalRef.current);
        towerXpFlushIntervalRef.current = null;
      }
    };
  }, [screen, isWaveActive, isPaused, round, activeEnemies.length]);

  const spawnEnemy = (
    typeKey: keyof typeof ENEMY_ARCHETYPES,
    laneIndex: number,
    isEliteSpawn: boolean,
    roundNum: number
  ) => {
    const arch = ENEMY_ARCHETYPES[typeKey] || ENEMY_ARCHETYPES.runner;
    const lane = currentMap.lanes[laneIndex] || currentMap.lanes[0];
    const firstWp = lane.waypoints[0] || { x: 0, y: 0 };

    const isBoss = arch.isBossClass || typeKey === 'boss' || typeKey === 'miniboss';
    const isElite = isEliteSpawn || roundNum >= 81;

    let calculatedHp = arch.baseHp;
    let calculatedSpeed = arch.baseSpeed;
    let calculatedReward = arch.reward;
    let calculatedShield = arch.shieldHp || 0;
    let calculatedArmorReduction = arch.armorReduction || 0;

    // Apply difficulty-based modifiers
    const diffStats = getEnemyStatsForDifficulty(typeKey, roundNum, difficulty.id);
    calculatedHp = diffStats.hp;
    calculatedSpeed = diffStats.speed;
    calculatedReward = diffStats.reward;
    calculatedShield = diffStats.shield;
    calculatedArmorReduction = diffStats.armorReduction;

    // Boss scaling
    if (isBoss) {
      const bossMult = getBossHealthScalingMultiplier(roundNum);
      calculatedHp = Math.round(calculatedHp * bossMult);
      calculatedShield = Math.round(calculatedShield * (1 + roundNum * 0.05));
    } else {
      calculatedHp = Math.round(calculatedHp * Math.pow(1.03, Math.max(0, roundNum - 1)));
      if (isElite) {
        calculatedHp += 2500;
      }
    }

    // Elite speed boost (not applied on bosses)
    if (isElite && !isBoss) {
      calculatedSpeed = Math.round(calculatedSpeed * 1.6);
    }

    const speedMult = getMovementSpeedMultiplier(roundNum, isBoss);
    calculatedSpeed = Math.round(calculatedSpeed * speedMult);

    const rewardPenalty = getKillRewardMultiplier(roundNum);
    calculatedReward = Math.max(1, Math.round(calculatedReward * rewardPenalty));

    const newEnemy: ActiveEnemy = {
      id: Math.random().toString(),
      type: arch.type,
      name: arch.name,
      hp: calculatedHp,
      maxHp: calculatedHp,
      shield: calculatedShield,
      maxShield: calculatedShield,
      speed: calculatedSpeed,
      radius: arch.radius,
      color: arch.color,
      secondaryColor: arch.secondaryColor,
      reward: calculatedReward,
      isCamo: !!arch.isCamo,
      isLead: !!arch.isLead,
      hasArmor: !!arch.hasArmor,
      armorReduction: calculatedArmorReduction,
      childCount: arch.childCount || 0,
      childType: arch.childType,
      isBossClass: isBoss,
      isElite,
      laneIndex,
      waypointIndex: 0,
      progress: 0,
      x: firstWp.x,
      y: firstWp.y,
      slowTimer: 0,
      slowFactor: 1.0,
      burnTimer: 0,
      burnDps: 0,
      stunTimer: 0,
      hitFlashTimer: 0,
    };

    setActiveEnemies((prev) => [...prev, newEnemy]);
  };

  // Wave completed: calculate passive $, XP/r = T1(DMG * KILLS) + T2(DMG * KILLS)...
  const handleWaveCompleted = () => {
    setIsWaveActive(false);

    // 1. End of round base bonus cash
    const roundBonus = 100 + round * 5;
    let totalPassive = 0;
    placedTowers.forEach((tower) => {
      if (tower.passiveIncome > 0) {
        totalPassive += tower.passiveIncome;
      }
      if (tower.hasTier6 && tower.towerDefId === 'gold_mine') {
        totalPassive += 25000;
      }
    });

    const totalAward = roundBonus + totalPassive;
    setCash((prev) => prev + totalAward);
    runStatsRef.current.goldEarned += totalAward;
    sound.playCoin();

    // Check Victory
    if (!isFreeplay && round >= difficulty.maxRounds) {
      const { updatedProfile, commanderCashEarned } = recordGameStats(profile, {
        won: true,
        roundReached: round,
        enemiesPopped: runStatsRef.current.enemiesPopped,
        goldEarned: runStatsRef.current.goldEarned,
        mapId: currentMap.id,
        difficulty: difficulty.id,
        tier6Unlocked: runStatsRef.current.hasUnlockedT6,
      });
      runStatsRef.current.earnedCommanderCash = commanderCashEarned;
      setProfile(updatedProfile);
      setModal('game_over');
      return;
    }

    // Advance round
    setRound((r) => r + 1);

    if (autoStartWave) {
      setTimeout(() => {
        handleStartNextWave();
      }, 1400);
    }
  };

  const handleEnemyLeaked = useCallback(
    (leakDamage: number) => {
      setLives((prev) => {
        const newLives = prev - leakDamage;
        if (newLives <= 0) {
          const { updatedProfile, commanderCashEarned } = recordGameStats(profile, {
            won: false,
            roundReached: round,
            enemiesPopped: runStatsRef.current.enemiesPopped,
            goldEarned: runStatsRef.current.goldEarned,
            mapId: currentMap.id,
            difficulty: difficulty.id,
            tier6Unlocked: runStatsRef.current.hasUnlockedT6,
          });
          runStatsRef.current.earnedCommanderCash = commanderCashEarned;
          setProfile(updatedProfile);
          setModal('game_over');
          return 0;
        }
        return newLives;
      });
    },
    [profile, round, difficulty.id, currentMap.id]
  );

  const handleEnemyKilled = useCallback((enemy: ActiveEnemy) => {
    runStatsRef.current.enemiesPopped += 1;
  }, []);

  const handleAddCash = useCallback((amount: number) => {
    setCash((prev) => prev + amount);
    runStatsRef.current.goldEarned += amount;
  }, []);

  const handleAddDamageDealt = useCallback((towerId: string, damage: number, kills: number) => {
    setPlacedTowers((prev) =>
      prev.map((t) =>
        t.id === towerId
          ? {
              ...t,
              totalDamage: t.totalDamage + damage,
              totalKills: t.totalKills + kills,
              roundDamage: t.roundDamage + damage,
              roundKills: t.roundKills + kills,
            }
          : t
      )
    );
  }, []);

  const handleAddSpecialistXp = useCallback((xpGained: number) => {
    setPlacedSpecialist((prev) => {
      if (!prev) return null;
      let newXp = prev.xp + xpGained;
      let newLevel = prev.level;

      const sDef = SPECIALISTS_DATA.find((s) => s.id === prev.specialistId);
      if (sDef) {
        const nextLvl = sDef.levels.find((l) => l.level === newLevel + 1);
        if (nextLvl && newXp >= nextLvl.xpNeeded) {
          newLevel += 1;
          sound.playUpgrade();
        }
      }

      return {
        ...prev,
        xp: newXp,
        level: newLevel,
        damage: (sDef?.damage || 3) + Math.floor(newLevel * 1.5),
      };
    });
  }, []);

  // Place a regular Tower
  const handlePlaceTower = (x: number, y: number) => {
    if (!towerDefToPlace) return;

    const scaledCost = Math.round((towerDefToPlace.cost * difficulty.costMultiplier) / 5) * 5;
    if (cash < scaledCost) return;

    setCash((prev) => prev - scaledCost);

    const newPlaced: PlacedTower = {
      id: Math.random().toString(),
      towerDefId: towerDefToPlace.id,
      x,
      y,
      rotation: 0,
      tierPath1: 0,
      tierPath2: 0,
      tierPath3: 0,
      hasTier6: false,
      targetPriority: 'first',
      totalKills: 0,
      totalDamage: 0,
      roundKills: 0,
      roundDamage: 0,
      totalCostInvested: scaledCost,
      lastAttackTime: 0,
      abilityCooldownRemaining: 0,
      t6CooldownRemaining: 0,
      range: towerDefToPlace.range,
      attackSpeed: towerDefToPlace.attackSpeed,
      damage: towerDefToPlace.damage,
      pierce: towerDefToPlace.pierce,
      projectileSpeed: towerDefToPlace.projectileSpeed,
      splashRadius: towerDefToPlace.splashRadius || 0,
      camoDetection: !!towerDefToPlace.canSeeCamo,
      leadPop: !!towerDefToPlace.canPopLead,
      passiveIncome: 0,
    };

    setPlacedTowers((prev) => [...prev, newPlaced]);
    setSelectedTowerId(newPlaced.id);
    setIsUpgradePanelOpen(true);
    setTowerDefToPlace(null);
    setDragPos(null);
    sound.playUpgrade();
  };

  // Place Specialist Hero
  const handlePlaceSpecialist = (x: number, y: number) => {
    if (placedSpecialist || cash < activeSpecialistDef.baseCost) return;

    setCash((c) => c - activeSpecialistDef.baseCost);

    const newHero: PlacedSpecialist = {
      id: 'specialist_hero',
      specialistId: activeSpecialistDef.id,
      x,
      y,
      rotation: 0,
      level: 1,
      xp: 0,
      targetPriority: 'first',
      lastAttackTime: 0,
      abilityCooldownRemaining: 0,
      totalDamage: 0,
      totalKills: 0,
      range: activeSpecialistDef.range,
      damage: activeSpecialistDef.damage,
      attackSpeed: activeSpecialistDef.attackSpeed,
      pierce: activeSpecialistDef.pierce,
    };

    setPlacedSpecialist(newHero);
    setIsPlacingSpecialist(false);
    setDragPos(null);
    sound.playVictory();
  };

  // Upgrades
  const handleUpgradePath = (pathIdx: 0 | 1 | 2) => {
    if (!selectedTowerId) return;

    const tower = placedTowers.find((t) => t.id === selectedTowerId);
    if (!tower) return;

    const def = TOWERS_DATA.find((t) => t.id === tower.towerDefId);
    if (!def) return;

    const currentTier =
      pathIdx === 0 ? tower.tierPath1 : pathIdx === 1 ? tower.tierPath2 : tower.tierPath3;
    const nextTier = def.paths[pathIdx].tiers[currentTier];
    if (!nextTier) return;

    const scaledCost = Math.round((nextTier.cost * difficulty.costMultiplier) / 5) * 5;
    if (cash < scaledCost) return;

    setCash((prev) => prev - scaledCost);

    const boosts = nextTier.statBoosts || {};
    const updatedTower: PlacedTower = {
      ...tower,
      tierPath1: pathIdx === 0 ? tower.tierPath1 + 1 : tower.tierPath1,
      tierPath2: pathIdx === 1 ? tower.tierPath2 + 1 : tower.tierPath2,
      tierPath3: pathIdx === 2 ? tower.tierPath3 + 1 : tower.tierPath3,
      totalCostInvested: tower.totalCostInvested + scaledCost,
      damage: tower.damage + (boosts.damage || 0),
      attackSpeed: boosts.attackSpeed
        ? tower.attackSpeed * boosts.attackSpeed
        : tower.attackSpeed,
      range: tower.range + (boosts.range || 0),
      pierce: tower.pierce + (boosts.pierce || 0),
      projectileSpeed: boosts.projectileSpeed
        ? tower.projectileSpeed * boosts.projectileSpeed
        : tower.projectileSpeed,
      splashRadius: tower.splashRadius + (boosts.splashRadius || 0),
      camoDetection: tower.camoDetection || !!boosts.camoDetection,
      leadPop: tower.leadPop || !!boosts.leadPop,
      passiveIncome: tower.passiveIncome + (boosts.incomePerRound || 0),
    };

    setPlacedTowers((prev) => prev.map((t) => (t.id === tower.id ? updatedTower : t)));
  };

  const handleUpgradeTier6 = () => {
    if (!selectedTowerId) return;

    const tower = placedTowers.find((t) => t.id === selectedTowerId);
    if (!tower) return;

    const def = TOWERS_DATA.find((t) => t.id === tower.towerDefId);
    if (!def || tower.hasTier6) return;

    const scaledCost = Math.round((def.tier6.cost * difficulty.costMultiplier) / 50) * 50;
    if (cash < scaledCost) return;

    setCash((prev) => prev - scaledCost);
    runStatsRef.current.hasUnlockedT6 = true;

    const boosts = def.tier6.statBoosts;
    const updated: PlacedTower = {
      ...tower,
      hasTier6: true,
      totalCostInvested: tower.totalCostInvested + scaledCost,
      damage: tower.damage + (boosts.damage || 0),
      attackSpeed: boosts.attackSpeed
        ? tower.attackSpeed * boosts.attackSpeed
        : tower.attackSpeed,
      range: tower.range + (boosts.range || 0),
      pierce: tower.pierce + (boosts.pierce || 0),
      splashRadius: tower.splashRadius + (boosts.splashRadius || 0),
      camoDetection: true,
      leadPop: true,
    };

    setPlacedTowers((prev) => prev.map((t) => (t.id === tower.id ? updated : t)));
  };

  const handleTriggerActiveAbility = () => {
    if (!selectedTowerId) return;
    const tower = placedTowers.find((t) => t.id === selectedTowerId);
    if (!tower) return;

    setPlacedTowers((prev) =>
      prev.map((t) =>
        t.id === tower.id
          ? {
              ...t,
              abilityCooldownRemaining: 35,
            }
          : t
      )
    );

    if (tower.towerDefId === 'archer') {
      activeEnemies.forEach((e) => {
        e.hp -= 400;
        e.hitFlashTimer = 0.2;
      });
    } else if (tower.towerDefId === 'frost_sorcerer') {
      activeEnemies.forEach((e) => {
        e.slowFactor = 0.05;
        e.slowTimer = 8;
        e.hp -= 200;
      });
    } else if (tower.towerDefId === 'flamethrower') {
      activeEnemies.forEach((e) => {
        e.burnDps = 350;
        e.burnTimer = 10;
      });
    } else if (tower.towerDefId === 'gold_mine') {
      setCash((c) => c + 8000);
    } else {
      activeEnemies.forEach((e) => {
        e.hp -= 500;
        e.hitFlashTimer = 0.2;
      });
    }
  };

  const handleTriggerT6Ability = () => {
    if (!selectedTowerId) return;
    const tower = placedTowers.find((t) => t.id === selectedTowerId);
    if (!tower || !tower.hasTier6) return;

    const def = TOWERS_DATA.find((t) => t.id === tower.towerDefId);
    if (!def) return;

    setPlacedTowers((prev) =>
      prev.map((t) =>
        t.id === tower.id
          ? {
              ...t,
              t6CooldownRemaining: def.tier6.ultimateAbility.cooldown,
            }
          : t
      )
    );

    activeEnemies.forEach((e) => {
      e.hp -= 15000;
      e.shield = 0;
      e.slowFactor = 0.1;
      e.slowTimer = 5;
      e.hitFlashTimer = 0.3;
    });

    if (tower.towerDefId === 'gold_mine') {
      setCash((c) => c + 15000);
    }
  };

  const handleSellTower = () => {
    if (!selectedTowerId) return;
    const tower = placedTowers.find((t) => t.id === selectedTowerId);
    if (!tower) return;

    const refund = Math.round((tower.totalCostInvested * 0.7) / 5) * 5;
    setCash((c) => c + refund);
    setPlacedTowers((prev) => prev.filter((t) => t.id !== selectedTowerId));
    setSelectedTowerId(null);
    setIsUpgradePanelOpen(false);
  };

  const handleChangePriority = (priority: TargetPriority) => {
    if (!selectedTowerId) return;
    setPlacedTowers((prev) =>
      prev.map((t) => (t.id === selectedTowerId ? { ...t, targetPriority: priority } : t))
    );
  };

  // Navigate between placed towers with `<` and `>`
  const handleNavigateTower = (direction: 'prev' | 'next') => {
    if (placedTowers.length === 0) return;

    const currIdx = selectedTowerId
      ? placedTowers.findIndex((t) => t.id === selectedTowerId)
      : -1;

    let nextIdx = 0;
    if (direction === 'next') {
      nextIdx = currIdx + 1 >= placedTowers.length ? 0 : currIdx + 1;
    } else {
      nextIdx = currIdx - 1 < 0 ? placedTowers.length - 1 : currIdx - 1;
    }

    const targetTower = placedTowers[nextIdx];
    if (targetTower) {
      setSelectedTowerId(targetTower.id);
      setIsUpgradePanelOpen(true);
    }
  };

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'playing') return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!isWaveActive) {
          handleStartNextWave();
        } else {
          setIsPaused((p) => !p);
        }
      } else if (e.code === 'Escape') {
        setSelectedTowerId(null);
        setIsUpgradePanelOpen(false);
        setTowerDefToPlace(null);
        setIsPlacingSpecialist(false);
        setDragPos(null);
      } else if (e.code === 'Backspace' || e.code === 'Delete') {
        if (selectedTowerId) {
          handleSellTower();
        }
      } else if (e.key === ',' || e.key === '<') {
        handleNavigateTower('prev');
      } else if (e.key === '.' || e.key === '>') {
        handleNavigateTower('next');
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key) - 1;
        if (TOWERS_DATA[idx]) {
          setTowerDefToPlace(TOWERS_DATA[idx]);
          setIsPlacingSpecialist(false);
          setSelectedTowerId(null);
          setIsUpgradePanelOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [screen, isWaveActive, selectedTowerId, handleStartNextWave, placedTowers]);

  const selectedPlacedTower = placedTowers.find((t) => t.id === selectedTowerId) || null;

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
            onTogglePlay={() => setIsPaused((p) => !p)}
            onToggleSpeed={() => setGameSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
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
                specialist={placedSpecialist}
                enemies={activeEnemies}
                projectiles={activeProjectiles}
                selectedTowerId={selectedTowerId}
                draggingTower={towerDefToPlace}
                draggingSpecialist={isPlacingSpecialist}
                dragPos={dragPos}
                onSelectTower={(t) => {
                  setSelectedTowerId(t ? t.id : null);
                  setTowerDefToPlace(null);
                  setIsPlacingSpecialist(false);
                }}
                onDoubleClickTower={(t) => {
                  setSelectedTowerId(t.id);
                }}
                onSelectSpecialist={() => {
                  setModal('specialists');
                }}
                onPlaceTower={(x, y) => handlePlaceTower(x, y)}
                onPlaceSpecialist={(x, y) => handlePlaceSpecialist(x, y)}
                gameSpeed={gameSpeed}
                isPaused={isPaused}
                onEnemyKilled={handleEnemyKilled}
                onEnemyLeaked={handleEnemyLeaked}
                onAddCash={handleAddCash}
                onAddDamageDealt={handleAddDamageDealt}
                onAddSpecialistXp={handleAddSpecialistXp}
                onReportDps={(tot, map) => {
                  setTotalDps(tot);
                  setTowerDpsMap(map);
                }}
                onCanvasMouseMove={(x, y) => setDragPos({ x, y })}
                currentRound={round}
                isWaveActive={isWaveActive}
              />
            </div>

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
                  specialistDef={activeSpecialistDef}
                  placedSpecialist={placedSpecialist}
                  onSelectTowerToPlace={(def) => {
                    setTowerDefToPlace(def);
                    setIsPlacingSpecialist(false);
                    setSelectedTowerId(null);
                    sound.playClick();
                  }}
                  onSelectSpecialistToPlace={() => {
                    setIsPlacingSpecialist(true);
                    setTowerDefToPlace(null);
                    setSelectedTowerId(null);
                  }}
                  onOpenUpgradeMenu={() => setModal('research')}
                  onNavigateTower={handleNavigateTower}
                  onOpenResearchTree={() => setModal('research')}
                />
              )}
            </div>
          </div>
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
          onContinueFreeplay={() => {
            setIsFreeplay(true);
            setRound((r) => r + 1);
            setModal(null);
            setTimeout(() => {
              handleStartNextWave();
            }, 600);
          }}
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
