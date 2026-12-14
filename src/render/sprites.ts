/**
 * Pixel sprites described as string maps, rendered once to canvas and cached.
 * Each char is a palette key; '.' is transparent. Width is always 12px.
 */
const PALETTE: Record<string, string | null> = {
  '.': null,
  k: '#000000',
  w: '#e6e2d6',
  g: '#7d7a72',
  d: '#3a3a3a',
  D: '#2c2a33',
  h: '#4a3828',
  r: '#e0262b',
  R: '#6e0d10',
  y: '#e8b23a',
  b: '#5a7fa8',
  c: '#99aadd',
  n: '#8a5a2b',
  N: '#5a3a1a',
  p: '#c88aa8',
  G: '#4f8a3c',
  o: '#c86a2a',
};

const SPRITES = {
  wardrobe: ['NNNNNNNNNNNN', 'NnnnnnNnnnnN', 'NnnnnnNnnnnN', 'NnnnnnNnnnnN', 'NnnnnyNynnnN', 'NnnnnnNnnnnN', 'NnnnnnNnnnnN', 'NnnnnnNnnnnN', 'NnnnnnNnnnnN', 'NnnnnnNnnnnN', 'NNNNNNNNNNNN', 'NN........NN'],
  bed: ['NNNNNNNNNNNN', 'NwwwwwwwwwwN', 'NwwwwwwwwwwN', 'NppppppppppN', 'NppppppppppN', 'NppwppppwppN', 'NppppppppppN', 'NppppwpppppN', 'NppppppppppN', 'NppppppppppN', 'NNNNNNNNNNNN', 'N..........N'],
  bath: ['.wwwwwwwwww.', 'wwbbbbbbbbww', 'wbbbbbbbbbbw', 'wbbcbbbbbbbw', 'wbbbbbbbbbbw', 'wbbbbbbcbbbw', 'wbbbbbbbbbbw', 'wbbbbbbbbbbw', 'wbbbbbbbbbbw', 'wwbbbbbbbbww', '.wwwwwwwwww.', '....gg......'],
  shower: ['wwwwwwwwwwww', 'wbbbbbbbbbbw', 'wbcbbbbbcbbw', 'wbbbbbbbbbbw', 'wbbbbggbbbbw', 'wbbbbkkbbbbw', 'wbbbbggbbbbw', 'wbbbbbbbbbbw', 'wbbcbbbbcbbw', 'wbbbbbbbbbbw', 'wwwwwwwwwwww', '............'],
  chest: ['............', '..NNNNNNNN..', '.NnnnnnnnnN.', '.NnnnnnnnnN.', '.NNNNNNNNNN.', '.NnnnyynnnN.', '.NnnnyynnnN.', '.NnnnnnnnnN.', '.NnnnnnnnnN.', '.NNNNNNNNNN.', '............', '............'],
  boiler: ['...dddddd...', '..dggggggd..', '..dgrrrrgd..', '..dgrkkrgd..', '..dgrrrrgd..', '..dggggggd..', '..dgwgwggd..', '..dggggggd..', '..dggggggd..', '..dddddddd..', '...d....d...', '............'],
  curtain: ['dddddddddddd', 'rRrRr..rRrRr', 'rRrRr..rRrRr', 'rRrRr..rRrRr', 'rRrRr..rRrRr', 'rRrRr..rRrRr', 'rRrRr..rRrRr', 'rRrRr..rRrRr', 'rRrRr..rRrRr', 'rRrRr..rRrRr', 'rRrRr..rRrRr', '............'],
  window: ['wwwwwwwwwwww', 'wccccwwccccw', 'wccccwwccccw', 'wccccwwccccw', 'wwwwwwwwwwww', 'wbbbbwwbbbbw', 'wbbybwwbbbbw', 'wbbbbwwbbbbw', 'wwwwwwwwwwww', '..dddddddd..', '..d......d..', '..dddddddd..'],
  sofa: ['............', '..nnnnnnnn..', '.nRRRRRRRRn.', '.nRRRRRRRRn.', 'nnRRRRRRRRnn', 'nRRRRRRRRRRn', 'nRRRRRRRRRRn', 'nnnnnnnnnnnn', '.N........N.', '............', '............', '............'],
  hatch: ['NNNNNNNNNNNN', 'NnnnnnnnnnnN', 'NnNNNNNNNNnN', 'NnNkkkkkkNnN', 'NnNkkkkkkNnN', 'NnNkkkkkkNnN', 'NnNkkkkkkNnN', 'NnNNNNNNNNnN', 'NnnnnnnnnnnN', 'NNNNNNNNNNNN', '.N.N.N.N.N..', '............'],
  stairs: ['..........NN', '........NNnn', '........Nnnn', '......NNnnnn', '......Nnnnnn', '....NNnnnnnn', '....Nnnnnnnn', '..NNnnnnnnnn', '..Nnnnnnnnnn', 'NNnnnnnnnnnn', 'Nnnnnnnnnnnn', 'NNNNNNNNNNNN'],
  pipes: ['gg..gg..gg..', 'gg..gg..gg..', 'gggggg..gg..', 'gg..gg..gg..', 'gg..gggggg..', 'gg..gg..gg..', 'gg..gg..gg..', 'gggggg..gggg', 'gg..gg..gg..', 'bb..gg..gg..', '.bb.....gg..', 'bbbbbbbbbbbb'],
  laundry: ['............', '............', '...w..p.....', '..wwp.ww....', '.wwwwwwpw...', '.wgwwwwwww..', 'wwpwwgwwwww.', 'wwwwwwwwgwpw', 'wwgwwpwwwwww', 'wwwwwwwwwwww', '............', '............'],
  table: ['............', '............', 'wwwwwwwwwwww', 'wpwwwpwwwpww', 'wwwwwwwwwwww', 'wpwwwpwwwpww', 'wwwwwwwwwwww', 'w.w......w.w', 'w.N......N.w', '..N......N..', '..N......N..', '............'],
  screen: ['............', '.NNNNNNNNNN.', '.NwwNwwNwwN.', '.NwpNwwNpwN.', '.NwwNpwNwwN.', '.NwwNwwNwwN.', '.NpwNwwNwpN.', '.NwwNwpNwwN.', '.NwwNwwNwwN.', '.NNNNNNNNNN.', '.N..N..N..N.', '............'],
  closet: ['NNNNNNNNNNNN', 'NnnnnNNnnnnN', 'NkkkkNNkkkkN', 'NnnnnNNnnnnN', 'NkkkkNNkkkkN', 'NnnnyNNynnnN', 'NkkkkNNkkkkN', 'NnnnnNNnnnnN', 'NkkkkNNkkkkN', 'NnnnnNNnnnnN', 'NNNNNNNNNNNN', 'NN........NN'],
  floorhatch: ['............', '.NNNNNNNNNN.', '.NnnnnnnnnN.', '.NNNNNNNNNN.', '.NnnnnnnnnN.', '.NNNNyyNNNN.', '.NnnnyynnnN.', '.NNNNNNNNNN.', '.NnnnnnnnnN.', '.NNNNNNNNNN.', '............', '............'],
  coats: ['.....NN.....', '.NNNNNNNNNN.', '.RRbbbggRR..', 'RRRbbbgggRR.', 'RRRbbbgggRR.', 'RRRbbbgggRR.', 'RRRbbbgggRR.', '.RRbbbgggR..', '.RR.bb.gg...', '.....NN.....', '.....NN.....', '...NNNNNN...'],
  boxes: ['............', '.ooooo......', '.onnnoooooo.', '.onnnonnnno.', '.ooooonnnno.', 'ooooooooooo.', 'onnnnnonnno.', 'onnnnnonnno.', 'onnnnnonnno.', 'ooooooooooo.', '............', '............'],
  balcony: ['wwwwwwwwwwww', 'wccccwwccccw', 'wccccwwccccw', 'wccccwwccccw', 'wwwwwwwwwwww', '............', 'dddddddddddd', 'd.d.d.d.d.dd', 'd.d.d.d.d.dd', 'd.d.d.d.d.dd', 'dddddddddddd', '............'],
  maniac: ['....kkkk....', '...kddddk...', '..kddddddk..', '.kkkkkkkkkk.', '...kkwkwk...', '...kkkkkk...', '..kddddddk..', '.kddddddddk.', '.kddkddkddk.', 'kdddkddkdddk', 'kdd.kddk.ddk', 'kk..kddk..kk', '....kddk....', '....kk.kk...', '...kkk.kkk..', '..kkkk.kkkk.'],
  // Cloaks (see render/killerLook.ts): a pointed hood, and the brimmed hood over a floor-length robe; three heights each.
  cloakPointedLow: ['.....kk.....', '....kDDk....', '...kdDDdk...', '..kdkkkkdk..', '..kdkkkkdk..', '..kddkkddk..', '.kddddddddk.', '.kddDddDddk.', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', '.kkkkkkkkkk.'],
  cloakPointed: ['.....kk.....', '....kDDk....', '...kdDDdk...', '..kdkkkkdk..', '..kdkkkkdk..', '..kddkkddk..', '.kddddddddk.', '.kddDddDddk.', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', '.kkkkkkkkkk.'],
  cloakPointedTall: ['.....kk.....', '....kDDk....', '...kdDDdk...', '..kdkkkkdk..', '..kdkkkkdk..', '..kddkkddk..', '.kddddddddk.', '.kddDddDddk.', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', 'kddDddddDddk', '.kkkkkkkkkk.'],
  cloakBrimLow: ['....kkkk....', '...kddddk...', '..kddddddk..', '.kkkkkkkkkk.', '...kkkkkk...', '...kkkkkk...', '..kddddddk..', '.kddddddddk.', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', '.kkkkkkkkkk.'],
  cloakBrim: ['....kkkk....', '...kddddk...', '..kddddddk..', '.kkkkkkkkkk.', '...kkkkkk...', '...kkkkkk...', '..kddddddk..', '.kddddddddk.', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', '.kkkkkkkkkk.'],
  cloakBrimTall: ['....kkkk....', '...kddddk...', '..kddddddk..', '.kkkkkkkkkk.', '...kkkkkk...', '...kkkkkk...', '..kddddddk..', '.kddddddddk.', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', 'kdddDddDdddk', '.kkkkkkkkkk.'],
  // The plain killers — no robe: a man in a knit mask, a woman with her hair out. Three heights each.
  plainManLow: ['....kkkk....', '...kddddk...', '...kddddk...', '...kkkkkk...', '...kddddk...', '....kddk....', '..kddddddk..', '.kddddddddk.', '.kddkddkddk.', 'kdddkddkdddk', 'kdd.kddk.ddk', 'kk..kddk..kk', '....kddk....', '...kk..kk...', '..kkk..kkk..'],
  plainMan: ['....kkkk....', '...kddddk...', '...kddddk...', '...kkkkkk...', '...kddddk...', '....kddk....', '..kddddddk..', '.kddddddddk.', '.kddkddkddk.', '.kddkddkddk.', 'kdddkddkdddk', 'kdd.kddk.ddk', 'kk..kddk..kk', '....kddk....', '...kk..kk...', '...kk..kk...', '...kk..kk...', '...kk..kk...', '..kkk..kkk..'],
  plainManTall: ['....kkkk....', '...kddddk...', '...kddddk...', '...kkkkkk...', '...kddddk...', '....kddk....', '..kddddddk..', '.kddddddddk.', '.kddkddkddk.', '.kddkddkddk.', '.kddkddkddk.', '.kddkddkddk.', 'kdddkddkdddk', 'kdd.kddk.ddk', 'kk..kddk..kk', '....kddk....', '...kk..kk...', '...kk..kk...', '...kk..kk...', '...kk..kk...', '...kk..kk...', '...kk..kk...', '..kkk..kkk..'],
  plainWomanLow: ['....kkkk....', '...khhhhk...', '..khhhhhhk..', '..hkkkkkkh..', '..hkddddkh..', '..hhkddkhh..', '..hkddddkh..', '..hdkddkdh..', '..kdkddkdk..', '..kkkddkkk..', '...kddddk...', '..kddddddk..', '.kkkkkkkkkk.', '....k..k....', '...kk..kk...'],
  plainWoman: ['....kkkk....', '...khhhhk...', '..khhhhhhk..', '..hkkkkkkh..', '..hkddddkh..', '..hhkddkhh..', '..hkddddkh..', '..hdkddkdh..', '..kdkddkdk..', '..kdkddkdk..', '..kkkddkkk..', '...kddddk...', '..kddddddk..', '..kddddddk..', '.kkkkkkkkkk.', '....k..k....', '....k..k....', '....k..k....', '...kk..kk...'],
  plainWomanTall: ['....kkkk....', '...khhhhk...', '..khhhhhhk..', '..hkkkkkkh..', '..hkddddkh..', '..hhkddkhh..', '..hkddddkh..', '..hdkddkdh..', '..kdkddkdk..', '..kdkddkdk..', '..kdkddkdk..', '..kdkddkdk..', '..kkkddkkk..', '...kddddk...', '..kddddddk..', '..kddddddk..', '..kddddddk..', '..kddddddk..', '.kkkkkkkkkk.', '....k..k....', '....k..k....', '....k..k....', '...kk..kk...'],
  // The same figure with the eye slit dark: during the hunt the eyes are drawn live on top (HouseMap).
  maniacBody: ['....kkkk....', '...kddddk...', '..kddddddk..', '.kkkkkkkkkk.', '...kkkkkk...', '...kkkkkk...', '..kddddddk..', '.kddddddddk.', '.kddkddkddk.', 'kdddkddkdddk', 'kdd.kddk.ddk', 'kk..kddk..kk', '....kddk....', '....kk.kk...', '...kkk.kkk..', '..kkkk.kkkk.'],
  face: ['..gggggggg..', '.gwwwwwwwwg.', '.gwwwwwwwwg.', '.gwkwwwwkwg.', '.gwwwwwwwwg.', '.gwwwggwwwg.', '.gwwwwwwwwg.', '.gwwkkkkwwg.', '..gwwwwwwg..', '...gggggg...', '..dddddddd..', '.dddddddddd.'],
} satisfies Record<string, string[]>;

export type SpriteName = keyof typeof SPRITES;

export function hasSprite(name: string): name is SpriteName {
  return name in SPRITES;
}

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

const urlCache = new Map<string, string>();

/** Data URL of a sprite, for use in <img>. */
export function spriteUrl(name: SpriteName, tint?: string): string {
  const key = `${name}|${tint ?? ''}`;
  let url = urlCache.get(key);
  if (!url) {
    url = spriteCanvas(name, tint).toDataURL();
    urlCache.set(key, url);
  }
  return url;
}
