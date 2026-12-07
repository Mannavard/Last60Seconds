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

/** How far a thing is turned in each state (pictures, chairs, photos). */
const TILT: Partial<Record<LureState, number>> = { askew: 13, crooked: -15, turned: 35, fallen: 90 };
const tiltOf = (s: LureState) => TILT[s] ?? 0;

const chair = (g: Ctx, w: number, h: number, deg: number, shift: number) => {
  const fallen = deg > 60;
  turned(g, w / 2, h / 2 + shift, deg, (q) => {
    px(q, fallen ? '#3a2412' : '#4a2e18', 2, 1 + shift, w - 4, 3);
    px(q, fallen ? '#5e3c20' : '#7a4e2a', 3, 4 + shift, w - 6, h - 6);
  });
};

/** One thing, in state `s` (`k` 0..1: how far into the change from `from`, while he handles it). */
function paintOne(g: Ctx, l: Lure, s: LureState, glow: boolean, from?: LureState, k = 1) {
  onPiece(g, l, (g, w, h) => {
    const cx = Math.round(l.along * w);
    const half = from !== undefined && k < 0.5 ? from : s;
    switch (l.kind) {
      case 'radio': {
        const on = half !== 'off';
        if (glow) {
          if (on) {
            px(g, 'rgba(140,255,150,.35)', cx - 3, 1, 7, 4);
            px(g, '#9cff9c', cx - 1, 2, 3, 1);
          }
          return;
        }
        px(g, '#2a2018', cx - 3, 1, 7, 4);
        px(g, '#5a4632', cx - 2, 2, 5, 2);
        px(g, on ? '#9cff9c' : '#24301f', cx - 1, 2, 3, 1);
        return;
      }
      case 'tap': {
        if (glow) return;
        // The spout over the bowl; dripping: a drop under it and a wet ring where it lands.
        px(g, '#d8dce0', w / 2 - 1, 0, 3, 3);
        px(g, '#7d7a72', w / 2, 2, 1, 1);
        if (half !== 'off') {
          px(g, '#e8f6ff', w / 2, 4, 1, 2);
          px(g, '#5fb4f0', w / 2 - 1, 7, 3, 1);
          px(g, '#5fb4f0', w / 2 - 2, 8, 1, 1);
          px(g, '#5fb4f0', w / 2 + 2, 8, 1, 1);
        }
        return;
      }
      case 'gap': {
        // A street light through a gap in the blinds: a pale strip across the floor in front of it.
        const open = half !== 'off';
        if (glow) {
          if (!open) return;
          const fade = from === undefined ? 1 : k < 0.5 ? 1 - k * 2 : 0;
          for (let i = 0; i < 14; i++) px(g, `rgba(255,232,170,${(0.32 - i * 0.02) * fade})`, cx - 1 - i / 5, h + i, 3 + (i * 2) / 5, 1);
          px(g, `rgba(255,240,200,${0.8 * fade})`, cx - 1, 1, 3, h - 2);
          return;
        }
        if (!open) px(g, '#b8b4c8', cx - 2, 1, 5, h - 2);
        return;
      }
      case 'alarm': {
        // A wind-up alarm clock with a glowing dial: in the dark, two green dots of hands and figures.
        const down = half === 'down';
        if (glow) {
          if (!down) {
            px(g, 'rgba(150,255,170,.3)', cx - 2, 1, 5, 5);
            px(g, '#b8ffb0', cx, 2, 1, 2);
            px(g, '#b8ffb0', cx + 1, 3, 1, 1);
          }
          return;
        }
        if (down) {
          px(g, '#3a3a44', cx - 2, 2, 5, 3);
          px(g, '#5a5a66', cx - 1, 3, 3, 1);
          return;
        }
        px(g, '#6a6a76', cx - 2, 1, 5, 5);
        px(g, '#1a2a1a', cx - 1, 2, 3, 3);
        px(g, '#b8ffb0', cx, 2, 1, 2);
        return;
      }
      case 'photo': {
        if (glow) return;
        const y = 2;
        if (half === 'down') {
          px(g, '#3a2c20', cx - 2, y + 1, 5, 3);
          px(g, '#5a4632', cx - 1, y + 2, 3, 1);
          return;
        }
        const deg = from !== undefined ? tiltOf(from) + (tiltOf(s) - tiltOf(from)) * k : tiltOf(s);
        turned(g, cx + 0.5, y + 2, deg, (q) => {
          px(q, '#c8a060', cx - 2, y, 5, 4);
          px(q, '#d8d0c0', cx - 1, y + 1, 3, 2);
        });
        return;
      }
      case 'letters': {
        if (glow || half === 'gone') return;
        const y = Math.max(1, Math.round(h / 2) - 3);
        if (half === 'fanned') {
          turned(g, cx - 2, y + 2, -25, (q) => px(q, '#e6e2d6', cx - 4, y, 4, 3));
          turned(g, cx + 1, y + 2, 10, (q) => px(q, '#c8c4b8', cx - 1, y + 1, 4, 3));
          turned(g, cx + 3, y + 2, 40, (q) => px(q, '#e6e2d6', cx + 2, y, 4, 3));
          return;
        }
        px(g, '#a8a090', cx - 2, y + 1, 5, 4);
        px(g, '#e6e2d6', cx - 2, y, 5, 4);
        px(g, '#c8a060', cx - 1, y + 1, 1, 1);
        return;
      }
      case 'perfume':
      case 'flowers': {
        if (glow) return;
        // Put back a hand's width off where it stood.
        const shift = half === 'moved' ? (l.along > 0.5 ? -6 : 6) : 0;
        const x = cx + shift;
        if (l.kind === 'perfume') {
          px(g, '#e8a0c8', x - 1, 2, 3, 3);
          px(g, '#2a2830', x, 1, 1, 1);
          px(g, '#ffffff', x - 1, 2, 1, 1);
        } else {
          px(g, '#4f78a8', x - 1, 2, 3, 3);
          px(g, '#a8283a', x - 2, 1, 2, 2);
          px(g, '#e8b23a', x + 1, 1, 2, 2);
          px(g, '#4f8a3c', x, 3, 1, 1);
          // A petal left where the vase stood.
          if (half === 'moved') px(g, '#a8283a', cx, 4, 1, 1);
        }
        return;
      }
      case 'picture': {
        if (glow) return;
        const deg = from !== undefined ? tiltOf(from) + (tiltOf(s) - tiltOf(from)) * k : tiltOf(s);
        turned(g, cx + 0.5, 1, deg, (q) => {
          px(q, '#9a6a3c', cx - 4, -1, 9, 3);
          px(q, '#4f8a3c', cx - 3, 0, 7, 1);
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
