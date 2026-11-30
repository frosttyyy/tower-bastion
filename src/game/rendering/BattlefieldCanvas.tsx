import { useEffect, useRef, useState } from "react";
import { getViewportTransform, screenToWorld, type Point } from "./coordinates";
import { TOWERS_DATA } from "../../data/towers";

const WORLD_WIDTH = 1280;
const WORLD_HEIGHT = 760;
const TILE = 50;

export type BattlefieldPlacement = { id: string; towerId: string; x: number; y: number };
type Props = {
  placements: BattlefieldPlacement[];
  activeTowerId: string | null;
  selectedPlacementId: string | null;
  onPlaceTower: (towerId: string, x: number, y: number) => void;
  onSelectPlacement: (id: string | null) => void;
};

const ROUTE: Point[] = [
  { x: -30, y: 145 }, { x: 190, y: 145 }, { x: 310, y: 260 },
  { x: 500, y: 260 }, { x: 625, y: 410 }, { x: 835, y: 410 },
  { x: 960, y: 290 }, { x: 1130, y: 290 }, { x: 1310, y: 510 },
];

function distanceToRoute(point: Point): number {
  let min = Infinity;
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1], dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy)));
    min = Math.min(min, Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy)));
  }
  return min;
}
function validPlacement(point: Point) {
  return point.x >= 35 && point.x <= WORLD_WIDTH - 35 && point.y >= 35 && point.y <= WORLD_HEIGHT - 35 && distanceToRoute(point) >= 82;
}
function path(context: CanvasRenderingContext2D) {
  context.beginPath();
  ROUTE.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
}
function drawTower(context: CanvasRenderingContext2D, placement: BattlefieldPlacement, selected: boolean) {
  const definition = TOWERS_DATA.find((tower) => tower.id === placement.towerId);
  if (!definition) return;
  const x = placement.x, y = placement.y, isCannon = placement.towerId === "cannon";
  context.save();
  context.shadowColor = definition.color;
  context.shadowBlur = selected ? 22 : 10;
  context.fillStyle = "#101b25";
  context.strokeStyle = definition.color;
  context.lineWidth = selected ? 3 : 2;
  context.beginPath();
  if (isCannon) {
    context.moveTo(x, y - 25); context.lineTo(x + 23, y - 12); context.lineTo(x + 23, y + 12);
    context.lineTo(x, y + 25); context.lineTo(x - 23, y + 12); context.lineTo(x - 23, y - 12); context.closePath();
  } else {
    context.arc(x, y, 21, 0, Math.PI * 2);
  }
  context.fill(); context.stroke();
  context.shadowBlur = 0;
  context.translate(x, y);
  if (isCannon) {
    context.rotate(-Math.PI / 4);
    context.fillStyle = "#f4c47c";
    context.fillRect(-5, -19, 10, 27);
    context.fillStyle = "#283744";
    context.fillRect(-9, -23, 18, 9);
    context.strokeStyle = "#f4c47c";
    context.lineWidth = 2;
    context.strokeRect(-10, -24, 20, 11);
  } else {
    context.fillStyle = "#a8f4f4";
    context.beginPath(); context.moveTo(0, -15); context.lineTo(10, 8); context.lineTo(0, 14); context.lineTo(-10, 8); context.closePath(); context.fill();
    context.strokeStyle = "#5be1e4"; context.lineWidth = 2;
    context.beginPath(); context.moveTo(0, -18); context.lineTo(0, -27); context.stroke();
    context.beginPath(); context.arc(0, 0, 8, 0, Math.PI * 2); context.stroke();
  }
  context.restore();
}

function drawBattlefield(canvas: HTMLCanvasElement, placements: BattlefieldPlacement[], selectedId: string | null, activeId: string | null, pointer: Point | null, hoveredId: string | null) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(rect.width * dpr), height = Math.round(rect.height * dpr);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = "#0a121a"; ctx.fillRect(0, 0, rect.width, rect.height);
  const view = getViewportTransform(rect.width, rect.height, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.translate(view.offsetX, view.offsetY); ctx.scale(view.scale, view.scale);

  const bg = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  bg.addColorStop(0, "#17232b"); bg.addColorStop(.52, "#111d25"); bg.addColorStop(1, "#1a2529");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Large environmental plates create readable terrain instead of a spreadsheet grid.
  for (let y = 0; y < WORLD_HEIGHT; y += TILE * 2) for (let x = 0; x < WORLD_WIDTH; x += TILE * 2) {
    const shade = ((x / TILE + y / TILE) % 4) < 2;
    ctx.fillStyle = shade ? "rgba(103,132,135,.035)" : "rgba(5,11,16,.09)";
    ctx.fillRect(x + 2, y + 2, TILE * 2 - 4, TILE * 2 - 4);
    ctx.strokeStyle = "rgba(141,174,172,.07)"; ctx.lineWidth = 1;
    ctx.strokeRect(x + 2, y + 2, TILE * 2 - 4, TILE * 2 - 4);
  }
  // Buildable cells are subtly inset and the route exclusion corridor is visibly distinct.
  for (let y = 0; y < WORLD_HEIGHT; y += TILE) for (let x = 0; x < WORLD_WIDTH; x += TILE) {
    const center = { x: x + TILE / 2, y: y + TILE / 2 };
    if (distanceToRoute(center) > 82) {
      ctx.fillStyle = "rgba(77,181,168,.035)";
      ctx.fillRect(x + 5, y + 5, TILE - 10, TILE - 10);
    }
  }

  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  path(ctx); ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.lineWidth = 78; ctx.stroke();
  path(ctx); ctx.strokeStyle = "#34464b"; ctx.lineWidth = 66; ctx.stroke();
  path(ctx); ctx.strokeStyle = "#59696a"; ctx.lineWidth = 54; ctx.stroke();
  path(ctx); ctx.strokeStyle = "rgba(215,194,143,.23)"; ctx.lineWidth = 2; ctx.setLineDash([3, 18]); ctx.stroke(); ctx.setLineDash([]);
  // Direction chevrons are repeated along each route segment.
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1], angle = Math.atan2(b.y - a.y, b.x - a.x);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    for (let d = 48; d < length - 20; d += 105) {
      const x = a.x + Math.cos(angle) * d, y = a.y + Math.sin(angle) * d;
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
      ctx.strokeStyle = "rgba(239,218,168,.52)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(0, 0); ctx.lineTo(-9, 8); ctx.stroke(); ctx.restore();
    }
  }
  ctx.restore();

  // Industrial perimeter lights and terrain anchors.
  for (let x = 70; x < WORLD_WIDTH; x += 170) {
    ctx.fillStyle = "rgba(107,211,199,.55)"; ctx.fillRect(x, 24, 18, 2); ctx.fillRect(x, WORLD_HEIGHT - 26, 18, 2);
  }
  for (let y = 90; y < WORLD_HEIGHT; y += 170) {
    ctx.fillStyle = "rgba(107,211,199,.35)"; ctx.fillRect(24, y, 2, 18); ctx.fillRect(WORLD_WIDTH - 26, y, 2, 18);
  }

  // Core platform: layered octagonal housing, reactor aperture, and directional energy fins.
  ctx.save(); ctx.translate(1190, 510);
  ctx.shadowColor = "#f0b75f"; ctx.shadowBlur = 28;
  ctx.fillStyle = "#27343a"; ctx.strokeStyle = "#e6b65e"; ctx.lineWidth = 3;
  ctx.beginPath(); for (let i=0;i<8;i++){const a=Math.PI/8+i*Math.PI/4;const px=Math.cos(a)*55,py=Math.sin(a)*55;i?ctx.lineTo(px,py):ctx.moveTo(px,py);} ctx.closePath();ctx.fill();ctx.stroke();
  ctx.shadowBlur = 0; ctx.strokeStyle = "rgba(255,220,151,.55)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0,0,37,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle = "#e8b95f"; ctx.beginPath();ctx.arc(0,0,19,0,Math.PI*2);ctx.fill();
  ctx.fillStyle = "#fff0c6"; ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle = "#e8b95f"; ctx.lineWidth = 5;
  for(let i=0;i<4;i++){ctx.save();ctx.rotate(i*Math.PI/2);ctx.beginPath();ctx.moveTo(0,-58);ctx.lineTo(0,-76);ctx.stroke();ctx.restore();}
  ctx.fillStyle = "#f4d18a";ctx.font = "700 13px Inter, sans-serif";ctx.textAlign="center";ctx.fillText("CORE",0,91);
  ctx.restore();

  const rangePlacement = placements.find((p) => p.id === (selectedId ?? hoveredId));
  if (rangePlacement) {
    const def = TOWERS_DATA.find((tower) => tower.id === rangePlacement.towerId);
    if (def) {
      ctx.save(); ctx.fillStyle = "rgba(91,211,222,.055)";ctx.strokeStyle="rgba(91,211,222,.65)";ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(rangePlacement.x,rangePlacement.y,def.range,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();
    }
  }

  for (const placement of placements) drawTower(ctx, placement, placement.id === selectedId || placement.id === hoveredId);

  if (activeId && pointer) {
    const point = screenToWorld(pointer, rect, WORLD_WIDTH, WORLD_HEIGHT);
    if (point) {
      const def = TOWERS_DATA.find((tower) => tower.id === activeId);
      const valid = validPlacement(point);
      ctx.save();
      if (def) {
        ctx.fillStyle = "rgba(90,215,205,.045)";ctx.strokeStyle="rgba(90,215,205,.4)";ctx.lineWidth=1.5;
        ctx.beginPath();ctx.arc(point.x,point.y,def.range,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
      ctx.fillStyle = valid ? "rgba(88,224,194,.18)" : "rgba(244,104,104,.2)";
      ctx.strokeStyle = valid ? "#6be0c4" : "#f07878";ctx.lineWidth=2;ctx.setLineDash([7,5]);
      ctx.beginPath();ctx.arc(point.x,point.y,24,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([]);
      ctx.restore();
    }
  }
}

export default function BattlefieldCanvas({ placements, activeTowerId, selectedPlacementId, onPlaceTower, onSelectPlacement }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pointer, setPointer] = useState<Point | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const render = () => drawBattlefield(canvas, placements, selectedPlacementId, activeTowerId, pointer, hoveredId);
    render();
    const observer = new ResizeObserver(render);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [placements, selectedPlacementId, activeTowerId, pointer, hoveredId]);

  const worldPoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    return canvas ? screenToWorld({ x: event.clientX, y: event.clientY }, canvas.getBoundingClientRect(), WORLD_WIDTH, WORLD_HEIGHT) : null;
  };
  const findTower = (point: Point) => [...placements].reverse().find((p) => Math.hypot(point.x-p.x,point.y-p.y) <= 28);

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    setPointer({ x: event.clientX, y: event.clientY });
    const point = worldPoint(event);
    setHoveredId(point ? findTower(point)?.id ?? null : null);
  };
  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    const point = worldPoint(event);
    if (!point) return;
    if (activeTowerId) {
      if (validPlacement(point)) onPlaceTower(activeTowerId, point.x, point.y);
      return;
    }
    onSelectPlacement(findTower(point)?.id ?? null);
  };
  const onDrop = (event: React.DragEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/tower-id");
    const point = screenToWorld({ x:event.clientX,y:event.clientY }, event.currentTarget.getBoundingClientRect(), WORLD_WIDTH, WORLD_HEIGHT);
    if (id && point && validPlacement(point)) onPlaceTower(id,point.x,point.y);
  };

  return <canvas
    ref={canvasRef}
    className="battlefield-canvas"
    aria-label="Battlefield. Select a defense from the left panel, then click a buildable tile. Drag and drop is also supported."
    onPointerMove={onPointerMove}
    onPointerLeave={() => { setPointer(null); setHoveredId(null); }}
    onPointerDown={onPointerDown}
    onDragOver={(event) => event.preventDefault()}
    onDrop={onDrop}
  />;
}
