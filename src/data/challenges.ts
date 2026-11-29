import { GameChallenge } from '../types/game';

export const CHALLENGES_DATA: GameChallenge[] = [
  {
    id: 'sniper_alley',
    name: 'Sniper Alley',
    description: 'Only Sharpshooter Archers and Elite Snipers are permitted. High precision marksmen must hold the pass!',
    difficulty: 'hard',
    mapId: 'desert_chasm',
    startingCash: 1200,
    modifiers: {
      onlyTowers: ['archer', 'sniper'],
    },
    rewardTrophies: 50,
    rewardCommanderCash: 175,
  },
  {
    id: 'elemental_inferno_frost',
    name: 'A Song of Ice & Fire',
    description: 'Only Frost Sorcerers and Inferno Flamethrowers allowed. Melt and freeze oncoming hordes!',
    difficulty: 'medium',
    mapId: 'frozen_fjord',
    startingCash: 1000,
    modifiers: {
      onlyTowers: ['frost_sorcerer', 'flamethrower'],
    },
    rewardTrophies: 40,
    rewardCommanderCash: 125,
  },
  {
    id: 'half_cash_crucible',
    name: 'Half Cash Crucible',
    description: 'Starting cash and all kill rewards cut in half! Rely on economic efficiency and smart choke points.',
    difficulty: 'hard',
    mapId: 'verdant_crossway',
    startingCash: 450,
    modifiers: {
      halfCash: true,
    },
    rewardTrophies: 70,
    rewardCommanderCash: 220,
  },
  {
    id: 'hyper_velocity_rush',
    name: 'Hyper Velocity Rush',
    description: 'All enemies move at 200% movement speed! Deploy slowing towers and rapid-fire defenses.',
    difficulty: 'expert',
    mapId: 'crimson_citadel',
    startingCash: 1500,
    modifiers: {
      enemySpeedMultiplier: 2.0,
    },
    rewardTrophies: 80,
    rewardCommanderCash: 275,
  },
  {
    id: 'minimalist_bastion',
    name: 'Minimalist Bastion',
    description: 'You can only place a maximum of 4 towers! Every single tower upgrade must be utilized to the fullest.',
    difficulty: 'hard',
    mapId: 'verdant_crossway',
    startingCash: 1000,
    modifiers: {
      maxTowers: 4,
    },
    rewardTrophies: 60,
    rewardCommanderCash: 190,
  },
];
