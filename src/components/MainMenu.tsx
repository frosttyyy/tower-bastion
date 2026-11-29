import React from 'react';
import {
  Play,
  BookOpen,
  Trophy,
  Swords,
  Settings,
  Shield,
  Coins,
  Sparkles,
  Flame,
  Award,
  Palette,
  SlidersHorizontal,
  Radar,
  Radio,
  Skull,
  Crosshair,
  Crown,
  Atom,
  Brain,
} from 'lucide-react';
import { PlayerProfile } from '../types/game';
import { calculateXpForLevel } from '../services/storage';

const AVATAR_ICONS: Record<string, React.ReactNode> = {
  Shield: <Shield className="w-6 h-6" />,
  Skull: <Skull className="w-6 h-6" />,
  Crosshair: <Crosshair className="w-6 h-6" />,
  Crown: <Crown className="w-6 h-6" />,
  Atom: <Atom className="w-6 h-6" />,
};

interface MainMenuProps {
  profile: PlayerProfile;
  onPlayClick: () => void;
  onSpecialistsClick: () => void;
  onResearchClick: () => void;
  onAlmanacClick: () => void;
  onCosmeticsClick: () => void;
  onAchievementsClick: () => void;
  onChallengesClick: () => void;
  onSettingsClick: () => void;
  onKnowledgeClick: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  profile,
  onPlayClick,
  onSpecialistsClick,
  onResearchClick,
  onAlmanacClick,
  onCosmeticsClick,
  onAchievementsClick,
  onChallengesClick,
  onSettingsClick,
  onKnowledgeClick,
}) => {
  const xpNeeded = calculateXpForLevel(profile.level);
  const xpProgress = Math.min(100, Math.floor((profile.xp / xpNeeded) * 100));

  return (
    <div className="relative w-full h-full min-h-screen bg-stone-950 text-white flex flex-col justify-between overflow-hidden select-none">
      {/* Sci-Fi Tactical Military Command Deck Background */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900/60 via-stone-950 to-stone-950 pointer-events-none" />

      {/* Subtle Tactical Radar & Grid Lines */}
      <div className="absolute inset-0 opacity-15 pointer-events-none">
        <div className="w-full h-full bg-[linear-gradient(to_right,#38bdf8_1px,transparent_1px),linear-gradient(to_bottom,#38bdf8_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)]" />
      </div>

      {/* Ambient Glow Orbs */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[650px] bg-cyan-600/10 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-[500px] h-[500px] bg-amber-600/10 blur-[130px] rounded-full pointer-events-none" />

      {/* Top Bar: Commander ID Profile Card & Treasury */}
      <header className="relative z-10 p-4 sm:p-6 flex items-center justify-between">
        <div className="flex items-center gap-3.5 bg-stone-900/90 backdrop-blur-xl border border-stone-800 p-2.5 sm:px-4 sm:py-3 rounded-2xl shadow-2xl">
          {/* Avatar with Equipped Custom Frame */}
          <div className="relative">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-lg ${
                profile.avatarFrame === 'frame_hazard'
                  ? 'border-2 border-amber-500 bg-gradient-to-br from-amber-950 to-stone-900 ring-2 ring-amber-500/40'
                  : profile.avatarFrame === 'frame_cyber'
                  ? 'border-2 border-cyan-400 bg-gradient-to-br from-cyan-950 to-stone-900 ring-2 ring-cyan-400/40'
                  : profile.avatarFrame === 'frame_obsidian'
                  ? 'border-2 border-red-500 bg-gradient-to-br from-red-950 to-stone-900 ring-2 ring-red-500/40'
                  : profile.avatarFrame === 'frame_apex_gold'
                  ? 'border-2 border-yellow-400 bg-gradient-to-br from-amber-600 to-yellow-700 ring-2 ring-yellow-400/60'
                  : 'border-2 border-cyan-500 bg-gradient-to-br from-cyan-700 to-blue-800'
              }`}
            >
              {AVATAR_ICONS[profile.avatarIcon] || <Shield className="w-6 h-6" />}
            </div>
            <span className="absolute -bottom-1 -right-1 bg-stone-950 border border-stone-700 text-cyan-300 font-mono text-[9px] font-black px-1.5 py-0.2 rounded-md">
              LV {profile.level}
            </span>
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-black text-sm sm:text-base text-stone-100 tracking-tight">
                {profile.username}
              </span>
              {/* Trophies */}
              <span className="flex items-center gap-1 text-amber-400 font-mono text-xs font-bold bg-amber-950/60 border border-amber-800/80 px-2 py-0.5 rounded-full">
                <Trophy className="w-3 h-3" />
                {profile.trophies}
              </span>
              {/* Commander Cash C$ */}
              <span
                onClick={onCosmeticsClick}
                className="hidden sm:flex items-center gap-1 text-cyan-300 font-mono text-xs font-black bg-cyan-950/60 border border-cyan-700/80 px-2.5 py-0.5 rounded-full cursor-pointer hover:border-cyan-400 transition-colors shadow-sm"
                title="Commander Cash (C$) - Click to view Armory"
              >
                <Award className="w-3 h-3 text-cyan-400" />
                C${profile.commanderCash.toLocaleString()}
              </span>
            </div>

            {/* XP Progress Bar */}
            <div className="w-36 sm:w-48 mt-1.5 flex flex-col gap-0.5">
              <div className="w-full h-1.5 bg-stone-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-300"
                  style={{ width: `${xpProgress}%` }}
                />
              </div>
              <div className="flex justify-between text-[9px] font-mono text-stone-400">
                <span>COMMANDER LEVEL</span>
                <span>
                  {profile.xp} / {xpNeeded} XP
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Settings Icon */}
        <button
          onClick={onSettingsClick}
          className="p-3 rounded-2xl bg-stone-900/90 hover:bg-stone-800 backdrop-blur-md border border-stone-800 text-stone-400 hover:text-white transition-all active:scale-95 shadow-xl"
          title="Settings & Lifetime Records"
        >
          <Settings className="w-5 h-5" />
        </button>
      </header>

      {/* Hero Centerpiece: Stylized Military Command Title */}
      <main className="relative z-10 flex flex-col items-center justify-center text-center px-4 my-auto">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-950/70 border border-cyan-700/80 text-cyan-300 text-xs font-black uppercase tracking-widest mb-4 shadow-lg animate-pulse">
          <Radar className="w-3.5 h-3.5 text-cyan-400" /> TACTICAL DEFENSE PLATFORM • PROTOCOL 2026
        </div>

        <h1 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-white via-stone-200 to-stone-400 drop-shadow-2xl uppercase">
          Tower Bastion TD
        </h1>
        <p className="mt-3 text-sm sm:text-base text-stone-400 max-w-xl font-medium leading-relaxed">
          Command 15 modern defensive platforms with 3-path upgrade trees, level up tactical
          Specialists, and hold the line against mutating Freeplay swarms.
        </p>

        {/* Big Start Combat CTA */}
        <div className="mt-7">
          <button
            onClick={onPlayClick}
            className="group relative inline-flex items-center gap-3 px-10 sm:px-14 py-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-stone-950 font-black text-lg sm:text-xl tracking-wide shadow-2xl shadow-emerald-950/70 transition-all duration-200 active:scale-95 hover:scale-105"
          >
            <Play className="w-6 h-6 fill-current" />
            <span>DEPLOY BASTION</span>
            <span className="hidden sm:inline-block ml-2 text-xs font-mono font-bold bg-stone-950/20 px-2 py-0.5 rounded">
              SPACE
            </span>
          </button>
        </div>

        {/* Tactical Navigation Deck Buttons */}
        <nav className="mt-8 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5 w-full max-w-5xl">
          <button
            onClick={onSpecialistsClick}
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl bg-stone-900/80 hover:bg-stone-800/90 border border-stone-800 hover:border-amber-500/60 text-stone-300 hover:text-white transition-all shadow-md active:scale-95"
          >
            <Shield className="w-5 h-5 text-amber-400" />
            <span className="font-black text-[11px] uppercase tracking-wider">Specialists</span>
          </button>

          <button
            onClick={onKnowledgeClick}
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl bg-stone-900/80 hover:bg-stone-800/90 border border-stone-800 hover:border-purple-500/60 text-stone-300 hover:text-white transition-all shadow-md active:scale-95"
          >
            <Brain className="w-5 h-5 text-purple-400" />
            <span className="font-black text-[11px] uppercase tracking-wider">Knowledge</span>
          </button>

          <button
            onClick={onResearchClick}
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl bg-stone-900/80 hover:bg-stone-800/90 border border-stone-800 hover:border-cyan-500/60 text-stone-300 hover:text-white transition-all shadow-md active:scale-95"
          >
            <Sparkles className="w-5 h-5 text-cyan-400" />
            <span className="font-black text-[11px] uppercase tracking-wider">Tower XP</span>
          </button>

          <button
            onClick={onCosmeticsClick}
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl bg-stone-900/80 hover:bg-stone-800/90 border border-stone-800 hover:border-pink-500/60 text-stone-300 hover:text-white transition-all shadow-md active:scale-95"
          >
            <Palette className="w-5 h-5 text-pink-400" />
            <span className="font-black text-[11px] uppercase tracking-wider">Armory (C$)</span>
          </button>

          <button
            onClick={onAlmanacClick}
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl bg-stone-900/80 hover:bg-stone-800/90 border border-stone-800 hover:border-blue-500/60 text-stone-300 hover:text-white transition-all shadow-md active:scale-95"
          >
            <BookOpen className="w-5 h-5 text-blue-400" />
            <span className="font-black text-[11px] uppercase tracking-wider">Almanac</span>
          </button>

          <button
            onClick={onChallengesClick}
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl bg-stone-900/80 hover:bg-stone-800/90 border border-stone-800 hover:border-orange-500/60 text-stone-300 hover:text-white transition-all shadow-md active:scale-95"
          >
            <Swords className="w-5 h-5 text-orange-400" />
            <span className="font-black text-[11px] uppercase tracking-wider">Challenges</span>
          </button>

          <button
            onClick={onAchievementsClick}
            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl bg-stone-900/80 hover:bg-stone-800/90 border border-stone-800 hover:border-yellow-500/60 text-stone-300 hover:text-white transition-all shadow-md active:scale-95"
          >
            <Trophy className="w-5 h-5 text-yellow-400" />
            <span className="font-black text-[11px] uppercase tracking-wider">Achievements</span>
          </button>
        </nav>
      </main>

      {/* Footer Controls & Intel */}
      <footer className="relative z-10 p-4 text-center text-xs font-mono text-stone-500 flex flex-wrap items-center justify-center gap-6">
        <span>Double-Click Tower to Inspect Upgrades</span>
        <span>•</span>
        <span>Earn C$ on Higher Difficulties</span>
        <span>•</span>
        <span>XP/r = Sum of (DMG * KILLS)</span>
      </footer>
    </div>
  );
};
