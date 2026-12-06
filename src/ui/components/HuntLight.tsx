import { useEffect, useRef } from 'preact/hooks';
import type { House } from '../../core/types';
import type { Killer } from '../../data/traits';
import { sfx } from '../../audio/sfx';
import { tvOff } from '../../audio/tv';
import { drawLight, lookOf } from '../../render/light';
import { facing, focus, hunter, litRooms, scenePlayed, speed, stepMs, sway } from '../../state/purgePlayer';

/** A switched-on room flickers as the bulb catches: on, dim, on. */
const SWITCH_ON: readonly [ms: number, level: number][] = [[0, 0], [60, 1], [130, 0.3], [210, 1]];
/** The breaker goes: the lamps still burn a moment, blink, and die. */
const CUT: readonly [ms: number, level: number][] = [[0, 1], [140, 0], [210, 0.55], [260, 0]];
const levelAt = (steps: readonly [number, number][], ms: number) => {
  let v = 0;
  for (const [t, l] of steps) if (ms >= t) v = l;
  return v;
};

/**
 * The dark house during the hunt, lit only by what gives light: his torch, the lamps,
 * the rooms he switched on. Follows him smoothly between steps, the way his sprite glides.
 */
export function HuntLight({ house, killer, on }: { house: House; killer: Killer | undefined; on: boolean }) {
  const dark = useRef<HTMLCanvasElement>(null);
  const warm = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const d = dark.current;
    const w = warm.current;
    if (!on || !d || !w) return;
    const scratch = document.createElement('canvas');
    const look = lookOf(killer);
    const start = performance.now();
    // He cut the power: a dry clunk from the breaker, and the house is dark at once.
    if (!look.mains) {
      sfx.breaker();
      tvOff();
    }
    const litAt = new Map<number, number>();
    let pos: { x: number; y: number } | null = null;
    let from = { x: 0, y: 0 };
    let to = { x: 0, y: 0 };
    let movedAt = 0;
    let glide = 1;
    let face = facing.peek();
    let peer = 0;
    let last = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      const h = hunter.peek();
      const sw = sway.peek();
      if (h) {
        const target = { x: h.x + 0.5 + sw.x, y: h.y + 0.5 + sw.y };
        if (!pos) {
          pos = { ...target };
          from = to = target;
        } else if (target.x !== to.x || target.y !== to.y) {
          from = { ...pos };
          to = target;
          movedAt = now;
          glide = stepMs.peek() / speed.peek();
        }
        const k = Math.min(1, (now - movedAt) / Math.max(1, glide));
        pos = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
      }
      // The torch turns quickly but not instantly, like a hand swinging it — and always the short way
      // round: from 170° to -170° is 20° past his shoulder, not a spin of 340° behind his back.
      const dt = now - last;
      last = now;
      const turn = ((((facing.peek() - face) % 360) + 540) % 360) - 180;
      face += turn * (1 - Math.exp(-dt / 70));
      // Peering: the beam narrows and reaches further, slowly, the way eyes narrow.
      peer += (focus.peek() - peer) * (1 - Math.exp(-dt / 260));
      const t = look.torch;
      const torch = t && peer > 0.01 ? { range: t.range * (1 + 0.25 * peer), half: t.half * (1 - 0.5 * peer), power: Math.min(1, t.power * (1 + 0.2 * peer)) } : t;
      const lit = new Map<number, number>();
      for (const id of litRooms.peek()) {
        if (!litAt.has(id)) litAt.set(id, now);
        lit.set(id, levelAt(SWITCH_ON, now - litAt.get(id)!));
      }
      const flicker = 0.96 + Math.sin(now / 97) * 0.02 + Math.sin(now / 41) * 0.02;
      const power = look.mains ? 1 : levelAt(CUT, now - start);
      const sc = scenePlayed.peek();
      const off = sc?.what === 'switch' ? new Set([`${sc.piece.x},${sc.piece.y}`]) : undefined;
      drawLight(d, w, scratch, { house, look: torch === t ? look : { ...look, torch }, power, at: pos, facing: face, lit, flicker, off });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [on, house, killer]);

  return (
    <>
      <canvas ref={dark} class={`map__dark${on ? ' map__dark--on' : ''}${on && killer?.sense === 'night' ? ' map__dark--cut' : ''}`} aria-hidden="true" />
      <canvas ref={warm} class={`map__warm${on ? ' map__dark--on' : ''}`} aria-hidden="true" />
    </>
  );
}
