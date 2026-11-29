import React from 'react';
import { ACHIEVEMENTS_DATA } from '../data/achievements';
import { PlayerProfile } from '../types/game';
import { X, Trophy, CheckCircle2, Lock } from 'lucide-react';

interface AchievementsModalProps {
  profile: PlayerProfile;
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({ profile, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 shadow-2xl text-white flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-4">
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" /> Commander Achievements
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Trophies Earned: <strong className="text-amber-400">{profile.trophies}</strong>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Achievements list */}
        <div className="mt-4 space-y-2.5 overflow-y-auto">
          {ACHIEVEMENTS_DATA.map((ach) => {
            const isUnlocked = profile.unlockedAchievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                  isUnlocked
                    ? 'bg-amber-950/20 border-amber-600/50 shadow-sm'
                    : 'bg-stone-950/50 border-stone-800/80 opacity-70'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      isUnlocked
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                        : 'bg-stone-800 text-stone-500 border border-stone-700'
                    }`}
                  >
                    {isUnlocked ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-stone-100">{ach.title}</h3>
                    <p className="text-xs text-stone-400 mt-0.5">{ach.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 font-mono text-xs font-bold text-amber-400 bg-amber-950/40 border border-amber-800/60 px-2.5 py-1 rounded-lg">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>+{ach.rewardTrophies}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="mt-5 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs uppercase tracking-wider transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
