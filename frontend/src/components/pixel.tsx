// The pixel art of Ganit Quest, drawn in code. A sprite is rows of characters, one per pixel ('.' is empty),
// turned into one SVG path per colour. Clouds and hills are worked out from circles, so they stay round.
// Sprites only scale by whole numbers: anything else would blur the pixels.
import { useId, type CSSProperties } from 'react';

/** The sprites' own colours. They match the tokens at the top of index.css. */
const C = {
  ink: '#181425',
  gold: '#ffcc33', goldHi: '#fff2a8', goldLo: '#e08a12',
  silver: '#e4e8f2', silverLo: '#9aa3b8',
  bronze: '#e8a065', bronzeLo: '#a35a24',
  green: '#46c35a', greenHi: '#a4f08f', greenLo: '#23853a',
  woodHi: '#e0924a', wood: '#b0601e', woodLo: '#6e3410',
  brickHi: '#f2a05a', brick: '#cf651f', brickLo: '#a14310', mortar: '#4a1a04',
  red: '#e8403c', sky: '#5c94fc',
  cloud: '#ffffff', cloudLo: '#bcd6ff', far: '#d9e8ff', farLo: '#a9c8ff',
} as const;

export interface Art { w: number; h: number; layers: [fill: string, d: string][] }

/** Rows of characters to SVG paths. A character missing from the palette is empty. */
export function draw(rows: readonly string[], palette: Record<string, string>): Art {
  const paths = new Map<string, string>();
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      let end = x + 1;
      while (end < row.length && row[end] === row[x]) end++;
      const fill = palette[row[x]];
      if (fill) paths.set(fill, `${paths.get(fill) ?? ''}M${x} ${y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });
  return { w: Math.max(...rows.map(r => r.length)), h: rows.length, layers: [...paths] };
}

/** Frames of the same size side by side, for frame-by-frame animation. */
const strip = (frames: readonly (readonly string[])[], palette: Record<string, string>) => {
  const w = Math.max(...frames[0].map(r => r.length));
  return draw(frames[0].map((_, y) => frames.map(f => f[y].padEnd(w, '.')).join('')), palette);
};

type Circle = readonly [cx: number, cy: number, r: number];

/** A round shape from circles, with an ink edge and a shaded underside. */
function blob(w: number, h: number, circles: readonly Circle[], palette: Record<string, string>, grounded = false) {
  const inside = (x: number, y: number) =>
    x >= 0 && x < w && y >= 0 && y < h && circles.some(([cx, cy, r]) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r);
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) row += '.';
      else if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || (!grounded && !inside(x, y + 1))) row += 'K';
      else if (!grounded && !inside(x, y + 3)) row += 'S';
      else if (!inside(x, y - 2) && x < w / 2) row += 'H';
      else row += 'F';
    }
    rows.push(row);
  }
  return draw(rows, palette);
}

/** A hill standing on the ground: half an ellipse with a light rim and a few dark spots. */
function hill(w: number, h: number, spots: readonly (readonly [number, number])[]) {
  const rx = w / 2;
  const inside = (x: number, y: number) => x >= 0 && x < w && y >= 0 && y < h && ((x + 0.5 - rx) / rx) ** 2 + ((y + 0.5 - h) / h) ** 2 <= 1;
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      const spot = spots.some(([sx, sy]) => (x === sx || x === sx + 1) && y >= sy && y < sy + 3);
      if (!inside(x, y)) row += '.';
      else if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1)) row += 'K';
      else if (spot) row += 'D';
      else if (!inside(x, y - 2) && x < rx) row += 'H';
      else row += 'F';
    }
    rows.push(row);
  }
  return draw(rows, { K: C.ink, F: C.green, H: C.greenHi, D: C.greenLo });
}

// ── Coins ────────────────────────────────────────────────

const COIN_FRONT = [
  '....KKKK....',
  '..KKHHYYKK..',
  '.KHHYYYYYOK.',
  '.KHYYYYYYOK.',
  'KHYYYOHYYYOK',
  'KHYYYOHYYYOK',
  'KHYYYOHYYYOK',
  'KHYYYOHYYYOK',
  'KHYYYOHYYYOK',
  'KHYYYOHYYYOK',
  'KHYYYOHYYYOK',
  'KHYYYOHYYYOK',
  '.KHYYYYYYOK.',
  '.KYYYYYYOOK.',
  '..KKYYOOKK..',
  '....KKKK....',
];
const COIN_TURN = [
  '....KKKK....',
  '...KHYYOK...',
  '..KHYYYYOK..',
  '..KHYYYYOK..',
  '..KHYOHYOK..',
  '..KHYOHYOK..',
  '..KHYOHYOK..',
  '..KHYOHYOK..',
  '..KHYOHYOK..',
  '..KHYOHYOK..',
  '..KHYOHYOK..',
  '..KHYOHYOK..',
  '..KHYYYYOK..',
  '..KYYYYOOK..',
  '...KYYOOK...',
  '....KKKK....',
];
const COIN_EDGE = [
  '.....KK.....',
  ...Array.from({ length: 14 }, () => '....KHOK....'),
  '.....KK.....',
];
const COIN_PAL = { K: C.ink, Y: C.gold, H: C.goldHi, O: C.goldLo };

/** Front, turning, edge on, turning back: four frames of a spinning coin. */
const COIN_SPIN = strip([COIN_FRONT, COIN_TURN, COIN_EDGE, COIN_TURN], COIN_PAL);

// ── Treasure ─────────────────────────────────────────────

const CHEST_PAL = { K: C.ink, b: C.woodHi, B: C.wood, D: C.woodLo, G: C.gold, g: C.goldLo, Y: C.gold, H: C.goldHi, O: C.goldLo };

export const CHEST = draw([
  '..KKKKKKKKKKKK..',
  '.KbbbbbbbbbbbbK.',
  'KbBBBBBBBBBBBBDK',
  'KBBBBBBBBBBBBBDK',
  'KGGGGGGKKGGGGGGK',
  'KgggggKGGKgggggK',
  'KBBBBBKGgKBBBBDK',
  'KBBBBBBKKBBBBBDK',
  'KBBBBBBBBBBBBBDK',
  'KBBBBBBBBBBBBBDK',
  'KGGGGGGGGGGGGGGK',
  'KDDDDDDDDDDDDDDK',
  '.KKKKKKKKKKKKKK.',
], CHEST_PAL);

export const CHEST_OPEN = draw([
  '..KKKKKKKKKKKK..',
  '.KbbbbbbbbbbbbK.',
  '.KBBBBBBBBBBBBK.',
  '.KDDDDDDDDDDDDK.',
  'KKYYHYYYYHYYYYKK',
  'KYYYYYOYYYYYOYYK',
  'KGGGGGGKKGGGGGGK',
  'KgggggKGGKgggggK',
  'KBBBBBKGgKBBBBDK',
  'KBBBBBBKKBBBBBDK',
  'KBBBBBBBBBBBBBDK',
  'KGGGGGGGGGGGGGGK',
  'KDDDDDDDDDDDDDDK',
  '.KKKKKKKKKKKKKK.',
], CHEST_PAL);

const CROWN_ROWS = [
  '.K...KK...K.',
  'KYK.KYYK.KYK',
  'KYYKYYYYKYYK',
  'KYYYYYYYYYYK',
  'KYRYYBBYYRYK',
  'KYYYYYYYYYYK',
  'KOOOOOOOOOOK',
  'KKKKKKKKKKKK',
];
/** First, second and third place. */
export const CROWNS = [
  draw(CROWN_ROWS, { K: C.ink, Y: C.gold, O: C.goldLo, R: C.red, B: C.sky }),
  draw(CROWN_ROWS, { K: C.ink, Y: C.silver, O: C.silverLo, R: C.red, B: C.sky }),
  draw(CROWN_ROWS, { K: C.ink, Y: C.bronze, O: C.bronzeLo, R: C.red, B: C.sky }),
] as const;

// ── Explorers, who stand on the leaderboard's podium ─────

const EXPLORER = [
  '....KKKKKK....',
  '...KhBBBBBK...',
  '...KTTTTTTK...',
  '.KKhBBBBBBBKK.',
  'KhBBBBBBBBBBBK',
  '.KKFFFFFFFFKK.',
  '..KFFKFFKFFK..',
  '..KFFKFFKFFK..',
  '..KFFFFFFFfK..',
  '...KfFFFFfK...',
  '..KTTTTTTTTK..',
  '.KTTTTTTTTTTK.',
  '.KFKTTTTTTKFK.',
  '.KKKDDYYDDKKK.',
  '..KPPPPPPPPK..',
  '..KPPKKKKPPK..',
  '..KPPK..KPPK..',
  '.KDDDK..KDDDK.',
  '.KKKKK..KKKKK.',
];
/** The same explorer with both arms up. */
const EXPLORER_WON = [
  '......KKKKKK......',
  '.KKK.KhBBBBBK.KKK.',
  '.KFK.KTTTTTTK.KFK.',
  '.KFKKhBBBBBBBKKFK.',
  '.KTKhBBBBBBBBBKTK.',
  '.KTKKFFFFFFFFKKTK.',
  '.KTKKFFKFFKFFKKTK.',
  '.KTTKFFKFFKFFKTTK.',
  '..KTKFFFFFFFfKTK..',
  '..KTTKfFFFFfKTTK..',
  '...KTTTTTTTTTTK...',
  '....KTTTTTTTTK....',
  '....KTTTTTTTTK....',
  '....KDDDYYDDDK....',
  '....KPPPPPPPPK....',
  '....KPPKKKKPPK....',
  '....KPPK..KPPK....',
  '...KDDDK..KDDDK...',
  '...KKKKK..KKKKK...',
];
/** Shirts match the avatars' colours (.avatar--c0 to c5 in index.css); the last one, gold, is you. */
const SHIRTS = ['#2f4fc4', '#b8282a', '#23803a', '#b35a00', '#1b7f86', '#b0306a', C.gold];
export const YOUR_SHIRT = SHIRTS.length - 1;
const dress = (rows: readonly string[]) => SHIRTS.map(T =>
  draw(rows, { K: C.ink, h: C.woodHi, B: C.wood, D: C.woodLo, F: '#f3c08c', f: '#d9965c', T, Y: C.gold, P: '#4a5a8c' }));
export const EXPLORERS = dress(EXPLORER);
export const WINNERS = dress(EXPLORER_WON);

// ── The world: clouds, hills, a bush, a pipe and the ground ──

const NEAR = { K: C.ink, F: C.cloud, H: C.cloud, S: C.cloudLo };
const FAR = { K: C.farLo, F: C.far, H: C.far, S: C.farLo };
const BUSH_PAL = { K: C.ink, F: C.green, H: C.greenHi, S: C.greenLo };

const CLOUD_BIG: Circle[] = [[8, 10, 5], [16, 7.5, 7], [25, 9, 6], [30, 11, 3.6]];
const CLOUD_MID: Circle[] = [[7, 8.5, 4.5], [13, 6.5, 6.5], [20, 8, 5], [24, 9.5, 3.5]];
const CLOUD_SMALL: Circle[] = [[7, 7, 4.5], [12, 5.5, 5.5], [17, 7.5, 3.5]];

const CLOUDS = {
  big: blob(34, 15, CLOUD_BIG, NEAR),
  mid: blob(28, 13, CLOUD_MID, NEAR),
  small: blob(21, 11, CLOUD_SMALL, NEAR),
  farMid: blob(28, 13, CLOUD_MID, FAR),
  farSmall: blob(21, 11, CLOUD_SMALL, FAR),
};

const HILL_BIG = hill(40, 19, [[13, 8], [24, 11], [17, 14]]);
const HILL_SMALL = hill(24, 11, [[9, 5], [14, 7]]);
const BUSH = blob(30, 9, [[6, 8, 5], [13, 6.5, 6.5], [21, 7.5, 5.5], [26, 9, 4]], BUSH_PAL, true);
const PIPE = draw([
  'KKKKKKKKKKKKKKKKKK',
  'KHLLFFFFFFFFFDFDDK',
  'KHLLFFFFFFFFFDFDDK',
  'KHLLFFFFFFFFFDFDDK',
  'KKKKKKKKKKKKKKKKKK',
  ...Array.from({ length: 12 }, () => '.KHLLFFFFFFFDFDDK.'),
], { K: C.ink, H: C.greenHi, L: '#7fdc7a', F: C.green, D: C.greenLo });

const GRASS_ROWS = [
  'KKKKKKKKKKKKKKKK',
  'LLLLLLLLLLLLLLLL',
  'GGGLGGGGGGGLGGGG',
  'GGGGGGGGGGGGGGGG',
  'DGGDDGGGDGDDGGGD',
];
const BRICK_ROWS = [
  'MMMMMMMMMMMMMMMM',
  'HHHHHHHMHHHHHHHM',
  'HBBBBBBMHBBBBBBM',
  'HBBBBBBMHBBBBBBM',
  'HBBBBBBMHBBBBBBM',
  'HSSSSSSMHSSSSSSM',
  'MMMMMMMMMMMMMMMM',
  'HHHMHHHHHHHMHHHH',
  'BBBMHBBBBBBMHBBB',
  'BBBMHBBBBBBMHBBB',
  'BBBMHBBBBBBMHBBB',
  'SSSMHSSSSSSMHSSS',
];
const SOIL_PAL = { K: C.ink, L: C.greenHi, G: C.green, D: C.greenLo, M: C.mortar, H: C.brickHi, B: C.brick, S: C.brickLo };
const GROUND = draw([...GRASS_ROWS, ...BRICK_ROWS], SOIL_PAL);
const GRASS = draw(GRASS_ROWS, SOIL_PAL);
const BRICKS = draw(BRICK_ROWS, SOIL_PAL);

// ── Components ───────────────────────────────────────────

export function Sprite({ art, scale = 1, className, style }: { art: Art; scale?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg
      className={className} style={style} width={art.w * scale} height={art.h * scale} viewBox={`0 0 ${art.w} ${art.h}`}
      shapeRendering="crispEdges" aria-hidden focusable="false"
    >
      {art.layers.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  );
}

/**
 * A still coin, the mark for points. It holds the four spin frames and shows the first, so a hover
 * can turn it over once by stepping through them (`.coin__frames` in index.css) and never scales the pixels.
 */
export const Coin = ({ scale = 1 }: { scale?: number }) => (
  <span className="coin" style={{ width: 12 * scale, height: 16 * scale }} aria-hidden>
    <Sprite art={COIN_SPIN} scale={scale} className="coin__frames" />
  </span>
);

/** A coin that spins and floats. `jumping` makes it hop once, like one knocked out of a block. */
export function SpinCoin({ scale = 2, jumping = false, onLanded }: { scale?: number; jumping?: boolean; onLanded?: () => void }) {
  return (
    <span className={`coin-spin${jumping ? ' is-jumping' : ''}`} style={{ width: 12 * scale, height: 16 * scale }} aria-hidden>
      <span className="coin-spin__shadow" />
      <span className="coin-spin__bob" onAnimationEnd={e => { if (e.animationName === 'coin-jump') onLanded?.(); }}>
        <Sprite art={COIN_SPIN} scale={scale} className="coin-spin__frames" />
      </span>
    </span>
  );
}

/** An amount of points: a coin and the number. Screen readers hear "150 points". */
export function Coins({ value, sign = '', scale = 1, className = '' }: { value: number; sign?: '+' | ''; scale?: number; className?: string }) {
  return (
    <span className={`coins ${className}`}>
      <Coin scale={scale} />
      <span>{sign}{value.toLocaleString()}<span className="sr-only"> points</span></span>
    </span>
  );
}

// Clouds sit in a strip 1200px wide that repeats; the layer slides one strip to the left and starts again
const NEAR_CLOUDS: [Art, number, number][] = [[CLOUDS.big, 40, 130], [CLOUDS.small, 470, 290], [CLOUDS.mid, 760, 96], [CLOUDS.small, 1060, 220]];
const FAR_CLOUDS: [Art, number, number][] = [[CLOUDS.farSmall, 250, 200], [CLOUDS.farMid, 620, 360], [CLOUDS.farSmall, 960, 150]];

const Strip = ({ clouds, scale }: { clouds: [Art, number, number][]; scale: number }) => (
  <div className="world__strip">
    {clouds.map(([art, left, top], i) => <Sprite key={i} art={art} scale={scale} style={{ left, top }} />)}
  </div>
);

/** The sky behind every page, with clouds drifting by. */
export function World() {
  return (
    <div className="world" aria-hidden>
      <div className="world__layer world__layer--far">{[0, 1, 2].map(i => <Strip key={i} clouds={FAR_CLOUDS} scale={2} />)}</div>
      <div className="world__layer world__layer--near">{[0, 1, 2].map(i => <Strip key={i} clouds={NEAR_CLOUDS} scale={3} />)}</div>
    </div>
  );
}

const S = 3; // the ground's pixels are 3px

/** Art repeated to fill its box. */
function Tiled({ art, className, height }: { art: Art; className?: string; height: number | string }) {
  const id = `tile-${useId().replace(/[^\w-]/g, '')}`;
  return (
    <svg className={className} width="100%" height={height} shapeRendering="crispEdges" aria-hidden focusable="false">
      <defs>
        <pattern id={id} width={art.w} height={art.h} patternUnits="userSpaceOnUse" patternTransform={`scale(${S})`}>
          {art.layers.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Grass on bricks, filling the box it is put in: a step of the podium, or the floor under it. */
export const Soil = () => (
  <span className="soil" aria-hidden>
    <Tiled art={GRASS} height={GRASS.h * S} />
    <Tiled art={BRICKS} height="100%" className="soil__bricks" />
  </span>
);

/** The end of the level: hills, a bush and a pipe on grass and bricks. */
export function Ground({ className = '' }: { className?: string }) {
  return (
    <div className={`ground ${className}`} aria-hidden>
      <Sprite art={HILL_BIG} scale={S} className="ground__thing" style={{ left: '3%' }} />
      <Sprite art={BUSH} scale={S} className="ground__thing" style={{ left: '27%' }} />
      <Sprite art={HILL_SMALL} scale={S} className="ground__thing" style={{ left: '55%' }} />
      <Sprite art={PIPE} scale={S} className="ground__thing ground__pipe" style={{ right: '7%' }} />
      <Tiled art={GROUND} height={GROUND.h * S} className="ground__soil" />
    </div>
  );
}
