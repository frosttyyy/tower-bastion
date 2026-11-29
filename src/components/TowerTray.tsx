import React, { useState } from 'react';
import { PlacedSpecialist, PlacedTower, SpecialistDefinition, TowerDefinition } from '../types/game';
import { TOWERS_DATA } from '../data/towers';
import {
  Target,
  Bomb,
  Snowflake,
  Flame,
  Crosshair,
  Sparkles,
  RotateCcw,
  Eye,
  Sun,
  Radio,
  Zap,
  Trees,
  FlaskConical,
  TriangleAlert,
  Coins,
  ChevronLeft,
  ChevronRight,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import { sound } from '../services/audio';

const ICON_MAP: Record<string, React.ReactNode> = {
  Target: <Target className="w-5 h-5" />,
  Bomb: <Bomb className="w-5 h-5" />,
  Snowflake: <Snowflake className="w-5 h-5" />,
  Flame: <Flame className="w-5 h-5" />,
  Crosshair: <Crosshair className="w-5 h-5" />,
  Sparkle: <Sparkles className="w-5 h-5" />,
  Sparkles: <Sparkles className="w-5 h-5" />,
  RotateCcw: <RotateCcw className="w-5 h-5" />,
  Eye: <Eye className="w-5 h-5" />,
  Sun: <Sun className="w-5 h-5" />,
  Radio: <Radio className="w-5 h-5" />,
  Zap: <Zap className="w-5 h-5" />,
  Trees: <Trees className="w-5 h-5" />,
  FlaskConical: <FlaskConical className="w-5 h-5" />,
  TriangleAlert: <TriangleAlert className="w-5 h-5" />,
  Coins: <Coins className="w-5 h-5" />,
};

interface TowerTrayProps {
  currentCash: number;
  costMultiplier: number;
  selectedTowerDef: TowerDefinition | null;
  selectedTower: PlacedTower | null;
  placedTowers: PlacedTower[];
  specialistDef: SpecialistDefinition | null;
  placedSpecialist: PlacedSpecialist | null;
  onSelectTowerToPlace: (tower: TowerDefinition | null) => void;
  onSelectSpecialistToPlace: () => void;
  onOpenUpgradeMenu: () => void;
  onNavigateTower: (direction: 'prev' | 'next') => void;
  onOpenResearchTree: () => void;
  onStartDrag?: (e: React.MouseEvent) => void;
}

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'primary', label: 'Primary' },
  { id: 'military', label: 'Military' },
  { id: 'magic', label: 'Magic' },
  { id: 'support', label: 'Support' },
];

export const TowerTray: React.FC<TowerTrayProps> = ({
  currentCash,
  costMultiplier,
  selectedTowerDef,
  selectedTower,
  placedTowers,
  specialistDef,
  placedSpecialist,
  onSelectTowerToPlace,
  onStartDrag,
  onSelectSpecialistToPlace,
  onOpenUpgradeMenu,
  onNavigateTower,
  onOpenResearchTree,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [hoveredTower, setHoveredTower] = useState<TowerDefinition | null>(null);

  const filteredTowers = TOWERS_DATA.filter((tower) => {
    if (activeCategory === 'all') return true;
    return tower.category === activeCategory;
  });

  const selectedIndex = selectedTower
    ? placedTowers.findIndex((t) => t.id === selectedTower.id)
    : -1;

  return (
    <aside className="w-full md:w-80 bg-stone-900 border-l border-stone-800 flex flex-col h-full select-none z-10">
      {/* Top Header: UPGRADE Button & Tower Navigator Controls */}
      <div className="p-2.5 bg-stone-950 border-b border-stone-800 space-y-2">
        {/* Upgrade / Inspect button & navigation arrows */}
        <div className="flex items-center gap-1.5">
          {/* Previous Tower Arrow */}
          <button
            disabled={placedTowers.length === 0}
            onClick={() => {
              onNavigateTower('prev');
              sound.playClick();
            }}
            title="Navigate to Previous Tower (<)"
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 disabled:opacity-40 disabled:hover:bg-stone-800 border border-stone-700 text-stone-300 transition-colors active:scale-95"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Primary UPGRADE / INSPECT Button */}
          <button
            disabled={!selectedTower}
            onClick={() => {
              if (selectedTower) {
                onOpenUpgradeMenu();
                sound.playClick();
              }
            }}
            className={`flex-1 py-2 px-3 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 border transition-all active:scale-98 shadow-sm ${
              selectedTower
                ? 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white border-cyan-400 shadow-cyan-950/50'
                : 'bg-stone-800/60 border-stone-800 text-stone-500 cursor-not-allowed'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              {selectedTower ? 'OPEN UPGRADES' : 'SELECT TOWER'}
            </span>
            {selectedTower && selectedIndex >= 0 && (
              <span className="font-mono text-[10px] bg-black/30 px-1.5 py-0.5 rounded text-cyan-200">
                {selectedIndex + 1}/{placedTowers.length}
              </span>
            )}
          </button>

          {/* Next Tower Arrow */}
          <button
            disabled={placedTowers.length === 0}
            onClick={() => {
              onNavigateTower('next');
              sound.playClick();
            }}
            title="Navigate to Next Tower (>)"
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 disabled:opacity-40 disabled:hover:bg-stone-800 border border-stone-700 text-stone-300 transition-colors active:scale-95"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Global Tower XP Research Screen Link */}
        <button
          onClick={onOpenResearchTree}
          className="w-full py-1.5 px-3 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 hover:text-cyan-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>TOWER XP & RESEARCH LAB</span>
        </button>
      </div>

      {/* Specialist Hero Deployment Slot */}
      {specialistDef && (
        <div className="p-2.5 bg-stone-950/60 border-b border-stone-800">
          <div
            onClick={() => {
              if (!placedSpecialist && currentCash >= specialistDef.baseCost) {
                onSelectSpecialistToPlace();
                sound.playClick();
              }
            }}
            className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
              placedSpecialist
                ? 'bg-amber-950/30 border-amber-600/50 opacity-90'
                : currentCash >= specialistDef.baseCost
                ? 'bg-gradient-to-r from-amber-950/40 to-stone-900 border-amber-500 hover:border-amber-400 shadow-md'
                : 'bg-stone-900/60 border-stone-800 opacity-60 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500 flex items-center justify-center text-amber-400">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-stone-100 flex items-center gap-1.5">
                  <span>{specialistDef.name}</span>
                  <span className="text-[9px] font-mono text-amber-400 uppercase bg-amber-950/80 px-1 py-0.2 rounded">
                    HERO
                  </span>
                </div>
                <div className="text-[10px] text-stone-400">
                  {placedSpecialist ? `Active on Field (LV ${placedSpecialist.level})` : 'Specialist Hero Unit'}
                </div>
              </div>
            </div>

            <div className="font-mono font-black text-xs text-amber-400">
              {placedSpecialist ? 'DEPLOYED' : `$${specialistDef.baseCost}`}
            </div>
          </div>
        </div>
      )}

      {/* Category Tabs */}
      <div className="flex border-b border-stone-800 p-1.5 gap-1 overflow-x-auto bg-stone-950/40 scrollbar-none">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase transition-all whitespace-nowrap ${
              activeCategory === cat.id
                ? 'bg-stone-800 text-cyan-400 border border-cyan-500/30 shadow-sm'
                : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/40'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Towers Grid */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2 scrollbar-thin scrollbar-thumb-stone-700">
        <div className="grid grid-cols-2 gap-2">
          {filteredTowers.map((tower, idx) => {
            // Sensical rounded price
            const scaledCost = Math.round((tower.cost * costMultiplier) / 5) * 5;
            const canAfford = currentCash >= scaledCost;
            const isSelected = selectedTowerDef?.id === tower.id;

            return (
              <div
                key={tower.id}
                onPointerDown={(e) => {
                  e.preventDefault(); // No browser drag ghost ever
                  if (!canAfford) return;
                  if (isSelected) {
                    onSelectTowerToPlace(null);
                  } else {
                    onSelectTowerToPlace(tower);
                  }
                }}
                onClick={() => {
                  if (isSelected) {
                    onSelectTowerToPlace(null);
                  } else if (canAfford) {
                    onSelectTowerToPlace(tower);
                  }
                }}
                onMouseEnter={() => setHoveredTower(tower)}
                onMouseLeave={() => setHoveredTower(null)}
                className={`relative group rounded-xl p-2.5 border transition-all cursor-pointer flex flex-col items-center justify-between text-center ${
                  isSelected
                    ? 'bg-cyan-950/50 border-cyan-400 shadow-lg shadow-cyan-950/50 scale-[1.02]'
                    : canAfford
                    ? 'bg-stone-800/80 hover:bg-stone-800 border-stone-700/80 hover:border-stone-500'
                    : 'bg-stone-900/60 border-stone-800/60 opacity-60 cursor-not-allowed'
                }`}
              >
                <span className="absolute top-1 left-1.5 text-[9px] font-mono text-stone-500 font-bold">
                  {idx + 1}
                </span>

                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center my-1 shadow-md transition-transform group-hover:scale-110"
                  style={{
                    backgroundColor: `${tower.color}25`,
                    color: tower.color,
                    border: `1.5px solid ${tower.color}60`,
                  }}
                >
                  {ICON_MAP[tower.icon] || <Target className="w-5 h-5" />}
                </div>

                <span className="text-xs font-bold text-stone-200 truncate w-full mt-1">
                  {tower.name}
                </span>

                <div className="flex items-center gap-1 mt-1 font-mono font-black text-xs">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  <span className={canAfford ? 'text-amber-300' : 'text-stone-500'}>
                    ${scaledCost}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hovered Tower Specs Footer */}
      {hoveredTower && (
        <div className="p-3 bg-stone-950 border-t border-stone-800 text-xs text-stone-300">
          <div className="flex items-center justify-between font-bold text-stone-100 mb-1">
            <span>{hoveredTower.name}</span>
            <span
              className="text-[10px] uppercase px-1.5 py-0.5 rounded"
              style={{ backgroundColor: `${hoveredTower.color}25`, color: hoveredTower.color }}
            >
              {hoveredTower.category}
            </span>
          </div>
          <p className="text-[11px] text-stone-400 line-clamp-2 mb-2 leading-relaxed">
            {hoveredTower.description}
          </p>
          <div className="grid grid-cols-3 gap-1 text-[10px] font-mono text-stone-400 bg-stone-900 p-1.5 rounded-lg border border-stone-800">
            <div>
              <span className="text-stone-500">Dmg:</span> {hoveredTower.damage}
            </div>
            <div>
              <span className="text-stone-500">Rng:</span> {hoveredTower.range}
            </div>
            <div>
              <span className="text-stone-500">Spd:</span> {hoveredTower.attackSpeed}/s
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
