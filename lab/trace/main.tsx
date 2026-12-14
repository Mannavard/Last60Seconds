/**
 * Trace lab (dev only): /lab/trace.html — one moment of "knowing is not proving".
 * You are the victim, hidden. He comes in, drinks at the kitchen sink, switches the TV off with a bare hand,
 * takes something off the bedroom dresser and leaves. Nothing on screen says so: you see it, hear it, or miss it.
 * Morning: the same house in daylight, two envelopes for the lab. The lab answers only about what you sent.
 * ?seed=N another house · ?fog=0 every room in view · ?s=morning straight to the morning · ?z=1 no scaling.
 */
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/ibm-plex-mono/cyrillic-600.css';
import '../../src/styles/fonts.css';
import '../../src/styles/theme.css';
import '../../src/styles/components.css';
import '../../src/styles/night.css';
import './trace.css';
import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { generateHouse } from '../../src/core/house';
import { findPath, isWalkable } from '../../src/core/path';
import { Rng } from '../../src/core/rng';
import { lightAt } from '../../src/core/sight';
import { TILE, type House, type Point, type Side } from '../../src/core/types';
import { ROOM_NAMES } from '../../src/data/rooms';
import { renderHouse, TILE_PX } from '../../src/render/mapRenderer';
import { lookFor } from '../../src/render/killerLook';
import { spriteUrl } from '../../src/render/sprites';
import { audioContext, sfx } from '../../src/audio/sfx';
import { facing, hunter, hunterPose, speed, stepMs } from '../../src/state/purgePlayer';
import { HuntLight } from '../../src/ui/components/HuntLight';
import { Pix } from '../../src/ui/components/Pix';
import { arrows } from '../../src/ui/components/Button';

const q = new URLSearchParams(location.search);
const FOG = q.get('fog') !== '0';

const fit = () => {
  const forced = q.get('z');
  const z = forced ? Number(forced) : Math.min(innerWidth / 1280, innerHeight / 720);
  document.documentElement.style.setProperty('--z', String(z));
};
fit();
addEventListener('resize', fit);

// ---------- The house: one with a TV in the living room, a sink in the kitchen, a dresser in the bedroom ----------

interface Piece { i: number; kind: string; x: number; y: number; w: number; h: number; side: Side; roomId: number; name: string }

const NAMES: Record<string, string> = {
  bed: 'Кровать', nightstand: 'Тумбочка', wardrobe: 'Шкаф', furs: 'Шкаф с шубами', closet: 'Стенной шкаф', sofa: 'Диван',
  coffee: 'Журнальный столик', tv: 'Телевизор', bookshelf: 'Книжная полка', table: 'Стол', chair: 'Стул', desk: 'Письменный стол',
  counter: 'Столешница', sink: 'Мойка', stove: 'Плита', fridge: 'Холодильник', bathtub: 'Ванна', shower: 'Душ', toilet: 'Унитаз',
  basin: 'Раковина', laundry: 'Корзина с бельём', chest: 'Сундук', boxes: 'Коробки', pipes: 'Трубы', boiler: 'Котёл',
  stairs: 'Лестница', ladder: 'Лаз на чердак', cellar: 'Люк в подвал', coats: 'Вешалка', shoes: 'Обувная полка',
  curtain: 'Окно', window: 'Окно', balcony: 'Балконная дверь', plant: 'Цветок', lamp: 'Торшер', armchair: 'Кресло',
  fireplace: 'Камин', piano: 'Пианино', dresser: 'Комод', mirror: 'Зеркало', washer: 'Стиральная машина', bin: 'Мусорное ведро',
  umbrella: 'Зонты', aquarium: 'Аквариум', toys: 'Игрушки', radiator: 'Батарея', bike: 'Велосипед', bucket: 'Ведро', jars: 'Полка с банками',
};
const CLOTH = new Set(['bed', 'sofa', 'armchair', 'laundry', 'coats', 'furs', 'curtain']);

function piecesOf(house: House): Piece[] {
  const out: Omit<Piece, 'i'>[] = [
    ...house.decor.filter((d) => d.blocks && d.id !== 'rug' && d.id !== 'screen').map((d) => ({ kind: d.id, x: d.x, y: d.y, w: d.w, h: d.h, side: d.side, roomId: d.roomId, name: NAMES[d.id] ?? d.id })),
    ...house.spots.filter((s) => s.furniture !== 'screen').map((s) => ({ kind: s.furniture, x: s.x, y: s.y, w: s.w, h: s.h, side: s.side, roomId: s.roomId, name: NAMES[s.furniture] ?? s.template.name })),
  ];
  return out.map((p, i) => ({ ...p, i }));
}

function findHouse(from: number) {
  for (let seed = from; seed < from + 800; seed++) {
    const house = generateHouse(new Rng(`trace-${seed}`), 'landscape');
    const all = piecesOf(house);
    const inRoom = (kind: string, type: string) => all.find((p) => p.kind === kind && house.rooms[p.roomId]?.type === type);
    const sink = inRoom('sink', 'kitchen');
    const tv = inRoom('tv', 'living');
    const dresser = inRoom('dresser', 'bedroom');
    if (sink && tv && dresser) return { seed, house, all, sink, tv, dresser };
  }
  throw new Error('no house with a TV, a sink and a dresser');
}

const H = findHouse(Number(q.get('seed') ?? 1));
const { house } = H;
const T = TILE_PX;
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const mid = (p: Piece) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });

/** Floor tiles right beside a piece of furniture: where he stands to touch it. */
function beside(p: Piece): Point[] {
  const out: Point[] = [];
  for (let y = p.y - 1; y <= p.y + p.h; y++) {
    for (let x = p.x - 1; x <= p.x + p.w; x++) {
      const inside = x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;
      const corner = (x < p.x || x >= p.x + p.w) && (y < p.y || y >= p.y + p.h);
      if (!inside && !corner && isWalkable(house, x, y)) out.push({ x, y });
    }
  }
  return out;
}

/** Rooms seen from a hiding place: its own, and the ones through its doors. */
function seenFrom(roomId: number): Set<number> {
  const seen = new Set([roomId]);
  for (let y = 0; y < house.h; y++) {
    for (let x = 0; x < house.w; x++) {
      if (house.tiles[y][x] !== TILE.DOOR) continue;
      const near = [house.roomOf[y][x - 1], house.roomOf[y][x + 1], house.roomOf[y - 1]?.[x], house.roomOf[y + 1]?.[x]].filter((r): r is number => r !== undefined && r >= 0);
      if (near.includes(roomId)) near.forEach((r) => seen.add(r));
    }
  }
  return seen;
}

// ---------- What changes in the house: drawn over the furniture, in its own frame (wall at the top) ----------

function onPiece(g: CanvasRenderingContext2D, p: Piece, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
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

interface Changes { tvOff: boolean; glass: boolean; boxGone: boolean; day: boolean }

function paintChanges(c: HTMLCanvasElement, ch: Changes) {
  c.width = house.w * T;
  c.height = house.h * T;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  // The TV: a live blue screen, or a dead black one.
  onPiece(g, H.tv, (g, w) => {
    px(g, '#111018', 2, 0, w - 4, 3);
    if (!ch.tvOff) { px(g, '#5a8ad0', 3, 1, w - 6, 1); px(g, '#9ac0f0', 4, 1, 2, 1); }
  });
  // The dresser: her little red box with a brass clasp — or, once he took it, the clean patch it stood on.
  onPiece(g, H.dresser, (g, w) => {
    const bx = Math.round(w / 2) - 3;
    if (!ch.boxGone) {
      px(g, '#6e1424', bx, 2, 7, 6);
      px(g, '#a8283a', bx + 1, 3, 5, 4);
      px(g, '#e8b23a', bx + 3, 6, 1, 1);
    } else {
      px(g, '#8a6a4a', bx - 1, 1, 9, 8);
      px(g, '#5e3c20', bx, 2, 7, 6);
    }
  });
  // A glass left on the edge of the sink.
  if (ch.glass) {
    onPiece(g, H.sink, (g, w) => {
      px(g, '#3a5a7a', w - 5, 2, 4, 4);
      px(g, '#bfe2f6', w - 4, 3, 2, 2);
      px(g, '#ffffff', w - 4, 3, 1, 1);
    });
  }
}

// ---------- Sound: footsteps by distance, the TV murmuring, the tap, a glass set down ----------

let tv: { gain: GainNode; stop: () => void } | null = null;
let noiseBuf: AudioBuffer | null = null;
function noise(a: AudioContext): AudioBuffer {
  if (noiseBuf) return noiseBuf;
  noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function loop(a: AudioContext, band: number, qv: number, rate: number, depth: number, vol: number) {
  const src = a.createBufferSource();
  src.buffer = noise(a);
  src.loop = true;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = band;
  f.Q.value = qv;
  const am = a.createGain();
  am.gain.value = 1 - depth;
  const lfo = a.createOscillator();
  lfo.frequency.value = rate;
  const lg = a.createGain();
  lg.gain.value = depth;
  lfo.connect(lg).connect(am.gain);
  const out = a.createGain();
  out.gain.value = vol;
  src.connect(f).connect(am).connect(out).connect(a.destination);
  src.start();
  lfo.start();
  return { gain: out, stop: () => { try { src.stop(); lfo.stop(); } catch { /* already */ } } };
}
function tvOn(vol: number) {
  const a = audioContext();
  if (!a) return;
  if (tv) { tv.gain.gain.setTargetAtTime(vol, a.currentTime, 0.2); return; }
  // Voices on a late programme: a band of noise that rises and falls like speech.
  tv = loop(a, 820, 1.6, 4.3, 0.75, vol);
}
function tvCut() {
  const a = audioContext();
  if (!a || !tv) return;
  tv.gain.gain.setTargetAtTime(0, a.currentTime, 0.004);
  const t = tv;
  tv = null;
  setTimeout(t.stop, 200);
}
function tap(vol: number, ms: number) {
  const a = audioContext();
  if (!a) return;
  const w = loop(a, 2600, 0.7, 11, 0.35, 0);
  w.gain.gain.setTargetAtTime(vol, a.currentTime, 0.05);
  w.gain.gain.setTargetAtTime(0, a.currentTime + ms / 1000, 0.06);
  setTimeout(w.stop, ms + 500);
}
function ping(freq: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const a = audioContext();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination);
  o.start();
  o.stop(a.currentTime + dur + 0.05);
}

// ---------- What the lab says about each thing sent ----------

interface Finding { head: string; lines: string[]; foreign: boolean }
function labOn(p: Piece): Finding {
  const room = ROOM_NAMES[house.rooms[p.roomId].type].toLowerCase();
  if (p === H.tv) return { head: 'Телевизор, гостиная', foreign: true, lines: ['Кнопка питания: пригодный отпечаток, указательный палец правой руки.', 'Жертве не принадлежит. В картотеке совпадений нет.', 'Пригоден для сравнения.'] };
  if (p === H.sink) return { head: 'Мойка и стакан, кухня', foreign: true, lines: ['На кромке стакана — слюна. Группа крови III (B); у жертвы — II (A).', 'Отпечатки на стекле смыты водой, непригодны.'] };
  if (p === H.dresser) return { head: 'Комод, спальня', foreign: true, lines: ['Пригодных отпечатков нет.', 'На крышке — две ворсинки серой шерсти, грубая вязка. Вещей из такой шерсти в доме нет.', 'В пыли — чистый прямоугольник 8 × 6 см.'] };
  if (CLOTH.has(p.kind)) return { head: `${p.name}, ${room}`, foreign: false, lines: ['Волокна и волосы — только жертвы.'] };
  if (p.kind === 'window' || p.kind === 'curtain' || p.kind === 'balcony') return { head: `${p.name}, ${room}`, foreign: false, lines: ['Закрыто изнутри. Следов взлома нет.'] };
  return { head: `${p.name}, ${room}`, foreign: false, lines: ['Отпечатки только жертвы.'] };
}

// ---------- The screen ----------

type Phase = 'hide' | 'hunt' | 'morning' | 'lab';
const STEP = 300;
const LOOK = lookFor(`trace-${H.seed}`, { height: 'tall' });
const SHADOW = lookFor(`trace-${H.seed}`, { height: 'mid' });
const ROOM_LABELS = house.rooms.map((r) => ({ r, name: ROOM_NAMES[r.type] }));

function App() {
  const skip = q.get('s') === 'morning';
  const [phase, setPhase] = useState<Phase>(skip ? 'morning' : 'hide');
  const [me, setMe] = useState<number | null>(null);
  const [ch, setCh] = useState<Changes>({ tvOff: skip, glass: skip, boxGone: skip, day: skip });
  const [picks, setPicks] = useState<number[]>([]);
  const [hover, setHover] = useState<number | null>(null);
  const [clock, setClock] = useState(0);
  const [dawn, setDawn] = useState(false);
  const over = useRef<HTMLCanvasElement>(null);
  const base = useRef<HTMLCanvasElement>(null);
  const token = useRef(0);
  stepMs.value = STEP;
  speed.value = 1;

  useEffect(() => {
    const c = base.current!;
    const img = renderHouse(house);
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d')!.drawImage(img, 0, 0);
  }, []);
  useEffect(() => { if (over.current) paintChanges(over.current, ch); }, [ch]);
  useEffect(() => {
    if (phase !== 'hunt') return;
    const t = setInterval(() => setClock((c) => c + 1), 7000);
    return () => clearInterval(t);
  }, [phase]);

  const spot = me === null ? null : house.spots[me];
  const seen = useMemo(() => (spot && FOG ? seenFrom(spot.roomId) : null), [spot]);
  // Light comes off the TV only while it is on.
  const lightHouse = useMemo(() => (ch.tvOff ? { ...house, decor: house.decor.filter((d) => !(d.id === 'tv' && d.x === H.tv.x && d.y === H.tv.y)) } : house), [ch.tvOff]);

  const vol = (p: Point) => {
    if (!spot) return 0.5;
    const d = Math.hypot(p.x - (spot.x + spot.w / 2), p.y - (spot.y + spot.h / 2));
    return Math.max(0.12, 1 - d / 24);
  };

  async function hunt() {
    const my = ++token.current;
    const wait = (ms: number) => new Promise<void>((ok, no) => setTimeout(() => (my === token.current ? ok() : no(new Error('reset'))), ms));
    const walkTo = async (goals: Point[]) => {
      const from = hunter.peek()!;
      const path = findPath(house, from, goals) ?? [];
      hunterPose.value = '';
      for (const p of path) {
        const cur = hunter.peek()!;
        facing.value = (Math.atan2(p.y - cur.y, p.x - cur.x) * 180) / Math.PI;
        hunter.value = p;
        sfx.step(vol(p) * 0.8);
        await wait(STEP);
      }
    };
    const faceTo = (p: Piece) => {
      const at = hunter.peek()!;
      const m = mid(p);
      facing.value = (Math.atan2(m.y - 0.5 - at.y, m.x - 0.5 - at.x) * 180) / Math.PI;
    };
    try {
      await wait(1400);
      sfx.handle();
      await wait(1100);
      sfx.creak();
      hunter.value = { ...house.entry };
      await wait(900);
      // He goes the short way round: nearest of the three first.
      const left = [H.sink, H.tv, H.dresser];
      while (left.length) {
        const at = hunter.peek()!;
        left.sort((a, b) => (findPath(house, at, beside(a))?.length ?? 99) - (findPath(house, at, beside(b))?.length ?? 99));
        const p = left.shift()!;
        await walkTo(beside(p));
        faceTo(p);
        hunterPose.value = 'stop';
        await wait(900);
        const v = vol(mid(p));
        if (p === H.sink) {
          hunterPose.value = 'lean';
          ping(980, 0.12, 0.05 * v, 'square');
          await wait(250);
          tap(0.22 * v, 2300);
          await wait(2600);
          ping(2640, 0.5, 0.07 * v);
          ping(3960, 0.3, 0.025 * v);
          setCh((c) => ({ ...c, glass: true }));
          await wait(900);
        } else if (p === H.tv) {
          await wait(700);
          sfx.click();
          tvCut();
          setCh((c) => ({ ...c, tvOff: true }));
          await wait(1300);
        } else {
          hunterPose.value = 'lean';
          await wait(1500);
          ping(150, 0.08, 0.12 * v, 'triangle');
          setCh((c) => ({ ...c, boxGone: true }));
          await wait(1100);
        }
      }
      await walkTo([house.entry]);
      hunter.value = null;
      sfx.creak();
      await wait(2200);
      hunterPose.value = '';
      setDawn(true);
      setCh((c) => ({ ...c, day: true }));
      setPhase('morning');
      await wait(2600);
      setDawn(false);
    } catch { /* reset mid-hunt */ }
  }

  const start = () => {
    tvOn(0.05 * vol(mid(H.tv)));
    setPhase('hunt');
    void hunt();
  };
  const again = () => {
    token.current++;
    tvCut();
    hunter.value = null;
    hunterPose.value = '';
    setCh({ tvOff: false, glass: false, boxGone: false, day: false });
    setPicks([]);
    setMe(null);
    setClock(0);
    setDawn(false);
    setPhase('hide');
  };
  const pickSpot = (i: number) => {
    tvOn(0.04);
    setMe(i);
  };
  const toggle = (i: number) => setPicks((ps) => (ps.includes(i) ? ps.filter((x) => x !== i) : ps.length < 2 ? [...ps, i] : ps));

  const h = hunter.value;
  const roomAt = (p: Point) => house.roomOf[p.y]?.[p.x] ?? -1;
  const hRoom = h ? roomAt(h) : -1;
  const hSeen = Boolean(h && (!seen || (hRoom >= 0 ? seen.has(hRoom) : [roomAt({ x: h.x - 1, y: h.y }), roomAt({ x: h.x + 1, y: h.y }), roomAt({ x: h.x, y: h.y - 1 }), roomAt({ x: h.x, y: h.y + 1 })].some((r) => r >= 0 && seen.has(r)))));
  const shade = Boolean(h && !lightAt(lightHouse, undefined, [], h));
  const look = shade ? SHADOW : LOOK;
  const cell = 1.4 / 12;
  const rad = (facing.value * Math.PI) / 180;
  const pose = hunterPose.value;
  const time = `03:${String(11 + clock).padStart(2, '0')}`;

  return (
    <>
      <div class="tr-bg" />
      <div class={`tr tr--${phase}`}>
        <div class="tr-mapbox">
          <div class={`map map--landscape tr-map${ch.day ? ' tr-map--day' : ''}`} style={{ aspectRatio: `${house.w} / ${house.h}`, '--ratio': String(house.w / house.h), '--step': `${STEP / 1000}s` }}>
            <canvas ref={base} class="map__canvas px" aria-hidden="true" data-overlap-ok />
            <canvas ref={over} class="tr-over px" aria-hidden="true" data-overlap-ok />
            <HuntLight house={lightHouse} killer={undefined} on={phase === 'hunt'} />
            {/* The TV's blue light flickering over the room while it plays. */}
            {!ch.tvOff && <span class={`tr-tvglow${phase === 'hunt' ? ' tr-tvglow--night' : ''}`} style={{ left: pct(mid(H.tv).x, house.w), top: pct(mid(H.tv).y, house.h), width: pct(7, house.w) }} aria-hidden="true" />}
            {phase === 'hunt' && seen && house.rooms.filter((rm) => !seen.has(rm.id)).map((rm) => (
              <span key={rm.id} class="fog" style={{ left: pct(rm.x - 0.5, house.w), top: pct(rm.y - 0.5, house.h), width: pct(rm.w + 1, house.w), height: pct(rm.h + 1, house.h) }} aria-hidden="true" />
            ))}
            <div class="map__ov">
              {ROOM_LABELS.map(({ r, name }) => (
                <span key={r.id} class="room-label" style={{ left: pct(r.x + 0.2, house.w), top: pct(r.y + 0.1, house.h) }}>{name}</span>
              ))}

              {(phase === 'hide' || phase === 'hunt') && house.spots.map((s) => {
                if (phase === 'hunt' && s.index !== me) return null;
                const cls = ['pin'];
                if (phase === 'hide') cls.push('pin--pick');
                if (me === s.index) cls.push('pin--me');
                return (
                  <button key={s.index} type="button" class={cls.join(' ')} disabled={phase !== 'hide'}
                    style={{ left: pct(s.x, house.w), top: pct(s.y, house.h), width: pct(s.w, house.w), height: pct(s.h, house.h) }}
                    aria-label={`Укрытие ${s.index + 1}: ${s.template.name}`} onClick={() => pickSpot(s.index)}>
                    <span class="pin__num">{me === s.index && <Pix k="you" size={11} color="#fff" />}{s.index + 1}</span>
                  </button>
                );
              })}

              {phase === 'morning' && H.all.map((p) => {
                const n = picks.indexOf(p.i);
                const full = picks.length >= 2 && n < 0;
                return (
                  <button key={p.i} type="button" class={`ev${n >= 0 ? ' ev--on' : ''}${full ? ' ev--full' : ''}${hover === p.i ? ' ev--hl' : ''}`}
                    style={{ left: pct(p.x, house.w), top: pct(p.y, house.h), width: pct(p.w, house.w), height: pct(p.h, house.h) }}
                    aria-label={p.name} onClick={() => toggle(p.i)} onPointerEnter={() => setHover(p.i)} onPointerLeave={() => setHover(null)}>
                    {(n >= 0 || hover === p.i) && <span class="ev__name">{n >= 0 && <b>{n + 1}</b>}{p.name}</span>}
                  </button>
                );
              })}

              {phase === 'hunt' && h && hSeen && (
                <div class={`hunter${pose ? ` hunter--${pose}` : ''}${shade ? ' hunter--shade' : ''}`}
                  style={{ left: pct(h.x - 0.2, house.w), top: pct(h.y + 0.967 - look.rows * cell, house.h), width: pct(1.4, house.w), '--step': `${STEP / 1000}s`,
                    '--lx': `${(Math.cos(rad) * 14).toFixed(1)}%`, '--ly': `${(Math.sin(rad) * 7).toFixed(1)}%`, '--lr': `${(Math.cos(rad) * 8).toFixed(1)}deg` }}
                  aria-hidden="true">
                  <span class="hunter__body" style={{ '--rows': look.rows, '--eye-y': look.eyeY, '--eye-l': look.eyeL, '--eye-r': look.eyeR }}>
                    <img class="px" src={spriteUrl(look.sprite)} alt="" />
                    <span class={`eyes${pose === 'lean' ? ' eyes--squint' : ''} eyes--pedant`}
                      style={{ transform: `translate(${(Math.cos(rad) * 1.1 * 100) / 12}%, ${((Math.sin(rad) > 0 ? Math.sin(rad) * 0.9 : Math.sin(rad) * 0.25) * 100) / look.rows}%)` }}>
                      <span class="eye eye--l" />
                      <span class="eye eye--r" />
                    </span>
                  </span>
                </div>
              )}
            </div>
            {dawn && <div class="tr-dawn"><span>УТРО</span></div>}
          </div>
        </div>

        <aside class="tr-side">
          {phase === 'hide' && (
            <>
              <div class="tr-head">ПОГРУЖЕНИЕ <span class="tr-clock">{time}</span></div>
              <p class="tr-line">В замке скребётся ключ.</p>
              {spot && <p class="tr-me"><Pix k="you" size={11} color="#fff" /> №{spot.index + 1} · {spot.template.name}</p>}
              <button type="button" class="btn btn--go tr-btn" disabled={me === null} onClick={start}>ЗАТАИТЬСЯ</button>
            </>
          )}
          {phase === 'hunt' && (
            <>
              <div class="tr-head tr-head--hot">ПОГРУЖЕНИЕ <span class="tr-clock">{time}</span></div>
              {spot && <p class="tr-me"><Pix k="you" size={11} color="#fff" /> №{spot.index + 1} · {spot.template.name}</p>}
            </>
          )}
          {phase === 'morning' && (
            <>
              <div class="tr-head">УТРО <span class="tr-clock">08:40</span></div>
              <div class="tr-envs">
                {[0, 1].map((k) => {
                  const p = picks[k] !== undefined ? H.all[picks[k]] : null;
                  return (
                    <div key={k} class={`tr-env${p ? ' tr-env--on' : ''}`}>
                      <span class="tr-env__n">{k + 1}</span>
                      {p ? <span>{p.name}<small>{ROOM_NAMES[house.rooms[p.roomId].type]}</small></span> : <span class="tr-env__empty">конверт</span>}
                    </div>
                  );
                })}
              </div>
              <button type="button" class="btn btn--go tr-btn" disabled={!picks.length} onClick={() => setPhase('lab')}>{arrows('В ЛАБОРАТОРИЮ ▶')}</button>
            </>
          )}
          {phase === 'lab' && (
            <>
              <div class="tr-head">ОТДЕЛ 60</div>
              <button type="button" class="btn btn--go tr-btn" onClick={again}>{arrows('◀ ЕЩЁ РАЗ')}</button>
            </>
          )}
        </aside>

        {phase === 'lab' && (
          <div class="tr-paper-wrap">
            <article class="tr-paper">
              <header>
                <div class="tr-paper__org">ОТДЕЛ 60 · КРИМИНАЛИСТИЧЕСКАЯ ЛАБОРАТОРИЯ</div>
                <div class="tr-paper__title">Заключение № 0412</div>
                <div class="tr-paper__sub">Получено на следующий день · исследовано объектов: {picks.length}</div>
              </header>
              {picks.map((i, k) => {
                const f = labOn(H.all[i]);
                return (
                  <section key={i} class="tr-item">
                    <div class="tr-item__head"><span>Объект {k + 1}.</span> {f.head}</div>
                    {f.lines.map((l) => <p key={l}>{l}</p>)}
                    <p class="tr-item__sum">Посторонние следы: <b class={f.foreign ? 'tr-yes' : ''}>{f.foreign ? 'обнаружены' : 'не обнаружены'}</b></p>
                  </section>
                );
              })}
              <footer>Эксперт ____________ </footer>
            </article>
          </div>
        )}
      </div>
    </>
  );
}

render(<App />, document.getElementById('app')!);
(window as unknown as { __trace: unknown }).__trace = { seed: H.seed, tv: H.tv, sink: H.sink, dresser: H.dresser };
