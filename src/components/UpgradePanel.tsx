import React from 'react';
import { PlacedTower, PlayerProfile, TargetPriority, TowerDefinition, UpgradeTier } from '../types/game';
import { TOWERS_DATA } from '../data/towers';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Shield,
  Trash2,
  Lock,
  Zap,
  Sparkles,
  Target,
  Activity,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react';
import { sound } from '../services/audio';

interface UpgradePanelProps {
  tower: PlacedTower;
  allPlacedTowers: PlacedTower[];
  profile: PlayerProfile;
  currentCash: number;
  costMultiplier: number;
  realtimeDps: number;
  onClose: () => void;
  onUpgradePath: (pathIndex: 0 | 1 | 2) => void;
  onUpgradeTier6: () => void;
  onSellTower: () => void;
  onChangeTargetPriority: (priority: TargetPriority) => void;
  onTriggerActiveAbility: () => void;
  onTriggerT6Ability: () => void;
  onNavigateTower: (direction: 'prev' | 'next') => void;
  onOpenResearchLab?: () => void;
}

const PRIORITIES: TargetPriority[] = ['first', 'last', 'close', 'strong'];

export const UpgradePanel: React.FC<UpgradePanelProps> = ({
  tower,
  allPlacedTowers,
  profile,
  currentCash,
  costMultiplier,
  realtimeDps,
  onClose,
  onUpgradePath,
  onUpgradeTier6,
  onSellTower,
  onChangeTargetPriority,
  onTriggerActiveAbility,
  onTriggerT6Ability,
  onNavigateTower,
  onOpenResearchLab,
}) => {
  const def = TOWERS_DATA.find((t) => t.id === tower.towerDefId) as TowerDefinition;
  if (!def) return null;

  // Sensical rounded sell refund (70%)
  const sellValue = Math.round((tower.totalCostInvested * 0.7) / 5) * 5;

  const tiers = [tower.tierPath1, tower.tierPath2, tower.tierPath3];
  const alreadyHasAnyT5 = tiers.some((t) => t >= 5);
  const towerXp = profile.towerXp[tower.towerDefId] || 0;

  // eDPS Calculation (Theoretical DPS)
  const eDps =
    tower.towerDefId === 'gold_mine'
      ? 0
      : Math.round(tower.damage * Math.max(1, tower.pierce) * tower.attackSpeed * 10) / 10;

  // Current index among placed towers for < > navigation
  const currentIndex = allPlacedTowers.findIndex((t) => t.id === tower.id);

  const canUpgradePath = (pathIdx: 0 | 1 | 2): { allowed: boolean; reason?: string; xpLocked?: boolean; xpNeeded?: number } => {
    const currentTier = tiers[pathIdx];
    if (currentTier >= 5) return { allowed: false, reason: 'Max Tier Reached' };

    // Check if next tier is locked behind XP mechanic
    const nextTierDef = def.paths[pathIdx].tiers[currentTier];
    const requiredXp = nextTierDef.xpRequired || 0;
    if (towerXp < requiredXp) {
      return {
        allowed: false,
        reason: `Locked: Needs ${requiredXp.toLocaleString()} XP`,
        xpLocked: true,
        xpNeeded: requiredXp,
      };
    }

    // Strict 1 T5 only rule
    if (currentTier === 4 && alreadyHasAnyT5) {
      return { allowed: false, reason: 'Locked: 1 T5 Max' };
    }

    // 2 paths max rule
    const otherPathsWithUpgrades = tiers.filter((t, idx) => idx !== pathIdx && t > 0);
    if (currentTier === 0 && otherPathsWithUpgrades.length >= 2) {
      return { allowed: false, reason: 'Locked (2 Paths Max)' };
    }

    // Cross-path cap: secondary path cannot exceed Tier 2
    const otherPathWithT3Plus = tiers.some((t, idx) => idx !== pathIdx && t >= 3);
    if (currentTier >= 2 && otherPathWithT3Plus) {
      return { allowed: false, reason: 'Cross-Path Cap: Max T2' };
    }

    return { allowed: true };
  };

  const hasAnyT5 = tower.tierPath1 === 5 || tower.tierPath2 === 5 || tower.tierPath3 === 5;
  const scaledT6Cost = Math.round((def.tier6.cost * costMultiplier) / 50) * 50;
  const t6XpRequired = def.tier6.xpRequired || 15000;
  const canAffordT6 = currentCash >= scaledT6Cost && hasAnyT5 && !tower.hasTier6 && towerXp >= t6XpRequired;

  // Target Priority cycling
  const cyclePriority = (dir: 'prev' | 'next') => {
    const currentIdx = PRIORITIES.indexOf(tower.targetPriority);
    let nextIdx = dir === 'next' ? currentIdx + 1 : currentIdx - 1;
    if (nextIdx < 0) nextIdx = PRIORITIES.length - 1;
    if (nextIdx >= PRIORITIES.length) nextIdx = 0;
    onChangeTargetPriority(PRIORITIES[nextIdx]);
    sound.playClick();
  };

  // Active abilities
  let activeAbilityName: string | null = null;
  let activeAbilityDesc: string | null = null;

  [
    { tier: tower.tierPath1, path: def.paths[0] },
    { tier: tower.tierPath2, path: def.paths[1] },
    { tier: tower.tierPath3, path: def.paths[2] },
  ].forEach(({ tier, path }) => {
    if (tier >= 4) {
      const t4 = path.tiers[3];
      const t5 = path.tiers[4];
      if (tier === 5 && t5.hasActiveAbility) {
        activeAbilityName = t5.abilityName || null;
        activeAbilityDesc = t5.abilityDescription || null;
      } else if (tier >= 4 && t4.hasActiveAbility && !activeAbilityName) {
        activeAbilityName = t4.abilityName || null;
        activeAbilityDesc = t4.abilityDescription || null;
      }
    }
  });

  return (
    <aside className="w-full h-full bg-stone-900 border-l border-stone-800 flex flex-col select-none text-stone-100 z-20 overflow-hidden shadow-2xl">
      {/* Top Header: Tower Title with < > Navigation & Close */}
      <div className="p-3 bg-stone-950 border-b border-stone-800 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onNavigateTower('prev')}
            title="Previous Deployed Tower"
            className="p-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs"
              style={{ backgroundColor: `${def.color}25`, color: def.color, border: `1px solid ${def.color}80` }}
            >
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-stone-100 truncate max-w-[120px]">
                {def.name}
              </h3>
              <span className="text-[10px] text-stone-400 font-mono block leading-none">
                Tower {currentIndex + 1} of {allPlacedTowers.length}
              </span>
            </div>
          </div>
          <button
            onClick={() => onNavigateTower('next')}
            title="Next Deployed Tower"
            className="p-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <button
          onClick={onClose}
          className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Target Priority & DPS Performance Bar */}
      <div className="px-3 py-2 bg-stone-950/70 border-b border-stone-800 flex items-center justify-between gap-2">
        {/* Target Priority Selector */}
        {def.id !== 'gold_mine' && def.id !== 'spike_factory' ? (
          <div className="flex items-center gap-1 bg-stone-900 border border-stone-800 rounded-lg p-1">
            <button
              onClick={() => cyclePriority('prev')}
              className="p-0.5 text-stone-400 hover:text-white"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-black uppercase text-amber-400 px-1 min-w-[50px] text-center">
              {tower.targetPriority}
            </span>
            <button
              onClick={() => cyclePriority('next')}
              className="p-0.5 text-stone-400 hover:text-white"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
            Passive Installation
          </span>
        )}

        {/* Live DPS & eDPS Indicator */}
        <div className="flex items-center gap-2 text-[10px] font-mono text-stone-300">
          <div className="text-right">
            <span className="text-stone-500 block text-[9px] leading-none uppercase">DPS</span>
            <strong className="text-cyan-400 font-bold">{Math.round(realtimeDps)}/s</strong>
          </div>
          <div className="text-right border-l border-stone-800 pl-2">
            <span className="text-stone-500 block text-[9px] leading-none uppercase">eDPS</span>
            <strong className="text-emerald-400 font-bold">{eDps}/s</strong>
          </div>
        </div>
      </div>

      {/* Pop Stats and XP Counter */}
      <div className="px-3 py-1.5 bg-stone-900/90 border-b border-stone-800/80 flex items-center justify-between text-[10px] font-mono text-stone-400">
        <span>
          Pops: <strong className="text-stone-200">{tower.totalDamage.toLocaleString()}</strong>
        </span>
        <button
          onClick={onOpenResearchLab}
          className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1 hover:underline font-bold"
        >
          <Sparkles className="w-3 h-3" /> {towerXp.toLocaleString()} XP
        </button>
      </div>

      {/* 3 Upgrade Paths Stack */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {([0, 1, 2] as const).map((pathIdx) => {
          const path = def.paths[pathIdx];
          const currentTier = tiers[pathIdx];
          const nextTierIndex = currentTier;
          const nextTier: UpgradeTier | undefined = path.tiers[nextTierIndex];
          const scaledCost = nextTier
            ? Math.round((nextTier.cost * costMultiplier) / 5) * 5
            : 0;

          const check = canUpgradePath(pathIdx);
          const canAfford = nextTier && currentCash >= scaledCost && check.allowed;

          return (
            <div
              key={pathIdx}
              className={`p-2.5 rounded-xl border transition-all ${
                currentTier > 0
                  ? 'bg-stone-950/80 border-stone-800'
                  : 'bg-stone-950/40 border-stone-800/60'
              }`}
            >
              {/* Path Header with 5 Tier Pips */}
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-stone-300 truncate max-w-[130px]">
                  {path.name}
                </span>

                {/* 5 Pip indicators */}
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((pip) => (
                    <div
                      key={pip}
                      className={`w-2.5 h-2.5 rounded-sm border ${
                        pip <= currentTier
                          ? 'bg-emerald-400 border-emerald-300 shadow-sm'
                          : 'bg-stone-900 border-stone-700'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Next Tier Upgrade Button or Max State */}
              {nextTier ? (
                <button
                  disabled={!canAfford}
                  onClick={() => {
                    onUpgradePath(pathIdx);
                    sound.playUpgrade();
                  }}
                  className={`w-full p-2 rounded-xl flex items-center justify-between border transition-all text-left shadow-sm ${
                    canAfford
                      ? 'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 border-emerald-400 text-white active:scale-[0.98]'
                      : check.xpLocked
                      ? 'bg-stone-950/90 border-cyan-800/60 text-stone-400 cursor-not-allowed'
                      : 'bg-stone-900/60 border-stone-800 text-stone-500 cursor-not-allowed opacity-75'
                  }`}
                >
                  <div className="truncate pr-2">
                    <div className="flex items-center gap-1.5 font-bold text-xs">
                      {check.xpLocked ? (
                        <Lock className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">{nextTier.name}</span>
                    </div>
                    <span className="text-[10px] block opacity-85 mt-0.5 truncate">
                      {check.reason ? check.reason : nextTier.description}
                    </span>
                  </div>

                  <span className="font-mono text-xs font-black shrink-0 px-2 py-1 rounded bg-black/30 border border-white/10">
                    ${scaledCost}
                  </span>
                </button>
              ) : (
                <div className="w-full py-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/30 rounded-lg border border-emerald-800/40">
                  <CheckCircle2 className="w-3 h-3 inline mr-1" /> Maxed Out (T5)
                </div>
              )}
            </div>
          );
        })}

        {/* Tier 6 Apex Mastery Button (if unlocked / eligible) */}
        {hasAnyT5 && !tower.hasTier6 && (
          <div className="p-2.5 rounded-xl bg-gradient-to-r from-purple-950/60 to-stone-950 border border-purple-600/50 shadow-md">
            <div className="flex items-center justify-between mb-1.5 text-purple-300 text-xs font-bold">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Tier 6 Apex
              </span>
              <span className="font-mono text-[10px]">
                Req: {t6XpRequired.toLocaleString()} XP
              </span>
            </div>
            <button
              disabled={!canAffordT6}
              onClick={() => {
                onUpgradeTier6();
                sound.playVictory();
              }}
              className={`w-full py-2 px-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all border flex items-center justify-between ${
                canAffordT6
                  ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 border-purple-300 text-white shadow-lg animate-pulse active:scale-95'
                  : 'bg-stone-900 border-stone-800 text-stone-500 cursor-not-allowed opacity-60'
              }`}
            >
              <span>{def.tier6.name}</span>
              <span className="font-mono">${scaledT6Cost.toLocaleString()}</span>
            </button>
          </div>
        )}

        {/* Active Ability Button (if unlocked) */}
        {activeAbilityName && (
          <button
            disabled={tower.abilityCooldownRemaining > 0}
            onClick={() => {
              onTriggerActiveAbility();
              sound.playAbility();
            }}
            className={`w-full py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 border transition-all shadow-md ${
              tower.abilityCooldownRemaining > 0
                ? 'bg-stone-800 border-stone-700 text-stone-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-amber-500 to-orange-500 border-amber-300 text-stone-950 animate-pulse'
            }`}
          >
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>
              {activeAbilityName}{' '}
              {tower.abilityCooldownRemaining > 0 && `(${Math.ceil(tower.abilityCooldownRemaining)}s)`}
            </span>
          </button>
        )}

        {/* T6 Ultimate Ability Button */}
        {tower.hasTier6 && (
          <button
            disabled={tower.t6CooldownRemaining > 0}
            onClick={() => {
              onTriggerT6Ability();
              sound.playAbility();
            }}
            className={`w-full py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 border transition-all shadow-lg ${
              tower.t6CooldownRemaining > 0
                ? 'bg-stone-800 border-stone-700 text-stone-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-purple-600 via-pink-600 to-rose-500 border-purple-300 text-white animate-bounce'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {def.tier6.ultimateAbility.name}{' '}
              {tower.t6CooldownRemaining > 0 && `(${Math.ceil(tower.t6CooldownRemaining)}s)`}
            </span>
          </button>
        )}
      </div>

      {/* Bottom Dock: Sell Button */}
      <div className="p-3 bg-stone-950 border-t border-stone-800 flex items-center justify-between">
        <div className="text-[11px] font-mono text-stone-400">
          Invested: <strong className="text-amber-400">${tower.totalCostInvested.toLocaleString()}</strong>
        </div>
        <button
          onClick={() => {
            onSellTower();
            sound.playCoin();
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-700 text-rose-200 text-xs font-black uppercase tracking-wider transition-all shadow-md active:scale-95"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Sell ${sellValue.toLocaleString()}</span>
        </button>
      </div>
    </aside>
  );
};
