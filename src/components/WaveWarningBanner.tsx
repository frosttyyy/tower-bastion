import React from 'react';
import { AlertTriangle, ShieldAlert, EyeOff, Skull, Info, X } from 'lucide-react';

interface WaveWarningBannerProps {
  round: number;
  onDismiss: () => void;
}

export const WaveWarningBanner: React.FC<WaveWarningBannerProps> = ({ round, onDismiss }) => {
  let icon = <Info className="w-5 h-5 text-cyan-400" />;
  let title = 'Tactical Intelligence';
  let message = '';
  let borderColor = 'border-cyan-500/60';
  let bgColor = 'bg-stone-900/95';

  if (round === 1) {
    icon = <Info className="w-5 h-5 text-emerald-400" />;
    title = 'Wave 1: Deployment';
    message = 'Deploy an Archer or Mage near the road curves. They cleanly clear early Scout Sprinters without struggle!';
    borderColor = 'border-emerald-500/60';
  } else if (round === 3) {
    icon = <AlertTriangle className="w-5 h-5 text-amber-400" />;
    title = 'Wave 3: Brood Swarmers';
    message = 'Fast purple Swarmers split into 2 smaller scouts upon defeat. High rate of fire or pierce is recommended.';
    borderColor = 'border-amber-500/60';
  } else if (round === 12) {
    icon = <EyeOff className="w-5 h-5 text-cyan-400" />;
    title = 'Wave 12: Stealth Camouflage Spotted!';
    message = 'Cyan Stealth units are cloaked! Standard towers cannot target them without Camo Detection upgrades (or Mage Shimmer).';
    borderColor = 'border-cyan-500/60';
  } else if (round === 14) {
    icon = <ShieldAlert className="w-5 h-5 text-blue-400" />;
    title = 'Wave 14: Energy Shielded Sentinels';
    message = 'Blue Aegis Sentinels absorb incoming damage into forcefields before taking health damage. Rapid hits shatter them quickly.';
    borderColor = 'border-blue-500/60';
  } else if (round === 20) {
    icon = <ShieldAlert className="w-5 h-5 text-red-500" />;
    title = 'Wave 20: Metal / Lead Armor Alert!';
    message = 'Ironclad Juggernauts have dense metal plating! Sharp arrows bounce off harmlessly. Deploy Cannons, Fire, Magic, or Lead-popping upgrades!';
    borderColor = 'border-red-500/60';
    bgColor = 'bg-red-950/90';
  } else if (round === 40) {
    icon = <Skull className="w-5 h-5 text-red-400" />;
    title = 'Wave 40: Iron Golem Miniboss!';
    message = 'Heavy Miniboss approaching! Dense armor and massive health pool. Concentrate high single-target DPS and armor-shredding ballistics.';
    borderColor = 'border-red-500/80';
    bgColor = 'bg-red-950/90';
  } else if (round === 60) {
    icon = <Skull className="w-5 h-5 text-purple-400" />;
    title = 'Wave 60: Dread Leviathans!';
    message = 'Dual Minibosses with escort shielding! Deploy crowd control, stuns, and high-tier upgrades.';
    borderColor = 'border-purple-500/80';
  } else if (round === 80) {
    icon = <Skull className="w-5 h-5 text-amber-400" />;
    title = 'Wave 80: Abyssal Colossus!';
    message = 'Triple Miniboss formation! Maximize Tier 4 and Tier 5 tower synergies.';
    borderColor = 'border-amber-500/80';
  } else if (round === 81) {
    icon = <AlertTriangle className="w-5 h-5 text-orange-400" />;
    title = 'Wave 81: Elite Mutation Activated!';
    message = 'Standard minions transform into Elite Minions with +2500 flat HP and increased velocity. Kill rewards drop as inflation sets in!';
    borderColor = 'border-orange-500/80';
  } else if (round === 100) {
    icon = <Skull className="w-5 h-5 text-red-500 animate-pulse" />;
    title = 'Wave 100: Titan Harbinger Boss!';
    message = 'The ultimate boss has arrived! 120,000 HP with dual energy shields. Trigger all Tier 6 Apex Masteries and active abilities!';
    borderColor = 'border-red-600';
    bgColor = 'bg-red-950/95';
  } else {
    return null;
  }

  return (
    <div className={`fixed top-16 left-1/2 -translate-x-1/2 z-40 max-w-lg w-[90%] ${bgColor} ${borderColor} border-2 rounded-2xl shadow-2xl p-3.5 text-stone-100 flex items-start gap-3 backdrop-blur-md animate-in slide-in-from-top-4 duration-200 select-none`}>
      <div className="shrink-0 mt-0.5">{icon}</div>
      <div className="flex-1">
        <h4 className="text-xs font-black uppercase tracking-wider text-amber-300">{title}</h4>
        <p className="text-[11px] text-stone-300 leading-snug mt-0.5">{message}</p>
      </div>
      <button
        onClick={onDismiss}
        className="p-1 rounded-lg hover:bg-white/10 text-stone-400 hover:text-white transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
