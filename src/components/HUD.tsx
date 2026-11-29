import React from 'react';
import {
  Heart,
  Coins,
  Play,
  FastForward,
  Pause,
  Home,
  RefreshCw,
  Sparkles,
  Award,
  Zap,
} from 'lucide-react';
import { DifficultyConfig } from '../types/game';

interface HUDProps {
  lives: number;
  cash: number;
  commanderCash: number;
  totalDps: number;
  round: number;
  maxRounds: number;
  isFreeplay: boolean;
  difficulty: DifficultyConfig;
  isWaveActive: boolean;
  isPaused: boolean;
  gameSpeed: number;
  autoStartWave: boolean;
  onTogglePlay: () => void;
  onToggleSpeed: () => void;
  onToggleAutoStart: () => void;
  onOpenMenu: () => void;
  onStartNextWave: () => void;
  onOpenKnowledgeTree?: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  lives,
  cash,
  commanderCash,
  totalDps,
  round,
  maxRounds,
  isFreeplay,
  difficulty,
  isWaveActive,
  isPaused,
  gameSpeed,
  autoStartWave,
  onTogglePlay,
  onToggleSpeed,
  onToggleAutoStart,
  onOpenMenu,
  onStartNextWave,
  onOpenKnowledgeTree,
}) => {
  return (
    <header className="w-full bg-stone-900/95 backdrop-blur-md border-b border-stone-800 px-4 py-2.5 flex items-center justify-between text-white select-none z-20">
      {/* Left: Home Menu, Lives, $, C$, and Real-Time Total DPS */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={onOpenMenu}
          title="Return to Main Menu"
          className="flex items-center justify-center p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors border border-stone-700 active:scale-95 shadow-sm"
        >
          <Home className="w-4 h-4" />
        </button>

        {/* Lives Counter */}
        <div className="flex items-center gap-1.5 bg-rose-950/40 border border-rose-800/60 px-3 py-1.5 rounded-xl">
          <Heart className="w-4 h-4 text-rose-500 fill-rose-500 animate-pulse" />
          <span className="font-extrabold text-rose-400 font-mono text-sm sm:text-base tracking-tight tabular-nums">
            {lives}
          </span>
        </div>

        {/* Tactical Match Currency ($) */}
        <div className="flex items-center gap-1.5 bg-amber-950/40 border border-amber-800/60 px-3 py-1.5 rounded-xl">
          <Coins className="w-4 h-4 text-amber-400 fill-amber-400" />
          <span className="font-extrabold text-amber-300 font-mono text-sm sm:text-base tracking-tight tabular-nums">
            ${cash.toLocaleString()}
          </span>
        </div>

        {/* Real-Time Total DPS Counter */}
        <div className="flex items-center gap-1.5 bg-emerald-950/40 border border-emerald-800/60 px-3 py-1.5 rounded-xl" title="Real-Time Damage Per Second dealt across all defenses">
          <Zap className="w-4 h-4 text-emerald-400 fill-emerald-400 animate-pulse" />
          <span className="font-extrabold text-emerald-300 font-mono text-xs sm:text-sm tracking-tight tabular-nums">
            {Math.round(totalDps)} DPS
          </span>
        </div>

        {/* Commander Cash (C$) */}
        <div className="hidden lg:flex items-center gap-1.5 bg-cyan-950/40 border border-cyan-800/60 px-3 py-1.5 rounded-xl" title="Commander Cash (C$) earned from victories">
          <Award className="w-4 h-4 text-cyan-400" />
          <span className="font-extrabold text-cyan-300 font-mono text-xs sm:text-sm tracking-tight tabular-nums">
            C${commanderCash.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Center: Round Indicator */}
      <div className="flex flex-col items-center">
        <div className="flex items-center gap-2">
          {isFreeplay ? (
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider bg-purple-950 text-purple-300 border border-purple-700 animate-pulse shadow-sm shadow-purple-950">
              <Sparkles className="w-3 h-3 text-purple-400" /> Freeplay
            </span>
          ) : (
            <span
              className="px-2 py-0.5 rounded text-[11px] font-black uppercase tracking-wider"
              style={{ backgroundColor: `${difficulty.color}25`, color: difficulty.color }}
            >
              {difficulty.name}
            </span>
          )}
          <span className="font-black font-mono text-lg sm:text-xl text-stone-100 tracking-tight">
            Round {round}
            {!isFreeplay && (
              <span className="text-stone-500 text-xs sm:text-sm font-semibold ml-1">
                / {maxRounds}
              </span>
            )}
          </span>
        </div>

        {round === 40 && !isFreeplay && (
          <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest">
            Miniboss: Iron Golem
          </span>
        )}
        {round === 60 && !isFreeplay && (
          <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">
            Miniboss: Dread Leviathan
          </span>
        )}
        {round === 80 && !isFreeplay && (
          <span className="text-[10px] font-bold text-orange-400 uppercase tracking-widest">
            Miniboss: Abyssal Colossus
          </span>
        )}
        {round === 100 && !isFreeplay && (
          <span className="text-[10px] font-bold text-rose-400 uppercase tracking-widest">
            Boss: Titan Harbinger
          </span>
        )}
      </div>

      {/* Right: Wave Control & Speed */}
      <div className="flex items-center gap-2">
        {onOpenKnowledgeTree && (
          <button
            onClick={onOpenKnowledgeTree}
            title="Open Knowledge Skill Tree"
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-purple-950/60 hover:bg-purple-900/60 border border-purple-600/50 text-purple-300 text-xs font-bold transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            <span>Knowledge</span>
          </button>
        )}

        {/* Auto Next Wave */}
        <button
          onClick={onToggleAutoStart}
          title={autoStartWave ? 'Auto-Start: ON' : 'Auto-Start: OFF'}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
            autoStartWave
              ? 'bg-emerald-950/60 border-emerald-600 text-emerald-300'
              : 'bg-stone-800 border-stone-700 text-stone-400 hover:text-stone-300'
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${autoStartWave ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Auto</span>
        </button>

        {/* Speed (1x, 2x, 4x) */}
        <button
          onClick={onToggleSpeed}
          title={`Cycle Speed (${gameSpeed}x)`}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-750 border border-stone-700 text-stone-200 font-mono text-xs font-bold active:scale-95 transition-all"
        >
          <FastForward className="w-3.5 h-3.5 text-cyan-400" />
          <span>{gameSpeed}x</span>
        </button>

        {/* Pause / Resume */}
        <button
          onClick={onTogglePlay}
          title={isPaused ? 'Resume Game' : 'Pause Game'}
          className={`p-2 rounded-xl border transition-all active:scale-95 ${
            isPaused
              ? 'bg-amber-600 hover:bg-amber-500 border-amber-400 text-black font-bold'
              : 'bg-stone-800 hover:bg-stone-700 border-stone-700 text-stone-300'
          }`}
        >
          {isPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
        </button>

        {/* Start Wave Button */}
        {!isWaveActive && (
          <button
            onClick={onStartNextWave}
            className="flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 text-stone-950 font-black text-xs sm:text-sm shadow-lg shadow-emerald-950/50 transition-all active:scale-95 animate-bounce"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>START WAVE</span>
          </button>
        )}
      </div>
    </header>
  );
};
