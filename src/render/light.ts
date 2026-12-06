import { TILE, type House } from '../core/types';
import type { Killer } from '../data/traits';
import { LIGHTS } from './furniture';

/**
 * Light during the hunt: the house is dark, and only what gives off light is seen —
 * his torch (a cone that walls stop), a faint halo around him, the lamps and windows,
 * and the rooms where he switched the light on.
 */

export interface LightLook {
  /** Torch: reach in tiles, half the cone's angle in degrees, brightness 0..1. Null: no torch. */
  torch: { range: number; half: number; power: number } | null;
  /** The faint light around him (eyes used to the dark, the spill of his torch). */
  halo: { range: number; power: number };
  /** The power is on. The night-sighted one cuts it at the breaker: lamps, TV, aquarium go dark. */
  mains: boolean;
  /** How dark the house is, 0..1. */
  dark: number;
}

/** What his senses and fears make of the light. */
export function lookOf(k: Pick<Killer, 'sense' | 'phobia'> | undefined): LightLook {
  if (k?.sense === 'night') {
    // Sees better in the dark than in the light: he cuts the power, carries no torch.
    // Only the moon in the windows, the fireplace, and his eyes.
    return { torch: null, halo: { range: 1.3, power: 0.14 }, mains: false, dark: 0.94 };
  }
  if (k?.sense === 'sharp') {
    return { torch: { range: 8.5, half: 27, power: 1 }, halo: { range: 1.8, power: 0.28 }, mains: true, dark: 0.9 };
  }
  return { torch: { range: 6.5, half: 19, power: 0.9 }, halo: { range: 1.8, power: 0.28 }, mains: true, dark: 0.9 };
}

export interface LightFrame {
  house: House;
  look: LightLook;
  /** The house's electric light, 0..1 (flickers out when he cuts the power). */
  power: number;
  /** His position (tile centre, may be fractional) and where he faces, degrees. */
  at: { x: number; y: number } | null;
  facing: number;
  /** Rooms with the light switched on, and how far each has come on (0..1, flickers on the way). */
  lit: ReadonlyMap<number, number>;
  /** 0..1 torch flicker. */
  flicker: number;
  /** Lamps he switched off ("x,y" of the piece's top-left tile). */
  off?: ReadonlySet<string>;
}

/** Pixels per tile of the light mask (the canvas is stretched over the map). */
const LIGHT_PX = 8;

/** What gives light without the mains: the moon through the windows, the fire. */
const MOON = new Set(['window', 'curtain', 'balcony']);
const FIRE = new Set(['fireplace']);

const blocks = (house: House, x: number, y: number) => {
  const t = house.tiles[Math.floor(y)]?.[Math.floor(x)];
  return t === undefined || t === TILE.WALL || t === TILE.VOID;
};

/** How far a ray goes before a wall stops it (it lights a bit of the wall it hits). */
function reach(house: House, ox: number, oy: number, a: number, max: number): number {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  for (let d = 0.1; d < max; d += 0.1) {
    if (blocks(house, ox + dx * d, oy + dy * d)) return Math.min(max, d + 0.45);
  }
  return max;
}

/**
 * A fan of light from (ox, oy): rays every few degrees, stopped by walls, each slice as bright
 * as its angle allows (full inside `half`, fading out over `soft`). Added onto the mask.
 */
function fan(g: CanvasRenderingContext2D, house: House, s: number, ox: number, oy: number, dir: number, half: number, soft: number, range: number, power: number, full: boolean) {
  const grad = g.createRadialGradient(ox * s, oy * s, 0, ox * s, oy * s, range * s);
  grad.addColorStop(0, `rgba(255,255,255,${power})`);
  grad.addColorStop(0.35, `rgba(255,255,255,${power * 0.85})`);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  const span = full ? 180 : half + soft;
  const rays = Math.max(12, Math.round(span / 2.5));
  let prev: { x: number; y: number; f: number } | null = null;
  for (let i = 0; i <= rays * 2; i++) {
    const off = -span + (span * i) / rays;
    const a = ((dir + off) * Math.PI) / 180;
    const d = reach(house, ox, oy, a, range);
    const f = full ? 1 : Math.abs(off) <= half ? 1 : Math.max(0, 1 - (Math.abs(off) - half) / soft) ** 1.6;
    const p = { x: ox + Math.cos(a) * d, y: oy + Math.sin(a) * d, f };
    if (prev && (prev.f > 0 || f > 0)) {
      g.globalAlpha = (prev.f + f) / 2;
      g.beginPath();
      g.moveTo(ox * s, oy * s);
      g.lineTo(prev.x * s, prev.y * s);
      g.lineTo(p.x * s, p.y * s);
      g.closePath();
      g.fill();
    }
    prev = p;
  }
  g.globalAlpha = 1;
}

function glow(g: CanvasRenderingContext2D, s: number, cx: number, cy: number, r: number, power: number) {
  const grad = g.createRadialGradient(cx * s, cy * s, 0, cx * s, cy * s, r * s);
  grad.addColorStop(0, `rgba(255,255,255,${power})`);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect((cx - r) * s, (cy - r) * s, r * 2 * s, r * 2 * s);
}

/** What lights up the house this frame, as white on transparent (alpha = how lit). */
function paintLight(g: CanvasRenderingContext2D, f: LightFrame, s: number) {
  const { house, look } = f;
  g.globalCompositeOperation = 'lighter';
  // Lamps and windows: the house's own light. A room he switched on is lit all through.
  const pieces = [...house.decor.map((d) => ({ kind: d.id, x: d.x, y: d.y, w: d.w, h: d.h })), ...house.spots.map((sp) => ({ kind: sp.furniture, x: sp.x, y: sp.y, w: sp.w, h: sp.h }))];
  for (const p of pieces) {
    if (!LIGHTS[p.kind] || f.off?.has(`${p.x},${p.y}`)) continue;
    const cool = MOON.has(p.kind);
    const room = house.roomOf[Math.floor(p.y + p.h / 2)]?.[Math.floor(p.x + p.w / 2)] ?? -1;
    const on = f.lit.get(room) ?? 0;
    const electric = cool || FIRE.has(p.kind) ? 1 : f.power;
    if (electric <= 0) continue;
    const power = (cool ? 0.25 : 0.42 + on * 0.4) * electric;
    glow(g, s, p.x + p.w / 2, p.y + p.h / 2, cool ? 2.4 : 2.8 + on, power);
  }
  for (const [id, on] of f.lit) {
    const rm = house.rooms[id];
    if (!rm || on <= 0) continue;
    // Brighter in the middle, a little dimmer in the corners: one ceiling light.
    const cx = rm.x + rm.w / 2;
    const cy = rm.y + rm.h / 2;
    const r = Math.hypot(rm.w, rm.h) / 2 + 0.5;
    g.save();
    g.beginPath();
    g.rect((rm.x - 0.35) * s, (rm.y - 0.35) * s, (rm.w + 0.7) * s, (rm.h + 0.7) * s);
    g.clip();
    const grad = g.createRadialGradient(cx * s, cy * s, 0, cx * s, cy * s, r * s);
    grad.addColorStop(0, `rgba(255,255,255,${0.88 * on})`);
    grad.addColorStop(1, `rgba(255,255,255,${0.62 * on})`);
    g.fillStyle = grad;
    g.fillRect((rm.x - 0.35) * s, (rm.y - 0.35) * s, (rm.w + 0.7) * s, (rm.h + 0.7) * s);
    g.restore();
  }
  if (f.at) {
    const { x, y } = f.at;
    fan(g, house, s, x, y, 0, 180, 0, look.halo.range, look.halo.power, true);
    if (look.torch) {
      const t = look.torch;
      fan(g, house, s, x, y, f.facing, t.half, 12, t.range, t.power * f.flicker, false);
    }
  }
  g.globalCompositeOperation = 'source-over';
}

/**
 * Draws one frame: `dark` gets the darkness with the light cut out of it,
 * `warm` gets the colour the light lays over what it touches.
 */
export function drawLight(dark: HTMLCanvasElement, warm: HTMLCanvasElement, scratch: HTMLCanvasElement, f: LightFrame) {
  const s = LIGHT_PX;
  const w = f.house.w * s;
  const h = f.house.h * s;
  for (const c of [dark, warm, scratch]) {
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
  }
  const l = scratch.getContext('2d')!;
  l.clearRect(0, 0, w, h);
  paintLight(l, f, s);

  const g = dark.getContext('2d')!;
  g.clearRect(0, 0, w, h);
  g.fillStyle = `rgba(4,3,16,${f.look.dark})`;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-out';
  g.drawImage(scratch, 0, 0);
  g.globalCompositeOperation = 'source-over';

  // The light's colour: a warm bulb for a switched-on room, the torch a paler yellow.
  const t = warm.getContext('2d')!;
  t.clearRect(0, 0, w, h);
  t.drawImage(scratch, 0, 0);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = f.lit.size ? '#ffc070' : '#ffe6a8';
  t.fillRect(0, 0, w, h);
  t.globalCompositeOperation = 'source-over';
}
