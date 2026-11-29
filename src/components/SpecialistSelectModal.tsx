import React, { useState } from 'react';
import { SPECIALISTS_DATA } from '../data/specialists';
import { PlayerProfile, SpecialistDefinition } from '../types/game';
import { savePlayerProfile } from '../services/storage';
import { sound } from '../services/audio';
import {
  X,
  Shield,
  Zap,
  Lock,
  CheckCircle2,
  Award,
  Flame,
  Snowflake,
  Clock,
  Sparkles,
} from 'lucide-react';

interface SpecialistSelectModalProps {
  profile: PlayerProfile;
  onUpdateProfile: (updated: PlayerProfile) => void;
  onClose: () => void;
}

export const SpecialistSelectModal: React.FC<SpecialistSelectModalProps> = ({
  profile,
  onUpdateProfile,
  onClose,
}) => {
  const [selectedSpec, setSelectedSpec] = useState<SpecialistDefinition>(
    SPECIALISTS_DATA.find((s) => s.id === profile.selectedSpecialistId) || SPECIALISTS_DATA[0]
  );

  const isUnlocked = profile.unlockedSpecialists.includes(selectedSpec.id);
  const isSelected = profile.selectedSpecialistId === selectedSpec.id;
  const canUnlockWithLevel = profile.level >= selectedSpec.unlockLevel;
  const canUnlockWithCash = profile.commanderCash >= selectedSpec.unlockCostCommanderCash;

  const handleUnlockOrSelect = () => {
    if (isUnlocked) {
      const updated: PlayerProfile = {
        ...profile,
        selectedSpecialistId: selectedSpec.id,
      };
      onUpdateProfile(updated);
      savePlayerProfile(updated);
      sound.playClick();
      return;
    }

    // Try unlock with Level or C$
    if (canUnlockWithLevel) {
      const updated: PlayerProfile = {
        ...profile,
        unlockedSpecialists: [...profile.unlockedSpecialists, selectedSpec.id],
        selectedSpecialistId: selectedSpec.id,
      };
      onUpdateProfile(updated);
      savePlayerProfile(updated);
      sound.playVictory();
    } else if (canUnlockWithCash) {
      const updated: PlayerProfile = {
        ...profile,
        commanderCash: profile.commanderCash - selectedSpec.unlockCostCommanderCash,
        unlockedSpecialists: [...profile.unlockedSpecialists, selectedSpec.id],
        selectedSpecialistId: selectedSpec.id,
      };
      onUpdateProfile(updated);
      savePlayerProfile(updated);
      sound.playVictory();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-4xl h-[85vh] flex flex-col text-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-stone-800 flex items-center justify-between bg-stone-950/60">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight uppercase flex items-center gap-2">
              <Shield className="w-6 h-6 text-amber-400" /> Specialist Command Roster
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Deploy one unique Specialist Hero per match. Earn XP during combat to level them up from 1 to 20!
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
          {/* Left: Specialist List */}
          <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-stone-800 p-3 space-y-2 bg-stone-950/40">
            {SPECIALISTS_DATA.map((spec) => {
              const unlocked = profile.unlockedSpecialists.includes(spec.id);
              const active = profile.selectedSpecialistId === spec.id;
              const isCurr = selectedSpec.id === spec.id;

              return (
                <button
                  key={spec.id}
                  onClick={() => {
                    setSelectedSpec(spec);
                    sound.playClick();
                  }}
                  className={`w-full p-3 rounded-2xl border flex items-center gap-3 text-left transition-all ${
                    isCurr
                      ? 'bg-stone-800 border-amber-400 shadow-md text-white ring-1 ring-amber-400/60'
                      : 'bg-stone-900/60 hover:bg-stone-800/60 border-stone-800 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm"
                    style={{ backgroundColor: `${spec.color}25`, color: spec.color }}
                  >
                    <Shield className="w-5 h-5" />
                  </div>

                  <div className="truncate flex-1">
                    <div className="text-xs font-black truncate text-stone-100">{spec.name}</div>
                    <div className="text-[10px] text-stone-400 truncate">{spec.title}</div>
                    <div className="mt-1 flex items-center gap-1.5 text-[9px] font-mono">
                      {active ? (
                        <span className="text-emerald-400 font-bold uppercase">SELECTED</span>
                      ) : unlocked ? (
                        <span className="text-cyan-400 uppercase">UNLOCKED</span>
                      ) : (
                        <span className="text-stone-500 flex items-center gap-0.5">
                          <Lock className="w-2.5 h-2.5" /> LV {spec.unlockLevel} or C${spec.unlockCostCommanderCash}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Selected Specialist Details & Leveling Tree */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Top Overview */}
            <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800 flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-4">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg border"
                  style={{
                    backgroundColor: `${selectedSpec.color}20`,
                    borderColor: `${selectedSpec.color}60`,
                    color: selectedSpec.color,
                  }}
                >
                  <Shield className="w-8 h-8" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-black text-stone-100">{selectedSpec.name}</h3>
                    <span className="text-[10px] font-mono uppercase bg-stone-900 text-stone-400 px-2 py-0.5 rounded border border-stone-800">
                      {selectedSpec.title}
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-1 max-w-lg leading-relaxed">
                    {selectedSpec.description}
                  </p>
                </div>
              </div>

              {/* Action Button: Equip or Unlock */}
              <div>
                {isSelected ? (
                  <span className="px-4 py-2 rounded-xl bg-emerald-950 text-emerald-400 border border-emerald-500 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md">
                    <CheckCircle2 className="w-4 h-4" /> ACTIVE SPECIALIST
                  </span>
                ) : isUnlocked ? (
                  <button
                    onClick={handleUnlockOrSelect}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-stone-950 font-black text-xs uppercase tracking-wider shadow-lg active:scale-95 transition-all"
                  >
                    SELECT SPECIALIST
                  </button>
                ) : (
                  <div className="flex flex-col gap-1 items-end">
                    <button
                      disabled={!canUnlockWithLevel && !canUnlockWithCash}
                      onClick={handleUnlockOrSelect}
                      className={`px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 ${
                        canUnlockWithLevel || canUnlockWithCash
                          ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                          : 'bg-stone-800 text-stone-500 border border-stone-700 cursor-not-allowed'
                      }`}
                    >
                      {canUnlockWithLevel
                        ? 'UNLOCK FREE (LV REACHED)'
                        : `UNLOCK (C$ ${selectedSpec.unlockCostCommanderCash})`}
                    </button>
                    <span className="text-[10px] text-stone-500 font-mono">
                      Req: Level {selectedSpec.unlockLevel} or C$ {selectedSpec.unlockCostCommanderCash}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Active Ability Spotlight */}
            <div className="p-3.5 rounded-2xl bg-amber-950/20 border border-amber-600/40 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40">
                <Zap className="w-5 h-5 fill-current" />
              </div>
              <div>
                <span className="text-xs font-black text-amber-300 uppercase tracking-wide">
                  Signature Active Ability: {selectedSpec.activeAbility.name} (Unlocked at Hero Level {selectedSpec.activeAbility.unlockLevel})
                </span>
                <p className="text-xs text-stone-300 mt-0.5 leading-relaxed">
                  {selectedSpec.activeAbility.description}
                </p>
              </div>
            </div>

            {/* 20 Levels Progression Tree */}
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-cyan-400 mb-2">
                In-Match Combat XP Progression (Levels 1 - 20)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {selectedSpec.levels.map((lvl) => (
                  <div
                    key={lvl.level}
                    className="p-2.5 rounded-xl bg-stone-950/60 border border-stone-800/80 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[10px] bg-stone-900 border border-stone-700 px-1.5 py-0.5 rounded text-amber-400">
                        LV {lvl.level}
                      </span>
                      <span className="font-bold text-stone-200">{lvl.perkName}</span>
                    </div>
                    <span className="text-[11px] text-stone-400 truncate max-w-[160px]">
                      {lvl.description}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
