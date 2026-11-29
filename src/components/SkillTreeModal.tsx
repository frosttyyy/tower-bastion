import React, { useState } from 'react';
import { PlayerProfile } from '../types/game';
import { SKILL_NODES, SkillNode, getAvailableSkillPoints, getSpentPointsCount } from '../data/skills';
import {
  X,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  Lock,
  Zap,
  Target,
  Wind,
  Shield,
  Coins,
  Eye,
  EyeOff,
  Flame,
  Radio,
  Sprout,
  Landmark,
  Power,
} from 'lucide-react';
import { sound } from '../services/audio';

interface SkillTreeModalProps {
  profile: PlayerProfile;
  onUpdateProfile: (updated: PlayerProfile) => void;
  onClose: () => void;
}

const CATEGORIES: { id: 'primary' | 'military' | 'magic' | 'support'; label: string; color: string; icon: string }[] = [
  { id: 'primary', label: 'PRIMARY KNOWLEDGE', color: '#3b82f6', icon: 'Target' },
  { id: 'military', label: 'MILITARY KNOWLEDGE', color: '#10b981', icon: 'Crosshair' },
  { id: 'magic', label: 'MAGIC KNOWLEDGE', color: '#a855f7', icon: 'Sparkle' },
  { id: 'support', label: 'SUPPORT KNOWLEDGE', color: '#f59e0b', icon: 'Sprout' },
];

export const SkillTreeModal: React.FC<SkillTreeModalProps> = ({
  profile,
  onUpdateProfile,
  onClose,
}) => {
  const [activeCategoryIdx, setActiveCategoryIdx] = useState(0);
  const [selectedNode, setSelectedNode] = useState<SkillNode | null>(null);

  const activeCategory = CATEGORIES[activeCategoryIdx];
  const spentSkills = profile.spentSkills || {};
  const skillsEnabled = profile.skillsEnabled !== false;

  const availablePoints = getAvailableSkillPoints(profile.level, spentSkills);
  const spentInCurrentBranch = getSpentPointsCount(spentSkills, activeCategory.id);
  const currentNodes = SKILL_NODES[activeCategory.id] || [];

  const handleToggleNode = (node: SkillNode) => {
    const isUnlocked = !!spentSkills[node.id];
    if (isUnlocked) return; // Points are locked in until Reset Tree is clicked

    // Check prerequisites
    if (availablePoints < 1) return;
    if (spentInCurrentBranch < node.pointsRequiredInBranch) return;

    const newSpent = { ...spentSkills, [node.id]: true };
    const updated: PlayerProfile = {
      ...profile,
      spentSkills: newSpent,
    };
    onUpdateProfile(updated);
    sound.playUpgrade();
  };

  const handleResetCurrentTree = () => {
    const categoryNodeIds = new Set(currentNodes.map((n) => n.id));
    const newSpent = { ...spentSkills };
    for (const id of Object.keys(newSpent)) {
      if (categoryNodeIds.has(id)) {
        delete newSpent[id];
      }
    }
    const updated: PlayerProfile = {
      ...profile,
      spentSkills: newSpent,
    };
    onUpdateProfile(updated);
    sound.playClick();
  };

  const handleToggleMasterKnowledge = () => {
    const updated: PlayerProfile = {
      ...profile,
      skillsEnabled: !skillsEnabled,
    };
    onUpdateProfile(updated);
    sound.playClick();
  };

  const renderIcon = (name: string, className: string = 'w-5 h-5') => {
    switch (name) {
      case 'Target':
        return <Target className={className} />;
      case 'Zap':
        return <Zap className={className} />;
      case 'Wind':
        return <Wind className={className} />;
      case 'Shield':
      case 'ShieldAlert':
        return <Shield className={className} />;
      case 'Coins':
      case 'DollarSign':
        return <Coins className={className} />;
      case 'Eye':
        return <Eye className={className} />;
      case 'EyeOff':
        return <EyeOff className={className} />;
      case 'Flame':
        return <Flame className={className} />;
      case 'Radio':
        return <Radio className={className} />;
      case 'Sprout':
        return <Sprout className={className} />;
      case 'Landmark':
        return <Landmark className={className} />;
      default:
        return <Sparkles className={className} />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 select-none animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl h-[92vh] bg-gradient-to-b from-stone-900 via-stone-950 to-stone-900 border-2 border-stone-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-stone-100">
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-800/80 bg-stone-950/70">
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors text-xs font-bold"
          >
            <X className="w-4 h-4" /> Exit
          </button>

          {/* Centered Category Carousel */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setActiveCategoryIdx((prev) => (prev > 0 ? prev - 1 : CATEGORIES.length - 1));
                setSelectedNode(null);
                sound.playClick();
              }}
              className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-400 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2
              className="text-base sm:text-xl font-black uppercase tracking-wider drop-shadow-md text-center min-w-[200px]"
              style={{ color: activeCategory.color }}
            >
              {activeCategory.label}
            </h2>
            <button
              onClick={() => {
                setActiveCategoryIdx((prev) => (prev < CATEGORIES.length - 1 ? prev + 1 : 0));
                setSelectedNode(null);
                sound.playClick();
              }}
              className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-400 transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Points & Toggle status */}
          <div className="flex items-center gap-3">
            <div className="bg-amber-950/40 border border-amber-600/50 px-3.5 py-1.5 rounded-xl flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <div className="text-right">
                <span className="text-[10px] text-amber-300 font-bold uppercase block leading-none">
                  Available Points
                </span>
                <span className="font-mono text-base font-black text-amber-300">
                  {availablePoints}
                </span>
              </div>
            </div>

            <button
              onClick={handleToggleMasterKnowledge}
              title="Toggle all Knowledge bonuses ON or OFF"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase transition-all border ${
                skillsEnabled
                  ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 hover:bg-emerald-900/60'
                  : 'bg-red-950/60 border-red-500 text-red-300 hover:bg-red-900/60'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              {skillsEnabled ? 'Active' : 'Disabled'}
            </button>
          </div>
        </div>

        {/* Tree Content Area */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col md:flex-row gap-6">
          {/* Main Node Graph */}
          <div className="flex-1 bg-stone-950/60 border border-stone-800/80 rounded-2xl p-6 relative flex flex-col justify-between">
            {/* Tier Rows */}
            {[1, 2, 3, 4].map((tierNum) => {
              const tierNodes = currentNodes.filter((n) => n.tier === tierNum);
              const minPoints = tierNum === 1 ? 0 : tierNum === 2 ? 2 : tierNum === 3 ? 4 : 6;
              const isTierUnlocked = spentInCurrentBranch >= minPoints;

              return (
                <div key={tierNum} className="relative py-4">
                  {/* Tier Label Line */}
                  <div className="flex items-center gap-3 mb-3 text-stone-500 text-[11px] font-bold">
                    <span className="shrink-0 uppercase tracking-wider">
                      Tier {tierNum} {minPoints > 0 && `(Requires ${minPoints} pts in branch)`}
                    </span>
                    <div className="flex-1 border-b border-dashed border-stone-800" />
                    {isTierUnlocked ? (
                      <span className="text-emerald-400 text-[10px]">UNLOCKED</span>
                    ) : (
                      <span className="text-stone-600 text-[10px]">
                        {minPoints - spentInCurrentBranch} more needed
                      </span>
                    )}
                  </div>

                  {/* Nodes in this tier */}
                  <div className="flex items-center justify-around gap-4">
                    {tierNodes.map((node) => {
                      const isAcquired = !!spentSkills[node.id];
                      const canAcquire = !isAcquired && availablePoints > 0 && isTierUnlocked;
                      const isSelected = selectedNode?.id === node.id;

                      return (
                        <button
                          key={node.id}
                          onClick={() => {
                            setSelectedNode(node);
                            sound.playClick();
                          }}
                          className={`group relative flex flex-col items-center transition-all ${
                            isSelected ? 'scale-110' : 'hover:scale-105'
                          }`}
                        >
                          <div
                            className={`w-14 h-14 rounded-2xl flex items-center justify-center border-2 transition-all shadow-lg ${
                              isAcquired
                                ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-amber-500/20'
                                : canAcquire
                                ? 'bg-stone-900 border-cyan-400 text-cyan-300 animate-pulse shadow-cyan-500/20'
                                : 'bg-stone-900/60 border-stone-800 text-stone-600'
                            } ${isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-stone-950' : ''}`}
                          >
                            {renderIcon(node.icon, 'w-6 h-6')}
                          </div>

                          <span className="text-[11px] font-bold mt-1.5 text-stone-300 max-w-[110px] text-center truncate">
                            {node.name}
                          </span>

                          {/* Acquired checkmark badge */}
                          {isAcquired && (
                            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center shadow">
                              <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />
                            </span>
                          )}
                          {!isAcquired && !canAcquire && (
                            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-stone-800 text-stone-500 flex items-center justify-center border border-stone-700">
                              <Lock className="w-3 h-3" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Inspector & Node Details */}
          <div className="w-full md:w-80 bg-stone-950/90 border border-stone-800 rounded-2xl p-5 flex flex-col justify-between">
            {selectedNode ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center shadow-lg border"
                    style={{
                      backgroundColor: `${activeCategory.color}20`,
                      borderColor: activeCategory.color,
                      color: activeCategory.color,
                    }}
                  >
                    {renderIcon(selectedNode.icon, 'w-6 h-6')}
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-500 block">
                      Tier {selectedNode.tier} Perk
                    </span>
                    <h3 className="text-base font-black text-stone-100">{selectedNode.name}</h3>
                  </div>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed bg-stone-900/80 p-3.5 rounded-xl border border-stone-800">
                  {selectedNode.description}
                </p>

                <div className="space-y-1.5 text-[11px] font-mono text-stone-400">
                  <div className="flex justify-between border-b border-stone-800/80 pb-1">
                    <span>Target Group:</span>
                    <strong className="text-stone-200 uppercase">{selectedNode.effect.target}</strong>
                  </div>
                  <div className="flex justify-between border-b border-stone-800/80 pb-1">
                    <span>Effect Type:</span>
                    <strong className="text-cyan-400">{selectedNode.effect.type}</strong>
                  </div>
                  <div className="flex justify-between border-b border-stone-800/80 pb-1">
                    <span>Required in Branch:</span>
                    <strong className="text-stone-200">
                      {selectedNode.pointsRequiredInBranch} points
                    </strong>
                  </div>
                </div>

                {/* Purchase / Status Action */}
                {spentSkills[selectedNode.id] ? (
                  <div className="w-full py-2.5 rounded-xl bg-amber-950/50 border border-amber-500 text-amber-300 font-bold text-xs text-center flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-amber-400" /> Active Knowledge Perk
                  </div>
                ) : (
                  <button
                    disabled={
                      availablePoints < 1 || spentInCurrentBranch < selectedNode.pointsRequiredInBranch
                    }
                    onClick={() => handleToggleNode(selectedNode)}
                    className="w-full py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white shadow-lg disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {availablePoints < 1
                      ? 'No Skill Points Available'
                      : spentInCurrentBranch < selectedNode.pointsRequiredInBranch
                      ? `Requires ${selectedNode.pointsRequiredInBranch} Pts in Branch`
                      : 'Unlock for 1 Skill Point'}
                  </button>
                )}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-stone-500">
                <Sparkles className="w-10 h-10 text-stone-700 mb-2" />
                <h4 className="text-sm font-bold text-stone-300">Select a Knowledge Node</h4>
                <p className="text-xs text-stone-500 mt-1 max-w-[200px]">
                  Click any perk icon in the branch to inspect its tactical bonuses and spend skill points.
                </p>
              </div>
            )}

            {/* Bottom Reset Button */}
            <div className="pt-4 border-t border-stone-800 mt-4">
              <button
                onClick={handleResetCurrentTree}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-stone-200 text-xs font-bold transition-colors border border-stone-800"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset {activeCategory.label}
              </button>
              <p className="text-[10px] text-stone-600 text-center mt-2">
                Knowledge can be freely reset or toggled off at any time.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
