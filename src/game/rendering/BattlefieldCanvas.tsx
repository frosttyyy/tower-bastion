import { useEffect, useRef, useState } from "react";
import { getViewportTransform, screenToWorld, type Point } from "./coordinates";

const WORLD_WIDTH = 1280;
const WORLD_HEIGHT = 760;

export type BattlefieldPlacement = {
  id: string;
  towerId: string;
  x: number;
  y: number;
};

type Props = {
  placements: BattlefieldPlacement[];
  draggingTowerId: string | null;
  selectedPlacementId: string | null;
  onPlaceTower: (towerId: string, x: number, y: number) => void;
  onSelectPlacement: (id: string | null) => void;
};

const ROUTE: Point[] = [
  { x: -20, y: 150 }, { x: 190, y: 150 }, { x: 300, y: 245 },
  { x: 490, y: 245 }, { x: 610, y: 390 }, { x: 810, y: 390 },
  { x: 930, y: 285 }, { x: 1120, y: 285 }, { x: 1300, y: 500 },
];

function distanceToRoute(point: Point): number {
  let minimum = Number.POSITIVE_INFINITY;
  for (let index = 0; index < ROUTE.length - 1; index += 1) {
    const start = ROUTE[index];
    const end = ROUTE[index + 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    const projection = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));
    const nearestX = start.x + projection * dx;
    const nearestY = start.y + projection * dy;
    minimum = Math.min(minimum, Math.hypot(point.x - nearestX, point.y - nearestY));
  }
  return minimum;
}

function validPlacement(point: Point): boolean {
  return point.x >= 44 && point.x <= WORLD_WIDTH - 44
    && point.y >= 44 && point.y <= WORLD_HEIGHT - 44
    && distanceToRoute(point) >= 76;
}

function drawBattlefield(
  canvas: HTMLCanvasElement,
  placements: BattlefieldPlacement[],
  selectedPlacementId: string | null,
  draggingTowerId: string | null,
  pointer: Point | null,
) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pixelWidth = Math.max(1, Math.round(rect.width * dpr));
  const pixelHeight = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, rect.width, rect.height);
  context.fillStyle = "#0a1119";
  context.fillRect(0, 0, rect.width, rect.height);

  const viewport = getViewportTransform(rect.width, rect.height, WORLD_WIDTH, WORLD_HEIGHT);
  context.translate(viewport.offsetX, viewport.offsetY);
  context.scale(viewport.scale, viewport.scale);

  context.fillStyle = "#0d1721";
  context.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  context.strokeStyle = "rgba(105, 151, 173, 0.075)";
  context.lineWidth = 1;
  for (let x = 0; x <= WORLD_WIDTH; x += 40) {
    context.beginPath(); context.moveTo(x, 0); context.lineTo(x, WORLD_HEIGHT); context.stroke();
  }
  for (let y = 0; y <= WORLD_HEIGHT; y += 40) {
    context.beginPath(); context.moveTo(0, y); context.lineTo(WORLD_WIDTH, y); context.stroke();
  }

  context.strokeStyle = "rgba(69, 116, 139, 0.13)";
  context.lineWidth = 1;
  for (let x = 0; x <= WORLD_WIDTH; x += 200) {
    context.beginPath(); context.moveTo(x, 0); context.lineTo(x, WORLD_HEIGHT); context.stroke();
  }
  for (let y = 0; y <= WORLD_HEIGHT; y += 200) {
    context.beginPath(); context.moveTo(0, y); context.lineTo(WORLD_WIDTH, y); context.stroke();
  }

  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "#142b38";
  context.lineWidth = 54;
  context.beginPath();
  ROUTE.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
  context.stroke();
  context.strokeStyle = "#315466";
  context.lineWidth = 2;
  context.setLineDash([7, 11]);
  context.beginPath();
  ROUTE.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
  context.stroke();
  context.setLineDash([]);
  context.restore();

  context.fillStyle = "rgba(73, 211, 226, 0.10)";
  context.strokeStyle = "rgba(73, 211, 226, 0.3)";
  context.lineWidth = 1;
  context.beginPath(); context.arc(1190, 500, 62, 0, Math.PI * 2); context.fill(); context.stroke();
  context.fillStyle = "#66d8df";
  context.font = "600 12px ui-monospace, monospace";
  context.fillText("CORE", 1172, 504);

  for (const placement of placements) {
    const selected = placement.id === selectedPlacementId;
    context.save();
    context.strokeStyle = selected ? "rgba(105, 228, 239, 0.55)" : "rgba(105, 228, 239, 0.22)";
    context.lineWidth = 1;
    context.beginPath(); context.arc(placement.x, placement.y, 52, 0, Math.PI * 2); context.stroke();
    context.fillStyle = "#152e3a";
    context.strokeStyle = "#66d8df";
    context.lineWidth = 2;
    context.beginPath(); context.arc(placement.x, placement.y, 18, 0, Math.PI * 2); context.fill(); context.stroke();
    context.fillStyle = "#9af3f1";
    context.beginPath(); context.arc(placement.x, placement.y, 5, 0, Math.PI * 2); context.fill();
    context.restore();
  }

  if (draggingTowerId && pointer) {
    const point = screenToWorld(pointer, rect, WORLD_WIDTH, WORLD_HEIGHT);
    if (point) {
      const valid = validPlacement(point);
      context.save();
      context.strokeStyle = valid ? "rgba(97, 230, 211, 0.7)" : "rgba(255, 111, 120, 0.85)";
      context.fillStyle = valid ? "rgba(97, 230, 211, 0.09)" : "rgba(255, 111, 120, 0.09)";
      context.lineWidth = 1.5;
      context.setLineDash([6, 5]);
      context.beginPath(); context.arc(point.x, point.y, 52, 0, Math.PI * 2); context.fill(); context.stroke();
      context.setLineDash([]);
      context.beginPath(); context.arc(point.x, point.y, 18, 0, Math.PI * 2); context.stroke();
      context.restore();
    }
  }

  context.fillStyle = "rgba(133, 177, 194, 0.5)";
  context.font = "11px ui-monospace, monospace";
  context.fillText("N", 28, 34);
  context.strokeStyle = "rgba(133, 177, 194, 0.5)";
  context.beginPath(); context.moveTo(32, 42); context.lineTo(32, 62); context.stroke();
}

export default function BattlefieldCanvas({ placements, draggingTowerId, selectedPlacementId, onPlaceTower, onSelectPlacement }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pointer, setPointer] = useState<Point | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const render = () => drawBattlefield(canvas, placements, selectedPlacementId, draggingTowerId, pointer);
    render();
    const observer = new ResizeObserver(render);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [placements, selectedPlacementId, draggingTowerId, pointer]);

  const handleDragOver = (event: React.DragEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setPointer({ x: event.clientX, y: event.clientY });
  };

  const handleDrop = (event: React.DragEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const canvas = canvasRef.current;
    const towerId = event.dataTransfer.getData("text/tower-id") || draggingTowerId;
    if (!canvas || !towerId) return;
    const point = screenToWorld({ x: event.clientX, y: event.clientY }, canvas.getBoundingClientRect(), WORLD_WIDTH, WORLD_HEIGHT);
    if (point && validPlacement(point)) onPlaceTower(towerId, point.x, point.y);
    setPointer(null);
  };

  const handleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const point = screenToWorld({ x: event.clientX, y: event.clientY }, rect, WORLD_WIDTH, WORLD_HEIGHT);
    if (!point) return;
    const hit = [...placements].reverse().find((placement) => Math.hypot(point.x - placement.x, point.y - placement.y) <= 22);
    onSelectPlacement(hit?.id ?? null);
  };

  return (
    <canvas
      ref={canvasRef}
      className="battlefield-canvas"
      width={WORLD_WIDTH}
      height={WORLD_HEIGHT}
      aria-label="Tactical battlefield. Drag a tower from the arsenal to a valid deployment area."
      onDragOver={handleDragOver}
      onDragLeave={() => setPointer(null)}
      onDrop={handleDrop}
      onClick={handleClick}
    />
  );
}
