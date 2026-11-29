import React, { useState } from 'react';
import { TOWERS_DATA } from '../data/towers';
import { PlayerProfile, TowerDefinition } from '../types/game';
import { X, Sparkles, Shield, Lock, CheckCircle2, Zap } from 'lucide-react';
import { sound } from '../services/audio';

interface TowerUpgradesModalProps {
  profile: PlayerProfile;
  onClose: () => void;
}

export const TowerUpgradesModal: React.FC<TowerUpgradesModalProps> = ({ profile, onClose }) => {
  const [selectedTower, setSelectedTower] = useState<TowerDefinition>(TOWERS_DATA[0]);

  const towerXp = profile.towerXp[selectedTower.id] || 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-5xl h-[88vh] flex flex-col text-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-stone-800 flex items-center justify-between bg-stone-950/60">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight uppercase flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-cyan-400" /> Tower XP Research & Upgrade Lab
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Tower XP earned each round = <code className="text-cyan-300 font-mono">T1(DMG * KILLS) + T2(DMG * KILLS)...</code> Deploy more towers to earn XP faster!
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content split */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Left Tower List */}
          <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-stone-800 overflow-y-auto p-3 space-y-1.5 bg-stone-950/40">
            {TOWERS_DATA.map((tower) => {
              const isSelected = selectedTower.id === tower.id;
              const xp = profile.towerXp[tower.id] || 0;
              return (
                <button
                  key={tower.id}
                  onClick={() => {
                    setSelectedTower(tower);
                    sound.playClick();
                  }}
                  className={`w-full p-2.5 rounded-xl border flex items-center justify-between text-left transition-all ${
                    isSelected
                      ? 'bg-stone-800 border-cyan-400 shadow-md text-white'
                      : 'bg-stone-900/60 hover:bg-stone-800/60 border-stone-800/80 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs"
                      style={{ backgroundColor: `${tower.color}25`, color: tower.color }}
                    >
                      <Shield className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-bold truncate">{tower.name}</span>
                  </div>
                  <span className="font-mono text-[10px] text-cyan-400 font-bold">
                    {xp.toLocaleString()} XP
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right: Selected Tower Research Progression */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Header Status Card */}
            <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg"
                  style={{
                    backgroundColor: `${selectedTower.color}25`,
                    color: selectedTower.color,
                    border: `2px solid ${selectedTower.color}80`,
                  }}
                >
                  <Shield className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-stone-100">{selectedTower.name}</h3>
                  <p className="text-xs text-stone-400 mt-0.5">{selectedTower.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-stone-900 border border-cyan-800/60 px-4 py-2 rounded-xl">
                <span className="text-xs text-stone-400 font-bold uppercase">Tower XP:</span>
                <span className="text-lg font-black font-mono text-cyan-300">
                  {towerXp.toLocaleString()} XP
                </span>
              </div>
            </div>

            {/* 3 Paths Research Grid */}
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
                    <h4 className="text-sm font-black text-stone-200">{path.name}</h4>
                  </div>

                  <div className="space-y-2.5">
                    {path.tiers.map((tier) => {
                      const required = tier.xpRequired || 100;
                      const isUnlocked = towerXp >= required;
                      const progressPct = Math.min(100, Math.floor((towerXp / required) * 100));

                      return (
                        <div
                          key={tier.tier}
                          className={`p-2.5 rounded-xl border text-xs transition-all ${
                            isUnlocked
                              ? 'bg-stone-900/80 border-stone-700'
                              : 'bg-stone-950/50 border-stone-900 opacity-60'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold text-stone-200">
                            <span className="flex items-center gap-1.5">
                              {isUnlocked ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Lock className="w-3.5 h-3.5 text-stone-500" />
                              )}
                              <span>T{tier.tier}: {tier.name}</span>
                            </span>
                            <span className="font-mono text-[10px] text-amber-400">
                              ${tier.cost}
                            </span>
                          </div>

                          <p className="text-[11px] text-stone-400 mt-1 leading-relaxed">
                            {tier.description}
                          </p>

                          {/* XP requirement bar */}
                          <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-stone-500">
                            <span>Required XP: {required.toLocaleString()}</span>
                            <span className={isUnlocked ? 'text-emerald-400 font-bold' : ''}>
                              {isUnlocked ? 'UNLOCKED' : `${progressPct}%`}
                            </span>
                          </div>
                          {!isUnlocked && (
                            <div className="w-full h-1 bg-stone-800 rounded-full mt-1 overflow-hidden">
                              <div
                                className="h-full bg-cyan-500 rounded-full"
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Tier 6 Apex Research Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-950/70 via-stone-950 to-purple-950/70 border border-purple-800 shadow-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-purple-400">
                  <Sparkles className="w-4 h-4" /> Tier 6 Apex Mastery (Required: {selectedTower.tier6.xpRequired?.toLocaleString() || 15000} XP)
                </span>
                <span className="font-mono font-black text-purple-300 text-xs">
                  {towerXp >= (selectedTower.tier6.xpRequired || 15000) ? (
                    <span className="text-emerald-400 flex items-center gap-1 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> RESEARCHED
                    </span>
                  ) : (
                    <span className="text-stone-400 flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" /> {(selectedTower.tier6.xpRequired || 15000) - towerXp} XP Needed
                    </span>
                  )}
                </span>
              </div>
              <h4 className="text-lg font-black text-white">{selectedTower.tier6.name}</h4>
              <p className="text-xs text-stone-300 leading-relaxed">
                {selectedTower.tier6.description}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
