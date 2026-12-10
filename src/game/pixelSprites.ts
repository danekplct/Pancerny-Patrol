import { PlaneKind, PowerUpKind } from './types';

type Palette = Record<string, string>;

function drawPixelMatrix(
  ctx: CanvasRenderingContext2D,
  matrix: string[],
  palette: Palette,
  x: number,
  y: number,
  flipX = false,
  flashWhite = false
): void {
  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 0;
  const rx = Math.round(x);
  const ry = Math.round(y);

  for (let r = 0; r < rows; r++) {
    const rowStr = matrix[r];
    for (let c = 0; c < cols; c++) {
      const ch = rowStr[c];
      if (ch === '.') continue;
      const color = flashWhite ? '#ffffff' : palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      const drawCol = flipX ? cols - 1 - c : c;
      ctx.fillRect(rx + drawCol, ry + r, 1, 1);
    }
  }
}

// ---------------------------------------------------------------------------
// TANK SPRITE (24 x 11 chassis + wheels, barrel drawn dynamically in pixels)
// ---------------------------------------------------------------------------
const TANK_PALETTE: Palette = {
  O: '#141a10', // dark outline
  D: '#2f4520', // dark olive
  M: '#4d6b2c', // main olive green
  L: '#749c42', // highlight olive
  Y: '#cbd5a1', // hatch/detail highlight
  T: '#272c2e', // tread rubber
  W: '#586066', // wheel steel
  H: '#8b969e', // wheel hub
};

const TANK_BODY_FRAME_0 = [
  '.......OOOOOOOOOO.......',
  '......OLLLLMMMMDDO......',
  '......OMMMYYYYMDDO......',
  '..OOOOOOOOOOOOOOOOOOOO..',
  '.OLLLLMMMMMMMMMMMMMDDDO.',
  '.OMMMMMMMMMMMMMMMMMDDDO.',
  'OOTTTTTTTTTTTTTTTTTTTTOO',
  'OTWHWTTWHWTTWHWTTWHWTTWO',
  'OTWWWTTWWWTTWWWTTWWWTTWO',
  '.OOOOOOOOOOOOOOOOOOOOOO.',
];

const TANK_BODY_FRAME_1 = [
  '.......OOOOOOOOOO.......',
  '......OLLLLMMMMDDO......',
  '......OMMMYYYYMDDO......',
  '..OOOOOOOOOOOOOOOOOOOO..',
  '.OLLLLMMMMMMMMMMMMMDDDO.',
  '.OMMMMMMMMMMMMMMMMMDDDO.',
  'OOTTTTTTTTTTTTTTTTTTTTOO',
  'OTWHWTTWHWTTWHWTTWHWTTWO',
  'OTHHHTTWHWTTWHWTTWHWTTHO',
  '.OOOOOOOOOOOOOOOOOOOOOO.',
];

export function drawTankSprite(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  groundY: number,
  facing: 1 | -1,
  elevationDeg: number,
  treadPhase: number,
  recoilOffset: number,
  muzzleFlashTimer: number,
  invulnTimer: number
): { muzzleX: number; muzzleY: number } {
  // Blink during invulnerability
  if (invulnTimer > 0 && Math.floor(invulnTimer * 16) % 2 === 0) {
    // Still compute muzzle coords so firing works seamlessly
    const rad = (elevationDeg * Math.PI) / 180;
    const pivotX = centerX;
    const pivotY = groundY - 9;
    return {
      muzzleX: pivotX + facing * Math.cos(rad) * 12,
      muzzleY: pivotY - Math.sin(rad) * 12,
    };
  }

  const rad = (elevationDeg * Math.PI) / 180;
  const pivotX = Math.round(centerX);
  const pivotY = Math.round(groundY - 9);
  const barrelLen = 12 - Math.round(recoilOffset);

  // Draw pixel barrel using Bresenham-style pixel stepping
  const dirX = facing * Math.cos(rad);
  const dirY = -Math.sin(rad);

  // Barrel outline + core
  for (let i = 2; i <= barrelLen; i++) {
    const px = Math.round(pivotX + dirX * i);
    const py = Math.round(pivotY + dirY * i);
    ctx.fillStyle = '#141a10';
    ctx.fillRect(px - 1, py - 1, 3, 3);
  }
  for (let i = 2; i <= barrelLen; i++) {
    const px = Math.round(pivotX + dirX * i);
    const py = Math.round(pivotY + dirY * i);
    ctx.fillStyle = i > barrelLen - 2 ? '#a3b18a' : '#587833';
    ctx.fillRect(px, py, 2, 2);
  }

  const muzzleX = pivotX + dirX * (barrelLen + 1);
  const muzzleY = pivotY + dirY * (barrelLen + 1);

  // Muzzle flash
  if (muzzleFlashTimer > 0) {
    const mx = Math.round(muzzleX);
    const my = Math.round(muzzleY);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(mx - 2, my - 2, 4, 4);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(mx - 3, my, 1, 1);
    ctx.fillRect(mx + 2, my, 1, 1);
    ctx.fillRect(mx, my - 3, 1, 1);
    ctx.fillRect(mx, my + 2, 1, 1);
  }

  // Draw tank chassis over barrel base
  const frame = Math.floor(treadPhase) % 2 === 0 ? TANK_BODY_FRAME_0 : TANK_BODY_FRAME_1;
  drawPixelMatrix(
    ctx,
    frame,
    TANK_PALETTE,
    Math.round(centerX - 12),
    Math.round(groundY - 10),
    facing === -1,
    false
  );

  return { muzzleX, muzzleY };
}

// ---------------------------------------------------------------------------
// ENEMY AIRPLANE SPRITES (Facing RIGHT by default, flipped when dir === -1)
// ---------------------------------------------------------------------------
const SCOUT_PALETTE: Palette = {
  O: '#111827',
  G: '#38bdf8',
  B: '#0284c7',
  D: '#0369a1',
  C: '#fef08a',
  R: '#ef4444',
  P: '#e2e8f0',
};

const SCOUT_FRAME_0 = [
  '.....OOO............',
  '....OGGGO...........',
  '..OOOOBBBOOOOO......',
  '.ORBBBBCCBBBBBOO....',
  'ORBBBBBBBBBBBBBBOP..',
  '.OOOOOOOOOOOOOOOOP..',
  '.....OBBBO..........',
  '......OOO...........',
];

const SCOUT_FRAME_1 = [
  '.....OOO............',
  '....OGGGO...........',
  '..OOOOBBBOOOOO......',
  '.ORBBBBCCBBBBBOO.P..',
  'ORBBBBBBBBBBBBBBO...',
  '.OOOOOOOOOOOOOOO.P..',
  '.....OBBBO..........',
  '......OOO...........',
];

const JET_PALETTE: Palette = {
  O: '#18181b',
  R: '#ef4444',
  D: '#b91c1c',
  L: '#fca5a5',
  C: '#bae6fd',
  S: '#cbd5e1',
  F: '#fb923c',
  Y: '#fde047',
};

const JET_SPRITE = [
  '....OOO................',
  '...ORLLO...............',
  '...ORRRROOOOOOOOO......',
  'YFORRRRRRRCCCCRRRROO...',
  'FYORRRRRRRRRRRRRRRRRRO.',
  '...ODDDDDDDDDDDDDDOO...',
  '.....ODDDDO............',
  '......OOOO.............',
];

const BOMBER_PALETTE: Palette = {
  O: '#0f172a',
  S: '#64748b',
  L: '#94a3b8',
  D: '#475569',
  A: '#f59e0b',
  C: '#7dd3fc',
  R: '#dc2626',
  P: '#f8fafc',
};

const BOMBER_SPRITE_0 = [
  '.......OOOOO...................',
  '......OSSSSSO..................',
  '...OOOOLLLLLLOOOOOOO...........',
  '..OALLLSSSSSSCCCCCCSSOOOO......',
  '.OARSSSSSSSSSSSSSSSSSSSSSSOP...',
  '..OODDDDDDDDDDDDDDDDDDDDDDOP...',
  '.......OSSSDDDDOO..............',
  '.......OSSSSSSSO...............',
  '........OOOOOOO................',
];

const BOMBER_SPRITE_1 = [
  '.......OOOOO...................',
  '......OSSSSSO..................',
  '...OOOOLLLLLLOOOOOOO...........',
  '..OALLLSSSSSSCCCCCCSSOOOO..P...',
  '.OARSSSSSSSSSSSSSSSSSSSSSSO....',
  '..OODDDDDDDDDDDDDDDDDDDDDDO.P..',
  '.......OSSSDDDDOO..............',
  '.......OSSSSSSSO...............',
  '........OOOOOOO................',
];

export function drawPlaneSprite(
  ctx: CanvasRenderingContext2D,
  kind: PlaneKind,
  x: number,
  y: number,
  dir: 1 | -1,
  propFrame: number,
  flashWhite: boolean,
  hp: number,
  maxHp: number
): void {
  const frameIdx = Math.floor(propFrame) % 2;

  if (kind === 'scout') {
    drawPixelMatrix(
      ctx,
      frameIdx === 0 ? SCOUT_FRAME_0 : SCOUT_FRAME_1,
      SCOUT_PALETTE,
      x,
      y,
      dir === -1,
      flashWhite
    );
    return;
  }

  if (kind === 'jet') {
    drawPixelMatrix(
      ctx,
      JET_SPRITE,
      JET_PALETTE,
      x,
      y,
      dir === -1,
      flashWhite
    );
    return;
  }

  // Heavy Bomber
  drawPixelMatrix(
    ctx,
    frameIdx === 0 ? BOMBER_SPRITE_0 : BOMBER_SPRITE_1,
    BOMBER_PALETTE,
    x,
    y,
    dir === -1,
    flashWhite
  );

  // Small crisp pixel HP bar above bomber when damaged
  if (hp < maxHp) {
    const barW = 18;
    const bx = Math.round(x + 6);
    const by = Math.round(y - 4);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx - 1, by - 1, barW + 2, 4);
    ctx.fillStyle = '#334155';
    ctx.fillRect(bx, by, barW, 2);
    const fillW = Math.max(1, Math.round((hp / maxHp) * barW));
    ctx.fillStyle = hp === 1 ? '#ef4444' : '#f59e0b';
    ctx.fillRect(bx, by, fillW, 2);
  }
}

// ---------------------------------------------------------------------------
// BOMB & PARACHUTE CRATE SPRITES
// ---------------------------------------------------------------------------
const BOMB_PALETTE: Palette = {
  O: '#0f172a',
  M: '#475569',
  L: '#94a3b8',
  R: '#ef4444',
  Y: '#fde047',
};

const BOMB_SPRITE_0 = [
  '.OOO.',
  '.OMO.',
  'OOMOO',
  'OMLMO',
  'OMMMO',
  '.ORO.',
];

const BOMB_SPRITE_1 = [
  '.OOO.',
  '.OMO.',
  'OOMOO',
  'OMLMO',
  'OMMMO',
  '.OYO.',
];

export function drawBombSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  blink: boolean
): void {
  drawPixelMatrix(
    ctx,
    blink ? BOMB_SPRITE_1 : BOMB_SPRITE_0,
    BOMB_PALETTE,
    x,
    y
  );
}

const PARACHUTE_PALETTE: Palette = {
  O: '#0f172a',
  W: '#f8fafc',
  R: '#ef4444',
  A: '#f59e0b',
  G: '#10b981',
  B: '#38bdf8',
  S: '#94a3b8',
  C: '#b45309',
  L: '#d97706',
};

const PARACHUTE_TOP = [
  '..OOOOOOO..',
  '.OWWRRRWWO.',
  'OWWRRRRRWWO',
  '.O.O...O.O.',
  '..O.....O..',
  '...O...O...',
];

const CRATE_RAPID = [
  '..OOOOOOO..',
  '..OAAAAAO..',
  '..OAOOAAO..',
  '..OAOOAAO..',
  '..OAAAAAO..',
  '..OOOOOOO..',
];

const CRATE_TRIPLE = [
  '..OOOOOOO..',
  '..OBBBBBO..',
  '..OBOBOBO..',
  '..OBBBBBO..',
  '..OBBBBBO..',
  '..OOOOOOO..',
];

const CRATE_REPAIR = [
  '..OOOOOOO..',
  '..OGGGGGO..',
  '..OGWOGGO..',
  '..OWWWGGO..',
  '..OGWOGGO..',
  '..OGGGGGO..',
];

export function drawPowerUpCrate(
  ctx: CanvasRenderingContext2D,
  kind: PowerUpKind,
  x: number,
  y: number,
  onGround: boolean
): void {
  if (!onGround) {
    drawPixelMatrix(ctx, PARACHUTE_TOP, PARACHUTE_PALETTE, x, y);
  }
  const crateSprite =
    kind === 'rapid'
      ? CRATE_RAPID
      : kind === 'triple'
        ? CRATE_TRIPLE
        : CRATE_REPAIR;
  drawPixelMatrix(ctx, crateSprite, PARACHUTE_PALETTE, x, y + 6);
}

// ---------------------------------------------------------------------------
// PIXEL CLOUDS
// ---------------------------------------------------------------------------
const CLOUD_VARIANTS: string[][] = [
  [
    '....OOOO....',
    '..OOWWWWO...',
    '.OWWWWWWWOO.',
    'OWWWWWWWWWWO',
    'SSSSSSSSSSSS',
  ],
  [
    '.....WWWWWW.....',
    '..WWWWWWWWWWWW..',
    'WWWWWWWWWWWWWWWW',
    'SSSSSSSSSSSSSSSS',
  ],
  [
    '...WWWW...',
    '.WWWWWWWW.',
    'SSSSSSSSSS',
  ],
];

export function drawCloudSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  variant: 0 | 1 | 2,
  tintWarm = false,
  tintNight = false
): void {
  const palette: Palette = tintNight
    ? { W: '#334155', S: '#1e293b', O: '#334155' }
    : tintWarm
      ? { W: '#fed7aa', S: '#fdba74', O: '#fed7aa' }
      : { W: '#f8fafc', S: '#cbd5e1', O: '#f8fafc' };

  const matrix = CLOUD_VARIANTS[variant].map((row) => row.replace(/O/g, 'W'));
  drawPixelMatrix(ctx, matrix, palette, x, y);
}
