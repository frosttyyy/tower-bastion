import type { MapDefinition } from "../types/game.ts";
import { TOWERS_DATA } from "../data/towers.ts";

export const FIELD_WIDTH = 1000;
export const FIELD_HEIGHT = 650;
export const CORE_EXCLUSION_RADIUS = 56;

export type TowerPosition = { towerDefId: string; x: number; y: number };

export function getTowerFootprint(towerDefId: string): number {
  return TOWERS_DATA.find((tower) => tower.id === towerDefId)?.size ?? 24;
}

export function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** One placement rule shared by simulation authority, previews, and build-grid rendering. */
export function isValidTowerPlacement(map: MapDefinition, towers: readonly TowerPosition[], x: number, y: number, footprint: number): boolean {
  if (![x, y, footprint].every(Number.isFinite) || footprint <= 0) return false;
  if (x < footprint + 10 || x > FIELD_WIDTH - footprint - 10
    || y < footprint + 10 || y > FIELD_HEIGHT - footprint - 10) return false;
  if (Math.hypot(x - map.core.x, y - map.core.y) < footprint + CORE_EXCLUSION_RADIUS) return false;
  for (const lane of map.lanes) {
    for (let i = 0; i < lane.waypoints.length - 1; i += 1) {
      const a = lane.waypoints[i], b = lane.waypoints[i + 1];
      if (distanceToSegment(x, y, a.x, a.y, b.x, b.y) < footprint + 22) return false;
    }
  }
  for (const obstacle of map.obstacles) {
    const clearance = footprint + 5;
    if (obstacle.radius !== undefined) {
      if (Math.hypot(x - obstacle.x, y - obstacle.y) < obstacle.radius + clearance) return false;
    } else if (obstacle.width !== undefined && obstacle.height !== undefined) {
      const rx = obstacle.width / 2 + clearance;
      const ry = obstacle.height / 2 + clearance;
      const dx = (x - obstacle.x) / rx;
      const dy = (y - obstacle.y) / ry;
      if (dx * dx + dy * dy < 1) return false;
    } else {
      const radius = Math.max(obstacle.width ?? 40, obstacle.height ?? 40) / 2;
      if (Math.hypot(x - obstacle.x, y - obstacle.y) < radius + clearance) return false;
    }
  }
  for (const tower of towers) {
    if (Math.hypot(x - tower.x, y - tower.y) < footprint + getTowerFootprint(tower.towerDefId) + 6) return false;
  }
  return true;
}
