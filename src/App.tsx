import { useCallback, useEffect, useMemo, useState } from "react";
import BattlefieldCanvas, { type BattlefieldPlacement } from "./game/rendering/BattlefieldCanvas";
import { TOWERS_DATA } from "./data/towers";

const TOWER_OPTIONS = [
  { id: "archer", hotkey: "1", accent: "cyan", role: "PRECISION", summary: "Fast single-target fire" },
  { id: "cannon", hotkey: "2", accent: "amber", role: "SIEGE", summary: "Explosive area damage" },
] as const;

type TowerId = typeof TOWER_OPTIONS[number]["id"];

export default function App() {
  const [credits] = useState(650);
  const [activeTowerId, setActiveTowerId] = useState<TowerId | null>(null);
  const [placements, setPlacements] = useState<BattlefieldPlacement[]>([]);
  const [selectedPlacement, setSelectedPlacement] = useState<string | null>(null);

  const definitions = useMemo(() => new Map(TOWERS_DATA.map((tower) => [tower.id, tower])), []);
  const selected = placements.find((placement) => placement.id === selectedPlacement);
  const selectedDefinition = selected ? definitions.get(selected.towerId) : undefined;

  const placeTower = useCallback((towerId: string, x: number, y: number) => {
    const definition = definitions.get(towerId);
    if (!definition || credits < definition.cost) return;
    const id = `placed-${Date.now()}-${Math.round(x)}-${Math.round(y)}`;
    setPlacements((current) => [...current, { id, towerId, x, y }]);
    setSelectedPlacement(id);
    setActiveTowerId(null);
  }, [credits, definitions]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "Escape") {
        setActiveTowerId(null);
        setSelectedPlacement(null);
      } else if (event.key === "1" || event.key === "2") {
        const option = TOWER_OPTIONS[Number(event.key) - 1];
        setActiveTowerId(option.id);
        setSelectedPlacement(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <main className="game-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Tower Bastion">
          <span className="brand-mark"><i /></span>
          <strong>TOWER BASTION</strong>
        </a>
        <div className="resource-strip" aria-label="Current resources">
          <div className="resource"><span className="resource-symbol health">+</span><span className="resource-label">CORE</span><strong>100</strong></div>
          <div className="resource"><span className="resource-symbol cash">◈</span><span className="resource-label">CREDITS</span><strong>{credits.toLocaleString("en-US")}</strong></div>
          <div className="resource wave"><span className="resource-label">WAVE</span><strong>01</strong><span className="wave-total">/ 100</span></div>
        </div>
        <div className="topbar-right"><span className="ready-dot" /> DEPLOYMENT</div>
      </header>

      <section className="game-layout">
        <aside className="arsenal">
          <div className="section-title"><h2>DEFENSE</h2><span>BUILD</span></div>
          <div className="tower-options">
            {TOWER_OPTIONS.map((option) => {
              const definition = definitions.get(option.id)!;
              const active = activeTowerId === option.id;
              return (
                <button
                  key={option.id}
                  className={`tower-option ${option.accent} ${active ? "active" : ""}`}
                  aria-pressed={active}
                  onClick={() => {
                    setActiveTowerId(active ? null : option.id);
                    setSelectedPlacement(null);
                  }}
                >
                  <span className="option-top"><kbd>{option.hotkey}</kbd><span className="option-cost">{definition.cost} <small>CR</small></span></span>
                  <span className={`tower-emblem ${option.id}`} aria-hidden="true"><i /><b /></span>
                  <span className="option-name">{definition.name}</span>
                  <span className="option-role">{option.role}</span>
                  <span className="option-stats"><span><b>{definition.damage}</b> DMG</span><span><b>{definition.range}</b> RNG</span><span><b>{definition.attackSpeed.toFixed(1)}</b> APS</span></span>
                </button>
              );
            })}
          </div>
          <div className="arsenal-hint">{activeTowerId ? <><b>PLACEMENT MODE</b><span>Click a clear tile to deploy. Esc to cancel.</span></> : <>Select a unit, then click the battlefield.</>}</div>
        </aside>

        <section className="battlefield">
          <div className="battlefield-topline">
            <div className="map-name"><span className="map-status" /> OUTER RING <span>/</span> FRONTLINE</div>
            <div className="map-grid-label">25 × 15 GRID</div>
          </div>
          <div className="battlefield-frame">
            <BattlefieldCanvas
              placements={placements}
              activeTowerId={activeTowerId}
              selectedPlacementId={selectedPlacement}
              onPlaceTower={placeTower}
              onSelectPlacement={(id) => {
                setSelectedPlacement(id);
                if (id) setActiveTowerId(null);
              }}
            />
          </div>
          <div className="battlefield-foot">
            <span><i className="key-route" /> ENEMY ROUTE</span>
            <span><i className="key-build" /> BUILDABLE</span>
            <span><i className="key-tower" /> DEFENSE</span>
            <span className="foot-hint">{activeTowerId ? "CLICK TO PLACE · ESC TO CANCEL" : "SELECT A TOWER TO DEPLOY"}</span>
          </div>
        </section>

        <aside className="inspector">
          {selected && selectedDefinition ? (
            <>
              <div className="section-title"><h2>UNIT</h2><span>SELECTED</span></div>
              <div className={`inspector-emblem ${selected.towerId}`}><i /><b /></div>
              <h3>{selectedDefinition.name}</h3>
              <p className="unit-description">{selectedDefinition.description}</p>
              <div className="stat-grid">
                <div><span>DAMAGE</span><strong>{selectedDefinition.damage}</strong></div>
                <div><span>RANGE</span><strong>{selectedDefinition.range}</strong></div>
                <div><span>ATTACK RATE</span><strong>{selectedDefinition.attackSpeed.toFixed(2)}<small>/s</small></strong></div>
                <div><span>PIERCE</span><strong>{selectedDefinition.pierce}</strong></div>
              </div>
              <div className="unit-position"><span>GRID POSITION</span><strong>{Math.floor(selected.x / 50) + 1}, {Math.floor(selected.y / 50) + 1}</strong></div>
              <button className="clear-selection" onClick={() => setSelectedPlacement(null)}>DESELECT</button>
            </>
          ) : (
            <div className="inspector-empty">
              <div className="empty-mark"><span /></div>
              <h2>FIELD STATUS</h2>
              <p>{activeTowerId ? "Choose an open tile outside the enemy route." : "Select a deployed defense to view its specifications."}</p>
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}
