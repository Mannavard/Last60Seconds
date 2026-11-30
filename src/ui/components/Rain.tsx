import { useEffect, useRef } from 'preact/hooks';

/**
 * Rain over the key art: individual drops in three depth layers (far ones small, faint and
 * slow; near ones long and bright), blown slightly by the wind, with tiny splashes where they
 * land. Drawn on a low-resolution canvas scaled up crisp, so it sits in the art's pixel grid.
 */
const SCALE = 3; // one rain pixel = 3 screen pixels, like the art
/** Horizontal drift per pixel fallen: the painted rain in the art falls down-left, about 1 in 6. */
const WIND = -0.17;

interface Drop {
  x: number;
  y: number;
  speed: number;
  len: number;
  alpha: number;
  layer: number;
}

interface Splash {
  x: number;
  y: number;
  t: number;
}

const LAYERS = [
  { share: 0.5, speed: [3.2, 4.2], len: [3, 5], alpha: [0.12, 0.2] },
  { share: 0.35, speed: [5, 6.5], len: [6, 9], alpha: [0.2, 0.32] },
  { share: 0.15, speed: [8, 10], len: [11, 15], alpha: [0.3, 0.45] },
] as const;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function Rain({ density = 1 }: { density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let drops: Drop[] = [];
    const splashes: Splash[] = [];
    let w = 0;
    let h = 0;

    const spawn = (d: Partial<Drop> = {}): Drop => {
      const r = Math.random();
      const layer = r < LAYERS[0].share ? 0 : r < LAYERS[0].share + LAYERS[1].share ? 1 : 2;
      const L = LAYERS[layer];
      return {
        x: rand(0, w - h * WIND),
        y: rand(-h, 0),
        speed: rand(L.speed[0], L.speed[1]),
        len: rand(L.len[0], L.len[1]),
        alpha: rand(L.alpha[0], L.alpha[1]),
        layer,
        ...d,
      };
    };

    const resize = () => {
      w = Math.ceil(c.clientWidth / SCALE);
      h = Math.ceil(c.clientHeight / SCALE);
      c.width = w;
      c.height = h;
      const count = Math.round(((w * h) / 900) * density);
      drops = Array.from({ length: count }, () => spawn({ y: rand(-h * 0.2, h) }));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(c);

    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(3, (now - last) / 16.7);
      last = now;
      g.clearRect(0, 0, w, h);

      for (const d of drops) {
        d.y += d.speed * dt;
        d.x += d.speed * WIND * dt;
        // Each drop: a short slanted streak, brighter at the head.
        const x0 = Math.round(d.x - d.len * WIND);
        const y0 = Math.round(d.y - d.len);
        g.fillStyle = `rgba(190, 200, 255, ${d.alpha * 0.55})`;
        for (let i = 0; i < d.len - 1; i++) g.fillRect(Math.round(x0 + i * WIND), y0 + i, 1, 1);
        g.fillStyle = `rgba(220, 228, 255, ${d.alpha})`;
        g.fillRect(Math.round(d.x), Math.round(d.y), 1, 1);

        if (d.y > h) {
          // Near drops splash on the ground at the bottom of the scene.
          if (d.layer === 2 || (d.layer === 1 && Math.random() < 0.4)) splashes.push({ x: d.x, y: h - rand(1, h * 0.12), t: 0 });
          Object.assign(d, spawn({ y: rand(-20, 0) }));
        }
      }

      for (let i = splashes.length - 1; i >= 0; i--) {
        const s = splashes[i];
        s.t += dt;
        const a = 0.35 * (1 - s.t / 10);
        if (a <= 0) {
          splashes.splice(i, 1);
          continue;
        }
        const spread = Math.round(s.t / 3) + 1;
        g.fillStyle = `rgba(200, 210, 255, ${a})`;
        g.fillRect(Math.round(s.x - spread), Math.round(s.y - spread / 2), 1, 1);
        g.fillRect(Math.round(s.x + spread), Math.round(s.y - spread / 2), 1, 1);
        if (s.t < 4) g.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // Don't burn the battery when the tab is hidden.
    const vis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, [density]);

  return <canvas ref={ref} class="rain-canvas" aria-hidden="true" />;
}
