/**
 * What he left in the house (core/court.ts), drawn over the furniture in its own frame (wall at the top),
 * the way render/furniture.ts draws the furniture itself: a glass on the sink, a cigarette end on the sill,
 * a clean patch in the dust where something stood.
 */
import type { SceneKind, ScenePiece } from '../data/court';
import { TILE_PX } from './mapRenderer';

const T = TILE_PX;

function onPiece(g: CanvasRenderingContext2D, p: ScenePiece, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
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

const px = (g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
};

/** Paints what he left onto a transparent canvas the size of the map. */
export function paintScene(c: HTMLCanvasElement, houseW: number, houseH: number, what: SceneKind | null, piece: ScenePiece | null): void {
  c.width = houseW * T;
  c.height = houseH * T;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, c.width, c.height);
  if (!what || !piece) return;
  if (what === 'drink') {
    onPiece(g, piece, (g, w) => {
      px(g, '#3a5a7a', w - 5, 2, 4, 4);
      px(g, '#bfe2f6', w - 4, 3, 2, 2);
      px(g, '#ffffff', w - 4, 3, 1, 1);
    });
  } else if (what === 'smoke') {
    onPiece(g, piece, (g, w) => {
      const bx = Math.round(w / 2) + 2;
      px(g, '#3a3530', bx - 1, 1, 6, 3);
      px(g, '#e8e2d0', bx, 2, 3, 1);
      px(g, '#c87a3a', bx + 3, 2, 1, 1);
    });
  } else if (what === 'trophy') {
    onPiece(g, piece, (g, w) => {
      const bx = Math.round(w / 2) - 3;
      px(g, '#8a6a4a', bx - 1, 1, 9, 8);
      px(g, '#5e3c20', bx, 2, 7, 6);
    });
  } else if (piece.kind === 'tv') {
    // The screen he switched off: dead black.
    onPiece(g, piece, (g, w) => px(g, '#08070c', 2, 0, w - 4, 3));
  }
}
