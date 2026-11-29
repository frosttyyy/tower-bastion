import type { EnemyDefinition, EnemyType, RoundDefinition, WaveEnemyGroup } from '../types/game.ts';

export const ENEMY_ARCHETYPES: Record<EnemyType, EnemyDefinition> = {
  runner: {
    type: 'runner',
    name: 'Scout Sprinter',
    baseHp: 8, // Nerfed from 18 so 1 base Archer clears Wave 1 with ease
    baseSpeed: 110, // Slightly gentler baseline speed
    reward: 2,
    radius: 12,
    color: '#ef4444',
    secondaryColor: '#fca5a5',
  },
  swarm: {
    type: 'swarm',
    name: 'Brood Swarmer',
    baseHp: 20,
    baseSpeed: 85,
    reward: 3,
    radius: 14,
    color: '#a855f7',
    secondaryColor: '#e9d5ff',
    childCount: 2,
    childType: 'runner',
  },
  armored: {
    type: 'armored',
    name: 'Ironclad Juggernaut',
    baseHp: 90,
    baseSpeed: 55,
    reward: 6,
    radius: 18,
    color: '#64748b',
    secondaryColor: '#94a3b8',
    isLead: true,
    hasArmor: true,
    armorReduction: 0.4, // takes 40% less physical damage
    childCount: 2,
    childType: 'swarm',
  },
  shield: {
    type: 'shield',
    name: 'Aegis Sentinel',
    baseHp: 45,
    baseSpeed: 75,
    reward: 5,
    radius: 16,
    color: '#3b82f6',
    secondaryColor: '#60a5fa',
    hasShield: true,
    shieldHp: 45,
    childCount: 1,
    childType: 'runner',
  },
  stealth: {
    type: 'stealth',
    name: 'Phantom Infiltrator',
    baseHp: 40,
    baseSpeed: 100,
    reward: 4,
    radius: 13,
    color: '#06b6d4',
    secondaryColor: '#67e8f9',
    isCamo: true,
    childCount: 1,
    childType: 'runner',
  },
  miniboss: {
    type: 'miniboss',
    name: 'Dread Colossus',
    baseHp: 2400,
    baseSpeed: 40,
    reward: 120,
    radius: 28,
    color: '#d97706',
    secondaryColor: '#fbbf24',
    isBossClass: true,
    hasArmor: true,
    armorReduction: 0.3,
    childCount: 3,
    childType: 'armored',
  },
  boss: {
    type: 'boss',
    name: 'Titan Harbinger',
    baseHp: 120000,
    baseSpeed: 28,
    reward: 500,
    radius: 38,
    color: '#dc2626',
    secondaryColor: '#7f1d1d',
    isBossClass: true,
    hasArmor: true,
    hasShield: true,
    shieldHp: 25000,
    armorReduction: 0.25,
    childCount: 4,
    childType: 'miniboss',
  },
};

/**
 * Get enemy stats adjusted for difficulty:
 * - Easy: 0.75x HP, 0.9x speed, delayed enemy type introductions
 * - Medium: 1.0x HP, 1.0x speed, standard introductions
 * - Hard: 1.15x HP, 1.1x speed
 * - Expert: 1.3x HP, 1.2x speed
 * - Impossible: 1.5x HP, 1.3x speed
 */
export function getEnemyStatsForDifficulty(
  type: EnemyType,
  round: number,
  difficultyId: string
): { hp: number; speed: number; reward: number; shield: number; armorReduction: number } {
  const arch = ENEMY_ARCHETYPES[type];
  if (!arch) return { hp: 0, speed: 0, reward: 0, shield: 0, armorReduction: 0 };

  let hpMult = 1.0;
  let speedMult = 1.0;
  let rewardMult = 1.0;

  // Difficulty multipliers
  switch (difficultyId) {
    case 'easy':
      hpMult = 0.75;
      speedMult = 0.9;
      rewardMult = 0.9;
      break;
    case 'medium':
      hpMult = 1.0;
      speedMult = 1.0;
      rewardMult = 1.0;
      break;
    case 'hard':
      hpMult = 1.15;
      speedMult = 1.1;
      rewardMult = 1.1;
      break;
    case 'expert':
      hpMult = 1.3;
      speedMult = 1.2;
      rewardMult = 1.2;
      break;
    case 'impossible':
      hpMult = 1.5;
      speedMult = 1.3;
      rewardMult = 1.3;
      break;
  }

  // Delay enemy type introductions on Easy mode
  if (difficultyId === 'easy') {
    // Shield starts at round 12 (normally 4)
    if (type === 'shield' && round < 12) return { hp: arch.baseHp, speed: arch.baseSpeed, reward: arch.reward, shield: arch.shieldHp || 0, armorReduction: arch.armorReduction || 0 };
    // Armored starts at round 25 (normally 20)
    if (type === 'armored' && round < 25) return { hp: arch.baseHp, speed: arch.baseSpeed, reward: arch.reward, shield: arch.shieldHp || 0, armorReduction: arch.armorReduction || 0 };
    // Stealth starts at round 30 (normally 24)
    if (type === 'stealth' && round < 30) return { hp: arch.baseHp, speed: arch.baseSpeed, reward: arch.reward, shield: arch.shieldHp || 0, armorReduction: arch.armorReduction || 0 };
  }

  const hp = Math.round(arch.baseHp * hpMult);
  const speed = Math.round(arch.baseSpeed * speedMult);
  const reward = Math.max(1, Math.round(arch.reward * rewardMult));

  return { hp, speed, reward, shield: arch.shieldHp || 0, armorReduction: arch.armorReduction || 0 };
}

/**
 * Calculates kill reward penalty multiplier for Freeplay rounds:
 * - Rounds 1–85: 100% (1.0)
 * - Rounds 86–100: 10% (0.10)
 * - Rounds 101–120: 5% (0.05)
 * - Rounds 121+: 2% (0.02)
 */
export function getKillRewardMultiplier(round: number): number {
  if (round >= 121) return 0.02;
  if (round >= 101) return 0.05;
  if (round >= 86) return 0.10;
  return 1.0;
}

/**
 * Calculates Boss health scaling multiplier based on milestone rules:
 * - Rounds 1-80: Standard smooth progression
 * - Rounds 81-100: +2% per round compounding
 * - Rounds 101-124: +5% per round compounding
 * - Rounds 125-151: +15% per round compounding
 * - Rounds 152+: +35% per round compounding exponentially
 */
export function getBossHealthScalingMultiplier(round: number): number {
  if (round <= 80) {
    return Math.pow(1.03, round - 1);
  }

  let mult = Math.pow(1.03, 79);

  // 81 to 100 (+2% each)
  const r81To100 = Math.min(round, 100) - 80;
  mult *= Math.pow(1.02, r81To100);

  if (round > 100) {
    // 101 to 124 (+5% each)
    const r101To124 = Math.min(round, 124) - 100;
    mult *= Math.pow(1.05, r101To124);
  }

  if (round > 124) {
    // 125 to 151 (+15% each)
    const r125To151 = Math.min(round, 151) - 124;
    mult *= Math.pow(1.15, r125To151);
  }

  if (round > 151) {
    // 152+ (+35% compounding exponentially)
    const r152Plus = round - 151;
    mult *= Math.pow(1.35, r152Plus);
  }

  return mult;
}

/**
 * Calculates Boss and enemy movement speed multiplier:
 * - Increases gradually, maxing out at roughly 6x baseline speed around Round 252.
 */
export function getMovementSpeedMultiplier(round: number, isBoss: boolean): number {
  if (round <= 80) return 1.0 + (round * 0.002);

  // Velocity Cap: maxes around 6.0 around round 252
  const extraRounds = round - 80;
  const speedMult = 1.0 + (extraRounds / (252 - 80)) * 5.0;
  return Math.min(6.0, speedMult);
}

/**
 * Generate wave composition for any round.
 * Round 1 is tuned so 1 single Archer can clear it cleanly.
 */
/**
 * Predetermined, handcrafted enemy spawns for rounds 1 to 100.
 * Designed with strategic progression:
 * - Rounds 1-5: Gentle intro (soloable by 1 Archer or Mage)
 * - Rounds 6-11: Density increase, mixed runners and swarmers
 * - Rounds 12-19: First Camo stealth and shielded sentinels
 * - Rounds 20-29: Armored/Lead units requiring explosives, magic, or lead pop
 * - Rounds 30-39: Fortified clusters, multi-lane splits
 * - Round 40: Iron Golem Miniboss (Easy End)
 * - Rounds 41-59: Camo armored, dense shield phalanxes, high-speed rushes
 * - Round 60: Dread Leviathan (Medium End)
 * - Rounds 61-79: Extreme lead clusters, high-speed stealth runners, dense armor
 * - Round 80: Abyssal Colossus (Hard End)
 * - Rounds 81-99: Elite mutations (flat +2500 HP, high speed, streamlined spawns)
 * - Round 100: Titan Harbinger (Expert/Impossible End)
 */
export function generateWaveForRound(round: number, laneCount: number = 1, isImpossible: boolean = false): RoundDefinition {
  const groups: WaveEnemyGroup[] = [];
  const isEliteRound = round >= 81;

  // Exact deterministic tables for rounds 1 to 100
  if (round <= 100) {
    if (round === 1) {
      groups.push({ type: 'runner', count: 6, delayBetween: 1.2, startDelay: 0.5 });
    } else if (round === 2) {
      groups.push({ type: 'runner', count: 9, delayBetween: 1.0, startDelay: 0.4 });
    } else if (round === 3) {
      groups.push({ type: 'runner', count: 12, delayBetween: 0.9, startDelay: 0.4 });
      groups.push({ type: 'swarm', count: 2, delayBetween: 1.5, startDelay: 4.5 });
    } else if (round === 4) {
      groups.push({ type: 'runner', count: 14, delayBetween: 0.8, startDelay: 0.3 });
      groups.push({ type: 'swarm', count: 4, delayBetween: 1.2, startDelay: 4.0 });
    } else if (round === 5) {
      groups.push({ type: 'runner', count: 18, delayBetween: 0.7, startDelay: 0.3 });
      groups.push({ type: 'swarm', count: 6, delayBetween: 1.0, startDelay: 4.5 });
    } else if (round === 6) {
      groups.push({ type: 'runner', count: 22, delayBetween: 0.6, startDelay: 0.3 });
      groups.push({ type: 'swarm', count: 8, delayBetween: 0.9, startDelay: 4.0 });
    } else if (round === 7) {
      groups.push({ type: 'runner', count: 25, delayBetween: 0.55, startDelay: 0.3 });
      groups.push({ type: 'swarm', count: 10, delayBetween: 0.8, startDelay: 3.5 });
    } else if (round === 8) {
      groups.push({ type: 'swarm', count: 16, delayBetween: 0.7, startDelay: 0.4 });
      groups.push({ type: 'runner', count: 20, delayBetween: 0.5, startDelay: 5.0 });
    } else if (round === 9) {
      groups.push({ type: 'runner', count: 30, delayBetween: 0.45, startDelay: 0.3 });
    } else if (round === 10) {
      groups.push({ type: 'swarm', count: 22, delayBetween: 0.6, startDelay: 0.3 });
      groups.push({ type: 'runner', count: 20, delayBetween: 0.4, startDelay: 6.0 });
    } else if (round === 11) {
      groups.push({ type: 'runner', count: 32, delayBetween: 0.4, startDelay: 0.3 });
      groups.push({ type: 'swarm', count: 15, delayBetween: 0.6, startDelay: 5.0 });
    } else if (round === 12) {
      // First Camo Intro: 4 stealth scouts!
      groups.push({ type: 'runner', count: 15, delayBetween: 0.5, startDelay: 0.2 });
      groups.push({ type: 'stealth', count: 4, delayBetween: 1.2, startDelay: 3.5 });
      groups.push({ type: 'runner', count: 15, delayBetween: 0.5, startDelay: 8.0 });
    } else if (round === 13) {
      groups.push({ type: 'swarm', count: 20, delayBetween: 0.5, startDelay: 0.2 });
      groups.push({ type: 'stealth', count: 6, delayBetween: 1.0, startDelay: 4.0 });
    } else if (round === 14) {
      // First Shield Intro!
      groups.push({ type: 'runner', count: 16, delayBetween: 0.5, startDelay: 0.2 });
      groups.push({ type: 'shield', count: 4, delayBetween: 1.2, startDelay: 3.5 });
      groups.push({ type: 'swarm', count: 12, delayBetween: 0.6, startDelay: 7.0 });
    } else if (round === 15) {
      groups.push({ type: 'stealth', count: 8, delayBetween: 0.8, startDelay: 0.3 });
      groups.push({ type: 'shield', count: 6, delayBetween: 1.0, startDelay: 3.0 });
    } else if (round === 16) {
      groups.push({ type: 'runner', count: 35, delayBetween: 0.35, startDelay: 0.2 });
      groups.push({ type: 'shield', count: 8, delayBetween: 0.8, startDelay: 5.0 });
    } else if (round === 17) {
      groups.push({ type: 'swarm', count: 25, delayBetween: 0.5, startDelay: 0.2 });
      groups.push({ type: 'stealth', count: 10, delayBetween: 0.7, startDelay: 4.0 });
    } else if (round === 18) {
      groups.push({ type: 'shield', count: 12, delayBetween: 0.7, startDelay: 0.3 });
      groups.push({ type: 'stealth', count: 8, delayBetween: 0.7, startDelay: 4.0 });
      groups.push({ type: 'runner', count: 20, delayBetween: 0.35, startDelay: 8.0 });
    } else if (round === 19) {
      groups.push({ type: 'runner', count: 40, delayBetween: 0.3, startDelay: 0.2 });
      groups.push({ type: 'swarm', count: 20, delayBetween: 0.45, startDelay: 4.0 });
    } else if (round === 20) {
      // First Armored / Metal Intro: 4 Ironclads! Sharp arrows bounce off!
      groups.push({ type: 'runner', count: 15, delayBetween: 0.4, startDelay: 0.2 });
      groups.push({ type: 'armored', count: 4, delayBetween: 1.4, startDelay: 3.0 });
      groups.push({ type: 'swarm', count: 15, delayBetween: 0.5, startDelay: 8.0 });
    } else if (round === 24) {
      groups.push({ type: 'armored', count: 8, delayBetween: 1.0, startDelay: 0.3 });
      groups.push({ type: 'stealth', count: 10, delayBetween: 0.6, startDelay: 4.0 });
    } else if (round === 28) {
      groups.push({ type: 'shield', count: 14, delayBetween: 0.6, startDelay: 0.2 });
      groups.push({ type: 'armored', count: 10, delayBetween: 0.8, startDelay: 3.5 });
    } else if (round === 32) {
      groups.push({ type: 'runner', count: 45, delayBetween: 0.25, startDelay: 0.2 });
      groups.push({ type: 'armored', count: 12, delayBetween: 0.7, startDelay: 4.0 });
    } else if (round === 36) {
      groups.push({ type: 'stealth', count: 18, delayBetween: 0.45, startDelay: 0.2 });
      groups.push({ type: 'shield', count: 16, delayBetween: 0.5, startDelay: 3.0 });
      groups.push({ type: 'armored', count: 14, delayBetween: 0.6, startDelay: 6.0 });
    } else if (round === 40) {
      // EASY MILESTONE MINIBOSS: Iron Golem!
      groups.push({ type: 'armored', count: 8, delayBetween: 0.8, startDelay: 0 });
      groups.push({ type: 'shield', count: 10, delayBetween: 0.6, startDelay: 3.0 });
      groups.push({ type: 'miniboss', count: 1, delayBetween: 1.0, startDelay: 7.0 });
    } else if (round === 45) {
      groups.push({ type: 'stealth', count: 24, delayBetween: 0.4, startDelay: 0.2 });
      groups.push({ type: 'armored', count: 16, delayBetween: 0.6, startDelay: 4.0 });
    } else if (round === 50) {
      groups.push({ type: 'armored', count: 20, delayBetween: 0.5, startDelay: 0.2 });
      groups.push({ type: 'miniboss', count: 1, delayBetween: 1.0, startDelay: 6.0 });
      groups.push({ type: 'runner', count: 30, delayBetween: 0.25, startDelay: 8.0 });
    } else if (round === 55) {
      groups.push({ type: 'shield', count: 25, delayBetween: 0.45, startDelay: 0.2 });
      groups.push({ type: 'stealth', count: 20, delayBetween: 0.4, startDelay: 4.0 });
      groups.push({ type: 'armored', count: 20, delayBetween: 0.5, startDelay: 7.0 });
    } else if (round === 60) {
      // MEDIUM MILESTONE MINIBOSS: Dread Leviathan (2 Minibosses)!
      groups.push({ type: 'shield', count: 18, delayBetween: 0.5, startDelay: 0 });
      groups.push({ type: 'armored', count: 16, delayBetween: 0.6, startDelay: 4.0 });
      groups.push({ type: 'miniboss', count: 2, delayBetween: 3.5, startDelay: 9.0 });
    } else if (round === 65) {
      groups.push({ type: 'stealth', count: 28, delayBetween: 0.35, startDelay: 0.2 });
      groups.push({ type: 'armored', count: 24, delayBetween: 0.45, startDelay: 3.5 });
      groups.push({ type: 'miniboss', count: 1, delayBetween: 1.0, startDelay: 8.0 });
    } else if (round === 70) {
      groups.push({ type: 'armored', count: 28, delayBetween: 0.4, startDelay: 0.2 });
      groups.push({ type: 'shield', count: 25, delayBetween: 0.4, startDelay: 3.0 });
      groups.push({ type: 'miniboss', count: 2, delayBetween: 3.0, startDelay: 7.0 });
    } else if (round === 75) {
      groups.push({ type: 'stealth', count: 35, delayBetween: 0.3, startDelay: 0.2 });
      groups.push({ type: 'armored', count: 30, delayBetween: 0.35, startDelay: 3.5 });
      groups.push({ type: 'miniboss', count: 2, delayBetween: 2.5, startDelay: 7.5 });
    } else if (round === 80) {
      // HARD MILESTONE MINIBOSS: Abyssal Colossus (3 Minibosses)!
      groups.push({ type: 'stealth', count: 25, delayBetween: 0.3, startDelay: 0 });
      groups.push({ type: 'shield', count: 25, delayBetween: 0.35, startDelay: 3.0 });
      groups.push({ type: 'armored', count: 25, delayBetween: 0.4, startDelay: 6.0 });
      groups.push({ type: 'miniboss', count: 3, delayBetween: 2.8, startDelay: 10.0 });
    } else if (round === 85) {
      // Elite minion mutation active
      groups.push({ type: 'runner', count: 20, delayBetween: 0.3, startDelay: 0, isElite: true });
      groups.push({ type: 'armored', count: 15, delayBetween: 0.4, startDelay: 3.0, isElite: true });
      groups.push({ type: 'miniboss', count: 2, delayBetween: 2.5, startDelay: 7.0 });
    } else if (round === 90) {
      groups.push({ type: 'stealth', count: 20, delayBetween: 0.3, startDelay: 0, isElite: true });
      groups.push({ type: 'shield', count: 20, delayBetween: 0.35, startDelay: 3.0, isElite: true });
      groups.push({ type: 'miniboss', count: 3, delayBetween: 2.5, startDelay: 7.0 });
    } else if (round === 95) {
      groups.push({ type: 'armored', count: 25, delayBetween: 0.3, startDelay: 0, isElite: true });
      groups.push({ type: 'stealth', count: 25, delayBetween: 0.3, startDelay: 3.0, isElite: true });
      groups.push({ type: 'miniboss', count: 4, delayBetween: 2.0, startDelay: 7.0 });
    } else if (round === 100) {
      // EXPERT / IMPOSSIBLE FINAL BOSS: Titan Harbinger!
      groups.push({ type: 'armored', count: 20, delayBetween: 0.3, startDelay: 0, isElite: true });
      groups.push({ type: 'shield', count: 20, delayBetween: 0.35, startDelay: 3.0, isElite: true });
      groups.push({ type: 'miniboss', count: 3, delayBetween: 2.5, startDelay: 6.0 });
      groups.push({ type: 'boss', count: isImpossible ? 2 : 1, delayBetween: 6.0, startDelay: 12.0 });
    } else {
      // Deterministic fill for intermediate rounds
      const baseRunners = Math.min(30, Math.floor(10 + round * 0.4));
      groups.push({ type: 'runner', count: baseRunners, delayBetween: Math.max(0.25, 0.7 - round * 0.005), startDelay: 0.2, isElite: isEliteRound });
      
      if (round >= 4) {
        const swarms = Math.min(20, Math.floor(4 + round * 0.25));
        groups.push({ type: 'swarm', count: swarms, delayBetween: 0.6, startDelay: 2.5, isElite: isEliteRound });
      }
      if (round >= 12) {
        const shields = Math.min(16, Math.floor(3 + (round - 12) * 0.25));
        groups.push({ type: 'shield', count: shields, delayBetween: 0.6, startDelay: 4.0, isElite: isEliteRound });
      }
      if (round >= 20) {
        const armors = Math.min(18, Math.floor(3 + (round - 20) * 0.25));
        groups.push({ type: 'armored', count: armors, delayBetween: 0.7, startDelay: 6.0, isElite: isEliteRound });
      }
      if (round >= 24) {
        const stealths = Math.min(14, Math.floor(2 + (round - 24) * 0.2));
        groups.push({ type: 'stealth', count: stealths, delayBetween: 0.5, startDelay: 7.5, isElite: isEliteRound });
      }
    }
    return { roundNumber: round, groups };
  }

  // --- FREEPLAY SCALING (Round 101+) ---
  const extraRounds = round - 100;
  const bossCount = 1 + Math.floor(extraRounds / 20);
  const minibossCount = 2 + Math.floor(extraRounds / 10);

  groups.push({ type: 'runner', count: 20, delayBetween: 0.2, startDelay: 0, isElite: true });
  groups.push({ type: 'armored', count: 20, delayBetween: 0.25, startDelay: 2.0, isElite: true });
  groups.push({ type: 'stealth', count: 20, delayBetween: 0.25, startDelay: 3.5, isElite: true });
  groups.push({ type: 'miniboss', count: minibossCount, delayBetween: 2.0, startDelay: 6.0 });

  if (round % 5 === 0) {
    groups.push({ type: 'boss', count: bossCount, delayBetween: 4.0, startDelay: 10.0 });
  }

  return { roundNumber: round, groups };
}

