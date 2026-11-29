import React, { useState } from 'react';
import { Difficulty, DifficultyConfig, MapDefinition } from '../types/game';
import { DIFFICULTIES, MAPS_DATA } from '../data/maps';
import { X, Play, Shield, Skull, Heart, Coins, GitFork } from 'lucide-react';
import { sound } from '../services/audio';

interface MapSelectModalProps {
  onClose: () => void;
  onStartGame: (map: MapDefinition, difficulty: DifficultyConfig) => void;
}

export const MapSelectModal: React.FC<MapSelectModalProps> = ({ onClose, onStartGame }) => {
  const [selectedMap, setSelectedMap] = useState<MapDefinition>(MAPS_DATA[0]);
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('easy');

  const diffConfig = DIFFICULTIES[selectedDifficulty];

  const handleLaunch = () => {
    sound.playVictory();
    onStartGame(selectedMap, diffConfig);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl flex flex-col text-white">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-4">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-stone-100 uppercase">
              Mission Deployment
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Select your combat theater and calibrate threat difficulty.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 1: Map Selection */}
        <div className="mt-5">
          <span className="text-xs font-black uppercase tracking-wider text-cyan-400 mb-2 block">
            Step 1: Choose Battlefield Map
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {MAPS_DATA.map((map) => {
              const isSelected = selectedMap.id === map.id;
              return (
                <div
                  key={map.id}
                  onClick={() => {
                    setSelectedMap(map);
                    sound.playClick();
                  }}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-stone-800 border-cyan-400 shadow-lg shadow-cyan-950/40 ring-1 ring-cyan-400 scale-[1.02]'
                      : 'bg-stone-950/60 hover:bg-stone-800/80 border-stone-800'
                  }`}
                >
                  <div>
                    {/* Visual Thumbnail Gradient */}
                    <div
                      className={`w-full h-20 rounded-xl bg-gradient-to-br ${map.thumbnailGradient} border border-white/10 flex items-center justify-center relative overflow-hidden`}
                    >
                      <span className="absolute bottom-1 right-2 text-[10px] font-mono font-bold bg-black/60 px-1.5 py-0.5 rounded text-white flex items-center gap-1">
                        <GitFork className="w-3 h-3 text-cyan-400" />
                        {map.lanes.length} {map.lanes.length === 1 ? 'Lane' : 'Lanes'}
                      </span>
                    </div>

                    <h3 className="font-extrabold text-sm text-stone-100 mt-2.5 leading-snug">
                      {map.name}
                    </h3>
                    <p className="text-[11px] text-stone-400 line-clamp-2 mt-1 leading-relaxed">
                      {map.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 2: Difficulty Selection */}
        <div className="mt-6">
          <span className="text-xs font-black uppercase tracking-wider text-amber-400 mb-2 block">
            Step 2: Choose Threat Difficulty
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((key) => {
              const diff = DIFFICULTIES[key];
              const isSelected = selectedDifficulty === key;
              const reward = selectedMap.commanderCashRewards[key] || 100;
              return (
                <button
                  key={diff.id}
                  onClick={() => {
                    setSelectedDifficulty(key);
                    sound.playClick();
                  }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-stone-800 border-amber-400 shadow-md ring-1 ring-amber-400'
                      : 'bg-stone-950/60 hover:bg-stone-800/50 border-stone-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-xs font-black uppercase tracking-wider"
                      style={{ color: diff.color }}
                    >
                      {diff.name}
                    </span>
                    <span className="text-[11px] font-mono text-stone-400">
                      R1-{diff.maxRounds}
                    </span>
                  </div>
                  <div className="mt-2 text-[10px] text-stone-400 space-y-0.5">
                    <div>Price: {(diff.costMultiplier * 100).toFixed(0)}%</div>
                    <div>Lives: {diff.startingLives}</div>
                    <div className="text-cyan-400 font-mono font-bold mt-1">Reward: +{reward} C$</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Difficulty Breakdown & Boss Intel */}
        <div className="mt-5 p-4 rounded-2xl bg-stone-950 border border-stone-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1 max-w-xl">
            <div className="flex items-center gap-2">
              <span
                className="text-xs font-black uppercase px-2 py-0.5 rounded"
                style={{ backgroundColor: `${diffConfig.color}25`, color: diffConfig.color }}
              >
                {diffConfig.name} Difficulty Selected
              </span>
              <span className="text-xs font-mono text-stone-400">
                Target: Clear Round {diffConfig.maxRounds} to unlock Endless Freeplay
              </span>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed mt-0.5">
              {diffConfig.description}
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-stone-300">
            <div className="flex items-center gap-1.5 bg-stone-900 px-3 py-1.5 rounded-lg border border-stone-800">
              <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
              <span>{diffConfig.startingLives} Lives</span>
            </div>
            <div className="flex items-center gap-1.5 bg-stone-900 px-3 py-1.5 rounded-lg border border-stone-800">
              <Coins className="w-4 h-4 text-amber-400" />
              <span>${diffConfig.startingCash} Starting</span>
            </div>
          </div>
        </div>

        {/* Launch Button */}
        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold text-xs uppercase tracking-wider transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleLaunch}
            className="flex items-center gap-2 px-8 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-400 hover:to-green-400 text-stone-950 font-black text-sm uppercase tracking-wider shadow-lg shadow-emerald-950/60 transition-all active:scale-95"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>DEPLOY TO BATTLE</span>
          </button>
        </div>
      </div>
    </div>
  );
};
