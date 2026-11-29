export interface SkillNode {
  id: string;
  name: string;
  description: string;
  category: 'primary' | 'military' | 'magic' | 'support';
  tier: 1 | 2 | 3 | 4;
  pointsRequiredInBranch: number;
  icon: string;
  effect: {
    target: 'primary' | 'military' | 'magic' | 'support' | 'all';
    type: 'pierce' | 'attackSpeed' | 'damage' | 'range' | 'projectileSpeed' | 'cashBonus' | 'leadPop' | 'camoDetect' | 'costReduction';
    value: number;
  };
}

export const SKILL_NODES: Record<string, SkillNode[]> = {
  primary: [
    {
      id: 'pri_fletching',
      name: 'Sharpened Projectiles',
      description: 'Primary towers gain +1 pierce to all attacks.',
      category: 'primary',
      tier: 1,
      pointsRequiredInBranch: 0,
      icon: 'Target',
      effect: { target: 'primary', type: 'pierce', value: 1 },
    },
    {
      id: 'pri_quick_draw',
      name: 'Rapid Reflexes',
      description: 'Primary towers attack 8% faster.',
      category: 'primary',
      tier: 1,
      pointsRequiredInBranch: 0,
      icon: 'Zap',
      effect: { target: 'primary', type: 'attackSpeed', value: 0.08 },
    },
    {
      id: 'pri_bulk_supply',
      name: 'Bulk Procurement',
      description: 'Reduces the initial purchase cost of all Primary towers by 5%.',
      category: 'primary',
      tier: 2,
      pointsRequiredInBranch: 2,
      icon: 'Coins',
      effect: { target: 'primary', type: 'costReduction', value: 0.05 },
    },
    {
      id: 'pri_extended_range',
      name: 'Vantage Elevation',
      description: 'Primary towers gain +15 attack range.',
      category: 'primary',
      tier: 2,
      pointsRequiredInBranch: 2,
      icon: 'Eye',
      effect: { target: 'primary', type: 'range', value: 15 },
    },
    {
      id: 'pri_kinetic_force',
      name: 'Kinetic Impact',
      description: 'Primary towers deal +1 base damage to all targets.',
      category: 'primary',
      tier: 3,
      pointsRequiredInBranch: 4,
      icon: 'ShieldAlert',
      effect: { target: 'primary', type: 'damage', value: 1 },
    },
    {
      id: 'pri_heavy_arrows',
      name: 'Adamantine Arrowheads',
      description: 'All Archer and Boomerang attacks gain the ability to pop Metal/Lead units.',
      category: 'primary',
      tier: 4,
      pointsRequiredInBranch: 6,
      icon: 'Sparkles',
      effect: { target: 'primary', type: 'leadPop', value: 1 },
    },
  ],
  military: [
    {
      id: 'mil_ballistics',
      name: 'High-Velocity Propellant',
      description: 'Military projectile velocity increased by 20%.',
      category: 'military',
      tier: 1,
      pointsRequiredInBranch: 0,
      icon: 'Wind',
      effect: { target: 'military', type: 'projectileSpeed', value: 0.20 },
    },
    {
      id: 'mil_spotter',
      name: 'Advanced Telemetry',
      description: 'Military towers gain +20 targeting range.',
      category: 'military',
      tier: 1,
      pointsRequiredInBranch: 0,
      icon: 'Crosshair',
      effect: { target: 'military', type: 'range', value: 20 },
    },
    {
      id: 'mil_armor_pierce',
      name: 'Sabot Munitions',
      description: 'Military attacks gain +2 pierce and deal +1 extra damage against Armored units.',
      category: 'military',
      tier: 2,
      pointsRequiredInBranch: 2,
      icon: 'Shield',
      effect: { target: 'military', type: 'pierce', value: 2 },
    },
    {
      id: 'mil_budget',
      name: 'Defense Surplus',
      description: 'All Military towers cost 8% less to purchase.',
      category: 'military',
      tier: 2,
      pointsRequiredInBranch: 2,
      icon: 'DollarSign',
      effect: { target: 'military', type: 'costReduction', value: 0.08 },
    },
    {
      id: 'mil_rapid_fire',
      name: 'Autoloader Mechanisms',
      description: 'Military towers fire 12% faster.',
      category: 'military',
      tier: 3,
      pointsRequiredInBranch: 4,
      icon: 'FastForward',
      effect: { target: 'military', type: 'attackSpeed', value: 0.12 },
    },
    {
      id: 'mil_night_vision',
      name: 'Infrared HUD',
      description: 'All Military towers gain Camouflage detection automatically.',
      category: 'military',
      tier: 4,
      pointsRequiredInBranch: 6,
      icon: 'EyeOff',
      effect: { target: 'military', type: 'camoDetect', value: 1 },
    },
  ],
  magic: [
    {
      id: 'mag_arcane_flow',
      name: 'Leyline Alignment',
      description: 'Magic towers attack 10% faster.',
      category: 'magic',
      tier: 1,
      pointsRequiredInBranch: 0,
      icon: 'Zap',
      effect: { target: 'magic', type: 'attackSpeed', value: 0.10 },
    },
    {
      id: 'mag_mystic_focus',
      name: 'Mystic Focusing',
      description: 'Magic towers gain +2 pierce on all spells.',
      category: 'magic',
      tier: 1,
      pointsRequiredInBranch: 0,
      icon: 'Sparkle',
      effect: { target: 'magic', type: 'pierce', value: 2 },
    },
    {
      id: 'mag_transmutation',
      name: 'Transmutation Catalyst',
      description: 'Defeating enemies with Magic attacks yields +1 bonus gold.',
      category: 'magic',
      tier: 2,
      pointsRequiredInBranch: 2,
      icon: 'Coins',
      effect: { target: 'magic', type: 'cashBonus', value: 1 },
    },
    {
      id: 'mag_dilation',
      name: 'Astral Expansion',
      description: 'Magic towers gain +20 spellcasting range.',
      category: 'magic',
      tier: 2,
      pointsRequiredInBranch: 2,
      icon: 'Compass',
      effect: { target: 'magic', type: 'range', value: 20 },
    },
    {
      id: 'mag_amplification',
      name: 'Eldritch Power',
      description: 'Magic damage increased by +2 across all Magic towers.',
      category: 'magic',
      tier: 3,
      pointsRequiredInBranch: 4,
      icon: 'Flame',
      effect: { target: 'magic', type: 'damage', value: 2 },
    },
    {
      id: 'mag_true_sight',
      name: 'Omnipresent Aura',
      description: 'Magic attacks hit both Camo and Lead units and strip Camo from surviving targets.',
      category: 'magic',
      tier: 4,
      pointsRequiredInBranch: 6,
      icon: 'Eye',
      effect: { target: 'magic', type: 'camoDetect', value: 1 },
    },
  ],
  support: [
    {
      id: 'sup_fertility',
      name: 'High-Yield Fertilizers',
      description: 'Farms produce an additional +$40 bonus revenue every round.',
      category: 'support',
      tier: 1,
      pointsRequiredInBranch: 0,
      icon: 'Sprout',
      effect: { target: 'support', type: 'cashBonus', value: 40 },
    },
    {
      id: 'sup_logistics',
      name: 'Streamlined Warehousing',
      description: 'Support towers cost 10% less to deploy.',
      category: 'support',
      tier: 1,
      pointsRequiredInBranch: 0,
      icon: 'Package',
      effect: { target: 'support', type: 'costReduction', value: 0.10 },
    },
    {
      id: 'sup_buff_radius',
      name: 'Broadcast Frequency',
      description: 'Support and Specialist aura range increased by 25%.',
      category: 'support',
      tier: 2,
      pointsRequiredInBranch: 2,
      icon: 'Radio',
      effect: { target: 'support', type: 'range', value: 25 },
    },
    {
      id: 'sup_salvage',
      name: 'Scrap Recovery',
      description: 'Selling towers refunds 80% of total invested cash (up from 70%).',
      category: 'support',
      tier: 2,
      pointsRequiredInBranch: 2,
      icon: 'RotateCcw',
      effect: { target: 'support', type: 'costReduction', value: 0.10 },
    },
    {
      id: 'sup_heavy_spikes',
      name: 'Carbon-Steel Caltrops',
      description: 'Spike Factory piles gain +6 extra pierce and +1 damage.',
      category: 'support',
      tier: 3,
      pointsRequiredInBranch: 4,
      icon: 'Pin',
      effect: { target: 'support', type: 'pierce', value: 6 },
    },
    {
      id: 'sup_central_bank',
      name: 'Sovereign Treasury',
      description: 'Begin each match with an extra +$250 starting capital and +5 lives.',
      category: 'support',
      tier: 4,
      pointsRequiredInBranch: 6,
      icon: 'Landmark',
      effect: { target: 'support', type: 'cashBonus', value: 250 },
    },
  ],
};

export function getSpentPointsCount(spentSkills: Record<string, boolean> = {}, category?: string): number {
  if (!spentSkills) return 0;
  if (!category) {
    return Object.values(spentSkills).filter(Boolean).length;
  }
  const nodes = SKILL_NODES[category] || [];
  const nodeIds = new Set(nodes.map((n) => n.id));
  return Object.entries(spentSkills).filter(([id, val]) => val && nodeIds.has(id)).length;
}

export function getAvailableSkillPoints(level: number, spentSkills: Record<string, boolean> = {}): number {
  const earned = Math.max(0, level - 1);
  const spent = getSpentPointsCount(spentSkills);
  return Math.max(0, earned - spent);
}
