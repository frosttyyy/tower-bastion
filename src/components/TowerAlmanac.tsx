import React, { useState } from 'react';
import { TOWERS_DATA } from '../data/towers';
import { TowerDefinition } from '../types/game';
import {
  X,
  Shield,
  Coins,
  Sparkles,
  Zap,
  Target,
  ArrowRight,
  Flame,
  Snowflake,
  Crosshair,
  Trees,
  Crown,
} from 'lucide-react';
import { sound } from '../services/audio';

interface TowerAlmanacProps {
  onClose: () => void;
}

export const TowerAlmanac: React.FC<TowerAlmanacProps> = ({ onClose }) => {
  const [selectedTower, setSelectedTower] = useState<TowerDefinition>(TOWERS_DATA[0]);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-5xl h-[88vh] flex flex-col text-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-stone-800 flex items-center justify-between bg-stone-950/60">
          <div>
            <h2 className="text-2xl font-black tracking-tight uppercase flex items-center gap-2">
              <Crown className="w-6 h-6 text-amber-400" /> Tower Defense Almanac
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Comprehensive archives for all 15 towers, 3-path upgrade trees, and Tier 6 Apex
              Masteries.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content split: Left Tower Selector & Right Details View */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Left: 15 Towers List */}
          <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-stone-800 overflow-y-auto p-3 space-y-1.5 bg-stone-950/40">
            {TOWERS_DATA.map((tower) => {
              const isSelected = selectedTower.id === tower.id;
              return (
                <button
                  key={tower.id}
                  onClick={() => {
                    setSelectedTower(tower);
                    sound.playClick();
                  }}
                  className={`w-full p-2.5 rounded-xl border flex items-center gap-3 text-left transition-all ${
                    isSelected
                      ? 'bg-stone-800 border-cyan-400 shadow-md text-white'
                      : 'bg-stone-900/60 hover:bg-stone-800/60 border-stone-800/80 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs"
                    style={{ backgroundColor: `${tower.color}25`, color: tower.color }}
                  >
                    <Shield className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <div className="text-xs font-black truncate">{tower.name}</div>
                    <div className="text-[10px] text-stone-500 uppercase tracking-wider">
                      {tower.category} • ${tower.cost}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Selected Tower Specs & 3 Paths */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Tower Overview Card */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-stone-950 border border-stone-800">
              <div className="flex items-center gap-4">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg"
                  style={{
                    backgroundColor: `${selectedTower.color}25`,
                    color: selectedTower.color,
                    border: `2px solid ${selectedTower.color}80`,
                  }}
                >
                  <Shield className="w-8 h-8" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-black text-stone-100">{selectedTower.name}</h3>
                    <span
                      className="text-[10px] uppercase font-bold px-2 py-0.5 rounded"
                      style={{
                        backgroundColor: `${selectedTower.color}25`,
                        color: selectedTower.color,
                      }}
                    >
                      {selectedTower.category}
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-1 max-w-xl">
                    {selectedTower.description}
                  </p>
                </div>
              </div>

              {/* Base Stats Pills */}
              <div className="grid grid-cols-4 gap-2 text-xs font-mono">
                <div className="bg-stone-900 px-3 py-1.5 rounded-xl border border-stone-800 text-center">
                  <div className="text-[10px] text-stone-500 uppercase">Cost</div>
                  <div className="font-bold text-amber-400">${selectedTower.cost}</div>
                </div>
                <div className="bg-stone-900 px-3 py-1.5 rounded-xl border border-stone-800 text-center">
                  <div className="text-[10px] text-stone-500 uppercase">Damage</div>
                  <div className="font-bold text-stone-200">{selectedTower.damage}</div>
                </div>
                <div className="bg-stone-900 px-3 py-1.5 rounded-xl border border-stone-800 text-center">
                  <div className="text-[10px] text-stone-500 uppercase">Range</div>
                  <div className="font-bold text-cyan-400">{selectedTower.range}</div>
                </div>
                <div className="bg-stone-900 px-3 py-1.5 rounded-xl border border-stone-800 text-center">
                  <div className="text-[10px] text-stone-500 uppercase">Speed</div>
                  <div className="font-bold text-emerald-400">{selectedTower.attackSpeed}/s</div>
                </div>
              </div>
            </div>

            {/* 3 Upgrade Paths */}
            <div className="space-y-4">
              <h4 className="text-sm font-black uppercase tracking-wider text-cyan-400">
                3-Path Upgrade Trees (Tiers 1 - 5)
              </h4>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {selectedTower.paths.map((path, pIdx) => (
                  <div
                    key={pIdx}
                    className="p-3.5 rounded-2xl bg-stone-950/70 border border-stone-800 space-y-3"
                  >
                    <div className="border-b border-stone-800/80 pb-2">
                      <span className="text-[10px] font-bold text-stone-500 uppercase tracking-widest block">
                        Path {pIdx + 1}
                      </span>
                      <h5 className="text-sm font-black text-stone-200">{path.name}</h5>
                    </div>

                    <div className="space-y-2">
                      {path.tiers.map((tier) => (
                        <div
                          key={tier.tier}
                          className={`p-2.5 rounded-xl border text-xs ${
                            tier.tier === 5
                              ? 'bg-amber-950/30 border-amber-500/60'
                              : 'bg-stone-900/60 border-stone-800/60'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold text-stone-200">
                            <span className="flex items-center gap-1.5">
                              <span className="text-[10px] font-mono text-stone-500">
                                T{tier.tier}
                              </span>
                              {tier.tier === 5 && <Sparkles className="w-3.5 h-3.5 text-amber-400" />}
                              {tier.name}
                            </span>
                            <span className="font-mono text-amber-400 text-[11px]">
                              ${tier.cost}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-400 mt-1 leading-relaxed">
                            {tier.description}
                          </p>
                          {tier.hasActiveAbility && (
                            <span className="mt-1.5 inline-block text-[9px] font-black uppercase tracking-wider bg-orange-950 text-orange-300 border border-orange-700 px-1.5 py-0.5 rounded">
                              Active: {tier.abilityName} ({tier.abilityCooldown}s CD)
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tier 6 Apex Paragon Mastery */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-950/70 via-stone-950 to-purple-950/70 border border-purple-800 shadow-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-purple-400">
                  <Sparkles className="w-4 h-4" /> Singular Tier 6 Apex Mastery
                </span>
                <span className="font-mono font-black text-purple-300 text-sm">
                  ${selectedTower.tier6.cost.toLocaleString()}
                </span>
              </div>
              <h4 className="text-lg font-black text-white">{selectedTower.tier6.name}</h4>
              <p className="text-xs text-stone-300 leading-relaxed">
                {selectedTower.tier6.description}
              </p>
              <div className="mt-2 p-2.5 bg-purple-900/40 rounded-xl border border-purple-700/60 flex items-center gap-2.5 text-xs text-purple-200">
                <Zap className="w-4 h-4 text-purple-300 shrink-0" />
                <span>
                  <strong>Ultimate Ability: {selectedTower.tier6.ultimateAbility.name}</strong> (
                  {selectedTower.tier6.ultimateAbility.cooldown}s CD) —{' '}
                  {selectedTower.tier6.ultimateAbility.description}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
