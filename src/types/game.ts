export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert' | 'impossible';

export interface DifficultyConfig {
  id: Difficulty;
  name: string;
  maxRounds: number;
  costMultiplier: number;
  startingLives: number;
  startingCash: number;
  color: string;
  description: string;
}

export type DamageType = 'physical' | 'explosive' | 'energy' | 'magic' | 'fire' | 'ice';

export interface UpgradeTier {
  tier: number; // 1 to 5
  name: string;
  cost: number;
  xpRequired?: number; // Tower XP needed to unlock research
  description: string;
  icon: string;
  statBoosts?: {
    damage?: number;
    attackSpeed?: number;
    range?: number;
    pierce?: number;
    projectileSpeed?: number;
    splashRadius?: number;
    slowAmount?: number;
    camoDetection?: boolean;
    leadPop?: boolean;
    incomePerRound?: number;
    stunDuration?: number;
  };
  hasActiveAbility?: boolean;
  abilityName?: string;
  abilityCooldown?: number;
  abilityDescription?: string;
}

export interface UpgradePath {
  name: string;
  description: string;
  tiers: UpgradeTier[];
}

export interface Tier6Mastery {
  name: string;
  cost: number;
  xpRequired?: number;
  description: string;
  icon: string;
  statBoosts: {
    damage?: number;
    attackSpeed?: number;
    range?: number;
    pierce?: number;
    splashRadius?: number;
  };
  ultimateAbility: {
    name: string;
    cooldown: number;
    description: string;
  };
}

export interface TowerDefinition {
  id: string;
  name: string;
  category: 'primary' | 'military' | 'magic' | 'support';
  cost: number;
  range: number;
  attackSpeed: number; // attacks per second
  damage: number;
  pierce: number; // enemies hit per shot
  damageType: DamageType;
  projectileSpeed: number;
  splashRadius?: number;
  description: string;
  icon: string;
  color: string;
  secondaryColor: string;
  size: number;
  paths: [UpgradePath, UpgradePath, UpgradePath];
  tier6: Tier6Mastery;
  canSeeCamo?: boolean;
  canPopLead?: boolean;
}

export type TargetPriority = 'first' | 'last' | 'strong' | 'close';

export interface PlacedTower {
  id: string;
  towerDefId: string;
  x: number;
  y: number;
  rotation: number;
  tierPath1: number;
  tierPath2: number;
  tierPath3: number;
  hasTier6: boolean;
  targetPriority: TargetPriority;
  totalKills: number;
  totalDamage: number;
  roundKills: number;
  roundDamage: number;
  totalCostInvested: number;
  lastAttackTime: number;
  abilityCooldownRemaining: number;
  t6CooldownRemaining: number;
  range: number;
  attackSpeed: number;
  damage: number;
  pierce: number;
  projectileSpeed: number;
  splashRadius: number;
  camoDetection: boolean;
  leadPop: boolean;
  passiveIncome: number;
  recoilOffset?: number;
}

export interface SpecialistDefinition {
  id: string;
  name: string;
  title: string;
  description: string;
  avatar: string;
  color: string;
  unlockLevel: number;
  unlockCostCommanderCash: number;
  baseCost: number;
  range: number;
  attackSpeed: number;
  damage: number;
  pierce: number;
  damageType: DamageType;
  projectileSpeed: number;
  levels: {
    level: number;
    xpNeeded: number;
    perkName: string;
    description: string;
    damageBonus?: number;
    speedBonus?: number;
    rangeBonus?: number;
    auraSpeedBonus?: number;
  }[];
  activeAbility: {
    name: string;
    cooldown: number;
    unlockLevel: number;
    description: string;
  };
}

export interface PlacedSpecialist {
  id: string;
  specialistId: string;
  x: number;
  y: number;
  rotation: number;
  level: number;
  xp: number;
  targetPriority: TargetPriority;
  lastAttackTime: number;
  abilityCooldownRemaining: number;
  totalDamage: number;
  totalKills: number;
  range: number;
  damage: number;
  attackSpeed: number;
  pierce: number;
}

export type EnemyType = 'runner' | 'swarm' | 'armored' | 'shield' | 'stealth' | 'miniboss' | 'boss';

export interface EnemyDefinition {
  type: EnemyType;
  name: string;
  baseHp: number;
  baseSpeed: number;
  reward: number;
  radius: number;
  color: string;
  secondaryColor?: string;
  isCamo?: boolean;
  isLead?: boolean;
  hasShield?: boolean;
  shieldHp?: number;
  hasArmor?: boolean;
  armorReduction?: number;
  resistances?: Partial<Record<DamageType, number>>;
  stunResistance?: number;
  childCount?: number;
  childType?: EnemyType;
  isBossClass?: boolean;
}

export interface ActiveEnemy {
  id: string;
  type: EnemyType;
  name: string;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  speed: number;
  radius: number;
  color: string;
  secondaryColor?: string;
  reward: number;
  isCamo: boolean;
  isLead: boolean;
  hasArmor: boolean;
  armorReduction: number;
  childCount: number;
  childType?: EnemyType;
  isBossClass: boolean;
  isElite: boolean;
  laneIndex: number;
  waypointIndex: number;
  progress: number;
  x: number;
  y: number;
  slowTimer: number;
  slowFactor: number;
  burnTimer: number;
  burnDps: number;
  stunTimer: number;
  hitFlashTimer: number;
}

export interface Projectile {
  id: string;
  sourceTowerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  damageType: DamageType;
  pierceRemaining: number;
  hitsDealt: string[];
  maxLifeTime: number;
  currentLife: number;
  splashRadius: number;
  color: string;
  size: number;
  canHitCamo: boolean;
  canHitLead: boolean;
  slowAmount?: number;
  slowDuration?: number;
  burnDps?: number;
  burnDuration?: number;
  chainRemaining?: number;
  isHoming?: boolean;
  targetEnemyId?: string;
  trailType?: 'fire' | 'magic' | 'smoke' | 'electric' | 'none';
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  shape?: 'circle' | 'square' | 'ring' | 'star' | 'text';
  text?: string;
}

export interface Waypoint {
  x: number;
  y: number;
}

export interface MapLane {
  id: number;
  waypoints: Waypoint[];
  color?: string;
}

export interface MapObstacle {
  x: number;
  y: number;
  radius?: number;
  width?: number;
  height?: number;
  type: 'rock' | 'tree' | 'water' | 'structure' | 'volcano';
}

export interface MapDefinition {
  id: string;
  name: string;
  difficultyRating: Difficulty;
  tierNumber: number; // 1 to 5
  description: string;
  theme: 'plains' | 'desert' | 'fjord' | 'citadel' | 'abyss';
  bgColor: string;
  pathColor: string;
  pathBorderColor: string;
  /** Shared breach destination. Every lane must terminate at this world-space point. */
  core: Waypoint;
  lanes: MapLane[];
  obstacles: MapObstacle[];
  thumbnailGradient: string;
  commanderCashRewards: Record<Difficulty, number>;
}

export interface CosmeticItem {
  id: string;
  type: 'avatar' | 'frame' | 'skin';
  name: string;
  description: string;
  costCommanderCash: number;
  icon: string;
  previewColor?: string;
}

export interface PlayerProfile {
  username: string;
  level: number;
  xp: number;
  avatarIcon: string;
  avatarFrame: string;
  trophies: number;
  commanderCash: number; // C$ currency
  totalGamesPlayed: number;
  totalWins: number;
  highestRound: number;
  totalEnemiesPopped: number;
  totalGoldEarned: number;
  unlockedAchievements: string[];
  completedChallenges: string[];
  completedMapDifficulties: string[]; // e.g. "verdant_crossway_easy"
  towerXp: Record<string, number>; // towerId -> accumulated XP
  unlockedTowerUpgrades: Record<string, string[]>; // towerId -> array of unlocked tier keys e.g. "0_1"
  unlockedSpecialists: string[];
  selectedSpecialistId: string;
  unlockedCosmetics: string[];
  spentSkills?: Record<string, boolean>;
  skillsEnabled?: boolean;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  rewardTrophies: number;
  rewardCommanderCash?: number;
  progress: number;
  maxProgress: number;
  completed: boolean;
}

export interface GameChallenge {
  id: string;
  name: string;
  description: string;
  difficulty: Difficulty;
  mapId: string;
  startingCash: number;
  modifiers: {
    onlyTowers?: string[];
    enemySpeedMultiplier?: number;
    halfCash?: boolean;
    maxTowers?: number;
  };
  rewardTrophies: number;
  rewardCommanderCash?: number;
}

export interface WaveEnemyGroup {
  type: EnemyType;
  count: number;
  delayBetween: number;
  startDelay: number;
  isElite?: boolean;
  laneIndex?: number;
}

export interface RoundDefinition {
  roundNumber: number;
  groups: WaveEnemyGroup[];
}

