import React, { useState } from 'react';
import { PlayerProfile } from '../types/game';
import { GameSettings, saveGameSettings } from '../services/storage';
import { sound } from '../services/audio';
import {
  X,
  Volume2,
  VolumeX,
  Activity,
  Trophy,
  Gamepad2,
  Coins,
  Skull,
  BarChart3,
} from 'lucide-react';

interface SettingsModalProps {
  profile: PlayerProfile;
  settings: GameSettings;
  onUpdateSettings: (newSettings: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  profile,
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const [localSettings, setLocalSettings] = useState<GameSettings>(settings);

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    const updated = { ...localSettings, sfxVolume: val };
    setLocalSettings(updated);
    sound.setVolume(val);
    onUpdateSettings(updated);
    saveGameSettings(updated);
  };

  const handleToggleMute = () => {
    const isMuted = !localSettings.isMuted;
    const updated = { ...localSettings, isMuted };
    setLocalSettings(updated);
    sound.setMuted(isMuted);
    onUpdateSettings(updated);
    saveGameSettings(updated);
  };

  const handleToggleShake = () => {
    const updated = { ...localSettings, screenShake: !localSettings.screenShake };
    setLocalSettings(updated);
    onUpdateSettings(updated);
    saveGameSettings(updated);
    sound.playClick();
  };

  const winRate =
    profile.totalGamesPlayed > 0
      ? Math.round((profile.totalWins / profile.totalGamesPlayed) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-xl p-6 shadow-2xl text-white">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-4">
          <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-cyan-400" /> Settings & Lifetime Statistics
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section 1: Audio & Graphic Settings */}
        <div className="mt-5 space-y-4">
          <h3 className="text-xs font-black uppercase tracking-wider text-cyan-400">Audio & FX</h3>

          {/* Volume slider */}
          <div className="flex items-center justify-between bg-stone-950 p-3 rounded-2xl border border-stone-800">
            <div className="flex items-center gap-3">
              <button
                onClick={handleToggleMute}
                className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300"
              >
                {localSettings.isMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-cyan-400" />
                )}
              </button>
              <span className="text-xs font-bold text-stone-200">Sound Effects Volume</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={localSettings.isMuted ? 0 : localSettings.sfxVolume}
              onChange={handleVolumeChange}
              className="w-32 accent-cyan-500 cursor-pointer"
            />
          </div>

          {/* Screen shake toggle */}
          <div className="flex items-center justify-between bg-stone-950 p-3 rounded-2xl border border-stone-800">
            <div className="flex items-center gap-3">
              <Activity className="w-4 h-4 text-amber-400 ml-2" />
              <span className="text-xs font-bold text-stone-200">Explosive Screen Shake</span>
            </div>
            <button
              onClick={handleToggleShake}
              className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                localSettings.screenShake
                  ? 'bg-emerald-950/60 border-emerald-600 text-emerald-300'
                  : 'bg-stone-800 border-stone-700 text-stone-400'
              }`}
            >
              {localSettings.screenShake ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>
        </div>

        {/* Section 2: Lifetime Statistics */}
        <div className="mt-6 space-y-3">
          <h3 className="text-xs font-black uppercase tracking-wider text-amber-400">
            Career Records & Statistics
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="bg-stone-950 p-3 rounded-xl border border-stone-800 text-center">
              <Gamepad2 className="w-4 h-4 text-cyan-400 mx-auto mb-1" />
              <div className="text-[10px] text-stone-500 uppercase font-bold">Games Played</div>
              <div className="text-base font-black font-mono text-stone-100">
                {profile.totalGamesPlayed}
              </div>
            </div>

            <div className="bg-stone-950 p-3 rounded-xl border border-stone-800 text-center">
              <Trophy className="w-4 h-4 text-amber-400 mx-auto mb-1" />
              <div className="text-[10px] text-stone-500 uppercase font-bold">Total Wins</div>
              <div className="text-base font-black font-mono text-amber-300">
                {profile.totalWins} ({winRate}%)
              </div>
            </div>

            <div className="bg-stone-950 p-3 rounded-xl border border-stone-800 text-center">
              <BarChart3 className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <div className="text-[10px] text-stone-500 uppercase font-bold">Highest Round</div>
              <div className="text-base font-black font-mono text-emerald-400">
                {profile.highestRound}
              </div>
            </div>

            <div className="bg-stone-950 p-3 rounded-xl border border-stone-800 text-center">
              <Skull className="w-4 h-4 text-rose-400 mx-auto mb-1" />
              <div className="text-[10px] text-stone-500 uppercase font-bold">Enemies Popped</div>
              <div className="text-base font-black font-mono text-rose-300">
                {profile.totalEnemiesPopped.toLocaleString()}
              </div>
            </div>

            <div className="bg-stone-950 p-3 rounded-xl border border-stone-800 text-center col-span-2 sm:col-span-2">
              <Coins className="w-4 h-4 text-yellow-400 mx-auto mb-1" />
              <div className="text-[10px] text-stone-500 uppercase font-bold">Total Gold Earned</div>
              <div className="text-base font-black font-mono text-yellow-300">
                ${profile.totalGoldEarned.toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* Close Button */}
        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs uppercase tracking-wider transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
