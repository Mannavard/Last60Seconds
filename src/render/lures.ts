/**
 * The small things about the house (core/lures.ts), drawn over the furniture in its own frame — the wall at
 * the top, the way render/furniture.ts draws it — in the state they are in now. While he handles one, `anim`
 * eases it from how it was to how it is: a picture swings straight, a chair tips over, a photo goes down.
 * `glow`: only what gives off light (a radio's dial, a street light through the window), drawn over the dark.
 */
import type { Lure } from '../core/lures';
import type { LureState } from '../data/lures';
import { TILE_PX } from './mapRenderer';

const T = TILE_PX;
type Ctx = CanvasRenderingContext2D;

const px = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
};

function onPiece(g: Ctx, l: Lure, paint: (g: Ctx, w: number, h: number) => void) {
  const p = l.piece;
  const x = p.x * T, y = p.y * T, w = p.w * T, h = p.h * T;
  const vertical = p.side === 'W' || p.side === 'E';
  const cw = vertical ? h : w;
  const ch = vertical ? w : h;
  const angle = p.side === 'N' ? 0 : p.side === 'S' ? Math.PI : p.side === 'W' ? -Math.PI / 2 : Math.PI / 2;
  g.save();
  g.translate(x + w / 2, y + h / 2);
  g.rotate(angle);
  g.translate(-cw / 2, -ch / 2);
  paint(g, cw, ch);
  g.restore();
}

/**
 * Draws `draw` turned by `deg` around (cx, cy) — pixel by pixel (nearest neighbour), so a crooked picture
 * stays crisp pixel art instead of a blurred, smoothed rectangle.
 */
const turned = (g: Ctx, cx: number, cy: number, deg: number, draw: (q: Ctx) => void) => {
  if (Math.abs(deg) < 0.5) {
    draw(g);
    return;
  }
  const S = 24;
  const src = document.createElement('canvas');
  src.width = src.height = S;
  const sg = src.getContext('2d')!;
  sg.translate(S / 2 - cx, S / 2 - cy);
  draw(sg);
  const a = sg.getImageData(0, 0, S, S);
  const out = sg.createImageData(S, S);
  const r = (-deg * Math.PI) / 180;
  const cos = Math.cos(r), sin = Math.sin(r);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - S / 2, dy = y + 0.5 - S / 2;
      const sx = Math.floor(cos * dx - sin * dy + S / 2), sy = Math.floor(sin * dx + cos * dy + S / 2);
      if (sx < 0 || sy < 0 || sx >= S || sy >= S) continue;
      const i = (sy * S + sx) * 4, j = (y * S + x) * 4;
      for (let c = 0; c < 4; c++) out.data[j + c] = a.data[i + c];
    }
  }
  const dst = document.createElement('canvas');
  dst.width = dst.height = S;
  dst.getContext('2d')!.putImageData(out, 0, 0);
  g.drawImage(dst, Math.round(cx - S / 2), Math.round(cy - S / 2));
};

/** How far a thing is turned in each state (pictures, chairs). */
const TILT: Partial<Record<LureState, number>> = { askew: 13, crooked: -15 };
const tiltOf = (s: LureState) => TILT[s] ?? 0;
/** A chair is the same chair, only turned a little (nearest neighbour, so it stays crisp). */
const CHAIR_TILT: Partial<Record<LureState, number>> = { askew: 17 };
const chairTilt = (s: LureState) => CHAIR_TILT[s] ?? 0;

const chair = (g: Ctx, w: number, h: number, deg: number) => {
  turned(g, w / 2, h / 2, deg, (q) => {
    px(q, '#4a2e18', 2, 1, w - 4, 3);
    px(q, '#7a4e2a', 3, 4, w - 6, h - 6);
  });
};

/**
 * Where on its piece a thing stands (canonical frame: the wall at the top, render/furniture.ts): a free
 * stretch of the top, clear of what the piece's own painter puts there (the dresser's trinkets, the desk's
 * paper and lamp, the coffee table's cup). `x` is the thing's centre, `y` its top row.
 */
function spotOn(l: Lure, w: number, h: number): { x: number; y: number } {
  const a = Math.min(1, Math.max(0, (l.along - 0.2) / 0.6));
  const span = (from: number, to: number) => Math.round(from + a * (to - from));
  switch (l.piece.kind) {
    case 'dresser': return { x: span(9, w - 10), y: 2 };
    case 'desk': return { x: span(12, w - 9), y: 2 };
    case 'nightstand': return { x: Math.round(w / 2), y: 3 };
    case 'coffee': return { x: span(w * 0.5, w - 5), y: Math.round(h / 2) - 2 };
    case 'table': return { x: span(5, w - 6), y: 3 };
    case 'piano': return { x: span(4, w - 5), y: 2 };
    // On the mantel, beside the firebox, never in the fire.
    case 'fireplace': return { x: a < 0.5 ? 2 : w - 3, y: 2 };
    case 'counter': return { x: span(4, w - 4), y: 2 };
    default: return { x: span(Math.round(w * 0.3), Math.round(w * 0.7)), y: 1 };
  }
}

/** A tap's drop falling from the spout: where it is `ms` after it let go (null: gone). */
function dropAt(ms: number): { ripple: boolean } | null {
  if (ms < 130) return { ripple: false };
  if (ms < 300) return { ripple: true };
  return null;
}

/** A vase or a bottle: where it stands now and where it stood (`still`) / will stand (`moved`). */
function placesOf(l: Lure, x: number, y: number, w: number, h: number): { still: { x: number; y: number }; moved: { x: number; y: number } } {
  const sh = x > w / 2 ? -3 : 3;
  const kind = l.piece.kind;
  // On a table he sets the flowers in the middle of it.
  if (l.kind === 'flowers' && (kind === 'table' || kind === 'coffee')) return { still: { x, y }, moved: { x: Math.round(w / 2), y: Math.round(h / 2) - 2 } };
  // On the dresser, the other way round: the bunch started a little off and he puts it where it belongs.
  if (l.kind === 'flowers' && kind === 'dresser') return { still: { x: x + sh, y }, moved: { x, y } };
  // The nightstand is narrow: a bottle moves by a finger, not off the edge.
  if (l.kind === 'perfume' && kind === 'nightstand') return { still: { x: x - 1, y }, moved: { x: x + 1, y } };
  return { still: { x, y }, moved: { x: x + sh, y } };
}

/** One thing, in state `s` (`k` 0..1: how far into the change from `from`, while he handles it). */
function paintOne(g: Ctx, l: Lure, s: LureState, glow: boolean, from?: LureState, k = 1) {
  onPiece(g, l, (g, w, h) => {
    const { x, y } = spotOn(l, w, h);
    const half = from !== undefined && k < 0.5 ? from : s;
    // The nightstand's own lamp makes room: the thing stands where it was.
    if (!glow && l.piece.kind === 'nightstand' && !(l.kind === 'letters' && half === 'gone')) px(g, '#7a4e2a', 3, 2, w - 6, h - 5);
    switch (l.kind) {
      case 'radio': {
        // A small wooden set: a speaker grille on the left, the tuning dial on the right.
        const on = half !== 'off';
        if (glow) {
          if (!on) return;
          px(g, 'rgba(255,176,90,.10)', x, y, 4, 3);
          px(g, 'rgba(255,190,110,.75)', x + 1, y + 1, 2, 1);
          return;
        }
        px(g, '#3a2a1e', x - 3, y, 7, 4);
        px(g, '#5a4030', x - 3, y, 7, 1);
        px(g, '#1c140c', x - 2, y + 1, 3, 2);
        px(g, '#4a3828', x - 2, y + 1, 1, 1);
        px(g, '#4a3828', x, y + 1, 1, 1);
        px(g, '#4a3828', x - 1, y + 2, 1, 1);
        px(g, on ? '#e8a850' : '#4a3a28', x + 1, y + 1, 2, 1);
        px(g, '#c8b090', x + 2, y + 2, 1, 1);
        return;
      }
      case 'tap': {
        if (glow) return;
        // A tap over the bowl, dead centre: a bright body on the wall, a short arm and a nozzle that just
        // hangs over the water. Dripping: a little water lies in the bowl (the drop itself is animated,
        // paintDrips); shut: the bowl is dry.
        const c = Math.round(w / 2);
        px(g, '#f4f6f8', c - 1, 0, 3, 2);
        px(g, '#8a8e94', c - 2, 0, 1, 1);
        px(g, '#8a8e94', c + 2, 0, 1, 1);
        px(g, '#b8bcc2', c - 1, 1, 3, 1);
        px(g, '#f4f6f8', c, 2, 1, 1);
        px(g, '#9a9ea4', c, 3, 1, 1);
        if (half !== 'off') {
          px(g, '#7fb8e0', c - 2, 6, 5, 1);
          px(g, '#a8d4f4', c - 1, 6, 2, 1);
        }
        return;
      }
      case 'gap': {
        // Curtains not quite drawn: a strip of the window shows between them, and at night its light lies
        // across the floor in front. Drawn shut, the strip is gone.
        if (half === 'off') return;
        const fade = from === undefined ? 1 : k < 0.5 ? 1 - k * 2 : 0;
        const cx = Math.max(4, Math.min(w - 5, Math.round(l.along * w)));
        if (glow) {
          px(g, `rgba(255,240,205,${0.55 * fade})`, cx - 1, 5, 4, h - 6);
          for (let i = 0; i < 18; i++) px(g, `rgba(255,234,185,${(0.28 - i * 0.015) * fade})`, cx - 3 - Math.floor(i / 2), h + i, 6 + i, 1);
          return;
        }
        // The curtains pulled apart down to the rod: dark folds either side, the glass between.
        px(g, `rgba(70,12,24,${fade})`, cx - 2, 5, 1, h - 6);
        px(g, `rgba(70,12,24,${fade})`, cx + 3, 5, 1, h - 6);
        px(g, `rgba(143,190,230,${fade})`, cx - 1, 5, 4, h - 6);
        px(g, `rgba(220,236,250,${fade})`, cx, 5, 1, h - 6);
        return;
      }
      case 'alarm': {
        // A round wind-up clock, two bells on top; its hands are luminous, a faint pale tick in the dark.
        // Knocked down it lies the other way up: the grey back of it, the bells at the bottom.
        const down = half === 'down';
        if (glow) {
          if (!down) {
            px(g, 'rgba(232,236,210,.55)', x, y + 1, 1, 2);
            px(g, 'rgba(232,236,210,.55)', x + 1, y + 2, 1, 1);
          }
          return;
        }
        if (down) {
          px(g, '#7a7a86', x - 1, y, 3, 5);
          px(g, '#7a7a86', x - 2, y + 1, 5, 3);
          px(g, '#62626e', x - 1, y + 1, 3, 3);
          px(g, '#8a8a96', x, y + 2, 1, 1);
          px(g, '#b8b8c4', x - 2, y + 4, 1, 1);
          px(g, '#b8b8c4', x + 2, y + 4, 1, 1);
          return;
        }
        px(g, '#8a8a96', x - 1, y, 3, 5);
        px(g, '#8a8a96', x - 2, y + 1, 5, 3);
        px(g, '#e8e0c8', x - 1, y + 1, 3, 3);
        px(g, '#2a2830', x, y + 1, 1, 2);
        px(g, '#2a2830', x + 1, y + 2, 1, 1);
        px(g, '#b8b8c4', x - 2, y, 1, 1);
        px(g, '#b8b8c4', x + 2, y, 1, 1);
        return;
      }
      case 'photo': {
        if (glow) return;
        if (half === 'down') {
          // Laid face down: the cardboard back and the little strut that held it up.
          px(g, '#6a4a30', x - 3, y + 1, 6, 5);
          px(g, '#8a6a48', x - 3, y + 1, 6, 1);
          px(g, '#4a3220', x, y + 2, 1, 3);
          return;
        }
        // A framed portrait: a person against a pale wall.
        px(g, '#c8a060', x - 3, y, 6, 6);
        px(g, '#a8c0d4', x - 2, y + 1, 4, 4);
        px(g, '#3a2a20', x - 1, y + 1, 2, 1);
        px(g, '#e0b890', x - 1, y + 2, 2, 1);
        px(g, '#5a4a7a', x - 2, y + 3, 4, 2);
        return;
      }
      case 'letters': {
        if (glow || half === 'gone') return;
        if (half === 'fanned') {
          turned(g, x - 2, y + 2, -25, (q) => px(q, '#e6e2d6', x - 4, y, 4, 3));
          turned(g, x + 1, y + 2, 10, (q) => px(q, '#c8c4b8', x - 1, y + 1, 4, 3));
          turned(g, x + 3, y + 2, 40, (q) => px(q, '#e6e2d6', x + 2, y, 4, 3));
          return;
        }
        px(g, '#a8a090', x - 2, y + 1, 5, 4);
        px(g, '#e6e2d6', x - 2, y, 5, 4);
        px(g, '#c8a060', x - 1, y + 1, 1, 1);
        return;
      }
      case 'perfume':
      case 'flowers': {
        if (glow) return;
        const places = placesOf(l, x, y, w, h);
        const at = half === 'moved' ? places.moved : places.still;
        if (l.kind === 'perfume') {
          px(g, '#e8a0c8', at.x - 1, at.y + 1, 3, 3);
          px(g, '#2a2830', at.x, at.y, 1, 1);
          px(g, '#ffffff', at.x - 1, at.y + 1, 1, 1);
        } else {
          px(g, '#4f78a8', at.x - 1, at.y + 1, 3, 3);
          px(g, '#a8283a', at.x - 2, at.y, 2, 2);
          px(g, '#e8b23a', at.x + 1, at.y, 2, 2);
          px(g, '#4f8a3c', at.x, at.y + 2, 1, 1);
          // A petal left where the vase stood.
          if (half === 'moved') px(g, '#a8283a', places.still.x, places.still.y + 3, 1, 1);
        }
        return;
      }
      case 'picture': {
        if (glow) return;
        // Hung on the wall above the piece: a wooden frame, a small landscape in it.
        const cx = Math.round(l.along * w);
        const deg = from !== undefined ? tiltOf(from) + (tiltOf(s) - tiltOf(from)) * k : tiltOf(s);
        turned(g, cx + 0.5, -2, deg, (q) => {
          px(q, '#6a4424', cx - 4, -4, 9, 4);
          px(q, '#5a7aa0', cx - 3, -3, 7, 1);
          px(q, '#4f7a3c', cx - 3, -2, 7, 1);
          px(q, '#e8c060', cx + 1, -3, 1, 1);
        });
        return;
      }
      case 'chair': {
        if (glow) return;
        const deg = from !== undefined ? chairTilt(from) + (chairTilt(s) - chairTilt(from)) * k : chairTilt(s);
        chair(g, w, h, deg);
        return;
      }
    }
  });
}

export interface LureAnim {
  index: number;
  from: LureState;
  k: number;
}

/** Paints every thing in its current state onto a transparent canvas the size of the map. */
export function paintLures(c: HTMLCanvasElement, houseW: number, houseH: number, lures: readonly Lure[], states: readonly LureState[], anim: LureAnim | null, glow = false): void {
  if (c.width !== houseW * T) c.width = houseW * T;
  if (c.height !== houseH * T) c.height = houseH * T;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, c.width, c.height);
  lures.forEach((l, i) => {
    const s = states[i] ?? l.start;
    if (anim && anim.index === i) paintOne(g, l, s, glow, anim.from, anim.k);
    else paintOne(g, l, s, glow);
  });
}

/**
 * The drops of the dripping taps: one at a time, every half second to a second and a half. `phases[i]` is how many
 * ms ago the drop of `lures[i]` let go (any other number: nothing falls). Drawn on its own canvas, over and over.
 */
export function paintDrips(c: HTMLCanvasElement, houseW: number, houseH: number, lures: readonly Lure[], states: readonly LureState[], phases: readonly number[]): void {
  if (c.width !== houseW * T) c.width = houseW * T;
  if (c.height !== houseH * T) c.height = houseH * T;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, c.width, c.height);
  lures.forEach((l, i) => {
    if (l.kind !== 'tap' || (states[i] ?? l.start) === 'off') return;
    const d = dropAt(phases[i] ?? -1);
    if (!d) return;
    onPiece(g, l, (q, w) => {
      const c0 = Math.round(w / 2);
      if (d.ripple) {
        px(q, '#e4f4ff', c0 - 2, 6, 1, 1);
        px(q, '#e4f4ff', c0 + 2, 6, 1, 1);
      } else {
        px(q, '#bfe4ff', c0, 4, 1, 1);
      }
    });
  });
}

/** When each tap lets its next drop go: every half second to a second and a half, never in step. */
export class Dripper {
  private next: number[] = [];
  private from: number[] = [];
  phase(i: number, now: number): number {
    if (this.next[i] === undefined || now >= this.next[i]) {
      this.from[i] = now;
      this.next[i] = now + 500 + Math.random() * 1000;
    }
    return now - this.from[i];
  }
}
