import { useCallback, useState } from "react";
import BattlefieldCanvas, { type BattlefieldPlacement } from "./game/rendering/BattlefieldCanvas";

type TowerOption = {
  id: string;
  name: string;
  role: string;
  cost: number;
  key: string;
  accent: "cyan" | "amber";
};

const TOWER_OPTIONS: TowerOption[] = [
  { id: "arc-lance", name: "Arc Lance", role: "Precision / single target", cost: 180, key: "01", accent: "cyan" },
  { id: "breach-mortar", name: "Breach Mortar", role: "Area damage / slow cadence", cost: 260, key: "02", accent: "amber" },
];

const INITIAL_CREDITS = 650;

function Icon({ name }: { name: "pause" | "play" | "settings" | "target" | "layers" | "crosshair" }) {
  const paths: Record<typeof name, React.ReactNode> = {
    pause: <><path d="M8 5v14M16 5v14" /></>,
    play: <path d="m8 5 12 7-12 7z" />,
    settings: <><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.7Z" /></>,
    target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3" /><path d="M12 1.5v4M22.5 12h-4M12 22.5v-4M1.5 12h4" /></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    crosshair: <><circle cx="12" cy="12" r="7.5" /><path d="M12 1v4M12 19v4M1 12h4M19 12h4" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function App() {
  const [credits] = useState(INITIAL_CREDITS);
  const [draggingTowerId, setDraggingTowerId] = useState<string | null>(null);
  const [placements, setPlacements] = useState<BattlefieldPlacement[]>([]);
  const [selectedPlacement, setSelectedPlacement] = useState<string | null>(null);

  const handlePlacement = useCallback((towerId: string, x: number, y: number) => {
    const id = `prototype-${Date.now()}-${placements.length}`;
    setPlacements((current) => [...current, { id, towerId, x, y }]);
    setSelectedPlacement(id);
    setDraggingTowerId(null);
  }, [placements.length]);

  const selected = placements.find((item) => item.id === selectedPlacement);
  const selectedDefinition = TOWER_OPTIONS.find((item) => item.id === selected?.towerId);

  return (
    <main className="game-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Tower Bastion home">
          <span className="brand-mark"><span /></span>
          <span className="brand-copy"><strong>TOWER BASTION</strong><small>DEFENSE NETWORK</small></span>
        </a>
        <div className="topbar-center">
          <span className="system-status"><i /> SYSTEM ONLINE</span>
          <span className="topbar-divider" />
          <span className="sector-label">SECTOR 07 <b>/</b> OUTER RING</span>
        </div>
        <div className="topbar-actions">
          <button className="icon-button" aria-label="Settings"><Icon name="settings" /></button>
          <span className="profile-chip"><span className="profile-dot">F</span><span>COMMAND</span></span>
        </div>
      </header>

      <section className="commandbar" aria-label="Run status">
        <div className="command-stat command-stat-wave"><span className="stat-label">WAVE</span><strong>01</strong><span className="stat-divider">/</span><span className="stat-muted">100</span></div>
        <div className="command-stat"><span className="stat-icon health-icon">+</span><span className="stat-label">CORE INTEGRITY</span><strong>100<span className="stat-unit">%</span></strong></div>
        <div className="command-stat"><span className="stat-icon credit-icon">◈</span><span className="stat-label">CREDITS</span><strong>{credits.toLocaleString("en-US")}</strong></div>
        <div className="command-spacer" />
        <div className="wave-state"><span className="wave-state-dot" /> DEPLOYMENT PHASE</div>
        <button className="launch-button" disabled><Icon name="play" /> LAUNCH WAVE</button>
      </section>

      <section className="battle-layout">
        <aside className="tower-dock">
          <div className="panel-heading"><span className="eyebrow">ARSENAL</span><span className="panel-index">02 UNITS</span></div>
          <div className="dock-intro">FIELD<br />CONSTRUCTS</div>
          <div className="tower-list">
            {TOWER_OPTIONS.map((tower) => (
              <button
                className={`tower-card ${tower.accent}`}
                key={tower.id}
                draggable
                onDragStart={(event) => {
                  setDraggingTowerId(tower.id);
                  event.dataTransfer.effectAllowed = "copy";
                  event.dataTransfer.setData("text/tower-id", tower.id);
                }}
                onDragEnd={() => setDraggingTowerId(null)}
                onClick={() => setDraggingTowerId(tower.id)}
              >
                <span className="tower-card-top"><span className="tower-number">{tower.key}</span><span className="tower-cost">{tower.cost} CR</span></span>
                <span className="tower-glyph"><span className="glyph-core" /><span className="glyph-ring" /></span>
                <strong>{tower.name}</strong>
                <small>{tower.role}</small>
                <span className="drag-hint">DRAG TO DEPLOY <span>↗</span></span>
              </button>
            ))}
          </div>
          <div className="dock-footer"><Icon name="layers" /><span>PLACEMENT PROTOTYPE</span></div>
        </aside>

        <section className="battlefield-column">
          <div className="battlefield-heading">
            <div><span className="eyebrow">TACTICAL OVERVIEW</span><h1>OUTER RING <span>·</span> FRONTLINE</h1></div>
            <div className="map-coordinates"><span>GRID</span> X: 00-24 <b>/</b> Y: 00-15</div>
          </div>
          <div className="battlefield-frame">
            <div className="frame-corner corner-tl" /><div className="frame-corner corner-tr" />
            <div className="frame-corner corner-bl" /><div className="frame-corner corner-br" />
            <BattlefieldCanvas
              placements={placements}
              draggingTowerId={draggingTowerId}
              selectedPlacementId={selectedPlacement}
              onPlaceTower={handlePlacement}
              onSelectPlacement={setSelectedPlacement}
            />
            <div className="canvas-overlay canvas-overlay-top"><span>LIVE FEED <i /></span><span>SIMULATION STANDBY</span></div>
            <div className="canvas-overlay canvas-overlay-bottom"><span>DEPLOYMENT ZONE <b>ACTIVE</b></span><span>DRAG UNIT TO POSITION</span></div>
          </div>
          <div className="battlefield-legend">
            <span><i className="legend-route" /> ENEMY ROUTE</span>
            <span><i className="legend-deploy" /> DEPLOYMENT AREA</span>
            <span><i className="legend-tower" /> FRIENDLY UNIT</span>
            <span className="legend-scale">FIELD SCALE <b>1:1 LOGICAL</b></span>
          </div>
        </section>

        <aside className="inspector">
          <div className="panel-heading"><span className="eyebrow">UNIT INSPECTOR</span><span className="panel-index">SYS. 03</span></div>
          {selected && selectedDefinition ? (
            <div className="inspector-content">
              <div className="inspector-visual"><span className="inspector-visual-core" /><span className="inspector-visual-ring" /></div>
              <span className="eyebrow">DEPLOYED CONSTRUCT</span>
              <h2>{selectedDefinition.name}</h2>
              <p>{selectedDefinition.role}</p>
              <div className="inspector-rule" />
              <div className="inspector-row"><span>GRID POSITION</span><strong>{Math.round(selected.x)} / {Math.round(selected.y)}</strong></div>
              <div className="inspector-row"><span>STATUS</span><strong className="status-ready">PLACED</strong></div>
              <div className="inspector-note">Combat systems are not connected in this shell milestone.</div>
            </div>
          ) : (
            <div className="inspector-empty">
              <div className="empty-reticle"><Icon name="crosshair" /></div>
              <strong>NO UNIT SELECTED</strong>
              <p>Select a deployed construct to inspect its field data.</p>
            </div>
          )}
          <div className="inspector-bottom"><span>COMMAND LINK</span><span><i /> STABLE</span></div>
        </aside>
      </section>

      <footer className="footerbar">
        <div><span className="footer-key">F1</span> FIELD MANUAL <span className="footer-sep" /> <span className="footer-key">ESC</span> CANCEL PLACEMENT</div>
        <div className="footer-build">TB / V0.1 FOUNDATION <span>BUILD 001</span></div>
      </footer>
    </main>
  );
}
