import type { Side } from '../core/types';

/**
 * Furniture drawn in code, seen from above, any size. Every painter draws in a "canonical"
 * frame: `w` along the wall, `h` into the room, the wall at the top (y = 0), the front at the bottom.
 * `paintFurniture` rotates that frame onto the real wall.
 */
type Ctx = CanvasRenderingContext2D;
type Painter = (g: Ctx, w: number, h: number) => void;

const C = {
  wood: '#7a4e2a', woodDark: '#4a2e18', woodLight: '#9a6a3c',
  white: '#e6e2d6', grey: '#7d7a72', steel: '#a8b0b8', dark: '#2a2830', black: '#111018',
  red: '#a8283a', redDark: '#6e1424', blue: '#4f78a8', water: '#5f9fd0', glass: '#8fc4e8',
  green: '#4f8a3c', greenDark: '#2f5a26', yellow: '#e8b23a', pink: '#c88aa8', orange: '#c86a2a', card: '#b8864a',
};

const rect = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const frame = (g: Ctx, fill: string, edge: string, x: number, y: number, w: number, h: number) => {
  rect(g, edge, x, y, w, h);
  rect(g, fill, x + 1, y + 1, w - 2, h - 2);
};
const LINEN = '#b8a88c';
const circle = (g: Ctx, c: string, x: number, y: number, r: number) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};

/*
 * Windows and balconies are set into the thick outer wall: the painter's rect is the wall itself,
 * y = 0 the outside face, y = h the room side.
 */
const WALL_FILL = '#4a4566';
const WALL_LIP = '#6d6794';
const NIGHT = '#07061a';
const niche = (g: Ctx, w: number, h: number) => {
  rect(g, WALL_FILL, 0, 0, w, h);
  rect(g, WALL_LIP, 0, 0, 1, h); // the reveal on both sides of the opening
  rect(g, WALL_LIP, w - 1, 0, 1, h);
  rect(g, '#3a3654', 1, 0, w - 2, h);
};
const pane = (g: Ctx, w: number, grille: boolean) => {
  rect(g, C.glass, 1, 1, w - 2, 3);
  rect(g, C.white, 1, 4, w - 2, 1);
  rect(g, C.white, Math.round(w / 2), 1, 1, 3);
  if (grille) for (let x = 3; x < w - 1; x += 3) rect(g, C.grey, x, 1, 1, 3);
};

const sofaBody = (g: Ctx, w: number, h: number, off: number) => {
  rect(g, C.redDark, 0, off, w, h - off);
  rect(g, C.red, 3, off + 3, w - 6, h - off - 4);
  for (let x = 3 + (w - 6) / 3; x < w - 4; x += (w - 6) / 3) rect(g, C.redDark, x, off + 4, 1, h - off - 6);
};

const P: Record<string, Painter> = {
  window: (g, w, h) => {
    // A deep niche in the wall, the window pushed wide open onto the ledge: night outside.
    niche(g, w, h);
    rect(g, NIGHT, 1, 0, w - 2, 5);
    rect(g, '#151233', 2, 1, 1, 1);
    frame(g, C.glass, C.white, 1, 5, w / 2 - 1, 5); // a sash swung into the niche
    rect(g, '#5a5478', w / 2, 5, w / 2 - 1, h - 6); // the deep sill
  },
  curtain: (g, w, h) => {
    // Window in a deep niche; heavy curtains drawn across it, pooled on the floor: room to stand behind.
    niche(g, w, h);
    pane(g, w, false);
    rect(g, C.black, 1, 5, w - 2, 3);
    rect(g, C.steel, 0, 7, w, 1);
    for (let x = 0; x < w; x += 2) rect(g, x % 4 ? C.red : C.redDark, x, 8, 2, h - 8);
    rect(g, C.redDark, 0, h - 1, w, 1);
  },
  balcony: (g, w, h) => {
    // A loggia cut into the wall: a railing on the outside, a slab to stand on, the door left open.
    rect(g, WALL_FILL, 0, 0, w, h);
    rect(g, '#2e3448', 1, 0, w - 2, h - 2);
    for (let x = 2; x < w - 2; x += 4) rect(g, '#262b3c', x, 2, 2, h - 5);
    rect(g, C.grey, 1, 0, w - 2, 1);
    for (let x = 1; x < w - 1; x += 2) rect(g, C.steel, x, 0, 1, 2);
    rect(g, C.black, 1, 2, 3, h - 4); // a dark corner
    frame(g, C.glass, C.white, w / 2, h - 2, w / 2 - 1, 2); // glass door, pushed open
  },
  bed: (g, w, h) => {
    frame(g, C.woodLight, C.woodDark, 0, 0, w, h);
    rect(g, C.woodDark, 0, 0, w, 3); // headboard
    rect(g, C.white, 2, 3, w - 4, h - 5);
    rect(g, '#fff', 3, 4, w / 2 - 4, 6); // pillows
    rect(g, '#fff', w / 2 + 1, 4, w / 2 - 4, 6);
    rect(g, C.black, 0, 3, 1, h * 0.38 - 3); // on legs: darkness under the frame
    rect(g, C.black, w - 1, 3, 1, h * 0.38 - 3);
    // The blanket hangs over the sides down to the floor: room underneath.
    rect(g, C.pink, 0, h * 0.38, w, h * 0.62);
    rect(g, '#d9a2bd', 0, h * 0.38, w, 3); // fold
    rect(g, '#9a6080', 0, h * 0.38 + 3, 1, h * 0.62 - 3);
    rect(g, '#9a6080', w - 1, h * 0.38 + 3, 1, h * 0.62 - 3);
    rect(g, '#9a6080', 0, h - 1, w, 1);
  },
  nightstand: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 2, 1, w - 4, h - 3);
    circle(g, C.yellow, w / 2, h / 2 - 1, 2);
  },
  wardrobe: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 0, 0, w, h - 1);
    rect(g, C.black, w / 2 - 1, 1, 3, h - 3); // a door left ajar, dark inside
    rect(g, C.woodLight, w / 2 - 4, h - 1, 4, 1); // its edge sticking out
    rect(g, C.yellow, w / 2 + 3, h - 4, 1, 2);
  },
  furs: (g, w, h) => {
    P.wardrobe(g, w, h);
    rect(g, '#8a6a52', 3, h - 3, 4, 2);
    rect(g, '#b8a080', w - 8, h - 3, 5, 2);
  },
  closet: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 0, 0, w, h - 1);
    for (let x = 3; x < w - 2; x += 3) rect(g, C.woodDark, x, 2, 1, h - 4);
  },
  sofa: (g, w, h) => {
    rect(g, C.black, 1, 0, w - 2, 3); // pulled off the wall: a gap behind the back
    sofaBody(g, w, h, 3);
  },
  armchair: (g, w, h) => {
    rect(g, '#4a5a7a', 1, 0, w - 2, h - 1);
    rect(g, '#6a7ea8', 3, 4, w - 6, h - 6);
  },
  coffee: (g, w, h) => {
    frame(g, C.woodLight, C.woodDark, 1, 2, w - 2, h - 4);
    circle(g, C.white, w * 0.3, h / 2, 1.5);
  },
  tv: (g, w) => {
    // A low stand; the set at its back, by the wall; the lit screen faces the room.
    frame(g, C.wood, C.woodDark, 0, 0, w, 7);
    rect(g, C.black, 2, 1, w - 4, 3);
    rect(g, '#9cc4ff', 3, 3, w - 6, 1);
    // The screen's light falls forward, onto the floor in front of it.
    for (let k = 0; k < 6; k++) rect(g, `rgba(130,175,255,${0.32 - k * 0.05})`, 3 - k / 2, 4 + k, w - 6 + k, 1);
  },
  bookshelf: (g, w, h) => {
    rect(g, C.woodDark, 0, 0, w, h - 2);
    const cols = [C.red, C.blue, C.yellow, C.green, C.pink, C.white];
    for (let x = 1, i = 0; x < w - 2; x += 2, i++) rect(g, cols[(i * 7) % cols.length], x, 1, 2, h - 5);
  },
  table: (g, w, h) => {
    // A long tablecloth down to the floor on every side, folds at the hem.
    rect(g, '#b8aca4', 0, 0, w, h);
    rect(g, C.white, 1, 1, w - 2, h - 2);
    for (let x = 2; x < w - 2; x += 4) for (let y = 2; y < h - 2; y += 4) if (((x + y) / 4) % 2 === 0) rect(g, '#d8c8c0', x, y, 2, 2);
    for (let x = 2; x < w - 1; x += 4) { rect(g, '#b8aca4', x, 0, 1, 2); rect(g, '#b8aca4', x, h - 2, 1, 2); }
    for (let y = 2; y < h - 1; y += 4) { rect(g, '#b8aca4', 0, y, 2, 1); rect(g, '#b8aca4', w - 2, y, 2, 1); }
    circle(g, C.yellow, w / 2, h / 2, 2);
  },
  chair: (g, w, h) => {
    rect(g, C.woodDark, 2, 1, w - 4, 3); // backrest at the back
    rect(g, C.wood, 3, 4, w - 6, h - 6);
  },
  desk: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 0, 0, w, h - 1);
    rect(g, C.white, 3, 3, 5, 4);
    circle(g, C.yellow, w - 4, 3, 2);
  },
  counter: (g, w, h) => {
    rect(g, C.wood, 0, h - 3, w, 3);
    rect(g, '#c8c4bc', 0, 0, w, h - 3);
    rect(g, '#b0aca4', 0, 0, w, 1);
  },
  sink: (g, w, h) => {
    P.counter(g, w, h);
    // A bowl one pixel wider than the middle: the tap sits dead centre.
    frame(g, C.steel, C.grey, 2, 2, w - 3, h - 6);
    rect(g, C.grey, Math.round(w / 2) - 1, 0, 3, 3);
  },
  stove: (g, w, h) => {
    frame(g, C.white, C.grey, 0, 0, w, h);
    for (const [x, y] of [[3, 3], [w - 5, 3], [3, h - 5], [w - 5, h - 5]]) circle(g, C.black, x + 1, y + 1, 1.8);
  },
  fridge: (g, w, h) => {
    frame(g, '#f0eee8', C.grey, 1, 0, w - 2, h - 1);
    rect(g, C.grey, w - 4, 3, 1, h - 6);
  },
  bathtub: (g, w, h) => {
    frame(g, C.white, C.grey, 0, 0, w, h);
    rect(g, C.water, 2, 2, w - 4, 2);
    // An opaque shower curtain drawn along the whole tub.
    rect(g, C.steel, 1, 4, w - 2, 1);
    rect(g, '#c8d4dc', 1, 5, w - 2, h - 6);
    for (let x = 3; x < w - 2; x += 3) rect(g, '#9aacb8', x, 5, 1, h - 6);
  },
  shower: (g, w, h) => {
    rect(g, '#9cb8c8', 0, 0, w, h);
    for (let i = 0; i < w; i += 3) rect(g, '#86a2b4', i, 0, 1, h);
    circle(g, C.grey, w / 2, h / 2, 1.5);
    rect(g, C.white, 0, h - 1, w, 1);
  },
  toilet: (g, w, h) => {
    rect(g, C.white, 2, 0, w - 4, 3);
    g.fillStyle = C.white;
    g.beginPath();
    g.ellipse(w / 2, h / 2 + 1, w / 2 - 2, h / 2 - 2, 0, 0, Math.PI * 2);
    g.fill();
    circle(g, '#b8c8d0', w / 2, h / 2 + 1, 2);
  },
  basin: (g, w, h) => {
    g.fillStyle = C.white;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 1, h / 2 - 2, 0, 0, Math.PI * 2);
    g.fill();
    circle(g, '#b8c8d0', w / 2, h / 2, 2);
    rect(g, C.steel, w / 2 - 1, 0, 2, 3);
  },
  washer: (g, w, h) => {
    frame(g, C.white, C.grey, 1, 0, w - 2, h - 1);
    circle(g, C.grey, w / 2, h / 2, 3.5);
    circle(g, C.glass, w / 2, h / 2, 2.5);
  },
  laundry: (g, w, h) => {
    // A heap of towels and clothes taller than a crouching person.
    circle(g, '#9a9488', w / 2, h / 2, w / 2);
    circle(g, C.white, w * 0.35, h * 0.6, 3.5);
    circle(g, C.pink, w * 0.68, h * 0.55, 3.5);
    circle(g, C.blue, w * 0.4, h * 0.3, 3);
    circle(g, '#d8c890', w * 0.7, h * 0.25, 2.5);
  },
  chest: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 0, 1, w, h - 2);
    rect(g, C.grey, 3, 1, 1, h - 2);
    rect(g, C.grey, w - 4, 1, 1, h - 2);
    rect(g, C.yellow, w / 2 - 1, h - 3, 2, 2);
  },
  boxes: (g, w, h) => {
    frame(g, C.card, '#8a6030', 0, 1, w / 2, h - 2);
    frame(g, C.card, '#8a6030', w / 2, 0, w / 2, h - 1);
    rect(g, '#d8c090', w / 4 - 1, 1, 2, h - 2);
    rect(g, '#d8c090', (w * 3) / 4 - 1, 0, 2, h - 1);
  },
  jars: (g, w, h) => {
    rect(g, C.woodDark, 0, 0, w, h - 3);
    for (let x = 3; x < w - 2; x += 4) circle(g, x % 8 ? '#c86a5a' : '#d8b04a', x, h / 2 - 1, 1.8);
  },
  pipes: (g, w, h) => {
    rect(g, C.black, 0, 0, w, 3); // standing off the wall: a gap behind them
    rect(g, C.grey, 0, 3, w, 3);
    rect(g, C.steel, 0, 7, w, 3);
    rect(g, C.red, w / 3, 2, 2, 5);
    rect(g, C.water, w - 5, h - 1, 3, 1);
  },
  boiler: (g, w, h) => {
    rect(g, C.black, 0, 0, w, 3); // space behind the big tank
    circle(g, C.grey, w / 2, h / 2, Math.min(w, h) / 2 - 1);
    circle(g, C.steel, w / 2, h / 2, Math.min(w, h) / 2 - 3);
    circle(g, C.red, w / 2 + 1, h / 2 - 1, 1);
  },
  stairs: (g, w, h) => {
    rect(g, C.woodDark, 0, 0, w, h);
    for (let y = 1; y < h; y += 3) rect(g, C.woodLight, 1, y, w - 3, 2);
    rect(g, C.black, w - 3, 2, 3, h / 2); // open underneath: a dark hollow beside the steps
  },
  ladder: (g, w, h) => {
    rect(g, C.woodDark, 2, 0, 1, h);
    rect(g, C.woodDark, w - 3, 0, 1, h);
    for (let y = 2; y < h; y += 3) rect(g, C.wood, 2, y, w - 4, 1);
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.strokeRect(1.5, 0.5, w - 3, 4);
  },
  cellar: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 1, 1, w - 2, h - 2);
    for (let y = 4; y < h - 2; y += 3) rect(g, C.woodDark, 2, y, w - 4, 1);
    circle(g, C.grey, w / 2, h / 2, 1.5);
  },
  coats: (g, w, h) => {
    rect(g, C.woodDark, 0, 0, w, 2);
    // Long winter coats down to the floor.
    rect(g, '#6a4a3a', 1, 2, 4, h - 2);
    rect(g, C.blue, 5, 2, 3, h - 2);
    rect(g, '#5a6a4a', 8, 2, 3, h - 2);
    rect(g, '#3a2a22', 0, h - 1, w, 1);
  },
  shoes: (g, w, h) => {
    rect(g, C.woodDark, 0, 0, w, h - 3);
    for (let x = 2; x < w - 2; x += 4) rect(g, x % 8 ? C.black : '#6a3a2a', x, 2, 2, h - 7);
  },
  umbrella: (g, w, h) => {
    circle(g, C.grey, w / 2, h / 2, 3);
    circle(g, C.red, w / 2 - 1, h / 2 - 1, 1.5);
    circle(g, C.blue, w / 2 + 1, h / 2 + 1, 1.5);
  },
  screen: (g, w) => {
    // A folding screen by the doorway, three linen panels on a wooden frame, zigzag from above;
    // a strip of dark floor between it and the wall: room for one to stand.
    rect(g, 'rgba(0,0,0,.45)', 1, 0, w - 2, 3);
    const p = Math.floor(w / 3);
    for (let i = 0; i < 3; i++) {
      const x = i * p;
      const y = i % 2 ? 6 : 3;
      const pw = i === 2 ? w - x : p + 1;
      rect(g, C.woodDark, x, y, pw, 4);
      rect(g, LINEN, x + 1, y + 1, pw - 2, 2);
    }
    rect(g, C.woodDark, p, 3, 1, 7); // the hinges between the panels
    rect(g, C.woodDark, 2 * p, 3, 1, 7);
  },
  plant: (g, w, h) => {
    circle(g, C.orange, w / 2, h / 2 + 2, 3);
    circle(g, C.greenDark, w / 2, h / 2 - 1, 4);
    circle(g, C.green, w / 2 - 2, h / 2 - 2, 2.5);
    circle(g, C.green, w / 2 + 2, h / 2, 2.5);
  },
  lamp: (g, w, h) => {
    circle(g, C.dark, w / 2, h / 2, 2);
    circle(g, C.yellow, w / 2, h / 2, 3.5);
    circle(g, '#f8d880', w / 2, h / 2, 2);
  },
  rug: (g, w, h) => {
    rect(g, 'rgba(110,20,36,.55)', 1, 1, w - 2, h - 2);
    g.strokeStyle = 'rgba(232,178,58,.45)';
    g.strokeRect(3.5, 3.5, w - 7, h - 7);
    rect(g, 'rgba(200,138,168,.35)', w / 2 - 3, h / 2 - 2, 6, 4);
  },
  fireplace: (g, w, h) => {
    rect(g, '#6a3a2a', 0, 0, w, h);
    for (let y = 1; y < h; y += 3) rect(g, '#5a2e22', 0, y, w, 1);
    rect(g, C.black, 4, 1, w - 8, h - 4);
    rect(g, C.orange, 6, h - 6, w - 12, 2);
    rect(g, C.yellow, 8, h - 7, w - 16, 1);
  },
  piano: (g, w, h) => {
    rect(g, C.black, 0, 0, w, h - 2);
    rect(g, C.white, 1, h - 5, w - 2, 3);
    for (let x = 2; x < w - 1; x += 2) rect(g, C.black, x, h - 5, 1, 2);
  },
  dresser: (g, w, h) => {
    frame(g, C.wood, C.woodDark, 0, 0, w, h - 1);
    rect(g, C.woodDark, 1, h / 2, w - 2, 1);
    circle(g, C.pink, 4, 4, 1.5);
    rect(g, C.white, w - 6, 2, 3, 3);
  },
  mirror: (g, w, h) => {
    g.fillStyle = C.woodDark;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 1, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = C.glass;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 3, h / 2 - 2, 0, 0, Math.PI * 2);
    g.fill();
  },
  bin: (g, w, h) => {
    circle(g, C.grey, w / 2, h / 2, 3);
    circle(g, C.dark, w / 2, h / 2, 2);
  },
  aquarium: (g, w, h) => {
    frame(g, C.water, C.black, 0, 1, w, h - 3);
    circle(g, C.orange, w / 3, h / 2, 1);
    circle(g, C.yellow, (w * 2) / 3, h / 2 - 1, 1);
    rect(g, C.green, 2, h - 4, 3, 1);
  },
  toys: (g, w) => {
    rect(g, C.red, 2, 3, 3, 3);
    rect(g, C.blue, 5, 5, 3, 3);
    rect(g, C.yellow, 3, 7, 3, 3);
    circle(g, C.green, w - 3, 3, 2);
  },
  radiator: (g, w) => {
    for (let x = 0; x < w; x += 2) rect(g, x % 4 ? C.steel : C.white, x, 0, 2, 4);
  },
  bike: (g, w, h) => {
    g.strokeStyle = C.dark;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(5, h / 2, 3.5, 0, Math.PI * 2);
    g.arc(w - 5, h / 2, 3.5, 0, Math.PI * 2);
    g.stroke();
    rect(g, C.red, 5, h / 2 - 2, w - 10, 1);
  },
  bucket: (g, w, h) => {
    circle(g, C.blue, w / 2 - 1, h / 2 + 1, 3);
    circle(g, C.water, w / 2 - 1, h / 2 + 1, 2);
    rect(g, C.woodLight, w / 2 + 1, 1, 1, h / 2);
  },
};

/**
 * The same furniture where nobody could hide: what a real person would see at a glance.
 * Same footprint and colours as in P, only the thing that decides "fits a person or not" changes.
 */
const SOLID: Record<string, Painter> = {
  window: (g, w, h) => {
    // Shut, a grille on the glass, flower pots on a shallow sill.
    niche(g, w, h);
    pane(g, w, true);
    rect(g, '#5a5478', 1, 5, w - 2, 3);
    circle(g, C.green, w * 0.3, 6, 1.5);
    circle(g, C.green, w * 0.7, 6, 1.5);
  },
  curtain: (g, w, h) => {
    // Blinds down over the glass and a short valance: nothing reaches the floor.
    niche(g, w, h);
    pane(g, w, false);
    for (let y = 1; y < 4; y += 1) rect(g, y % 2 ? C.white : '#b8b4c8', 1, y, w - 2, 1);
    rect(g, C.red, 0, 5, w, 2);
    for (let x = 1; x < w - 1; x += 2) rect(g, C.redDark, x, 5, 1, 2);
    rect(g, '#5a5478', 1, 7, w - 2, 2);
  },
  balcony: (g, w, h) => {
    // A French balcony: a railing right on the glass door, no floor out there.
    niche(g, w, h);
    rect(g, NIGHT, 1, 0, w - 2, 4);
    for (let x = 1; x < w - 1; x += 2) rect(g, C.grey, x, 3, 1, 3);
    rect(g, C.grey, 1, 5, w - 2, 1);
    frame(g, C.glass, C.white, 1, 6, w - 2, 4);
    rect(g, C.white, w / 2, 6, 1, 4);
  },
  bed: (g, w, h) => {
    // On a solid platform with drawers: the mattress sits inside a wide wooden base.
    frame(g, C.wood, C.woodDark, 0, 0, w, h);
    rect(g, C.woodDark, 0, 0, w, 3);
    rect(g, C.white, 3, 3, w - 6, h - 6);
    rect(g, '#fff', 4, 4, w / 2 - 5, 6);
    rect(g, '#fff', w / 2 + 1, 4, w / 2 - 5, 6);
    rect(g, C.pink, 3, h * 0.38, w - 6, h * 0.62 - 3);
    rect(g, '#d9a2bd', 3, h * 0.38, w - 6, 3);
    for (const y of [h * 0.5, h * 0.8]) { rect(g, C.yellow, 1, y, 1, 2); rect(g, C.yellow, w - 2, y, 1, 2); }
  },
  wardrobe: (g, w, h) => {
    // Open shelves: folded clothes, the back wall seen through.
    rect(g, C.woodDark, 0, 0, w, h - 1);
    rect(g, C.dark, 1, 1, w - 2, h - 3);
    rect(g, C.woodDark, w / 2, 1, 1, h - 3);
    const cols = [C.blue, C.white, C.pink, '#5a6a4a'];
    for (let x = 2, i = 0; x < w - 2; x += 4, i++) if (x !== w / 2) rect(g, cols[i % cols.length], x, 2, 3, h - 5);
  },
  furs: (g, w, h) => {
    // A shallow chest of drawers, no doors at all.
    frame(g, C.wood, C.woodDark, 0, 0, w, h - 3);
    rect(g, C.woodDark, 1, (h - 3) / 2, w - 2, 1);
    for (const x of [w / 4, (w * 3) / 4]) rect(g, C.yellow, x, 2, 2, 1);
  },
  closet: (g, w, h) => {
    // An open clothes rail with short shirts, the floor visible under them.
    rect(g, C.steel, 0, 1, w, 1);
    const cols = [C.white, C.blue, C.pink, '#5a6a4a', C.yellow];
    for (let x = 1, i = 0; x < w - 2; x += 3, i++) rect(g, cols[i % cols.length], x, 2, 2, h / 2 - 1);
  },
  coats: (g, w, h) => {
    // Short jackets on wall hooks, floor below.
    rect(g, C.woodDark, 0, 0, w, 2);
    rect(g, '#6a4a3a', 1, 2, 4, h / 2 - 1);
    rect(g, C.blue, 7, 2, 4, h / 2 - 2);
  },
  stairs: (g, w, h) => {
    // The space under the steps is closed in: a cupboard front.
    rect(g, C.woodDark, 0, 0, w, h);
    for (let y = 1; y < h; y += 3) rect(g, C.woodLight, 1, y, w - 3, 2);
    rect(g, C.wood, w - 3, 2, 3, h / 2);
    rect(g, C.yellow, w - 2, h / 4, 1, 2);
  },
  sofa: (g, w, h) => sofaBody(g, w, h, 0),
  table: (g, w, h) => {
    // A bare wooden table: the floor shows all round, nothing hangs down.
    rect(g, C.woodDark, 2, 2, w - 4, h - 4);
    rect(g, C.woodLight, 3, 3, w - 6, h - 6);
    for (let y = 5; y < h - 3; y += 4) rect(g, C.wood, 3, y, w - 6, 1);
    rect(g, C.white, w / 2 - 3, h / 2 - 2, 6, 4); // placemat
    circle(g, C.yellow, w / 2, h / 2, 1.5);
  },
  bathtub: (g, w, h) => bathOpen(g, w, h),
  shower: (g, w, h) => {
    // Clear glass: an empty tray, the drain plainly visible.
    rect(g, '#2a3a40', 0, 0, w, h);
    g.strokeStyle = C.glass;
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, w - 1, h - 1);
    circle(g, C.grey, w / 2, h / 2, 1.5);
    rect(g, C.white, 0, h - 1, w, 1);
  },
  laundry: (g, w, h) => {
    // A small basket with a few things in it.
    frame(g, '#c8c4bc', '#8a867e', w / 2 - 3, h / 2 - 2, 6, 5);
    rect(g, C.pink, w / 2 - 2, h / 2 - 1, 2, 2);
    rect(g, C.blue, w / 2, h / 2, 2, 2);
  },
  pipes: (g, w) => {
    // Thin pipes clamped flat to the wall.
    rect(g, C.grey, 0, 0, w, 1);
    rect(g, C.steel, 0, 2, w, 1);
    for (let x = 3; x < w; x += 8) rect(g, C.dark, x, 0, 1, 3);
  },
  boiler: (g, w) => {
    // A small boiler on the wall, the floor under it empty.
    frame(g, C.white, C.grey, w / 2 - 3, 0, 6, 5);
    circle(g, C.red, w / 2, 2, 1);
  },
  boxes: (g, w, h) => {
    // One low row of flat boxes.
    frame(g, C.card, '#8a6030', 1, 1, w / 2 - 2, h / 2);
    frame(g, C.card, '#8a6030', w / 2 + 1, 1, w / 2 - 2, h / 2);
    rect(g, '#d8c090', 2, h / 4, w / 2 - 4, 1);
    rect(g, '#d8c090', w / 2 + 2, h / 4, w / 2 - 4, 1);
  },
  chest: (g, w, h) => {
    // Lid thrown open against the wall, packed to the top.
    rect(g, C.woodDark, 0, 0, w, 2);
    frame(g, C.wood, C.woodDark, 0, 3, w, h - 4);
    const cols = [C.white, C.pink, C.blue, C.yellow, '#5a6a4a'];
    for (let x = 1, i = 0; x < w - 2; x += 3, i++) rect(g, cols[i % cols.length], x + 1, 4, 2, h - 7);
  },
};

/** The bath as it was: no curtain, water in plain view. */
function bathOpen(g: Ctx, w: number, h: number) {
  frame(g, C.white, C.grey, 0, 0, w, h);
  rect(g, C.water, 2, 2, w - 4, h - 4);
  rect(g, C.glass, 3, 3, w / 3, 1);
  rect(g, C.steel, 1, h / 2 - 1, 2, 2);
}

const generic: Painter = (g, w, h) => frame(g, C.wood, C.woodDark, 0, 0, w, h);

/** Paint `kind` into the pixel rect (x, y, w, h), its back against `side`. `solid`: the twin nobody could hide in. */
export function paintFurniture(g: Ctx, kind: string, x: number, y: number, w: number, h: number, side: Side, solid = false): void {
  const vertical = side === 'W' || side === 'E';
  const cw = vertical ? h : w;
  const ch = vertical ? w : h;
  const angle = side === 'N' ? 0 : side === 'S' ? Math.PI : side === 'W' ? -Math.PI / 2 : Math.PI / 2;
  g.save();
  g.translate(x + w / 2, y + h / 2);
  g.rotate(angle);
  g.translate(-cw / 2, -ch / 2);
  ((solid ? SOLID[kind] : undefined) ?? P[kind] ?? generic)(g, cw, ch);
  g.restore();
}

/** Kinds that give off light at night (for the renderer's glow pass). */
export const LIGHTS: Record<string, string> = {
  lamp: 'rgba(255,190,90,.24)',
  fireplace: 'rgba(255,140,60,.26)',
  tv: 'rgba(120,170,255,.18)',
  aquarium: 'rgba(90,170,255,.18)',
  window: 'rgba(150,190,255,.16)',
  curtain: 'rgba(150,190,255,.14)',
  balcony: 'rgba(150,190,255,.18)',
};
