import {
  ActiveEnemy,
  MapDefinition,
  Particle,
  PlacedSpecialist,
  PlacedTower,
  Projectile,
  TowerDefinition,
} from '../types/game';
import { TOWERS_DATA } from '../data/towers';
import { SPECIALISTS_DATA } from '../data/specialists';
import { FIELD_WIDTH, FIELD_HEIGHT, isValidTowerPlacement } from '../game/geometry';

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  targetRadius: number;
  life: number;
  maxLife: number;
}

export interface LaserBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  life: number;
  maxLife: number;
}

export interface TrackSpikePile {
  id: string;
  x: number;
  y: number;
  laneIndex: number;
  progress: number;
  pierce: number;
  damage: number;
  color: string;
  type: 'spike' | 'mine';
  sourceTowerId: string;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  vy: number;
}

export const SPECIALIST_AURA_RADIUS = 130;

// Lightweight sprite image cache helper with PNG fallbacks
const spriteImageCache = new Map<string, HTMLImageElement>();

function getSpriteImage(path: string): HTMLImageElement | null {
  // Return cached image if available
  if (spriteImageCache.has(path)) {
    return spriteImageCache.get(path) || null;
  }

  // Create new image and preload
  const img = new Image();
  img.src = path;
  spriteImageCache.set(path, img);
  return img;
}

export function drawMapTerrain(ctx: CanvasRenderingContext2D, map: MapDefinition) {
  ctx.fillStyle = map.bgColor;
  ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  const gridSize = 40;
  for (let x = 0; x < FIELD_WIDTH; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FIELD_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y < FIELD_HEIGHT; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(FIELD_WIDTH, y);
    ctx.stroke();
  }

  // A framed perimeter gives the map a consistent spatial boundary.
  ctx.strokeStyle = 'rgba(160, 205, 198, 0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, FIELD_WIDTH - 16, FIELD_HEIGHT - 16);
  ctx.strokeStyle = 'rgba(160, 205, 198, 0.18)';
  ctx.lineWidth = 1;
  for (let x = 40; x < FIELD_WIDTH; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x, 16); ctx.moveTo(x, FIELD_HEIGHT - 8); ctx.lineTo(x, FIELD_HEIGHT - 16); ctx.stroke();
  }
  for (let y = 40; y < FIELD_HEIGHT; y += 80) {
    ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(16, y); ctx.moveTo(FIELD_WIDTH - 8, y); ctx.lineTo(FIELD_WIDTH - 16, y); ctx.stroke();
  }

  if (map.theme === 'plains') {
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(200, 220, 120, 0, Math.PI * 2);
    ctx.arc(800, 480, 140, 0, Math.PI * 2);
    ctx.fill();
  } else if (map.theme === 'desert') {
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.ellipse(300, 150, 140, 60, 0.3, 0, Math.PI * 2);
    ctx.ellipse(750, 520, 160, 70, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (map.theme === 'citadel') {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(150, 100);
    ctx.lineTo(240, 260);
    ctx.lineTo(380, 300);
    ctx.stroke();
  }
}

export function drawBuildGrid(ctx: CanvasRenderingContext2D, map: MapDefinition) {
  for (let y = 20; y < FIELD_HEIGHT; y += 40) {
    for (let x = 20; x < FIELD_WIDTH; x += 40) {
      if (!isValidTowerPlacement(map, [], x, y, 18)) continue;
      ctx.fillStyle = 'rgba(101, 217, 212, 0.045)';
      ctx.fillRect(x - 14, y - 14, 28, 28);
      ctx.strokeStyle = 'rgba(132, 211, 202, 0.10)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 14, y - 14, 28, 28);
      ctx.fillStyle = 'rgba(160, 226, 216, 0.22)';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
}

export function drawMapTracks(ctx: CanvasRenderingContext2D, map: MapDefinition) {
  for (const lane of map.lanes) {
    if (lane.waypoints.length < 2) continue;

    ctx.strokeStyle = map.pathBorderColor;
    ctx.lineWidth = 44;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lane.waypoints[0].x, lane.waypoints[0].y);
    for (let i = 1; i < lane.waypoints.length; i++) {
      ctx.lineTo(lane.waypoints[i].x, lane.waypoints[i].y);
    }
    ctx.stroke();

    ctx.strokeStyle = map.pathColor;
    ctx.lineWidth = 36;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 12]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Direction chevrons follow each segment in enemy path order.
    ctx.strokeStyle = 'rgba(255, 239, 194, 0.62)';
    ctx.lineWidth = 2;
    for (let i = 0; i < lane.waypoints.length - 1; i += 1) {
      const a = lane.waypoints[i], b = lane.waypoints[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
      if (length < 90) continue;
      const angle = Math.atan2(dy, dx);
      for (let distance = 62; distance < length - 24; distance += 105) {
        ctx.save();
        ctx.translate(a.x + (dx / length) * distance, a.y + (dy / length) * distance);
        ctx.rotate(angle);
        ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(2, 0); ctx.lineTo(-6, 6); ctx.stroke();
        ctx.restore();
      }
    }
  }
}

export function drawMapCore(ctx: CanvasRenderingContext2D, map: MapDefinition, timestamp: number) {
  const { x, y } = map.core;
  const pulse = 0.5 + (Math.sin(timestamp * 0.003) + 1) * 0.12;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(3, 9, 14, 0.72)';
  ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(228, 184, 101, 0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 49, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowColor = '#e7b65f';
  ctx.shadowBlur = 16 + pulse * 18;
  ctx.fillStyle = '#17232b';
  ctx.strokeStyle = '#e7b65f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = Math.PI / 8 + i * Math.PI / 4;
    const px = Math.cos(angle) * 37, py = Math.sin(angle) * 37;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 224, 165, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#9b682f';
  ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f3c66e';
  ctx.beginPath(); ctx.arc(0, 0, 11 + pulse * 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff2c9';
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(231, 182, 95, 0.9)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i += 1) {
    ctx.save(); ctx.rotate(i * Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, -49); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#f4d18a';
  ctx.font = '700 12px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CORE', 0, 68);
  ctx.restore();
}

export function drawSpawnIndicators(ctx: CanvasRenderingContext2D, map: MapDefinition, timestamp: number) {
  for (let lIdx = 0; lIdx < map.lanes.length; lIdx++) {
    const lane = map.lanes[lIdx];
    if (lane.waypoints.length < 2) continue;
    const start = lane.waypoints[0];
    const next = lane.waypoints[1];
    const angle = Math.atan2(next.y - start.y, next.x - start.x);

    ctx.save();
    ctx.translate(start.x, start.y);

    // Pulsing entry beacon ring
    const pulse = Math.sin(timestamp * 0.006) * 4;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
    ctx.beginPath();
    ctx.arc(0, 0, 22 + pulse, 0, Math.PI * 2);
    ctx.fill();

    // Directional chevron indicator pointing into the path
    ctx.rotate(angle);

    const travelOffset = ((timestamp * 0.05) % 18) - 9;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6 + travelOffset, -8);
    ctx.lineTo(4 + travelOffset, 0);
    ctx.lineTo(-6 + travelOffset, 8);
    ctx.stroke();

    // Small spawn badge
    ctx.rotate(-angle);
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.roundRect(-22, -26, 44, 13, 3);
    ctx.fill();
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ENTRY ➔', 0, -17);

    ctx.restore();
  }
}

export function drawLaserBeams(ctx: CanvasRenderingContext2D, beams: LaserBeam[]) {
  for (const b of beams) {
    const alpha = Math.max(0, b.life / b.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    // Outer glow
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.width * 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();

    // Bright core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, b.width * 0.7);
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawShockwaveRings(ctx: CanvasRenderingContext2D, rings: ShockwaveRing[]) {
  for (const ring of rings) {
    const alpha = Math.max(0, ring.life / ring.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawTrackSpikes(ctx: CanvasRenderingContext2D, spikes: TrackSpikePile[]) {
  for (const s of spikes) {
    ctx.save();
    ctx.translate(s.x, s.y);
    if (s.type === 'mine') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = s.color;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - 0.4) * 6, Math.sin(a - 0.4) * 6);
        ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
        ctx.lineTo(Math.cos(a + 0.4) * 6, Math.sin(a + 0.4) * 6);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

export function drawMapObstacles(ctx: CanvasRenderingContext2D, map: MapDefinition) {
  for (const obs of map.obstacles) {
    ctx.save();
    ctx.translate(obs.x, obs.y);

    if (obs.type === 'tree') {
      const r = obs.radius || 35;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(4, 6, r, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(-8, -8, r * 0.55, 0, Math.PI * 2);
      ctx.arc(8, -8, r * 0.55, 0, Math.PI * 2);
      ctx.arc(0, 8, r * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(0, -4, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.type === 'rock') {
      const r = obs.radius || 40;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(3, 5, r, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.25, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.type === 'water') {
      const rx = obs.radius ?? (obs.width ?? 100) / 2;
      const ry = obs.radius ?? (obs.height ?? 100) / 2;
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.6, ry * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (obs.type === 'volcano') {
      const r = obs.radius || 45;
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const r = obs.radius || 40;
      ctx.fillStyle = '#334155';
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.strokeStyle = '#64748b';
      ctx.strokeRect(-r, -r, r * 2, r * 2);
    }

    ctx.restore();
  }
}

export function drawTower(
  ctx: CanvasRenderingContext2D,
  tower: PlacedTower,
  isSelected: boolean,
  isBuffed: boolean = false,
  timestamp: number = 0
) {
  const def = TOWERS_DATA.find((t) => t.id === tower.towerDefId);
  if (!def) return;

  const maxTier = Math.max(tower.tierPath1, tower.tierPath2, tower.tierPath3);
  const size = def.size;

  // Try to load PNG sprite, fall back to geometric shapes
  const spritePath = `/assets/sprites/towers/${tower.towerDefId}_t${maxTier}.png`;
  const spriteImg = getSpriteImage(spritePath);

  ctx.save();
  ctx.translate(tower.x, tower.y);

  // Render PNG sprite if loaded, otherwise use geometric shapes
  if (spriteImg && spriteImg.complete && spriteImg.naturalWidth > 0) {
    // Scale sprite to match tower footprint size
    const scale = size / spriteImg.naturalWidth;
    ctx.drawImage(spriteImg, -size / 2, -size / 2, size, size * (spriteImg.naturalHeight / spriteImg.naturalWidth));
  } else {
    // Fallback to geometric shapes
    // Tower drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(3, 4, size * 1.15, size * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // Support Aura Golden Spinning Halo if buffed by Alchemist / Druid / Specialist
  if (isBuffed) {
    ctx.save();
    ctx.rotate(timestamp * 0.002);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, size + 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(-timestamp * 0.002);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('+', size + 5, -size - 2);
    ctx.restore();
  }

  // Tier 6 Celestial Glowing Aura
  if (tower.hasTier6) {
    ctx.save();
    const pulse = 1 + Math.sin(Date.now() * 0.005) * 0.15;
    ctx.fillStyle = 'rgba(168, 85, 247, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.8 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e9d5ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Base Pedestal (changes color/material with Tier upgrades!)
  let pedestalColor = '#1e293b';
  let rimColor = '#475569';

  if (tower.hasTier6) {
    pedestalColor = '#581c87';
    rimColor = '#c084fc';
  } else if (maxTier === 5) {
    pedestalColor = '#78350f'; // Gold / Master
    rimColor = '#f59e0b';
  } else if (maxTier >= 3) {
    pedestalColor = '#334155'; // Hardened Steel
    rimColor = '#94a3b8';
  }

  ctx.fillStyle = pedestalColor;
  ctx.beginPath();
  ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.fill();

  // Pedestal rim highlight
  ctx.strokeStyle = isSelected ? '#38bdf8' : rimColor;
  ctx.lineWidth = isSelected ? 3.5 : maxTier >= 4 ? 3 : 2;
  ctx.stroke();

  // Draw Tier Pips
  drawTierPips(ctx, tower.tierPath1, tower.tierPath2, tower.tierPath3, size);

  // Rotating Turret Mount & Barrel / Head
  ctx.save();
  ctx.rotate(tower.rotation);

  const recoil = tower.recoilOffset || 0;
  const barrelLengthMult = maxTier >= 4 ? 1.4 : maxTier >= 2 ? 1.2 : 1.0;

  // Custom visual rendering based on tower type & upgrades
  if (def.id === 'cannon') {
    // Heavy cannon barrel with recoil
    ctx.fillStyle = maxTier >= 4 ? '#09090b' : '#0f172a';
    ctx.fillRect(size * 0.2 - recoil, -size * 0.35, size * 1.1 * barrelLengthMult, size * 0.7);
    ctx.fillStyle = maxTier >= 4 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(size * (1.1 * barrelLengthMult) - recoil, -size * 0.4, size * 0.25, size * 0.8);

    if (maxTier >= 3) {
      // Secondary side rockets
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, -size * 0.7, size * 0.7, size * 0.25);
      ctx.fillRect(0, size * 0.45, size * 0.7, size * 0.25);
    }

    ctx.fillStyle = maxTier >= 5 ? '#f59e0b' : '#b91c1c';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.65, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'laser_turret') {
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(size * 0.3, -size * 0.2, size * 0.9 * barrelLengthMult, size * 0.4);
    ctx.fillStyle = maxTier >= 4 ? '#a855f7' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(size * (1.1 * barrelLengthMult), 0, maxTier >= 4 ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'frost_sorcerer') {
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cffafe';
    ctx.lineWidth = maxTier >= 3 ? 3 : 2;
    for (let a = 0; a < (maxTier >= 4 ? 6 : 4); a++) {
      const ang = (a / (maxTier >= 4 ? 6 : 4)) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(-size * 0.8 * Math.cos(ang), -size * 0.8 * Math.sin(ang));
      ctx.lineTo(size * 0.8 * Math.cos(ang), size * 0.8 * Math.sin(ang));
      ctx.stroke();
    }
  } else if (def.id === 'flamethrower') {
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(size * 0.2, -size * 0.4, size * 0.9 * barrelLengthMult, size * 0.25);
    ctx.fillRect(size * 0.2, size * 0.15, size * 0.9 * barrelLengthMult, size * 0.25);
    ctx.fillStyle = maxTier >= 4 ? '#2563eb' : '#ea580c';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'tesla_coil') {
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = maxTier >= 3 ? 4 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else if (def.id === 'gold_mine') {
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(-size * 0.5, -size * 0.5, size, size);
    ctx.fillStyle = maxTier >= 4 ? '#38bdf8' : '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Default barrel (Archer, Sniper, Ninja, etc.)
    ctx.fillStyle = def.secondaryColor || '#334155';
    ctx.fillRect(size * 0.2 - recoil, -size * 0.2, size * 0.9 * barrelLengthMult, size * 0.4);

    if (maxTier >= 4) {
      // Scope or heavy receiver for high tiers
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(size * 0.3, -size * 0.35, size * 0.4, size * 0.15);
    }

    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  if (isSelected) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, size + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
} // End fallback to geometric shapes

  ctx.restore();
}

export function drawSpecialist(ctx: CanvasRenderingContext2D, spec: PlacedSpecialist) {
  const def = SPECIALISTS_DATA.find((s) => s.id === spec.specialistId);
  const color = def ? def.color : '#3b82f6';

  // Try to load PNG sprite, fall back to geometric shapes
  const spritePath = `/assets/sprites/specialists/${spec.specialistId}.png`;
  const spriteImg = getSpriteImage(spritePath);

  ctx.save();
  ctx.translate(spec.x, spec.y);

  // Command Aura Ring
  ctx.strokeStyle = `${color}40`;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, SPECIALIST_AURA_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Base Pedestal
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Render PNG sprite if loaded, otherwise use geometric shapes
  if (spriteImg && spriteImg.complete && spriteImg.naturalWidth > 0) {
    const scale = 26 / spriteImg.naturalWidth;
    ctx.drawImage(spriteImg, -13, -13, 26, 26 * (spriteImg.naturalHeight / spriteImg.naturalWidth));
  } else {
    // Hero Body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

  // Weapon Direction
  ctx.save();
  ctx.rotate(spec.rotation);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(10, -3.5, 20, 7);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(26, -4.5, 6, 9);
  ctx.restore();

  // Hero Level Badge
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.roundRect(-16, -34, 32, 14, 4);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`LV ${spec.level}`, 0, -24);
} // End fallback to geometric shapes

ctx.restore();
}

export function drawTierPips(ctx: CanvasRenderingContext2D, p1: number, p2: number, p3: number, size: number) {
  const pipColors = ['#94a3b8', '#38bdf8', '#22c55e', '#eab308', '#f97316', '#a855f7'];
  const startX = -10;
  const y = size - 3;

  ctx.fillStyle = pipColors[p1] || '#94a3b8';
  ctx.beginPath();
  ctx.arc(startX, y, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pipColors[p2] || '#94a3b8';
  ctx.beginPath();
  ctx.arc(startX + 10, y, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pipColors[p3] || '#94a3b8';
  ctx.beginPath();
  ctx.arc(startX + 20, y, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

export function drawRangeIndicator(ctx: CanvasRenderingContext2D, x: number, y: number, range: number, valid: boolean) {
  ctx.save();
  ctx.fillStyle = valid ? 'rgba(56, 189, 248, 0.12)' : 'rgba(239, 68, 68, 0.2)';
  ctx.beginPath();
  ctx.arc(x, y, range, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = valid ? 'rgba(56, 189, 248, 0.6)' : 'rgba(239, 68, 68, 0.7)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(x, y, range, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawDragPreview(ctx: CanvasRenderingContext2D, x: number, y: number, def: TowerDefinition, valid: boolean) {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = valid ? 'rgba(34, 197, 94, 0.4)' : 'rgba(239, 68, 68, 0.5)';
  ctx.beginPath();
  ctx.arc(0, 0, def.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = valid ? '#22c55e' : '#ef4444';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.globalAlpha = 0.75;
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.arc(0, 0, def.size * 0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawSpecialistDragPreview(ctx: CanvasRenderingContext2D, x: number, y: number, valid: boolean) {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = valid ? 'rgba(245, 158, 11, 0.4)' : 'rgba(239, 68, 68, 0.5)';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = valid ? '#f59e0b' : '#ef4444';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.restore();
}

export function drawEnemy(ctx: CanvasRenderingContext2D, enemy: ActiveEnemy) {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);

  // Try to load PNG sprite, fall back to geometric shapes
  const spritePath = `/assets/sprites/enemies/${enemy.type}.png`;
  const spriteImg = getSpriteImage(spritePath);

  const isFlashing = enemy.hitFlashTimer > 0;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, enemy.radius * 1.1, enemy.radius * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();

  // Render PNG sprite if loaded, otherwise use geometric shapes
  if (spriteImg && spriteImg.complete && spriteImg.naturalWidth > 0) {
    const scale = enemy.radius / spriteImg.naturalWidth;
    ctx.drawImage(spriteImg, -enemy.radius / 2, -enemy.radius / 2, enemy.radius, enemy.radius * (spriteImg.naturalHeight / spriteImg.naturalWidth));
  } else {

  if (enemy.isElite) {
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = isFlashing ? '#ffffff' : enemy.color;

  if (enemy.isBossClass) {
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isFlashing ? '#ffffff' : enemy.secondaryColor || '#7f1d1d';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * enemy.radius * 0.9, Math.sin(a) * enemy.radius * 0.9, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (enemy.type === 'runner') {
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.type === 'armored') {
    const r = enemy.radius;
    ctx.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  if (enemy.shield > 0) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (enemy.isCamo) {
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const barWidth = Math.max(26, enemy.radius * 2);
  const barHeight = 4;
  const barY = -enemy.radius - 8;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(-barWidth / 2, barY, barWidth, barHeight);

  const hpRatio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
  ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.2 ? '#eab308' : '#ef4444';
  ctx.fillRect(-barWidth / 2, barY, barWidth * hpRatio, barHeight);

  if (enemy.maxShield > 0 && enemy.shield > 0) {
    const shieldRatio = enemy.shield / enemy.maxShield;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-barWidth / 2, barY - 3, barWidth * shieldRatio, 2.5);
  }

  if (enemy.isElite) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ELITE', 0, barY - 4);
  }
} // End fallback to geometric shapes

ctx.restore();
}

export function drawProjectile(ctx: CanvasRenderingContext2D, proj: Projectile) {
  ctx.save();
  ctx.fillStyle = proj.color;

  if (proj.damageType === 'magic') {
    ctx.shadowColor = proj.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.size, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.damageType === 'explosive') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.size * 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const angle = Math.atan2(proj.vy, proj.vx);
    ctx.translate(proj.x, proj.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.arc(0, 0, proj.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]) {
  ctx.save();
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (const t of texts) {
    ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
    ctx.fillStyle = t.color;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 4;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.restore();
}