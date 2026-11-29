import React, { useRef, useEffect, useCallback } from 'react';
import {
  ActiveEnemy,
  DamageType,
  MapDefinition,
  Particle,
  PlacedSpecialist,
  PlacedTower,
  Projectile,
  TowerDefinition,
} from '../types/game';
import { TOWERS_DATA } from '../data/towers';
import { SPECIALISTS_DATA } from '../data/specialists';
import { sound } from '../services/audio';
import {
  SPECIALIST_AURA_RADIUS,
  FloatingText,
  LaserBeam,
  ShockwaveRing,
  TrackSpikePile,
  drawDragPreview,
  drawEnemy,
  drawFloatingTexts,
  drawLaserBeams,
  drawMapObstacles,
  drawMapTracks,
  drawMapTerrain,
  drawParticles,
  drawProjectile,
  drawRangeIndicator,
  drawShockwaveRings,
  drawSpecialist,
  drawSpecialistDragPreview,
  drawSpawnIndicators,
  drawTrackSpikes,
  drawTower,
} from '../services/canvasRenderer';

interface DamageRecord {
  time: number;
  towerId: string;
  amount: number;
}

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
  gameSpeed: number;
  isPaused: boolean;
  onEnemyKilled?: (enemy: ActiveEnemy) => void;
  onEnemyLeaked?: (damage: number) => void;
  onAddCash?: (amount: number) => void;
  onAddDamageDealt?: (towerId: string, damage: number, kills: number) => void;
  onAddSpecialistXp?: (xpGained: number) => void;
  onReportDps?: (totalDps: number, towerDpsMap: Record<string, number>) => void;
  onCanvasMouseMove?: (x: number, y: number) => void;
  currentRound: number;
  isWaveActive: boolean;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  map,
  towers,
  specialist,
  enemies,
  projectiles,
  selectedTowerId,
  draggingTower,
  draggingSpecialist,
  dragPos,
  onSelectTower,
  onDoubleClickTower,
  onSelectSpecialist,
  onPlaceTower,
  onPlaceSpecialist,
  gameSpeed,
  isPaused,
  onEnemyKilled,
  onEnemyLeaked,
  onAddCash,
  onAddDamageDealt,
  onAddSpecialistXp,
  onReportDps,
  onCanvasMouseMove,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Runtime references for simulation to prevent React re-renders from stuttering the 60fps loop
  const towersRef = useRef<PlacedTower[]>(towers);
  const specialistRef = useRef<PlacedSpecialist | null>(specialist);
  const enemiesRef = useRef<ActiveEnemy[]>(enemies);
  const projectilesRef = useRef<Projectile[]>(projectiles);
  const selectedTowerIdRef = useRef<string | null>(selectedTowerId);
  const draggingTowerRef = useRef<TowerDefinition | null>(draggingTower);
  const draggingSpecialistRef = useRef<boolean>(draggingSpecialist);
  const dragPosRef = useRef<{ x: number; y: number } | null>(dragPos);

  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const trackSpikesRef = useRef<TrackSpikePile[]>([]);
  const laserBeamsRef = useRef<LaserBeam[]>([]);
  const shockwavesRef = useRef<ShockwaveRing[]>([]);
  const damageHistoryRef = useRef<DamageRecord[]>([]);
  const lastDpsReportTimeRef = useRef<number>(0);
  const animFrameIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(performance.now());
  const screenShakeRef = useRef<number>(0);
  const lastClickTimeRef = useRef<{ time: number; towerId: string | null }>({
    time: 0,
    towerId: null,
  });

  // Callback refs so the 60fps renderLoop always invokes the latest handlers
  // without needing them in the effect dependency array (stale closure fix).
  const onAddDamageDealtRef = useRef(onAddDamageDealt);
  const onAddCashRef = useRef(onAddCash);
  const onEnemyKilledRef = useRef(onEnemyKilled);
  const onAddSpecialistXpRef = useRef(onAddSpecialistXp);
  const onEnemyLeakedRef = useRef(onEnemyLeaked);
  const onReportDpsRef = useRef(onReportDps);

  useEffect(() => {
    onAddDamageDealtRef.current = onAddDamageDealt;
  }, [onAddDamageDealt]);

  useEffect(() => {
    onAddCashRef.current = onAddCash;
  }, [onAddCash]);

  useEffect(() => {
    onEnemyKilledRef.current = onEnemyKilled;
  }, [onEnemyKilled]);

  useEffect(() => {
    onAddSpecialistXpRef.current = onAddSpecialistXp;
  }, [onAddSpecialistXp]);

  useEffect(() => {
    onEnemyLeakedRef.current = onEnemyLeaked;
  }, [onEnemyLeaked]);

  useEffect(() => {
    onReportDpsRef.current = onReportDps;
  }, [onReportDps]);

  const SPECIALIST_AURA_RADIUS = 130;

  useEffect(() => {
    towersRef.current = towers;
  }, [towers]);

  useEffect(() => {
    specialistRef.current = specialist;
  }, [specialist]);

  useEffect(() => {
    enemiesRef.current = enemies;
  }, [enemies]);

  useEffect(() => {
    projectilesRef.current = projectiles;
  }, [projectiles]);

  useEffect(() => {
    selectedTowerIdRef.current = selectedTowerId;
  }, [selectedTowerId]);

  useEffect(() => {
    draggingTowerRef.current = draggingTower;
    draggingSpecialistRef.current = draggingSpecialist;
    dragPosRef.current = dragPos;
  }, [draggingTower, draggingSpecialist, dragPos]);

  // Utility to check valid placement
  const isValidPlacement = useCallback(
    (x: number, y: number, footprintSize: number = 24): boolean => {
      // Check canvas bounds
      if (
        x < footprintSize + 10 ||
        x > 1000 - footprintSize - 10 ||
        y < footprintSize + 10 ||
        y > 650 - footprintSize - 10
      ) {
        return false;
      }

      // Check collision with tracks
      const pathClearance = footprintSize + 22;
      for (const lane of map.lanes) {
        for (let i = 0; i < lane.waypoints.length - 1; i++) {
          const p1 = lane.waypoints[i];
          const p2 = lane.waypoints[i + 1];
          const dist = distToSegment({ x, y }, p1, p2);
          if (dist < pathClearance) return false;
        }
      }

      // Check collision with obstacles
      for (const obs of map.obstacles) {
        const obsRadius = obs.radius || Math.max(obs.width || 40, obs.height || 40) / 2;
        const dx = x - obs.x;
        const dy = y - obs.y;
        if (Math.hypot(dx, dy) < footprintSize + obsRadius + 5) {
          return false;
        }
      }

      // Check collision with other placed towers
      for (const other of towersRef.current) {
        const otherDef = TOWERS_DATA.find((t) => t.id === other.towerDefId);
        const otherSize = otherDef ? otherDef.size : 24;
        const dist = Math.hypot(x - other.x, y - other.y);
        if (dist < footprintSize + otherSize + 6) {
          return false;
        }
      }

      // Check collision with specialist
      if (specialistRef.current) {
        const dist = Math.hypot(x - specialistRef.current.x, y - specialistRef.current.y);
        if (dist < footprintSize + 28) {
          return false;
        }
      }

      return true;
    },
    [map]
  );

  // Generous click and double-click handling
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1000 / rect.width;
    const scaleY = 650 / rect.height;
    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    // Handle specialist placement
    if (draggingSpecialistRef.current) {
      if (isValidPlacement(clickX, clickY, 26)) {
        onPlaceSpecialist(clickX, clickY);
        sound.playClick();
      }
      return;
    }

    // Handle tower placement
    if (draggingTowerRef.current) {
      if (isValidPlacement(clickX, clickY, draggingTowerRef.current.size)) {
        onPlaceTower(clickX, clickY);
        sound.playClick();
      }
      return;
    }

    // Check if clicked the Specialist
    if (specialistRef.current) {
      const distToSpec = Math.hypot(clickX - specialistRef.current.x, clickY - specialistRef.current.y);
      if (distToSpec <= 38) {
        onSelectSpecialist();
        sound.playClick();
        return;
      }
    }

    // Check if clicked an existing tower with GENEROUS hitbox (size + 18px radius)
    let clickedTower: PlacedTower | null = null;
    let closestDist = Infinity;

    for (const tower of towersRef.current) {
      const def = TOWERS_DATA.find((t) => t.id === tower.towerDefId);
      const hitRadius = (def ? def.size : 24) + 18; // Generous hitbox!
      const dist = Math.hypot(clickX - tower.x, clickY - tower.y);
      if (dist <= hitRadius && dist < closestDist) {
        clickedTower = tower;
        closestDist = dist;
      }
    }

    const now = Date.now();
    const last = lastClickTimeRef.current;

    if (clickedTower) {
      // Check double-click condition: clicked same tower within 350ms
      if (last.towerId === clickedTower.id && now - last.time < 350) {
        onDoubleClickTower(clickedTower);
        sound.playUpgrade();
      } else {
        onSelectTower(clickedTower);
        sound.playClick();
      }
      lastClickTimeRef.current = { time: now, towerId: clickedTower.id };
    } else {
      onSelectTower(null);
      lastClickTimeRef.current = { time: now, towerId: null };
    }
  };

  // High performance simulation & render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let isRunning = true;

    const renderLoop = (timestamp: number) => {
      if (!isRunning) return;

      const rawDt = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;
      const dt = Math.min(rawDt, 0.05) * (isPaused ? 0 : gameSpeed);

      // --- SIMULATION TICK ---
      if (dt > 0) {
        // 1. Move & Update Active Enemies
        for (let i = enemiesRef.current.length - 1; i >= 0; i--) {
          const enemy = enemiesRef.current[i];
          const lane = map.lanes[enemy.laneIndex] || map.lanes[0];

          if (enemy.slowTimer > 0) {
            enemy.slowTimer -= dt;
            if (enemy.slowTimer <= 0) enemy.slowFactor = 1.0;
          }
          if (enemy.burnTimer > 0) {
            enemy.burnTimer -= dt;
            const burnDmg = enemy.burnDps * dt;
            enemy.hp -= burnDmg;
            if (Math.random() < 0.25) {
              particlesRef.current.push({
                x: enemy.x + (Math.random() - 0.5) * enemy.radius,
                y: enemy.y + (Math.random() - 0.5) * enemy.radius,
                vx: (Math.random() - 0.5) * 30,
                vy: -40 - Math.random() * 30,
                color: '#f97316',
                size: 3 + Math.random() * 3,
                life: 0.35,
                maxLife: 0.35,
              });
            }
          }
          if (enemy.hitFlashTimer > 0) {
            enemy.hitFlashTimer -= dt;
          }

          const wp1 = lane.waypoints[enemy.waypointIndex];
          const wp2 = lane.waypoints[enemy.waypointIndex + 1];

          if (wp1 && wp2) {
            const dx = wp2.x - enemy.x;
            const dy = wp2.y - enemy.y;
            const distToNext = Math.hypot(dx, dy);
            const currentSpeed = enemy.speed * enemy.slowFactor;
            const step = currentSpeed * dt;

            if (distToNext <= step) {
              enemy.x = wp2.x;
              enemy.y = wp2.y;
              enemy.waypointIndex += 1;

              if (enemy.waypointIndex >= lane.waypoints.length - 1) {
                const leakDamage = enemy.isBossClass ? 25 : enemy.isElite ? 5 : 1;
                if (onEnemyLeakedRef.current) onEnemyLeakedRef.current(leakDamage);
                enemiesRef.current.splice(i, 1);
                sound.playDefeat();
                continue;
              }
            } else {
              enemy.x += (dx / distToNext) * step;
              enemy.y += (dy / distToNext) * step;
              enemy.progress += step;
            }
          }

          if (enemy.hp <= 0) {
            handleEnemyDeath(enemy, null, i);
          }
        }

        // Helper to check if a tower is within support aura (Alchemist, Druid, or Specialist)
        const isTowerBuffed = (t: PlacedTower): boolean => {
          if (t.towerDefId === 'alchemist' || t.towerDefId === 'druid' || t.towerDefId === 'gold_mine') {
            return false;
          }
          for (const other of towersRef.current) {
            if (other.id !== t.id && (other.towerDefId === 'alchemist' || other.towerDefId === 'druid')) {
              const d = Math.hypot(other.x - t.x, other.y - t.y);
              if (d <= other.range) return true;
            }
          }
          if (specialistRef.current) {
            const d = Math.hypot(specialistRef.current.x - t.x, specialistRef.current.y - t.y);
            if (d <= SPECIALIST_AURA_RADIUS) return true;
          }
          return false;
        };

        // 2. Tower Combat Targeting & Firing
        const nowSec = timestamp / 1000;
        for (const tower of towersRef.current) {
          const def = TOWERS_DATA.find((t) => t.id === tower.towerDefId);
          if (!def) continue;

          if (tower.towerDefId === 'spike_factory') {
            const attackInterval = 1 / tower.attackSpeed;
            if (nowSec - tower.lastAttackTime >= attackInterval) {
              tower.lastAttackTime = nowSec;
              laySpikeFactoryPile(tower);
            }
            continue;
          }

          if (tower.towerDefId === 'gold_mine') {
            continue;
          }

          const buffed = isTowerBuffed(tower);
          const effectiveAttackSpeed = buffed ? tower.attackSpeed * 1.2 : tower.attackSpeed;
          const effectiveRange = buffed ? tower.range + 16 : tower.range;

          // Temporary range boost for targeting
          const prevRange = tower.range;
          tower.range = effectiveRange;
          const target = findTowerTarget(tower, enemiesRef.current, def);
          tower.range = prevRange;

          if (target) {
            const targetAngle = Math.atan2(target.y - tower.y, target.x - tower.x);
            tower.rotation = targetAngle;

            const attackInterval = 1 / effectiveAttackSpeed;
            if (nowSec - tower.lastAttackTime >= attackInterval) {
              tower.lastAttackTime = nowSec;
              tower.recoilOffset = 6;
              fireTowerShot(tower, def, target, buffed);
            }
          }

          if (tower.recoilOffset && tower.recoilOffset > 0) {
            tower.recoilOffset = Math.max(0, tower.recoilOffset - dt * 25);
          }
        }

        // 2.5 Specialist Combat Targeting & Firing
        if (specialistRef.current) {
          const spec = specialistRef.current;
          const sDef = SPECIALISTS_DATA.find((s) => s.id === spec.specialistId);
          if (sDef) {
            const inRange = enemiesRef.current.filter(
              (e) => Math.hypot(e.x - spec.x, e.y - spec.y) <= spec.range
            );
            if (inRange.length > 0) {
              const target = inRange[0];
              spec.rotation = Math.atan2(target.y - spec.y, target.x - spec.x);

              const interval = 1 / spec.attackSpeed;
              if (nowSec - spec.lastAttackTime >= interval) {
                spec.lastAttackTime = nowSec;
                sound.playShoot(sDef.damageType);
                applyDamageToEnemy(target, spec.damage, sDef.damageType, 'specialist', true);
                if (onAddSpecialistXpRef.current) onAddSpecialistXpRef.current(Math.round(spec.damage * 4));

                // Specialist projectile
                projectilesRef.current.push({
                  id: Math.random().toString(),
                  sourceTowerId: 'specialist',
                  x: spec.x,
                  y: spec.y,
                  vx: Math.cos(spec.rotation) * sDef.projectileSpeed,
                  vy: Math.sin(spec.rotation) * sDef.projectileSpeed,
                  damage: spec.damage,
                  damageType: sDef.damageType,
                  pierceRemaining: spec.pierce,
                  hitsDealt: [target.id],
                  maxLifeTime: 0.6,
                  currentLife: 0,
                  splashRadius: 15,
                  color: sDef.color,
                  size: 5,
                  canHitCamo: true,
                  canHitLead: true,
                });
              }
            }
          }
        }

        // 3. Projectiles
        for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
          const proj = projectilesRef.current[i];
          proj.currentLife += dt;

          if (proj.currentLife >= proj.maxLifeTime || proj.pierceRemaining <= 0) {
            projectilesRef.current.splice(i, 1);
            continue;
          }

          if (proj.isHoming && proj.targetEnemyId) {
            const enemyTarget = enemiesRef.current.find((e) => e.id === proj.targetEnemyId);
            if (enemyTarget) {
              const dx = enemyTarget.x - proj.x;
              const dy = enemyTarget.y - proj.y;
              const dist = Math.hypot(dx, dy);
              if (dist > 5) {
                const speed = Math.hypot(proj.vx, proj.vy) || 500;
                proj.vx = (dx / dist) * speed;
                proj.vy = (dy / dist) * speed;
              }
            }
          }

          proj.x += proj.vx * dt;
          proj.y += proj.vy * dt;

          if (proj.trailType === 'fire' && Math.random() < 0.4) {
            particlesRef.current.push({
              x: proj.x,
              y: proj.y,
              vx: (Math.random() - 0.5) * 20,
              vy: (Math.random() - 0.5) * 20,
              color: Math.random() < 0.5 ? '#f97316' : '#eab308',
              size: 3,
              life: 0.2,
              maxLife: 0.2,
            });
          }

          for (let eIdx = enemiesRef.current.length - 1; eIdx >= 0; eIdx--) {
            const enemy = enemiesRef.current[eIdx];

            if (enemy.isCamo && !proj.canHitCamo) continue;
            if (proj.hitsDealt.includes(enemy.id)) continue;

            const dist = Math.hypot(proj.x - enemy.x, proj.y - enemy.y);
            if (dist <= enemy.radius + proj.size) {
              proj.hitsDealt.push(enemy.id);
              proj.pierceRemaining -= 1;

              applyDamageToEnemy(enemy, proj.damage, proj.damageType, proj.sourceTowerId, !!proj.canHitLead);

              if (proj.slowAmount) {
                enemy.slowFactor = Math.min(enemy.slowFactor, 1.0 - proj.slowAmount);
                enemy.slowTimer = Math.max(enemy.slowTimer, proj.slowDuration || 2.0);
              }
              if (proj.burnDps) {
                enemy.burnDps = Math.max(enemy.burnDps, proj.burnDps);
                enemy.burnTimer = Math.max(enemy.burnTimer, proj.burnDuration || 3.0);
              }

              if (proj.splashRadius > 0) {
                sound.playExplosion();
                screenShakeRef.current = Math.min(screenShakeRef.current + 3, 10);
                triggerExplosionSplash(
                  proj.x,
                  proj.y,
                  proj.splashRadius,
                  proj.damage,
                  proj.damageType,
                  proj.sourceTowerId
                );
              } else {
                sound.playPop();
              }

              if (enemy.hp <= 0) {
                handleEnemyDeath(enemy, proj.sourceTowerId, eIdx);
              }

              if (proj.pierceRemaining <= 0) {
                projectilesRef.current.splice(i, 1);
                break;
              }
            }
          }
        }

        // 4. Track Spikes
        for (let sIdx = trackSpikesRef.current.length - 1; sIdx >= 0; sIdx--) {
          const spike = trackSpikesRef.current[sIdx];
          for (let eIdx = enemiesRef.current.length - 1; eIdx >= 0; eIdx--) {
            const enemy = enemiesRef.current[eIdx];
            if (enemy.laneIndex !== spike.laneIndex) continue;

            const dist = Math.hypot(spike.x - enemy.x, spike.y - enemy.y);
            if (dist < enemy.radius + 14) {
              applyDamageToEnemy(enemy, spike.damage, spike.type === 'mine' ? 'explosive' : 'physical', spike.sourceTowerId, spike.type === 'mine');
              spike.pierce -= 1;

              if (spike.type === 'mine') {
                sound.playExplosion();
                screenShakeRef.current = 6;
                triggerExplosionSplash(spike.x, spike.y, 45, 25, 'explosive', spike.sourceTowerId);
              } else {
                sound.playPop();
              }

              if (enemy.hp <= 0) {
                handleEnemyDeath(enemy, spike.sourceTowerId, eIdx);
              }

              if (spike.pierce <= 0) {
                trackSpikesRef.current.splice(sIdx, 1);
                break;
              }
            }
          }
        }

        // 5. Particles & Text
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
          const p = particlesRef.current[i];
          p.life -= dt;
          if (p.life <= 0) {
            particlesRef.current.splice(i, 1);
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }

        for (let i = floatingTextsRef.current.length - 1; i >= 0; i--) {
          const ft = floatingTextsRef.current[i];
          ft.life -= dt;
          if (ft.life <= 0) {
            floatingTextsRef.current.splice(i, 1);
            continue;
          }
          ft.y += ft.vy * dt;
        }

        if (screenShakeRef.current > 0) {
          screenShakeRef.current = Math.max(0, screenShakeRef.current - dt * 15);
        }

        // 6. Laser Beams decay
        for (let i = laserBeamsRef.current.length - 1; i >= 0; i--) {
          const b = laserBeamsRef.current[i];
          b.life -= dt;
          if (b.life <= 0) {
            laserBeamsRef.current.splice(i, 1);
          }
        }

        // 7. Shockwave Rings decay
        for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
          const sw = shockwavesRef.current[i];
          sw.life -= dt;
          sw.radius = sw.maxLife > 0 ? Math.min(sw.targetRadius, sw.radius + (sw.targetRadius / sw.maxLife) * dt) : 0;
          if (sw.life <= 0) {
            shockwavesRef.current.splice(i, 1);
          }
        }
      }

      // Sliding window DPS calculation (1000ms window)
      const nowMs = performance.now();
      damageHistoryRef.current = damageHistoryRef.current.filter((r) => nowMs - r.time <= 1000);
      if (nowMs - lastDpsReportTimeRef.current > 200) {
        lastDpsReportTimeRef.current = nowMs;
        const totDps = damageHistoryRef.current.reduce((acc, r) => acc + r.amount, 0);
        const towerMap: Record<string, number> = {};
        for (const r of damageHistoryRef.current) {
          if (r.towerId) {
            towerMap[r.towerId] = (towerMap[r.towerId] || 0) + r.amount;
          }
        }
        if (onReportDpsRef.current) {
          onReportDpsRef.current(totDps, towerMap);
        }
      }

      // --- RENDERING PASS ---
      ctx.save();
      ctx.clearRect(0, 0, 1000, 650);

      if (screenShakeRef.current > 0) {
        const shakeX = (Math.random() - 0.5) * screenShakeRef.current * 2;
        const shakeY = (Math.random() - 0.5) * screenShakeRef.current * 2;
        ctx.translate(shakeX, shakeY);
      }

      drawMapTerrain(ctx, map);
      drawMapTracks(ctx, map);
      drawSpawnIndicators(ctx, map, timestamp);
      drawTrackSpikes(ctx, trackSpikesRef.current);
      drawMapObstacles(ctx, map);

      // Draw Placed Towers with dynamic upgrade visuals & support aura halos!
      for (const tower of towersRef.current) {
        let isBuffed = false;
        if (tower.towerDefId !== 'alchemist' && tower.towerDefId !== 'druid' && tower.towerDefId !== 'gold_mine') {
          for (const other of towersRef.current) {
            if (other.id !== tower.id && (other.towerDefId === 'alchemist' || other.towerDefId === 'druid')) {
              if (Math.hypot(other.x - tower.x, other.y - tower.y) <= other.range) {
                isBuffed = true;
                break;
              }
            }
          }
          if (!isBuffed && specialistRef.current) {
            if (Math.hypot(specialistRef.current.x - tower.x, specialistRef.current.y - tower.y) <= SPECIALIST_AURA_RADIUS) {
              isBuffed = true;
            }
          }
        }

        drawTower(ctx, tower, selectedTowerIdRef.current === tower.id, isBuffed, timestamp);
      }

      // Draw Specialist
      if (specialistRef.current) {
        drawSpecialist(ctx, specialistRef.current);
      }

      // Range indicator for selected tower
      if (selectedTowerIdRef.current) {
        const selTower = towersRef.current.find((t) => t.id === selectedTowerIdRef.current);
        if (selTower) {
          drawRangeIndicator(ctx, selTower.x, selTower.y, selTower.range, true);
        }
      }

      // Drag preview for tower placement
      if (draggingTowerRef.current && dragPosRef.current) {
        const valid = isValidPlacement(dragPosRef.current.x, dragPosRef.current.y, draggingTowerRef.current.size);
        drawRangeIndicator(ctx, dragPosRef.current.x, dragPosRef.current.y, draggingTowerRef.current.range, valid);
        drawDragPreview(ctx, dragPosRef.current.x, dragPosRef.current.y, draggingTowerRef.current, valid);
      }

      // Drag preview for Specialist
      if (draggingSpecialistRef.current && dragPosRef.current) {
        const valid = isValidPlacement(dragPosRef.current.x, dragPosRef.current.y, 26);
        drawRangeIndicator(ctx, dragPosRef.current.x, dragPosRef.current.y, 140, valid);
        drawSpecialistDragPreview(ctx, dragPosRef.current.x, dragPosRef.current.y, valid);
      }

      // Draw Enemies
      for (const enemy of enemiesRef.current) {
        drawEnemy(ctx, enemy);
      }

      // Draw Projectiles & Laser Beams
      for (const proj of projectilesRef.current) {
        drawProjectile(ctx, proj);
      }
      drawLaserBeams(ctx, laserBeamsRef.current);
      drawShockwaveRings(ctx, shockwavesRef.current);

      // Draw Particles
      drawParticles(ctx, particlesRef.current);

      // Draw Floating Texts
      drawFloatingTexts(ctx, floatingTextsRef.current);

      ctx.restore();

      animFrameIdRef.current = requestAnimationFrame(renderLoop);
    };

    animFrameIdRef.current = requestAnimationFrame(renderLoop);

    return () => {
      isRunning = false;
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [map, gameSpeed, isPaused, isValidPlacement, onEnemyLeaked]);

  const applyDamageToEnemy = (
    enemy: ActiveEnemy,
    rawDamage: number,
    type: DamageType,
    towerId: string,
    canHitLead: boolean = false
  ): number => {
    // Metal / Lead Immunity Check
    if (enemy.isLead && type === 'physical' && !canHitLead) {
      sound.playImmunityClink();

      floatingTextsRef.current.push({
        id: Math.random().toString(),
        x: enemy.x + (Math.random() - 0.5) * 12,
        y: enemy.y - 14,
        text: 'IMMUNE!',
        color: '#e2e8f0',
        life: 0.55,
        maxLife: 0.55,
        vy: -28,
      });

      // Deflection sparks
      for (let p = 0; p < 4; p++) {
        particlesRef.current.push({
          x: enemy.x,
          y: enemy.y,
          vx: (Math.random() - 0.5) * 80,
          vy: (Math.random() - 0.5) * 80,
          color: Math.random() < 0.5 ? '#fef08a' : '#cbd5e1',
          size: 2.5,
          life: 0.2,
          maxLife: 0.2,
        });
      }
      return 0;
    }

    let effectiveDamage = rawDamage;

    if (enemy.hasArmor && type === 'physical') {
      effectiveDamage = Math.max(1, Math.round(rawDamage * (1 - enemy.armorReduction)));
    }

    if (enemy.shield > 0) {
      if (enemy.shield >= effectiveDamage) {
        enemy.shield -= effectiveDamage;
        effectiveDamage = 0;
      } else {
        effectiveDamage -= enemy.shield;
        enemy.shield = 0;
      }
    }

    enemy.hp -= effectiveDamage;
    enemy.hitFlashTimer = 0.08;

    if (effectiveDamage > 0) {
      damageHistoryRef.current.push({
        time: performance.now(),
        towerId,
        amount: effectiveDamage,
      });

      if (onAddDamageDealtRef.current && towerId && towerId !== 'specialist') {
        onAddDamageDealtRef.current(towerId, effectiveDamage, 0);
      }
    }

    if (Math.random() < 0.4 || rawDamage >= 8 || enemy.isBossClass) {
      floatingTextsRef.current.push({
        id: Math.random().toString(),
        x: enemy.x + (Math.random() - 0.5) * 16,
        y: enemy.y - 12,
        text: Math.round(rawDamage).toString(),
        color: type === 'fire' ? '#ea580c' : type === 'ice' ? '#38bdf8' : type === 'energy' ? '#a855f7' : '#ffffff',
        life: 0.45,
        maxLife: 0.45,
        vy: -25,
      });
    }

    return effectiveDamage;
  };

  const triggerExplosionSplash = (
    centerX: number,
    centerY: number,
    radius: number,
    damage: number,
    type: DamageType,
    towerId: string
  ) => {
    // Spawn 1:1 shockwave ring matching exact splash radius
    shockwavesRef.current.push({
      x: centerX,
      y: centerY,
      radius: 0,
      targetRadius: radius,
      life: 0.22,
      maxLife: 0.22,
    });

    for (let p = 0; p < 14; p++) {
      const angle = (p / 14) * Math.PI * 2 + Math.random() * 0.3;
      const speed = 60 + Math.random() * 120;
      particlesRef.current.push({
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: Math.random() < 0.5 ? '#ef4444' : '#f59e0b',
        size: 4 + Math.random() * 4,
        life: 0.35,
        maxLife: 0.35,
      });
    }

    for (let i = enemiesRef.current.length - 1; i >= 0; i--) {
      const enemy = enemiesRef.current[i];
      const dist = Math.hypot(enemy.x - centerX, enemy.y - centerY);
      if (dist <= radius) {
        const distFalloff = 1 - (dist / radius) * 0.4;
        const splashDmg = Math.max(1, Math.round(damage * distFalloff));
        applyDamageToEnemy(enemy, splashDmg, type, towerId, true);
        if (enemy.hp <= 0) {
          handleEnemyDeath(enemy, towerId, i);
        }
      }
    }
  };

  const handleEnemyDeath = (enemy: ActiveEnemy, towerId: string | null, indexInArray: number) => {
    enemiesRef.current.splice(indexInArray, 1);

    if (onAddDamageDealtRef.current && towerId && towerId !== 'specialist') {
      onAddDamageDealtRef.current(towerId, 0, 1);
    }

    if (onAddCashRef.current && enemy.reward > 0) {
      onAddCashRef.current(enemy.reward);
      floatingTextsRef.current.push({
        id: Math.random().toString(),
        x: enemy.x,
        y: enemy.y - 18,
        text: `+$${enemy.reward}`,
        color: '#fbbf24',
        life: 0.6,
        maxLife: 0.6,
        vy: -35,
      });
    }

    if (onEnemyKilledRef.current) {
      onEnemyKilledRef.current(enemy);
    }

    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 60;
      particlesRef.current.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: enemy.color,
        size: 3 + Math.random() * 3,
        life: 0.3,
        maxLife: 0.3,
      });
    }

    let spawnsToDrop = enemy.childCount || 0;
    if (enemy.isElite) {
      spawnsToDrop = Math.min(1, spawnsToDrop);
    }

    if (spawnsToDrop > 0 && enemy.childType) {
      const childArchetype = enemy.childType;
      for (let c = 0; c < spawnsToDrop; c++) {
        const offsetDist = (c - spawnsToDrop / 2) * 8;
        const newChild: ActiveEnemy = {
          id: Math.random().toString(),
          type: childArchetype,
          name: childArchetype === 'runner' ? 'Spawned Runner' : 'Spawned Minion',
          hp: enemy.isElite ? 250 : 8,
          maxHp: enemy.isElite ? 250 : 8,
          shield: 0,
          maxShield: 0,
          speed: enemy.isElite ? 180 : 120,
          radius: 11,
          color: enemy.isElite ? '#f59e0b' : '#ef4444',
          reward: 1,
          isCamo: false,
          isLead: false,
          hasArmor: false,
          armorReduction: 0,
          childCount: 0,
          isBossClass: false,
          isElite: enemy.isElite,
          laneIndex: enemy.laneIndex,
          waypointIndex: enemy.waypointIndex,
          progress: Math.max(0, enemy.progress + offsetDist),
          x: enemy.x + (Math.random() - 0.5) * 10,
          y: enemy.y + (Math.random() - 0.5) * 10,
          slowTimer: 0,
          slowFactor: 1.0,
          burnTimer: 0,
          burnDps: 0,
          stunTimer: 0,
          hitFlashTimer: 0,
        };
        enemiesRef.current.push(newChild);
      }
    }
  };

  const laySpikeFactoryPile = (tower: PlacedTower) => {
    let bestDist = Infinity;
    let bestPt = { x: tower.x, y: tower.y, laneIndex: 0, progress: 0 };

    for (const lane of map.lanes) {
      for (let i = 0; i < lane.waypoints.length - 1; i++) {
        const p1 = lane.waypoints[i];
        const p2 = lane.waypoints[i + 1];
        const dist = distToSegment({ x: tower.x, y: tower.y }, p1, p2);
        if (dist <= tower.range && dist < bestDist) {
          bestDist = dist;
          bestPt = {
            x: (p1.x + p2.x) / 2 + (Math.random() - 0.5) * 14,
            y: (p1.y + p2.y) / 2 + (Math.random() - 0.5) * 14,
            laneIndex: lane.id,
            progress: i * 100,
          };
        }
      }
    }

    if (bestDist <= tower.range) {
      trackSpikesRef.current.push({
        id: Math.random().toString(),
        x: bestPt.x,
        y: bestPt.y,
        laneIndex: bestPt.laneIndex,
        progress: bestPt.progress,
        pierce: tower.pierce || 10,
        damage: tower.damage || 2,
        color: tower.hasTier6 ? '#a855f7' : tower.tierPath1 >= 3 ? '#ef4444' : '#94a3b8',
        type: tower.tierPath1 >= 3 ? 'mine' : 'spike',
        sourceTowerId: tower.id,
      });
      sound.playShoot('physical');
    }
  };

  const findTowerTarget = (
    tower: PlacedTower,
    allEnemies: ActiveEnemy[],
    def: TowerDefinition
  ): ActiveEnemy | null => {
    const inRange = allEnemies.filter((e) => {
      if (e.isCamo && !tower.camoDetection) return false;
      const dist = Math.hypot(e.x - tower.x, e.y - tower.y);
      return dist <= tower.range;
    });

    if (inRange.length === 0) return null;

    switch (tower.targetPriority) {
      case 'first':
        return inRange.reduce((prev, curr) => (curr.progress > prev.progress ? curr : prev));
      case 'last':
        return inRange.reduce((prev, curr) => (curr.progress < prev.progress ? curr : prev));
      case 'strong':
        return inRange.reduce((prev, curr) => (curr.hp + curr.shield > prev.hp + prev.shield ? curr : prev));
      case 'close':
        return inRange.reduce((prev, curr) => {
          const dCurr = Math.hypot(curr.x - tower.x, curr.y - tower.y);
          const dPrev = Math.hypot(prev.x - tower.x, prev.y - tower.y);
          return dCurr < dPrev ? curr : prev;
        });
      default:
        return inRange[0];
    }
  };

  // Distance from point to line segment
  const distToSegment = (
    p: { x: number; y: number },
    v: { x: number; y: number },
    w: { x: number; y: number }
  ): number => {
    const l2 = (w.x - v.x) ** 2 + (w.y - v.y) ** 2;
    if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (v.x + t * (w.x - v.x)), p.y - (v.y + t * (w.y - v.y)));
  };

  const fireTowerShot = (tower: PlacedTower, def: TowerDefinition, target: ActiveEnemy, buffed: boolean = false) => {
    sound.playShoot(def.damageType);

    const angle = tower.rotation;
    const speed = tower.projectileSpeed || 600;
    const effDmg = buffed ? tower.damage + 1 : tower.damage;

    if (def.id === 'laser_turret') {
      applyDamageToEnemy(target, effDmg, def.damageType, tower.id, true);
      laserBeamsRef.current.push({
        x1: tower.x + Math.cos(angle) * (def.size + 4),
        y1: tower.y + Math.sin(angle) * (def.size + 4),
        x2: target.x,
        y2: target.y,
        color: tower.hasTier6 ? '#c084fc' : tower.tierPath1 >= 3 ? '#a855f7' : '#06b6d4',
        width: tower.tierPath1 >= 4 ? 4 : 2.5,
        life: 0.12,
        maxLife: 0.12,
      });
      particlesRef.current.push({
        x: target.x,
        y: target.y,
        vx: (Math.random() - 0.5) * 50,
        vy: (Math.random() - 0.5) * 50,
        color: '#06b6d4',
        size: 4,
        life: 0.15,
        maxLife: 0.15,
      });
      return;
    }

    if (def.id === 'tesla_coil') {
      applyDamageToEnemy(target, effDmg, def.damageType, tower.id, true);
      laserBeamsRef.current.push({
        x1: tower.x + Math.cos(angle) * (def.size + 4),
        y1: tower.y + Math.sin(angle) * (def.size + 4),
        x2: target.x,
        y2: target.y,
        color: '#38bdf8',
        width: 3,
        life: 0.12,
        maxLife: 0.12,
      });
      let jumpsLeft = tower.pierce || 4;
      let lastPos = { x: target.x, y: target.y };
      const hitIds = [target.id];

      while (jumpsLeft > 0) {
        const nextTarget = enemiesRef.current.find(
          (e) => !hitIds.includes(e.id) && Math.hypot(e.x - lastPos.x, e.y - lastPos.y) < 140
        );
        if (!nextTarget) break;

        applyDamageToEnemy(nextTarget, Math.max(1, effDmg - 1), def.damageType, tower.id, true);
        laserBeamsRef.current.push({
          x1: lastPos.x,
          y1: lastPos.y,
          x2: nextTarget.x,
          y2: nextTarget.y,
          color: '#60a5fa',
          width: 2,
          life: 0.1,
          maxLife: 0.1,
        });
        hitIds.push(nextTarget.id);
        lastPos = { x: nextTarget.x, y: nextTarget.y };
        jumpsLeft--;

        particlesRef.current.push({
          x: nextTarget.x,
          y: nextTarget.y,
          vx: 0,
          vy: 0,
          color: '#38bdf8',
          size: 6,
          life: 0.15,
          maxLife: 0.15,
        });
      }
      return;
    }

    if (def.id === 'tack_sprayer') {
      const tackCount = tower.tierPath2 >= 3 ? 16 : 8;
      for (let t = 0; t < tackCount; t++) {
        const tackAngle = (t / tackCount) * Math.PI * 2;
        projectilesRef.current.push({
          id: Math.random().toString(),
          sourceTowerId: tower.id,
          x: tower.x,
          y: tower.y,
          vx: Math.cos(tackAngle) * speed,
          vy: Math.sin(tackAngle) * speed,
          damage: effDmg,
          damageType: def.damageType,
          pierceRemaining: tower.pierce,
          hitsDealt: [],
          maxLifeTime: tower.range / speed,
          currentLife: 0,
          splashRadius: 0,
          color: tower.tierPath1 >= 3 ? '#f97316' : '#ec4899',
          size: 3.5,
          canHitCamo: tower.camoDetection,
          canHitLead: tower.leadPop,
        });
      }
      return;
    }

    const newProj: Projectile = {
      id: Math.random().toString(),
      sourceTowerId: tower.id,
      x: tower.x + Math.cos(angle) * (def.size + 4),
      y: tower.y + Math.sin(angle) * (def.size + 4),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage: effDmg,
      damageType: def.damageType,
      pierceRemaining: tower.pierce,
      hitsDealt: [],
      maxLifeTime: (tower.range * 1.3) / speed,
      currentLife: 0,
      splashRadius: tower.splashRadius || 0,
      color: def.color,
      size: def.id === 'cannon' ? 7 : def.id === 'arcane_mage' ? 6 : 4,
      canHitCamo: tower.camoDetection,
      canHitLead: tower.leadPop,
      isHoming: def.id === 'arcane_mage' || (def.id === 'ninja' && tower.tierPath3 >= 1),
      targetEnemyId: target.id,
      trailType: def.damageType === 'fire' ? 'fire' : def.damageType === 'magic' ? 'magic' : 'none',
    };

    projectilesRef.current.push(newProj);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex items-center justify-center bg-stone-950 overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        width={1000}
        height={650}
        onClick={handleCanvasClick}
        onMouseMove={(e) => {
          if (!draggingTowerRef.current && !draggingSpecialistRef.current) return;
          const canvas = canvasRef.current;
          if (!canvas) return;
          const rect = canvas.getBoundingClientRect();
          const scaleX = 1000 / rect.width;
          const scaleY = 650 / rect.height;
          const x = (e.clientX - rect.left) * scaleX;
          const y = (e.clientY - rect.top) * scaleY;
          if (onCanvasMouseMove) onCanvasMouseMove(x, y);
        }}
        className="w-full h-full max-w-[1000px] max-h-[650px] aspect-[1000/650] shadow-2xl rounded-xl border border-stone-800 cursor-crosshair object-contain"
      />
    </div>
  );
};
