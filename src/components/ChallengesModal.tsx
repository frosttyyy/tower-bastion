import React from 'react';
import { CHALLENGES_DATA } from '../data/challenges';
import { MAPS_DATA, DIFFICULTIES } from '../data/maps';
import { GameChallenge, MapDefinition, DifficultyConfig } from '../types/game';
import { X, Swords, Play, Trophy, ShieldAlert } from 'lucide-react';
import { sound } from '../services/audio';

interface ChallengesModalProps {
  onClose: () => void;
  onStartChallenge: (
    challenge: GameChallenge,
    map: MapDefinition,
    difficulty: DifficultyConfig
  ) => void;
}

export const ChallengesModal: React.FC<ChallengesModalProps> = ({ onClose, onStartChallenge }) => {
  const handleSelectChallenge = (ch: GameChallenge) => {
    const map = MAPS_DATA.find((m) => m.id === ch.mapId) || MAPS_DATA[0];
    const diff = DIFFICULTIES[ch.difficulty] || DIFFICULTIES['hard'];
    sound.playVictory();
    onStartChallenge(ch, map, diff);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-3xl max-h-[85vh] overflow-y-auto p-6 shadow-2xl text-white flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-4">
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
              <Swords className="w-5 h-5 text-amber-400" /> Tactical Combat Challenges
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Special customized battlefield scenarios with unique tower and game rule modifiers.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Challenges List */}
        <div className="mt-4 space-y-3 overflow-y-auto">
          {CHALLENGES_DATA.map((ch: GameChallenge) => {
            const map = MAPS_DATA.find((m) => m.id === ch.mapId) || MAPS_DATA[0];
            return (
              <div
                key={ch.id}
                className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800 flex flex-wrap items-center justify-between gap-4 hover:border-stone-700 transition-all"
              >
                <div className="flex-1 min-w-[240px]">
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-extrabold text-base text-stone-100">{ch.name}</h3>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-950/80 text-amber-400 border border-amber-800">
                      {ch.difficulty}
                    </span>
                    <span className="text-xs font-mono text-stone-500">• Map: {map.name}</span>
                  </div>
                  <p className="text-xs text-stone-400 mt-1 leading-relaxed">{ch.description}</p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1 font-mono text-xs font-bold text-amber-400 bg-amber-950/40 border border-amber-800/60 px-2.5 py-1.5 rounded-lg">
                    <Trophy className="w-3.5 h-3.5" />
                    <span>+{ch.rewardTrophies}</span>
                  </div>

                  <button
                    onClick={() => handleSelectChallenge(ch)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-stone-950 font-black text-xs uppercase tracking-wider shadow-md transition-all active:scale-95"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Start Challenge</span>
                  </button>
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
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
