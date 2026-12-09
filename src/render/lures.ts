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
const TILT: Partial<Record<LureState, number>> = { askew: 13, crooked: -15, fallen: 90 };
const tiltOf = (s: LureState) => TILT[s] ?? 0;

const chair = (g: Ctx, w: number, h: number, deg: number, shift: number) => {
  const fallen = deg > 60;
  turned(g, w / 2, h / 2 + shift, deg, (q) => {
    px(q, fallen ? '#3a2412' : '#4a2e18', 2, 1 + shift, w - 4, 3);
    px(q, fallen ? '#5e3c20' : '#7a4e2a', 3, 4 + shift, w - 6, h - 6);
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
    case 'basin': return { x: 2, y: 0 };
    case 'counter': return { x: span(4, w - 4), y: 2 };
    default: return { x: span(Math.round(w * 0.3), Math.round(w * 0.7)), y: 1 };
  }
}

/** One thing, in state `s` (`k` 0..1: how far into the change from `from`, while he handles it). */
function paintOne(g: Ctx, l: Lure, s: LureState, glow: boolean, from?: LureState, k = 1) {
  onPiece(g, l, (g, w, h) => {
    const { x, y } = spotOn(l, w, h);
    const cx = Math.round(l.along * w);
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
        // The spout over the bowl; dripping: a drop under it and a ripple where it lands.
        px(g, '#d8dce0', w / 2 - 1, 0, 3, 3);
        px(g, '#7d7a72', w / 2, 2, 1, 1);
        if (half !== 'off') {
          px(g, '#e8f6ff', w / 2, 4, 1, 1);
          px(g, '#9ac8e8', w / 2 - 1, 6, 3, 1);
        }
        return;
      }
      case 'gap': {
        // A street light through a gap in the curtains: a thin slit of light, and at night pale slats of it
        // across the floor. Drawn shut, the slit is gone.
        const open = half !== 'off';
        if (!open) return;
        const fade = from === undefined ? 1 : k < 0.5 ? 1 - k * 2 : 0;
        if (glow) {
          px(g, `rgba(255,236,190,${0.55 * fade})`, cx, 1, 1, h - 2);
          for (let i = 0; i < 12; i += 2) px(g, `rgba(255,232,180,${(0.16 - i * 0.012) * fade})`, cx - Math.floor(i / 4), h + i, 1 + Math.floor(i / 2), 1);
          return;
        }
        px(g, `rgba(220,226,240,${0.7 * fade})`, cx, 1, 1, h - 2);
        return;
      }
      case 'alarm': {
        // A round wind-up clock, two bells on top; its hands are luminous, a faint pale tick in the dark.
        const down = half === 'down';
        if (glow) {
          if (!down) {
            px(g, 'rgba(232,236,210,.55)', x, y + 1, 1, 2);
            px(g, 'rgba(232,236,210,.55)', x + 1, y + 2, 1, 1);
          }
          return;
        }
        if (down) {
          px(g, '#4a4a56', x - 2, y + 2, 5, 3);
          px(g, '#6a6a76', x - 2, y + 2, 5, 1);
          px(g, '#8a8a96', x - 3, y + 3, 1, 1);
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
          // Face down: only the cardboard back.
          px(g, '#5a4632', x - 2, y + 1, 5, 3);
          px(g, '#3a2c20', x - 2, y + 3, 5, 1);
          return;
        }
        if (half === 'turned') {
          // Stood back on its leg, but turned away: the frame stands the other way round.
          px(g, '#c8a060', x - 1, y, 4, 5);
          px(g, '#d8d0c0', x, y + 1, 2, 3);
          px(g, '#6a5040', x, y + 2, 1, 1);
          return;
        }
        px(g, '#c8a060', x - 2, y, 5, 4);
        px(g, '#d8d0c0', x - 1, y + 1, 3, 2);
        px(g, '#6a5040', x, y + 1, 1, 1);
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
        // Put back a few fingers off where it stood.
        const shift = half === 'moved' ? (x > w / 2 ? -3 : 3) : 0;
        const at = x + shift;
        if (l.kind === 'perfume') {
          px(g, '#e8a0c8', at - 1, y + 1, 3, 3);
          px(g, '#2a2830', at, y, 1, 1);
          px(g, '#ffffff', at - 1, y + 1, 1, 1);
        } else {
          px(g, '#4f78a8', at - 1, y + 1, 3, 3);
          px(g, '#a8283a', at - 2, y, 2, 2);
          px(g, '#e8b23a', at + 1, y, 2, 2);
          px(g, '#4f8a3c', at, y + 2, 1, 1);
          // A petal left where the vase stood.
          if (half === 'moved') px(g, '#a8283a', x, y + 3, 1, 1);
        }
        return;
      }
      case 'picture': {
        if (glow) return;
        // Hung on the wall above the piece: a wooden frame, a small landscape in it.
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
        const shiftOf = (st: LureState) => (st === 'askew' ? 2 : st === 'fallen' ? 3 : 0);
        const deg = from !== undefined ? tiltOf(from) + (tiltOf(s) - tiltOf(from)) * k : tiltOf(s);
        const shift = from !== undefined ? shiftOf(from) + (shiftOf(s) - shiftOf(from)) * k : shiftOf(s);
        chair(g, w, h, deg, shift);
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
