import { PlayerProfile } from '../types/game';
import { ACHIEVEMENTS_DATA } from '../data/achievements';
import { MAPS_DATA } from '../data/maps';

const STORAGE_KEY = 'tower_bastion_profile_v2';
const SETTINGS_KEY = 'tower_bastion_settings_v2';

export interface GameSettings {
  sfxVolume: number;
  isMuted: boolean;
  screenShake: boolean;
  autoStartWave: boolean;
  particlesEnabled: boolean;
}

const DEFAULT_SETTINGS: GameSettings = {
  sfxVolume: 0.7,
  isMuted: false,
  screenShake: true,
  autoStartWave: false,
  particlesEnabled: true,
};

const DEFAULT_PROFILE: PlayerProfile = {
  username: 'Commander Bastion',
  level: 1,
  xp: 0,
  avatarIcon: 'Shield',
  avatarFrame: 'frame_standard',
  trophies: 0,
  commanderCash: 150, // Starter C$ bonus
  totalGamesPlayed: 0,
  totalWins: 0,
  highestRound: 1,
  totalEnemiesPopped: 0,
  totalGoldEarned: 0,
  unlockedAchievements: [],
  completedChallenges: [],
  completedMapDifficulties: [],
  towerXp: {},
  unlockedTowerUpgrades: {},
  unlockedSpecialists: ['rex'],
  selectedSpecialistId: 'rex',
  unlockedCosmetics: ['avatar_vanguard', 'frame_standard', 'skin_default'],
  spentSkills: {},
  skillsEnabled: true,
};

export function loadPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PROFILE, ...parsed };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function loadGameSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function calculateXpForLevel(level: number): number {
  return Math.floor(250 * Math.pow(level, 1.4));
}

export function addXpToProfile(
  profile: PlayerProfile,
  xpGained: number
): { updated: PlayerProfile; leveledUp: boolean } {
  let xp = profile.xp + xpGained;
  let level = profile.level;
  let leveledUp = false;

  let needed = calculateXpForLevel(level);
  while (xp >= needed) {
    xp -= needed;
    level += 1;
    leveledUp = true;
    needed = calculateXpForLevel(level);
  }

  const updated: PlayerProfile = {
    ...profile,
    level,
    xp,
  };
  savePlayerProfile(updated);
  return { updated, leveledUp };
}

/**
 * Add round combat XP to towers based on formula:
 * T1(DMG * KILLS) + T2(DMG * KILLS) ...
 */
export function addCombatXpToTowers(
  profile: PlayerProfile,
  towerXpGains: Record<string, number>
): PlayerProfile {
  const currentXpMap = { ...profile.towerXp };

  for (const [towerId, gainedXp] of Object.entries(towerXpGains)) {
    currentXpMap[towerId] = (currentXpMap[towerId] || 0) + gainedXp;
  }

  const updated: PlayerProfile = {
    ...profile,
    towerXp: currentXpMap,
  };
  savePlayerProfile(updated);
  return updated;
}

export function recordGameStats(
  profile: PlayerProfile,
  stats: {
    won: boolean;
    roundReached: number;
    enemiesPopped: number;
    goldEarned: number;
    mapId: string;
    difficulty: string;
    tier6Unlocked?: boolean;
  }
): { updatedProfile: PlayerProfile; newlyUnlocked: string[]; commanderCashEarned: number } {
  const newlyUnlocked: string[] = [];
  const mapDiffKey = `${stats.mapId}_${stats.difficulty}`;
  const alreadyCompleted = profile.completedMapDifficulties.includes(mapDiffKey);

  let commanderCashEarned = 0;

  if (stats.won) {
    const mapDef = MAPS_DATA.find((m) => m.id === stats.mapId) || MAPS_DATA[0];
    const baseReward =
      mapDef.commanderCashRewards[stats.difficulty as keyof typeof mapDef.commanderCashRewards] || 100;

    // Rule from prompt: "C$ earned after completing a map on a difficulty is then reduced to 15% of base if you win again to prevent farming."
    if (alreadyCompleted) {
      commanderCashEarned = Math.max(10, Math.round(baseReward * 0.15));
    } else {
      commanderCashEarned = baseReward;
    }
  }

  const completedMapList = alreadyCompleted
    ? profile.completedMapDifficulties
    : stats.won
    ? [...profile.completedMapDifficulties, mapDiffKey]
    : profile.completedMapDifficulties;

  const updated: PlayerProfile = {
    ...profile,
    totalGamesPlayed: profile.totalGamesPlayed + 1,
    totalWins: stats.won ? profile.totalWins + 1 : profile.totalWins,
    highestRound: Math.max(profile.highestRound, stats.roundReached),
    totalEnemiesPopped: profile.totalEnemiesPopped + stats.enemiesPopped,
    totalGoldEarned: profile.totalGoldEarned + stats.goldEarned,
    commanderCash: profile.commanderCash + commanderCashEarned,
    completedMapDifficulties: completedMapList,
  };

  // Check achievements
  for (const ach of ACHIEVEMENTS_DATA) {
    if (updated.unlockedAchievements.includes(ach.id)) continue;

    let unlocked = false;
    if (ach.id === 'first_blood' && updated.totalEnemiesPopped >= 1) unlocked = true;
    if (ach.id === 'golem_slayer' && stats.roundReached > 40) unlocked = true;
    if (ach.id === 'leviathan_hunter' && stats.roundReached > 60) unlocked = true;
    if (ach.id === 'titan_vanquisher' && stats.roundReached > 100) unlocked = true;
    if (ach.id === 'tier6_mastery' && stats.tier6Unlocked) unlocked = true;
    if (ach.id === 'freeplay_survivor_100' && stats.roundReached >= 100) unlocked = true;
    if (ach.id === 'freeplay_survivor_150' && stats.roundReached >= 150) unlocked = true;
    if (ach.id === 'tycoon' && updated.totalGoldEarned >= 100000) unlocked = true;
    if (ach.id === 'impossible_master' && stats.won && stats.difficulty === 'impossible') unlocked = true;

    if (unlocked) {
      updated.unlockedAchievements.push(ach.id);
      updated.trophies += ach.rewardTrophies;
      if (ach.rewardCommanderCash) {
        updated.commanderCash += ach.rewardCommanderCash;
      }
      newlyUnlocked.push(ach.title);
    }
  }

  // Award player profile XP
  const playerXpEarned = Math.floor(stats.roundReached * 45 + (stats.won ? 600 : 150));
  const { updated: withXp } = addXpToProfile(updated, playerXpEarned);

  savePlayerProfile(withXp);
  return { updatedProfile: withXp, newlyUnlocked, commanderCashEarned };
}
