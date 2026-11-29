import React, { useState } from 'react';
import { COSMETICS_DATA } from '../data/cosmetics';
import { CosmeticItem, PlayerProfile } from '../types/game';
import { savePlayerProfile } from '../services/storage';
import { sound } from '../services/audio';
import {
  X,
  Award,
  Shield,
  Skull,
  Crosshair,
  Crown,
  Atom,
  Check,
  Palette,
  Sparkles,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ReactNode> = {
  Shield: <Shield className="w-5 h-5" />,
  Skull: <Skull className="w-5 h-5" />,
  Crosshair: <Crosshair className="w-5 h-5" />,
  Crown: <Crown className="w-5 h-5" />,
  Atom: <Atom className="w-5 h-5" />,
};

interface CosmeticsModalProps {
  profile: PlayerProfile;
  onUpdateProfile: (updated: PlayerProfile) => void;
  onClose: () => void;
}

export const CosmeticsModal: React.FC<CosmeticsModalProps> = ({
  profile,
  onUpdateProfile,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'avatar' | 'frame' | 'skin'>('avatar');

  const filteredItems = COSMETICS_DATA.filter((item) => item.type === activeTab);

  const handleBuyOrEquip = (item: CosmeticItem) => {
    const isUnlocked = profile.unlockedCosmetics.includes(item.id);

    if (isUnlocked) {
      // Equip item
      let updated: PlayerProfile = { ...profile };
      if (item.type === 'avatar') {
        updated.avatarIcon = item.icon;
      } else if (item.type === 'frame') {
        updated.avatarFrame = item.id;
      }
      onUpdateProfile(updated);
      savePlayerProfile(updated);
      sound.playClick();
      return;
    }

    // Purchase item with C$
    if (profile.commanderCash < item.costCommanderCash) return;

    const updated: PlayerProfile = {
      ...profile,
      commanderCash: profile.commanderCash - item.costCommanderCash,
      unlockedCosmetics: [...profile.unlockedCosmetics, item.id],
      avatarIcon: item.type === 'avatar' ? item.icon : profile.avatarIcon,
      avatarFrame: item.type === 'frame' ? item.id : profile.avatarFrame,
    };

    onUpdateProfile(updated);
    savePlayerProfile(updated);
    sound.playVictory();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-3xl max-h-[88vh] overflow-y-auto p-6 shadow-2xl text-white flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight flex items-center gap-2">
              <Palette className="w-6 h-6 text-cyan-400" /> Commander Armory & Cosmetics
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-stone-400">Your Treasury:</span>
              <span className="font-mono font-black text-sm text-cyan-300 flex items-center gap-1 bg-cyan-950/60 border border-cyan-800/80 px-2.5 py-0.5 rounded-full">
                <Award className="w-3.5 h-3.5" />
                C${profile.commanderCash.toLocaleString()}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Filters */}
        <div className="flex gap-2 mt-4 border-b border-stone-800 pb-2">
          {(['avatar', 'frame', 'skin'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                sound.playClick();
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all ${
                activeTab === tab
                  ? 'bg-stone-800 text-cyan-400 border border-cyan-500/40 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              {tab === 'avatar' ? 'Insignia Avatars' : tab === 'frame' ? 'Player Frames' : 'Tower Camo Skins'}
            </button>
          ))}
        </div>

        {/* Cosmetics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 mt-4 overflow-y-auto">
          {filteredItems.map((item) => {
            const isUnlocked = profile.unlockedCosmetics.includes(item.id);
            const isEquipped =
              (item.type === 'avatar' && profile.avatarIcon === item.icon) ||
              (item.type === 'frame' && profile.avatarFrame === item.id);
            const canAfford = profile.commanderCash >= item.costCommanderCash;

            return (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between transition-all ${
                  isEquipped
                    ? 'bg-cyan-950/30 border-cyan-400 shadow-md ring-1 ring-cyan-400/50'
                    : isUnlocked
                    ? 'bg-stone-950/70 border-stone-800 hover:border-stone-700'
                    : 'bg-stone-950/50 border-stone-850'
                }`}
              >
                <div>
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center mb-3 shadow-md border"
                    style={{
                      backgroundColor: `${item.previewColor || '#3b82f6'}20`,
                      borderColor: `${item.previewColor || '#3b82f6'}60`,
                      color: item.previewColor || '#3b82f6',
                    }}
                  >
                    {ICON_MAP[item.icon] || <Sparkles className="w-6 h-6" />}
                  </div>

                  <h3 className="font-extrabold text-sm text-stone-100">{item.name}</h3>
                  <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-stone-800/80 flex items-center justify-between">
                  <div className="font-mono text-xs font-bold text-cyan-300">
                    {isUnlocked ? 'OWNED' : `C$ ${item.costCommanderCash}`}
                  </div>

                  <button
                    disabled={!isUnlocked && !canAfford}
                    onClick={() => handleBuyOrEquip(item)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all active:scale-95 flex items-center gap-1 ${
                      isEquipped
                        ? 'bg-emerald-950 border border-emerald-500 text-emerald-300 cursor-default'
                        : isUnlocked
                        ? 'bg-stone-800 hover:bg-stone-750 text-white border border-stone-700'
                        : canAfford
                        ? 'bg-cyan-600 hover:bg-cyan-500 text-stone-950 font-black'
                        : 'bg-stone-800/60 text-stone-600 border border-stone-800 cursor-not-allowed'
                    }`}
                  >
                    {isEquipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>EQUIPPED</span>
                      </>
                    ) : isUnlocked ? (
                      <span>EQUIP</span>
                    ) : (
                      <span>BUY (C$)</span>
                    )}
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
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
