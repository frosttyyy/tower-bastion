import React, { useEffect, useRef } from "react";
import { TOWERS_DATA } from "../data/towers";
import type {
  ActiveEnemy,
  MapDefinition,
  PlacedSpecialist,
  PlacedTower,
  Projectile,
  TowerDefinition,
} from "../types/game";
import {
  drawDragPreview,
  drawEnemy,
  drawMapObstacles,
  drawMapTerrain,
  drawMapTracks,
  drawProjectile,
  drawRangeIndicator,
  drawSpawnIndicators,
  drawSpecialist,
  drawSpecialistDragPreview,
  drawTower,
} from "../services/canvasRenderer";

interface GameCanvasProps {
  map: MapDefinition;
  towers: PlacedTower[];
  specialist: PlacedSpecialist | null;
  enemies: ActiveEnemy[];
  projectiles: Projectile[];
  selectedTowerId: string | null;
  draggingTower: TowerDefinition | null;
  draggingSpecialist: boolean;
  dragPos: { x: number; y: number } | null;
  onSelectTower: (tower: PlacedTower | null) => void;
  onDoubleClickTower: (tower: PlacedTower) => void;
  onSelectSpecialist: () => void;
  onPlaceTower: (x: number, y: number) => void;
  onPlaceSpecialist: (x: number, y: number) => void;
  onCanvasMouseMove?: (x: number, y: number) => void;
}

const FIELD_WIDTH = 1000;
const FIELD_HEIGHT = 650;

function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Preview only. The simulation repeats and owns the authoritative placement validation. */
function previewPlacementValid(
  map: MapDefinition,
  towers: PlacedTower[],
  x: number,
  y: number,
  footprint: number,
): boolean {
  if (x < footprint + 10 || x > FIELD_WIDTH - footprint - 10 || y < footprint + 10 || y > FIELD_HEIGHT - footprint - 10) return false;
  for (const lane of map.lanes) {
    for (let index = 0; index < lane.waypoints.length - 1; index += 1) {
      const a = lane.waypoints[index];
      const b = lane.waypoints[index + 1];
      if (distanceToSegment(x, y, a.x, a.y, b.x, b.y) < footprint + 22) return false;
    }
  }
  for (const obstacle of map.obstacles) {
    const radius = obstacle.radius ?? Math.max(obstacle.width ?? 40, obstacle.height ?? 40) / 2;
    if (Math.hypot(x - obstacle.x, y - obstacle.y) < footprint + radius + 5) return false;
  }
  for (const tower of towers) {
    const existingFootprint = TOWERS_DATA.find((definition) => definition.id === tower.towerDefId)?.size ?? 22;
    if (Math.hypot(x - tower.x, y - tower.y) < footprint + existingFootprint + 6) return false;
  }
  return true;
}

/**
 * Presentation-only battlefield. It never advances time, moves entities, resolves damage,
 * awards currency, or mutates simulation state.
 */
export const GameCanvas: React.FC<GameCanvasProps> = (props) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;

    let frameId = 0;
    let running = true;

    const render = (timestamp: number) => {
      if (!running) return;
      const current = propsRef.current;
      ctx.save();
      ctx.clearRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
      drawMapTerrain(ctx, current.map);
      drawMapTracks(ctx, current.map);
      drawSpawnIndicators(ctx, current.map, timestamp);
      drawMapObstacles(ctx, current.map);

      for (const tower of current.towers) {
        const buffed = current.towers.some((support) =>
          support.id !== tower.id &&
          support.towerDefId === "alchemist" &&
          Math.hypot(support.x - tower.x, support.y - tower.y) <= support.range
        );
        drawTower(ctx, tower, tower.id === current.selectedTowerId, buffed, timestamp);
      }

      if (current.specialist) drawSpecialist(ctx, current.specialist);

      if (current.selectedTowerId) {
        const selected = current.towers.find((tower) => tower.id === current.selectedTowerId);
        if (selected) drawRangeIndicator(ctx, selected.x, selected.y, selected.range, true);
      }

      if (current.draggingTower && current.dragPos) {
        const valid = previewPlacementValid(current.map, current.towers, current.dragPos.x, current.dragPos.y, current.draggingTower.size);
        drawRangeIndicator(ctx, current.dragPos.x, current.dragPos.y, current.draggingTower.range, valid);
        drawDragPreview(ctx, current.dragPos.x, current.dragPos.y, current.draggingTower, valid);
      }

      if (current.draggingSpecialist && current.dragPos) {
        const valid = previewPlacementValid(current.map, current.towers, current.dragPos.x, current.dragPos.y, 26);
        drawRangeIndicator(ctx, current.dragPos.x, current.dragPos.y, 130, valid);
        drawSpecialistDragPreview(ctx, current.dragPos.x, current.dragPos.y, valid);
      }

      for (const enemy of current.enemies) drawEnemy(ctx, enemy);
      for (const projectile of current.projectiles) drawProjectile(ctx, projectile);
      ctx.restore();

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => {
      running = false;
      cancelAnimationFrame(frameId);
    };
  }, []);

  const toFieldPoint = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(FIELD_WIDTH, (event.clientX - rect.left) * FIELD_WIDTH / rect.width)),
      y: Math.max(0, Math.min(FIELD_HEIGHT, (event.clientY - rect.top) * FIELD_HEIGHT / rect.height)),
    };
  };

  const handleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const current = propsRef.current;
    const point = toFieldPoint(event);
    if (current.draggingTower) {
      current.onPlaceTower(point.x, point.y);
      return;
    }
    if (current.draggingSpecialist) {
      current.onPlaceSpecialist(point.x, point.y);
      return;
    }

    const clickedTower = [...current.towers].reverse().find((tower) => Math.hypot(tower.x - point.x, tower.y - point.y) <= 28);
    if (clickedTower) {
      current.onSelectTower(clickedTower);
      return;
    }
    if (current.specialist && Math.hypot(current.specialist.x - point.x, current.specialist.y - point.y) <= 28) {
      current.onSelectSpecialist();
      return;
    }
    current.onSelectTower(null);
  };

  const handleDoubleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const current = propsRef.current;
    const point = toFieldPoint(event);
    const clickedTower = [...current.towers].reverse().find((tower) => Math.hypot(tower.x - point.x, tower.y - point.y) <= 28);
    if (clickedTower) current.onDoubleClickTower(clickedTower);
  };

  const handleMouseMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const current = propsRef.current;
    if (!current.draggingTower && !current.draggingSpecialist) return;
    const point = toFieldPoint(event);
    current.onCanvasMouseMove?.(point.x, point.y);
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-stone-950 overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        width={FIELD_WIDTH}
        height={FIELD_HEIGHT}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onMouseMove={handleMouseMove}
        className="w-full h-full max-w-[1000px] max-h-[650px] aspect-[1000/650] shadow-2xl rounded-xl border border-stone-800 cursor-crosshair object-contain"
        aria-label="Tower Bastion battlefield"
      />
    </div>
  );
};
