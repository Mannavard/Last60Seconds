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
  door: ['NNNNNN......', 'NnnnnN......', 'NnnnnN......', 'NnNNnN......', 'NnNNnN......', 'NnnnyN......', 'NnnnnN......', 'NnNNnN......', 'NnNNnN......', 'NnnnnN......', 'NnnnnN......', 'NNNNNN......'],
  closet: ['NNNNNNNNNNNN', 'NnnnnNNnnnnN', 'NkkkkNNkkkkN', 'NnnnnNNnnnnN', 'NkkkkNNkkkkN', 'NnnnyNNynnnN', 'NkkkkNNkkkkN', 'NnnnnNNnnnnN', 'NkkkkNNkkkkN', 'NnnnnNNnnnnN', 'NNNNNNNNNNNN', 'NN........NN'],
  floorhatch: ['............', '.NNNNNNNNNN.', '.NnnnnnnnnN.', '.NNNNNNNNNN.', '.NnnnnnnnnN.', '.NNNNyyNNNN.', '.NnnnyynnnN.', '.NNNNNNNNNN.', '.NnnnnnnnnN.', '.NNNNNNNNNN.', '............', '............'],
  coats: ['.....NN.....', '.NNNNNNNNNN.', '.RRbbbggRR..', 'RRRbbbgggRR.', 'RRRbbbgggRR.', 'RRRbbbgggRR.', 'RRRbbbgggRR.', '.RRbbbgggR..', '.RR.bb.gg...', '.....NN.....', '.....NN.....', '...NNNNNN...'],
  boxes: ['............', '.ooooo......', '.onnnoooooo.', '.onnnonnnno.', '.ooooonnnno.', 'ooooooooooo.', 'onnnnnonnno.', 'onnnnnonnno.', 'onnnnnonnno.', 'ooooooooooo.', '............', '............'],
  balcony: ['wwwwwwwwwwww', 'wccccwwccccw', 'wccccwwccccw', 'wccccwwccccw', 'wwwwwwwwwwww', '............', 'dddddddddddd', 'd.d.d.d.d.dd', 'd.d.d.d.d.dd', 'd.d.d.d.d.dd', 'dddddddddddd', '............'],
  chair: ['............', '............', '...NNNNNN...', '...NnnnnN...', '...NnnnnN...', '...NNNNNN...', '...NnnnnN...', '...NNNNNN...', '...N....N...', '...N....N...', '............', '............'],
  stove: ['dddddddddddd', 'dwwwwwwwwwwd', 'dwkkwwwwkkwd', 'dwkkwwwwkkwd', 'dwwwwwwwwwwd', 'dddddddddddd', 'dggggggggggd', 'dgkkkkkkkkgd', 'dgkrrrrrrkgd', 'dgkkkkkkkkgd', 'dggggggggggd', 'dddddddddddd'],
  sink: ['gggggggggggg', 'gwwwwwwwwwwg', 'gwbbbbbbbbwg', 'gwbbbbbbbbwg', 'gwwwwwwwwwwg', 'gggggggggggg', 'NnnnnnNnnnnN', 'NnnnnnNnnnnN', 'NnnnynNynnnN', 'NnnnnnNnnnnN', 'NNNNNNNNNNNN', '............'],
  plant: ['....GG......', '..GGGG.GG...', '.GG.GGGG.G..', '..GGGGGGGG..', '.GGG.GG.GGG.', '...GGGGGG...', '....GGGG....', '....oooo....', '...onnnno...', '...onnnno...', '....oooo....', '............'],
  lamp: ['...yyyyyy...', '..yyyyyyyy..', '..yyyyyyyy..', '.....dd.....', '.....dd.....', '.....dd.....', '.....dd.....', '.....dd.....', '.....dd.....', '...dddddd...', '............', '............'],
  nightstand: ['............', '............', '..NNNNNNNN..', '..NnnnnnnN..', '..NNNNNNNN..', '..NnnyynnN..', '..NnnnnnnN..', '..NNNNNNNN..', '..NnnyynnN..', '..NNNNNNNN..', '..N......N..', '............'],
  bookshelf: ['NNNNNNNNNNNN', 'NrbyrgbyrbgN', 'NNNNNNNNNNNN', 'NbyrgbrybgrN', 'NNNNNNNNNNNN', 'NgrbyrgbyrbN', 'NNNNNNNNNNNN', 'NybrgybrgbyN', 'NNNNNNNNNNNN', 'NrgbyrbgyrbN', 'NNNNNNNNNNNN', 'N..........N'],
  tv: ['............', 'dddddddddddd', 'dkkkkkkkkkkd', 'dkbbkkkkkkkd', 'dkkkkkkkkkkd', 'dkkkkkkkcbkd', 'dkkkkkkkkkkd', 'dddddddddddd', '....dddd....', '..NNNNNNNN..', '..NnnnnnnN..', '..NNNNNNNN..'],
  toilet: ['............', '...wwwwww...', '...wggggw...', '...wwwwww...', '....wwww....', '...wwwwww...', '..wwbbbbww..', '..wbbbbbbw..', '..wwbbbbww..', '...wwwwww...', '....wwww....', '............'],
  desk: ['NNNNNNNNNNNN', 'NnnnnnnnnnnN', 'NnwwwnnnnnnN', 'NnwwwnnnyynN', 'NNNNNNNNNNNN', 'N..........N', 'N..........N', 'NNNN....NNNN', 'NnnN....NnnN', 'NnyN....NynN', 'NnnN....NnnN', 'NNNN....NNNN'],
  rug: ['............', '.pppppppppp.', '.pRRRRRRRRp.', '.pRppppppRp.', '.pRpRRRRpRp.', '.pRpRppRpRp.', '.pRpRppRpRp.', '.pRpRRRRpRp.', '.pRppppppRp.', '.pRRRRRRRRp.', '.pppppppppp.', '............'],
  maniac: ['....kkkk....', '...kddddk...', '..kddddddk..', '.kkkkkkkkkk.', '...kkwkwk...', '...kkkkkk...', '..kddddddk..', '.kddddddddk.', '.kddkddkddk.', 'kdddkddkdddk', 'kdd.kddk.ddk', 'kk..kddk..kk', '....kddk....', '....kk.kk...', '...kkk.kkk..', '..kkkk.kkkk.'],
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
