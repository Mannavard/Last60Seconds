/**
 * Pixel sprites described as string maps, rendered once to canvas and cached.
 * Each char is a palette key; '.' is transparent. Width is always 12px.
 * Full furniture set is ported from the prototype in Part 5.
 */
const PALETTE: Record<string, string | null> = {
  '.': null,
  k: '#000000',
  w: '#e6e2d6',
  g: '#7d7a72',
  d: '#3a3a3a',
  r: '#e0262b',
};

const SPRITES: Record<string, string[]> = {
  maniac: [
    '...kkkkkk...', '..kkkkkkkk..', '..kwwkkwwk..', '..kkrkkrkk..',
    '..kkkkkkkk..', '...kwwwwk...', '..kkkkkkkkr.', '.kkkkkkkkkr.',
    '.kkkkkkkkkrr', 'kkk.kkkk..r.', 'kk..kkkk....', '....kkkk....',
    '....kk.kk...', '....kk.kk...', '...kkk.kkk..', '...kkk.kkk..',
  ],
  face: [
    '..gggggggg..', '.gwwwwwwwwg.', '.gwwwwwwwwg.', '.gwkwwwwkwg.',
    '.gwwwwwwwwg.', '.gwwwggwwwg.', '.gwwwwwwwwg.', '.gwwkkkkwwg.',
    '..gwwwwwwg..', '...gggggg...', '..dddddddd..', '.dddddddddd.',
  ],
};

export type SpriteName = keyof typeof SPRITES;

const cache = new Map<string, HTMLCanvasElement>();

/** Canvas with the sprite drawn at 1px per cell. `tint` replaces the 'w' colour. */
export function spriteCanvas(name: SpriteName, tint?: string): HTMLCanvasElement {
  const key = `${name}|${tint ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rows = SPRITES[name];
  const canvas = document.createElement('canvas');
  canvas.width = 12;
  canvas.height = rows.length;
  const ctx = canvas.getContext('2d')!;
  rows.forEach((row, y) => {
    for (let x = 0; x < 12; x++) {
      const ch = row[x] ?? '.';
      let color = PALETTE[ch];
      if (!color) continue;
      if (tint && ch === 'w') color = tint;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  cache.set(key, canvas);
  return canvas;
}

/** Data URL of a sprite, for use in <img>. */
export function spriteUrl(name: SpriteName, tint?: string): string {
  return spriteCanvas(name, tint).toDataURL();
}
