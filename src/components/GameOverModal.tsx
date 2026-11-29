import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Trophy, Skull, Play, RotateCcw, Home, Sparkles } from 'lucide-react';
import { sound } from '../services/audio';

interface GameOverModalProps {
  isVictory: boolean;
  roundReached: number;
  enemiesPopped: number;
  goldEarned: number;
  commanderCashEarned?: number;
  canEnterFreeplay: boolean;
  isAlreadyFreeplay: boolean;
  onContinueFreeplay: () => void;
  onRestartGame: () => void;
  onReturnToMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  isVictory,
  roundReached,
  enemiesPopped,
  goldEarned,
  commanderCashEarned = 0,
  canEnterFreeplay,
  isAlreadyFreeplay,
  onContinueFreeplay,
  onRestartGame,
  onReturnToMenu,
}) => {
  useEffect(() => {
    if (isVictory) {
      sound.playVictory();
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });
    } else {
      sound.playDefeat();
    }
  }, [isVictory]);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-lg p-6 shadow-2xl text-white text-center flex flex-col items-center">
        {/* Top Icon Badge */}
        <div
          className={`w-20 h-20 rounded-3xl flex items-center justify-center shadow-xl mb-4 ${
            isVictory
              ? 'bg-amber-500/20 border-2 border-amber-400 text-amber-400 shadow-amber-950/50 animate-bounce'
              : 'bg-rose-500/20 border-2 border-rose-500 text-rose-500'
          }`}
        >
          {isVictory ? <Trophy className="w-10 h-10" /> : <Skull className="w-10 h-10" />}
        </div>

        {/* Title */}
        <h2 className="text-3xl font-black uppercase tracking-tight">
          {isVictory ? 'VICTORY ACHIEVED!' : 'DEFENSE OVERRUN'}
        </h2>
        <p className="text-xs text-stone-400 mt-1 max-w-sm">
          {isVictory
            ? 'You held the line and crushed the boss invasion! You may now push your defense to its ultimate limits in Endless Freeplay.'
            : 'The enemy forces penetrated your inner sanctum. Regroup, refine your tower placements, and try again!'}
        </p>

        {/* Run Statistics Breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full my-6 font-mono text-center">
          <div className="bg-stone-950 p-2.5 rounded-2xl border border-stone-800">
            <div className="text-[10px] text-stone-500 uppercase font-bold">Round</div>
            <div className="text-base font-black text-cyan-400">{roundReached}</div>
          </div>
          <div className="bg-stone-950 p-2.5 rounded-2xl border border-stone-800">
            <div className="text-[10px] text-stone-500 uppercase font-bold">Pops</div>
            <div className="text-base font-black text-rose-400">{enemiesPopped.toLocaleString()}</div>
          </div>
          <div className="bg-stone-950 p-2.5 rounded-2xl border border-stone-800">
            <div className="text-[10px] text-stone-500 uppercase font-bold">Gold</div>
            <div className="text-base font-black text-amber-400">${goldEarned.toLocaleString()}</div>
          </div>
          <div className="bg-stone-950 p-2.5 rounded-2xl border border-stone-800">
            <div className="text-[10px] text-stone-500 uppercase font-bold">Earned C$</div>
            <div className="text-base font-black text-cyan-300">+{commanderCashEarned}</div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2.5 w-full">
          {/* Continue in Freeplay (Only on victory and not already freeplay) */}
          {isVictory && canEnterFreeplay && !isAlreadyFreeplay && (
            <button
              onClick={() => {
                sound.playAbility();
                onContinueFreeplay();
              }}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-black text-sm uppercase tracking-wider shadow-lg shadow-purple-950/60 flex items-center justify-center gap-2 transition-all active:scale-98 animate-pulse"
            >
              <Sparkles className="w-4 h-4" />
              <span>CONTINUE IN ENDLESS FREEPLAY</span>
            </button>
          )}

          {/* Restart */}
          <button
            onClick={() => {
              sound.playClick();
              onRestartGame();
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors border border-stone-700 active:scale-98"
          >
            <RotateCcw className="w-4 h-4" />
            <span>PLAY AGAIN</span>
          </button>

          {/* Return to Menu */}
          <button
            onClick={() => {
              sound.playClick();
              onReturnToMenu();
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-stone-950 hover:bg-stone-850 text-stone-400 hover:text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors border border-stone-800 active:scale-98"
          >
            <Home className="w-4 h-4" />
            <span>MAIN MENU</span>
          </button>
        </div>
      </div>
    </div>
  );
};
