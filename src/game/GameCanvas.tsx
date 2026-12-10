import React, { useEffect, useRef } from 'react';
import { retroAudio } from '../audio/retroAudio';
import {
  drawBombSprite,
  drawCloudSprite,
  drawPlaneSprite,
  drawPowerUpCrate,
  drawTankSprite,
} from './pixelSprites';
import {
  Bomb,
  Bullet,
  Cloud,
  FloatingText,
  GameState,
  HudSnapshot,
  Particle,
  Plane,
  PlaneKind,
  PowerUpCrate,
  PowerUpKind,
  Star,
  TankState,
} from './types';

export const LOGICAL_WIDTH = 360;
export const LOGICAL_HEIGHT = 216;
const GROUND_Y = 190;

export interface TouchInputState {
  left: boolean;
  right: boolean;
  aimUp: boolean;
  aimDown: boolean;
  fire: boolean;
}

interface GameCanvasProps {
  gameState: GameState;
  resetToken: number;
  scanlines: boolean;
  highScore: number;
  touchInputRef: React.MutableRefObject<TouchInputState>;
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (finalStats: HudSnapshot) => void;
  onTogglePause: () => void;
}

interface InternalEngineState {
  tank: TankState;
  bullets: Bullet[];
  planes: Plane[];
  bombs: Bomb[];
  crates: PowerUpCrate[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  clouds: Cloud[];
  stars: Star[];
  score: number;
  highScore: number;
  wave: number;
  planesRemainingToSpawn: number;
  spawnTimer: number;
  waveBannerTimer: number;
  planesDestroyed: number;
  shotsFired: number;
  shotsHit: number;
  combo: number;
  shakeTimer: number;
  shakeIntensity: number;
  nextId: number;
  elapsed: number;
  muzzleX: number;
  muzzleY: number;
}

function createInitialClouds(): Cloud[] {
  return [
    { x: 24, y: 26, speed: 6, variant: 0 },
    { x: 132, y: 42, speed: 4.2, variant: 1 },
    { x: 246, y: 20, speed: 7.4, variant: 2 },
    { x: 318, y: 52, speed: 5, variant: 0 },
  ];
}

function createStars(): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < 36; i++) {
    stars.push({
      x: (i * 47 + 19) % LOGICAL_WIDTH,
      y: (i * 29 + 11) % 115,
      phase: i * 0.7,
      bright: i % 3 === 0,
    });
  }
  return stars;
}

function createInitialEngineState(highScore: number): InternalEngineState {
  return {
    tank: {
      x: LOGICAL_WIDTH / 2,
      y: GROUND_Y,
      width: 24,
      height: 11,
      vx: 0,
      facing: 1,
      elevationDeg: 78,
      hp: 3,
      maxHp: 3,
      invulnTimer: 0,
      fireCooldown: 0,
      recoilOffset: 0,
      muzzleFlashTimer: 0,
      treadPhase: 0,
      activePowerUp: null,
      powerUpTimer: 0,
    },
    bullets: [],
    planes: [],
    bombs: [],
    crates: [],
    particles: [],
    floatingTexts: [],
    clouds: createInitialClouds(),
    stars: createStars(),
    score: 0,
    highScore,
    wave: 1,
    planesRemainingToSpawn: 6,
    spawnTimer: 0.5,
    waveBannerTimer: 1.8,
    planesDestroyed: 0,
    shotsFired: 0,
    shotsHit: 0,
    combo: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    nextId: 1,
    elapsed: 0,
    muzzleX: LOGICAL_WIDTH / 2,
    muzzleY: GROUND_Y - 20,
  };
}

// Sky themes cycle every 2 waves: Day -> Sunset -> Night Raid
function getSkyTheme(wave: number): {
  mode: 'day' | 'dusk' | 'night';
  bands: [string, string, string, string];
  mountainFar: string;
  mountainNear: string;
  grassTop: string;
  grassMid: string;
  dirt: string;
  dirtDark: string;
} {
  const phase = Math.floor((wave - 1) / 2) % 3;
  if (phase === 1) {
    // Sunset / Dusk
    return {
      mode: 'dusk',
      bands: ['#2e1065', '#7e22ce', '#ea580c', '#f59e0b'],
      mountainFar: '#4c1d95',
      mountainNear: '#311042',
      grassTop: '#65a30d',
      grassMid: '#3f6212',
      dirt: '#451a03',
      dirtDark: '#290f02',
    };
  }
  if (phase === 2) {
    // Night Raid
    return {
      mode: 'night',
      bands: ['#020617', '#0f172a', '#1e293b', '#334155'],
      mountainFar: '#1e293b',
      mountainNear: '#0f172a',
      grassTop: '#15803d',
      grassMid: '#14532d',
      dirt: '#27170d',
      dirtDark: '#170d07',
    };
  }
  // Crisp Retro Day
  return {
    mode: 'day',
    bands: ['#1d4ed8', '#2563eb', '#38bdf8', '#7dd3fc'],
    mountainFar: '#334155',
    mountainNear: '#1e293b',
    grassTop: '#4ade80',
    grassMid: '#16a34a',
    dirt: '#5c3a21',
    dirtDark: '#3d2514',
  };
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  resetToken,
  scanlines,
  highScore,
  touchInputRef,
  onHudUpdate,
  onGameOver,
  onTogglePause,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<InternalEngineState>(createInitialEngineState(highScore));
  const keysRef = useRef<Set<string>>(new Set());
  const gameStateRef = useRef<GameState>(gameState);
  const highScoreRef = useRef<number>(highScore);
  const prefersReducedMotionRef = useRef<boolean>(false);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    highScoreRef.current = highScore;
    engineRef.current.highScore = Math.max(engineRef.current.highScore, highScore);
  }, [highScore]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      prefersReducedMotionRef.current = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
    }
  }, []);

  // Reset engine on new game
  useEffect(() => {
    keysRef.current.clear();
    const fresh = createInitialEngineState(highScoreRef.current);
    engineRef.current = fresh;
    onHudUpdate({
      score: fresh.score,
      highScore: fresh.highScore,
      hp: fresh.tank.hp,
      maxHp: fresh.tank.maxHp,
      wave: fresh.wave,
      planesDestroyed: 0,
      shotsFired: 0,
      shotsHit: 0,
      combo: 0,
      activePowerUp: null,
      powerUpTimeLeft: 0,
      barrelAngleDeg: Math.round(fresh.tank.elevationDeg),
    });
  }, [resetToken, onHudUpdate]);

  // Keyboard listeners
  useEffect(() => {
    const blockedKeys = new Set([
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Space',
      ' ',
    ]);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (blockedKeys.has(e.key) || blockedKeys.has(e.code)) {
        if (gameStateRef.current === 'PLAYING' || gameStateRef.current === 'PAUSED') {
          e.preventDefault();
        }
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameStateRef.current === 'PLAYING' || gameStateRef.current === 'PAUSED') {
          e.preventDefault();
          onTogglePause();
          return;
        }
      }

      keysRef.current.add(e.code);
      if (e.key === ' ') keysRef.current.add('Space');
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      if (e.key === ' ') keysRef.current.delete('Space');
    };

    const handleBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [onTogglePause]);

  // Main Animation & Simulation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudEmitAccum = 0;

    const spawnExplosion = (
      s: InternalEngineState,
      x: number,
      y: number,
      count: number,
      colors: string[],
      speedScale = 1
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (18 + Math.random() * 68) * speedScale;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18,
          life: 0.28 + Math.random() * 0.34,
          maxLife: 0.62,
          size: Math.random() < 0.4 ? 2 : 1,
          color: colors[Math.floor(Math.random() * colors.length)],
          gravity: 90,
        });
      }
    };

    const spawnFloatingText = (
      s: InternalEngineState,
      x: number,
      y: number,
      text: string,
      color: string
    ) => {
      s.floatingTexts.push({
        x: Math.max(24, Math.min(LOGICAL_WIDTH - 24, x)),
        y,
        vy: -18,
        text,
        color,
        life: 0.85,
        maxLife: 0.85,
      });
    };

    const spawnPlane = (s: InternalEngineState) => {
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const roll = Math.random();

      let kind: PlaneKind = 'scout';
      if (s.wave >= 3 && roll > 0.72) {
        kind = 'bomber';
      } else if (s.wave >= 2 && roll > 0.45) {
        kind = 'jet';
      }

      const waveSpeedBonus = 1 + Math.min(0.65, (s.wave - 1) * 0.08);

      if (kind === 'scout') {
        const baseY = 24 + Math.random() * 66;
        const speed = (44 + Math.random() * 16) * waveSpeedBonus;
        s.planes.push({
          id: s.nextId++,
          kind,
          x: dir === 1 ? -22 : LOGICAL_WIDTH + 4,
          y: baseY,
          baseY,
          vx: dir * speed,
          dir,
          width: 20,
          height: 8,
          hp: 1,
          maxHp: 1,
          points: 100,
          bombTimer: 1.0 + Math.random() * 1.4,
          hitFlashTimer: 0,
          bobPhase: Math.random() * Math.PI * 2,
          propFrame: 0,
        });
      } else if (kind === 'jet') {
        const baseY = 20 + Math.random() * 54;
        const speed = (74 + Math.random() * 20) * waveSpeedBonus;
        s.planes.push({
          id: s.nextId++,
          kind,
          x: dir === 1 ? -24 : LOGICAL_WIDTH + 4,
          y: baseY,
          baseY,
          vx: dir * speed,
          dir,
          width: 23,
          height: 8,
          hp: 1,
          maxHp: 1,
          points: 180,
          bombTimer: 0.7 + Math.random() * 1.1,
          hitFlashTimer: 0,
          bobPhase: Math.random() * Math.PI * 2,
          propFrame: 0,
        });
      } else {
        const baseY = 22 + Math.random() * 44;
        const speed = (30 + Math.random() * 10) * waveSpeedBonus;
        const bomberHp = s.wave >= 5 ? 3 : 2;
        s.planes.push({
          id: s.nextId++,
          kind,
          x: dir === 1 ? -32 : LOGICAL_WIDTH + 4,
          y: baseY,
          baseY,
          vx: dir * speed,
          dir,
          width: 31,
          height: 9,
          hp: bomberHp,
          maxHp: bomberHp,
          points: 300,
          bombTimer: 0.9 + Math.random() * 0.8,
          hitFlashTimer: 0,
          bobPhase: Math.random() * Math.PI * 2,
          propFrame: 0,
        });
      }
    };

    const damageTank = (s: InternalEngineState) => {
      if (s.tank.invulnTimer > 0) return;
      s.tank.hp = Math.max(0, s.tank.hp - 1);
      s.tank.invulnTimer = 1.6;
      s.combo = 0;
      s.shakeTimer = prefersReducedMotionRef.current ? 0 : 0.25;
      s.shakeIntensity = 3;
      retroAudio.playTankDamage();
      spawnExplosion(
        s,
        s.tank.x,
        s.tank.y - 6,
        16,
        ['#fef08a', '#f97316', '#ef4444', '#64748b'],
        1.1
      );
      spawnFloatingText(s, s.tank.x, s.tank.y - 18, 'USZKODZENIE!', '#fca5a5');

      if (s.tank.hp <= 0) {
        retroAudio.playGameOver();
        const finalSnapshot: HudSnapshot = {
          score: s.score,
          highScore: Math.max(s.highScore, s.score),
          hp: 0,
          maxHp: s.tank.maxHp,
          wave: s.wave,
          planesDestroyed: s.planesDestroyed,
          shotsFired: s.shotsFired,
          shotsHit: s.shotsHit,
          combo: s.combo,
          activePowerUp: s.tank.activePowerUp,
          powerUpTimeLeft: Math.max(0, s.tank.powerUpTimer),
          barrelAngleDeg: Math.round(s.tank.elevationDeg),
        };
        onHudUpdate(finalSnapshot);
        onGameOver(finalSnapshot);
      }
    };

    const emitHud = (s: InternalEngineState) => {
      onHudUpdate({
        score: s.score,
        highScore: Math.max(s.highScore, s.score),
        hp: s.tank.hp,
        maxHp: s.tank.maxHp,
        wave: s.wave,
        planesDestroyed: s.planesDestroyed,
        shotsFired: s.shotsFired,
        shotsHit: s.shotsHit,
        combo: s.combo,
        activePowerUp: s.tank.activePowerUp,
        powerUpTimeLeft: Math.max(0, s.tank.powerUpTimer),
        barrelAngleDeg: Math.round(s.tank.elevationDeg),
      });
    };

    const stepSimulation = (dt: number) => {
      const s = engineRef.current;
      s.elapsed += dt;

      // Ambient clouds drift on all screens except PAUSED
      if (gameStateRef.current !== 'PAUSED') {
        for (const cloud of s.clouds) {
          cloud.x += cloud.speed * dt;
          if (cloud.x > LOGICAL_WIDTH + 24) {
            cloud.x = -28;
          }
        }
      }

      if (gameStateRef.current !== 'PLAYING') return;

      const keys = keysRef.current;
      const touch = touchInputRef.current;

      // Timers
      if (s.tank.invulnTimer > 0) s.tank.invulnTimer = Math.max(0, s.tank.invulnTimer - dt);
      if (s.tank.fireCooldown > 0) s.tank.fireCooldown = Math.max(0, s.tank.fireCooldown - dt);
      if (s.tank.recoilOffset > 0) s.tank.recoilOffset = Math.max(0, s.tank.recoilOffset - dt * 16);
      if (s.tank.muzzleFlashTimer > 0) {
        s.tank.muzzleFlashTimer = Math.max(0, s.tank.muzzleFlashTimer - dt);
      }
      if (s.waveBannerTimer > 0) s.waveBannerTimer = Math.max(0, s.waveBannerTimer - dt);
      if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - dt);

      if (s.tank.activePowerUp) {
        s.tank.powerUpTimer -= dt;
        if (s.tank.powerUpTimer <= 0) {
          s.tank.activePowerUp = null;
          s.tank.powerUpTimer = 0;
        }
      }

      // 1. Tank Movement (Left / Right arrows + A / D + Touch)
      const moveLeft = keys.has('ArrowLeft') || keys.has('KeyA') || touch.left;
      const moveRight = keys.has('ArrowRight') || keys.has('KeyD') || touch.right;
      const tankSpeed = 114;

      if (moveLeft && !moveRight) {
        s.tank.vx = -tankSpeed;
        s.tank.facing = -1;
        s.tank.treadPhase += dt * 14;
      } else if (moveRight && !moveLeft) {
        s.tank.vx = tankSpeed;
        s.tank.facing = 1;
        s.tank.treadPhase += dt * 14;
      } else {
        s.tank.vx = 0;
      }

      s.tank.x = Math.max(16, Math.min(LOGICAL_WIDTH - 16, s.tank.x + s.tank.vx * dt));

      // 2. Barrel Aiming (Up / Down arrows + W / S + Touch)
      const aimUp = keys.has('ArrowUp') || keys.has('KeyW') || touch.aimUp;
      const aimDown = keys.has('ArrowDown') || keys.has('KeyS') || touch.aimDown;
      if (aimUp && !aimDown) {
        s.tank.elevationDeg = Math.min(90, s.tank.elevationDeg + 88 * dt);
      } else if (aimDown && !aimUp) {
        s.tank.elevationDeg = Math.max(26, s.tank.elevationDeg - 88 * dt);
      }

      // Update muzzle coordinates based on current tank pose
      const rad = (s.tank.elevationDeg * Math.PI) / 180;
      const pivotX = s.tank.x;
      const pivotY = s.tank.y - 9;
      s.muzzleX = pivotX + s.tank.facing * Math.cos(rad) * 13;
      s.muzzleY = pivotY - Math.sin(rad) * 13;

      // 3. Firing (Space / Enter / Z / X / Touch)
      const wantsFire =
        keys.has('Space') ||
        keys.has('Enter') ||
        keys.has('KeyZ') ||
        keys.has('KeyX') ||
        touch.fire;

      if (wantsFire && s.tank.fireCooldown <= 0) {
        const isRapid = s.tank.activePowerUp === 'rapid';
        const isTriple = s.tank.activePowerUp === 'triple';
        s.tank.fireCooldown = isRapid ? 0.12 : 0.27;
        s.tank.recoilOffset = 2.4;
        s.tank.muzzleFlashTimer = 0.06;

        const bulletSpeed = 248;
        const angles = isTriple ? [-11, 0, 11] : [0];
        for (const offsetDeg of angles) {
          const shotRad = ((s.tank.elevationDeg + offsetDeg) * Math.PI) / 180;
          const dirX = s.tank.facing * Math.cos(shotRad);
          const dirY = -Math.sin(shotRad);
          s.bullets.push({
            id: s.nextId++,
            x: s.muzzleX,
            y: s.muzzleY,
            vx: dirX * bulletSpeed,
            vy: dirY * bulletSpeed,
            radius: 2,
          });
        }
        s.shotsFired += 1;
        retroAudio.playShoot(isRapid);
      }

      // 4. Wave Spawner
      if (s.planesRemainingToSpawn > 0) {
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          spawnPlane(s);
          s.planesRemainingToSpawn -= 1;
          const baseInterval = Math.max(0.65, 1.85 - s.wave * 0.12);
          s.spawnTimer = baseInterval * (0.7 + Math.random() * 0.6);
        }
      } else if (s.planes.length === 0) {
        // Advance wave!
        s.wave += 1;
        s.planesRemainingToSpawn = 5 + s.wave * 2;
        s.spawnTimer = 1.1;
        s.waveBannerTimer = 2.0;
        retroAudio.playWaveClear();
        spawnFloatingText(s, LOGICAL_WIDTH / 2, 74, `FALA ${s.wave}!`, '#fde047');
      }

      // 5. Update Bullets
      for (let i = s.bullets.length - 1; i >= 0; i--) {
        const b = s.bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < -8 || b.x > LOGICAL_WIDTH + 8 || b.y < -8 || b.y > GROUND_Y) {
          s.bullets.splice(i, 1);
        }
      }

      // 6. Update Planes & Bomb Dropping
      for (let i = s.planes.length - 1; i >= 0; i--) {
        const p = s.planes[i];
        p.x += p.vx * dt;
        p.bobPhase += dt * (p.kind === 'jet' ? 4.2 : 2.6);
        p.y = p.baseY + Math.sin(p.bobPhase) * (p.kind === 'jet' ? 5 : 2.5);
        p.propFrame += dt * 18;
        if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);

        // Damaged bomber smoke trail
        if (p.kind === 'bomber' && p.hp < p.maxHp && Math.random() < dt * 16) {
          s.particles.push({
            x: p.x + p.width / 2,
            y: p.y + 4,
            vx: -p.vx * 0.2,
            vy: -8,
            life: 0.35,
            maxLife: 0.35,
            size: 2,
            color: '#94a3b8',
            gravity: -10,
          });
        }

        // Bombing logic when within playfield
        if (p.x > 16 && p.x < LOGICAL_WIDTH - 24) {
          p.bombTimer -= dt;
          if (p.bombTimer <= 0) {
            const dropInterval =
              p.kind === 'bomber'
                ? Math.max(0.55, 1.0 - s.wave * 0.04)
                : Math.max(0.85, 1.75 - s.wave * 0.06);
            p.bombTimer = dropInterval + Math.random() * 0.8;

            s.bombs.push({
              id: s.nextId++,
              x: p.x + p.width / 2 - 2,
              y: p.y + p.height,
              vx: p.vx * 0.22,
              vy: 24,
              width: 5,
              height: 6,
              blinkTimer: 0,
            });
          }
        }

        // Wrap / re-enter if it flew off screen (so waves must actually be shot down!)
        if (p.dir === 1 && p.x > LOGICAL_WIDTH + 34) {
          p.x = -p.width - 10;
          p.baseY = Math.max(18, Math.min(92, p.baseY + (Math.random() * 20 - 10)));
        } else if (p.dir === -1 && p.x < -p.width - 34) {
          p.x = LOGICAL_WIDTH + 10;
          p.baseY = Math.max(18, Math.min(92, p.baseY + (Math.random() * 20 - 10)));
        }
      }

      // 7. Bullet vs Plane Collision
      for (let bi = s.bullets.length - 1; bi >= 0; bi--) {
        const b = s.bullets[bi];
        let bulletConsumed = false;

        for (let pi = s.planes.length - 1; pi >= 0; pi--) {
          const p = s.planes[pi];
          if (
            b.x + 2 >= p.x &&
            b.x - 2 <= p.x + p.width &&
            b.y + 2 >= p.y &&
            b.y - 2 <= p.y + p.height
          ) {
            bulletConsumed = true;
            s.shotsHit += 1;
            p.hp -= 1;
            p.hitFlashTimer = 0.08;

            if (p.hp <= 0) {
              s.planesDestroyed += 1;
              s.combo += 1;
              const mult = Math.min(4, 1 + Math.floor((s.combo - 1) / 3));
              const gained = p.points * mult;
              s.score += gained;
              if (s.score > s.highScore) s.highScore = s.score;

              const isBig = p.kind === 'bomber';
              retroAudio.playExplosion(isBig);
              if (isBig && !prefersReducedMotionRef.current) {
                s.shakeTimer = 0.14;
                s.shakeIntensity = 2;
              }

              spawnExplosion(
                s,
                p.x + p.width / 2,
                p.y + p.height / 2,
                isBig ? 22 : 14,
                ['#fef08a', '#fb923c', '#ef4444', '#f8fafc', '#64748b'],
                isBig ? 1.2 : 0.95
              );

              const label = mult > 1 ? `+${gained} x${mult}` : `+${gained}`;
              spawnFloatingText(
                s,
                p.x + p.width / 2,
                p.y,
                label,
                mult > 1 ? '#fde047' : '#ffffff'
              );

              // Chance to drop parachute supply crate
              const dropChance = p.kind === 'bomber' ? 0.42 : 0.14;
              if (Math.random() < dropChance && s.crates.length < 2) {
                const kinds: PowerUpKind[] =
                  s.tank.hp < s.tank.maxHp
                    ? ['rapid', 'triple', 'repair', 'repair']
                    : ['rapid', 'triple', 'repair'];
                const chosen = kinds[Math.floor(Math.random() * kinds.length)];
                s.crates.push({
                  id: s.nextId++,
                  kind: chosen,
                  x: Math.max(18, Math.min(LOGICAL_WIDTH - 24, p.x + p.width / 2 - 5)),
                  y: p.y + 4,
                  vy: 24,
                  swayPhase: Math.random() * Math.PI * 2,
                  width: 11,
                  height: 12,
                  groundTimer: 6.5,
                });
              }

              s.planes.splice(pi, 1);
            } else {
              retroAudio.playHit();
              spawnExplosion(s, b.x, b.y, 5, ['#fef08a', '#f8fafc'], 0.5);
            }
            break;
          }
        }

        if (bulletConsumed) {
          s.bullets.splice(bi, 1);
        }
      }

      // 8. Bullet vs Bomb Interception + Bomb Movement
      for (let bi = s.bombs.length - 1; bi >= 0; bi--) {
        const bomb = s.bombs[bi];
        bomb.blinkTimer += dt * 10;
        bomb.vy += 84 * dt; // gravity
        bomb.x += bomb.vx * dt;
        bomb.y += bomb.vy * dt;

        // Check bullet interception
        let intercepted = false;
        for (let bu = s.bullets.length - 1; bu >= 0; bu--) {
          const b = s.bullets[bu];
          if (
            b.x + 2 >= bomb.x - 1 &&
            b.x - 2 <= bomb.x + bomb.width + 1 &&
            b.y + 2 >= bomb.y - 1 &&
            b.y - 2 <= bomb.y + bomb.height + 1
          ) {
            intercepted = true;
            s.bullets.splice(bu, 1);
            s.shotsHit += 1;
            s.score += 25;
            if (s.score > s.highScore) s.highScore = s.score;
            retroAudio.playHit();
            spawnExplosion(s, bomb.x + 2, bomb.y + 3, 7, ['#fde047', '#fb923c', '#e2e8f0'], 0.65);
            spawnFloatingText(s, bomb.x, bomb.y - 4, '+25', '#bae6fd');
            break;
          }
        }
        if (intercepted) {
          s.bombs.splice(bi, 1);
          continue;
        }

        // Check tank collision
        const tankLeft = s.tank.x - 11;
        const tankRight = s.tank.x + 11;
        const tankTop = s.tank.y - 10;
        if (
          bomb.x + bomb.width >= tankLeft &&
          bomb.x <= tankRight &&
          bomb.y + bomb.height >= tankTop &&
          bomb.y <= s.tank.y
        ) {
          s.bombs.splice(bi, 1);
          damageTank(s);
          continue;
        }

        // Hit ground
        if (bomb.y + bomb.height >= GROUND_Y) {
          spawnExplosion(s, bomb.x + 2, GROUND_Y - 1, 7, ['#a16207', '#f97316', '#cbd5e1'], 0.6);
          s.bombs.splice(bi, 1);
        }
      }

      // 9. Power-Up Crates
      for (let ci = s.crates.length - 1; ci >= 0; ci--) {
        const c = s.crates[ci];
        const onGround = c.y + c.height >= GROUND_Y;
        if (!onGround) {
          c.swayPhase += dt * 3;
          c.y = Math.min(GROUND_Y - c.height, c.y + c.vy * dt);
          c.x = Math.max(8, Math.min(LOGICAL_WIDTH - 18, c.x + Math.sin(c.swayPhase) * 10 * dt));
        } else {
          c.groundTimer -= dt;
          if (c.groundTimer <= 0) {
            s.crates.splice(ci, 1);
            continue;
          }
        }

        // Collect with tank
        const tankLeft = s.tank.x - 13;
        const tankRight = s.tank.x + 13;
        const tankTop = s.tank.y - 12;
        if (
          c.x + c.width >= tankLeft &&
          c.x <= tankRight &&
          c.y + c.height >= tankTop &&
          c.y <= s.tank.y
        ) {
          retroAudio.playPowerUp();
          if (c.kind === 'repair') {
            if (s.tank.hp < s.tank.maxHp) {
              s.tank.hp += 1;
              spawnFloatingText(s, s.tank.x, s.tank.y - 18, 'NAPRAWA +1', '#4ade80');
            } else {
              s.score += 250;
              if (s.score > s.highScore) s.highScore = s.score;
              spawnFloatingText(s, s.tank.x, s.tank.y - 18, '+250 BONUS', '#4ade80');
            }
          } else if (c.kind === 'rapid') {
            s.tank.activePowerUp = 'rapid';
            s.tank.powerUpTimer = 8.5;
            spawnFloatingText(s, s.tank.x, s.tank.y - 18, 'SZYBKI OGIEŃ!', '#fde047');
          } else {
            s.tank.activePowerUp = 'triple';
            s.tank.powerUpTimer = 8.5;
            spawnFloatingText(s, s.tank.x, s.tank.y - 18, 'POTRÓJNE DZIAŁO!', '#7dd3fc');
          }
          s.crates.splice(ci, 1);
        }
      }

      // 10. Particles & Floating Text
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          s.particles.splice(i, 1);
          continue;
        }
        pt.vy += pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }

      for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
        const ft = s.floatingTexts[i];
        ft.life -= dt;
        if (ft.life <= 0) {
          s.floatingTexts.splice(i, 1);
          continue;
        }
        ft.y += ft.vy * dt;
      }

      hudEmitAccum += dt;
      if (hudEmitAccum >= 0.08) {
        hudEmitAccum = 0;
        emitHud(s);
      }
    };

    const renderScene = (ctx: CanvasRenderingContext2D) => {
      const s = engineRef.current;
      const theme = getSkyTheme(s.wave);

      ctx.save();
      if (s.shakeTimer > 0) {
        const dx = Math.round((Math.random() * 2 - 1) * s.shakeIntensity);
        const dy = Math.round((Math.random() * 2 - 1) * s.shakeIntensity);
        ctx.translate(dx, dy);
      }

      // 1. Dithered Retro Sky Bands
      const bandHeights = [48, 48, 48, GROUND_Y - 144];
      let curY = 0;
      for (let b = 0; b < 4; b++) {
        ctx.fillStyle = theme.bands[b];
        ctx.fillRect(0, curY, LOGICAL_WIDTH, bandHeights[b]);

        // Pixel dither border between bands
        if (b < 3) {
          const seamY = curY + bandHeights[b];
          ctx.fillStyle = theme.bands[b + 1];
          for (let px = 0; px < LOGICAL_WIDTH; px += 2) {
            ctx.fillRect(px, seamY - 2, 1, 1);
            ctx.fillRect(px + 1, seamY - 1, 1, 1);
          }
          ctx.fillStyle = theme.bands[b];
          for (let px = 1; px < LOGICAL_WIDTH; px += 2) {
            ctx.fillRect(px, seamY, 1, 1);
          }
        }
        curY += bandHeights[b];
      }

      // 2. Stars (night) or Retro Sun (day/dusk)
      if (theme.mode === 'night') {
        for (const st of s.stars) {
          const twinkle = Math.sin(s.elapsed * 3 + st.phase) > -0.2;
          if (!twinkle) continue;
          ctx.fillStyle = st.bright ? '#f8fafc' : '#94a3b8';
          ctx.fillRect(st.x, st.y, 1, 1);
        }
        // Crescent Pixel Moon
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(306, 20, 10, 10);
        ctx.fillStyle = theme.bands[0];
        ctx.fillRect(309, 20, 7, 7);
      } else {
        // Pixel Sun
        const sunX = 304;
        const sunY = theme.mode === 'dusk' ? 114 : 26;
        const sunColor = theme.mode === 'dusk' ? '#fde047' : '#fef08a';
        ctx.fillStyle = sunColor;
        ctx.fillRect(sunX + 2, sunY, 10, 14);
        ctx.fillRect(sunX, sunY + 2, 14, 10);
      }

      // 3. Pixel Clouds
      for (const cloud of s.clouds) {
        drawCloudSprite(
          ctx,
          cloud.x,
          cloud.y,
          cloud.variant,
          theme.mode === 'dusk',
          theme.mode === 'night'
        );
      }

      // 4. Stepped Pixel Mountains (Parallax Backdrop)
      ctx.fillStyle = theme.mountainFar;
      for (let x = 0; x < LOGICAL_WIDTH; x += 4) {
        const h =
          Math.floor(
            18 +
              Math.sin(x * 0.035) * 11 +
              Math.cos(x * 0.08) * 6
          );
        ctx.fillRect(x, GROUND_Y - h, 4, h);
      }
      ctx.fillStyle = theme.mountainNear;
      for (let x = 0; x < LOGICAL_WIDTH; x += 3) {
        const h =
          Math.floor(
            10 +
              Math.cos(x * 0.045 + 1.2) * 7 +
              Math.sin(x * 0.11) * 4
          );
        ctx.fillRect(x, GROUND_Y - h, 3, h);
      }

      // 5. Pixel Ground Terrain
      ctx.fillStyle = theme.grassTop;
      ctx.fillRect(0, GROUND_Y, LOGICAL_WIDTH, 3);
      ctx.fillStyle = theme.grassMid;
      ctx.fillRect(0, GROUND_Y + 3, LOGICAL_WIDTH, 3);
      // Grass blades
      ctx.fillStyle = theme.grassTop;
      for (let gx = 4; gx < LOGICAL_WIDTH; gx += 11) {
        ctx.fillRect(gx, GROUND_Y - 1, 1, 1);
        ctx.fillRect(gx + 3, GROUND_Y - 1, 2, 1);
      }
      // Soil + Pixel Pebbles
      ctx.fillStyle = theme.dirt;
      ctx.fillRect(0, GROUND_Y + 6, LOGICAL_WIDTH, LOGICAL_HEIGHT - (GROUND_Y + 6));
      ctx.fillStyle = theme.dirtDark;
      for (let px = 6; px < LOGICAL_WIDTH; px += 14) {
        ctx.fillRect(px, GROUND_Y + 10, 3, 2);
        ctx.fillRect(px + 7, GROUND_Y + 17, 2, 2);
      }

      // 6. Power-Up Crates
      for (const crate of s.crates) {
        const onGround = crate.y + crate.height >= GROUND_Y;
        if (onGround && crate.groundTimer < 2 && Math.floor(crate.groundTimer * 10) % 2 === 0) {
          continue;
        }
        drawPowerUpCrate(ctx, crate.kind, crate.x, crate.y, onGround);
      }

      // 7. Player Tank + Aim Sight Dots
      const { muzzleX, muzzleY } = drawTankSprite(
        ctx,
        s.tank.x,
        s.tank.y,
        s.tank.facing,
        s.tank.elevationDeg,
        s.tank.treadPhase,
        s.tank.recoilOffset,
        s.tank.muzzleFlashTimer,
        s.tank.invulnTimer
      );
      s.muzzleX = muzzleX;
      s.muzzleY = muzzleY;

      if (gameStateRef.current === 'PLAYING') {
        const rad = (s.tank.elevationDeg * Math.PI) / 180;
        const dx = s.tank.facing * Math.cos(rad);
        const dy = -Math.sin(rad);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
        for (let step = 1; step <= 3; step++) {
          const sx = Math.round(muzzleX + dx * (step * 7));
          const sy = Math.round(muzzleY + dy * (step * 7));
          ctx.fillRect(sx, sy, 1, 1);
        }
      }

      // 8. Bullets
      for (const b of s.bullets) {
        const bx = Math.round(b.x);
        const by = Math.round(b.y);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(bx - 1, by - 1, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx, by, 1, 1);
      }

      // 9. Enemy Planes
      for (const p of s.planes) {
        drawPlaneSprite(
          ctx,
          p.kind,
          p.x,
          p.y,
          p.dir,
          p.propFrame,
          p.hitFlashTimer > 0,
          p.hp,
          p.maxHp
        );
      }

      // 10. Bombs
      for (const bomb of s.bombs) {
        drawBombSprite(ctx, bomb.x, bomb.y, Math.floor(bomb.blinkTimer) % 2 === 0);
      }

      // 11. Explosions & Particles
      for (const pt of s.particles) {
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      }

      // 12. Floating Score Texts
      ctx.font = 'bold 8px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      for (const ft of s.floatingTexts) {
        const rx = Math.round(ft.x);
        const ry = Math.round(ft.y);
        ctx.fillStyle = '#0f172a';
        ctx.fillText(ft.text, rx + 1, ry + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, rx, ry);
      }

      // 13. Wave Banner inside sky (non-blocking)
      if (s.waveBannerTimer > 0 && gameStateRef.current === 'PLAYING') {
        ctx.font = 'bold 12px "Pixelify Sans", monospace';
        ctx.textAlign = 'center';
        const bannerText = `FALA ${s.wave}`;
        ctx.fillStyle = '#0f172a';
        ctx.fillText(bannerText, LOGICAL_WIDTH / 2 + 1, 51);
        ctx.fillStyle = '#fde047';
        ctx.fillText(bannerText, LOGICAL_WIDTH / 2, 50);
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      stepSimulation(dt);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          renderScene(ctx);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onGameOver, onHudUpdate, touchInputRef]);

  return (
    <div className="relative w-full aspect-[360/216] bg-[#090d16] rounded-md overflow-hidden border border-slate-700/80 shadow-2xl select-none">
      <canvas
        ref={canvasRef}
        width={LOGICAL_WIDTH}
        height={LOGICAL_HEIGHT}
        className="w-full h-full block pixel-canvas"
      />
      {scanlines && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 crt-scanlines opacity-35"
        />
      )}
    </div>
  );
};
