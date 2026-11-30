export type Point = { x: number; y: number };

export type ViewportTransform = {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
};

export function getViewportTransform(
  viewportWidth: number,
  viewportHeight: number,
  worldWidth: number,
  worldHeight: number,
): ViewportTransform {
  if (![viewportWidth, viewportHeight, worldWidth, worldHeight].every(Number.isFinite)
    || viewportWidth <= 0 || viewportHeight <= 0 || worldWidth <= 0 || worldHeight <= 0) {
    return { scale: 0, offsetX: 0, offsetY: 0, width: 0, height: 0 };
  }
  const scale = Math.min(viewportWidth / worldWidth, viewportHeight / worldHeight);
  const width = worldWidth * scale;
  const height = worldHeight * scale;
  return {
    scale,
    offsetX: (viewportWidth - width) / 2,
    offsetY: (viewportHeight - height) / 2,
    width,
    height,
  };
}

export function screenToWorld(
  screen: Point,
  rect: Pick<DOMRect, "left" | "top" | "width" | "height">,
  worldWidth: number,
  worldHeight: number,
): Point | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const localX = screen.x - rect.left;
  const localY = screen.y - rect.top;
  const viewport = getViewportTransform(rect.width, rect.height, worldWidth, worldHeight);
  if (viewport.scale <= 0
    || localX < viewport.offsetX || localX > viewport.offsetX + viewport.width
    || localY < viewport.offsetY || localY > viewport.offsetY + viewport.height) return null;
  return {
    x: (localX - viewport.offsetX) / viewport.scale,
    y: (localY - viewport.offsetY) / viewport.scale,
  };
}
