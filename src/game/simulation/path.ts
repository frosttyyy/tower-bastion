import type { Waypoint } from "../../types/game.ts";

export interface CompiledPathSegment {
  readonly start: Waypoint;
  readonly end: Waypoint;
  readonly length: number;
  readonly startDistance: number;
}

export interface CompiledPath {
  readonly segments: readonly CompiledPathSegment[];
  readonly totalLength: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export function compilePath(waypoints: readonly Waypoint[]): CompiledPath {
  if (waypoints.length < 2) {
    throw new Error("A route needs at least two waypoints");
  }

  const segments: CompiledPathSegment[] = [];
  let totalLength = 0;

  for (let index = 0; index < waypoints.length - 1; index += 1) {
    const start = waypoints[index];
    const end = waypoints[index + 1];
    const length = Math.hypot(end.x - start.x, end.y - start.y);

    if (length === 0) continue;

    segments.push({ start, end, length, startDistance: totalLength });
    totalLength += length;
  }

  if (segments.length === 0 || totalLength === 0) {
    throw new Error("A route must have non-zero length");
  }

  return { segments, totalLength };
}

export function pointAtDistance(path: CompiledPath, distance: number): Point {
  const clamped = Math.max(0, Math.min(path.totalLength, distance));

  for (const segment of path.segments) {
    const segmentEnd = segment.startDistance + segment.length;
    if (clamped <= segmentEnd) {
      const localDistance = clamped - segment.startDistance;
      const ratio = localDistance / segment.length;
      return {
        x: segment.start.x + (segment.end.x - segment.start.x) * ratio,
        y: segment.start.y + (segment.end.y - segment.start.y) * ratio,
      };
    }
  }

  const last = path.segments[path.segments.length - 1].end;
  return { x: last.x, y: last.y };
}
