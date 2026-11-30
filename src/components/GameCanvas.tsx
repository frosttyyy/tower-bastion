import React, { useEffect, useRef } from "react";
import { isValidTowerPlacement, getTowerFootprint, FIELD_WIDTH, FIELD_HEIGHT } from "../game/geometry";
import { screenToWorld } from "../game/rendering/coordinates";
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
  drawBuildGrid,
  drawMapCore,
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
  onCanvasMouseLeave?: () => void;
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
      drawBuildGrid(ctx, current.map);
      drawMapTracks(ctx, current.map);
      drawSpawnIndicators(ctx, current.map, timestamp);
      drawMapObstacles(ctx, current.map);
      drawMapCore(ctx, current.map, timestamp);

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
        const valid = isValidTowerPlacement(current.map, current.towers, current.dragPos.x, current.dragPos.y, current.draggingTower.size);
        drawRangeIndicator(ctx, current.dragPos.x, current.dragPos.y, current.draggingTower.range, valid);
        drawDragPreview(ctx, current.dragPos.x, current.dragPos.y, current.draggingTower, valid);
      }

      if (current.draggingSpecialist && current.dragPos) {
        const valid = isValidTowerPlacement(current.map, current.towers, current.dragPos.x, current.dragPos.y, 26);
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

  // object-fit: contain may letterbox the canvas bitmap inside its CSS element.
  // Exclude the CSS border, invert the renderer's aspect-preserving transform, and reject letterbox clicks.
  const toFieldPoint = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return screenToWorld(
      { x: event.clientX, y: event.clientY },
      {
        left: rect.left + canvas.clientLeft,
        top: rect.top + canvas.clientTop,
        width: canvas.clientWidth,
        height: canvas.clientHeight,
      },
      FIELD_WIDTH,
      FIELD_HEIGHT,
    );
  };

  const handleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const current = propsRef.current;
    const point = toFieldPoint(event);
    if (!point) return;
    if (current.draggingTower) {
      current.onPlaceTower(point.x, point.y);
      return;
    }
    if (current.draggingSpecialist) {
      current.onPlaceSpecialist(point.x, point.y);
      return;
    }

    const clickedTower = [...current.towers].reverse().find((tower) => Math.hypot(tower.x - point.x, tower.y - point.y) <= getTowerFootprint(tower.towerDefId) + 8);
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
    if (!point) return;
    const clickedTower = [...current.towers].reverse().find((tower) => Math.hypot(tower.x - point.x, tower.y - point.y) <= getTowerFootprint(tower.towerDefId) + 8);
    if (clickedTower) current.onDoubleClickTower(clickedTower);
  };

  const handleMouseMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const current = propsRef.current;
    if (!current.draggingTower && !current.draggingSpecialist) return;
    const point = toFieldPoint(event);
    if (point) current.onCanvasMouseMove?.(point.x, point.y);
    else current.onCanvasMouseLeave?.();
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
        onMouseLeave={() => propsRef.current.onCanvasMouseLeave?.()}
        className="w-full h-full max-w-[1000px] max-h-[650px] aspect-[1000/650] shadow-2xl rounded-xl border border-stone-800 cursor-crosshair object-contain"
        aria-label="Tower Bastion battlefield"
      />
    </div>
  );
};
