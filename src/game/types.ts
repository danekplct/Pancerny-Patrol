export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type PlaneKind = 'scout' | 'jet' | 'bomber';

export type PowerUpKind = 'rapid' | 'triple' | 'repair';

export interface HudSnapshot {
  score: number;
  highScore: number;
  hp: number;
  maxHp: number;
  wave: number;
  planesDestroyed: number;
  shotsFired: number;
  shotsHit: number;
  combo: number;
  activePowerUp: PowerUpKind | null;
  powerUpTimeLeft: number; // seconds
  barrelAngleDeg: number; // 25..90
}

export interface TankState {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  facing: 1 | -1;
  elevationDeg: number; // 28 = low forward, 90 = straight up
  hp: number;
  maxHp: number;
  invulnTimer: number;
  fireCooldown: number;
  recoilOffset: number;
  muzzleFlashTimer: number;
  treadPhase: number;
  activePowerUp: PowerUpKind | null;
  powerUpTimer: number;
}

export interface Bullet {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface Plane {
  id: number;
  kind: PlaneKind;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  dir: 1 | -1;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  points: number;
  bombTimer: number;
  hitFlashTimer: number;
  bobPhase: number;
  propFrame: number;
}

export interface Bomb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  blinkTimer: number;
}

export interface PowerUpCrate {
  id: number;
  kind: PowerUpKind;
  x: number;
  y: number;
  vy: number;
  swayPhase: number;
  width: number;
  height: number;
  groundTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Cloud {
  x: number;
  y: number;
  speed: number;
  variant: 0 | 1 | 2;
}

export interface Star {
  x: number;
  y: number;
  phase: number;
  bright: boolean;
}
