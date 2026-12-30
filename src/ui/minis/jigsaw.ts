// «Склади мапу»: лист с дырой на шесть областей, куски вокруг и рука с маркером. Правила — game/minis/jigsaw.ts.
import { REGIONS, type RegionId } from '../../data/balance.ts';
import { MAP_REGIONS, MAP_REST } from '../../data/map.ts';
import { MINI, PIECE_SAID, PIECES } from '../../data/minis.ts';
import { REGION_TEXTS } from '../../data/texts.ts';
import { dropPiece, newJigsaw, slip, tickJigsaw, turnPiece, wipe, type Jigsaw, type Piece } from '../../game/minis/jigsaw.ts';
import { art } from '../art.ts';
import { calm, h, replay, svg } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { play as sound } from '../sound.ts';
import { clamp, pic, put } from './kit.ts';

type Point = [number, number];
/** Кусок карты, который лежит на столе: шесть областей и чуть соседей. */
const VIEW = { x: 500, y: 146, w: 512, h: 540 };
/** Монако: такого в границах 91-го не было, поэтому никуда и не встаёт. */
const EXTRA = 'M4 62L22 44L40 40L52 26L74 24L88 10L112 4L132 16L128 34L108 46L96 64L70 70L58 86L34 92L14 82Z';
/** В лотке куски мельче, в руке — как на карте. */
const REST = 0.8;
/** Сдвинул меньше — это касание, а не перенос. */
const TAP = 11;
/** Палец закрывает кусок: на телефоне он едет чуть выше. */
const LIFT = 64;
/** Где полоска изоленты держит кусок: доли его ширины и высоты и поворот. Лежит на шве с тем, что рядом. */
const TAPES: Record<RegionId, [number, number, number]> = {
  kharkiv: [0.08, 0.5, 78], zaporizhzhia: [0.42, 0.06, 5], kherson: [0.2, 0.16, -28], donetsk: [0.07, 0.42, 82], luhansk: [0.08, 0.4, 74], crimea: [0.5, 0.08, 80],
};

const rings = (path: string): Point[][] => path.split('Z').filter(Boolean).map((ring) => ring.slice(1).split('L').map((p) => p.split(' ').map(Number) as Point));
const box = (path: string) => {
  const all = rings(path).flat();
  const [xs, ys] = [all.map(([x]) => x), all.map(([, y]) => y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

/** Граница шести областей с остальными, сверху вниз: её и ведёт маркер. Ребро общее, если есть и у тех, и у других. */
function border(): Point[] {
  const key = (a: Point, b: Point) => [a.join(), b.join()].sort().join('|');
  const edges = (path: string) => rings(path).flatMap((ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]!] as const)).filter(([a, b]) => a.join() !== b.join());
  const rest = new Set(MAP_REST.flatMap((path) => edges(path).map(([a, b]) => key(a, b))));
  const next = new Map<string, Point[]>();
  for (const { path } of Object.values(MAP_REGIONS)) {
    for (const [a, b] of edges(path)) {
      if (!rest.has(key(a, b))) continue;
      for (const [from, to] of [[a, b], [b, a]] as const) next.set(from.join(), [...(next.get(from.join()) ?? []), to]);
    }
  }
  const ends = [...next].filter(([, to]) => to.length === 1).map(([from]) => from.split(',').map(Number) as Point);
  const line = [ends.sort((a, b) => a[1] - b[1])[0]!];
  const seen = new Set([line[0]!.join()]);
  for (;;) {
    const to = next.get(line.at(-1)!.join())?.find((p) => !seen.has(p.join()));
    if (!to) return line;
    seen.add(to.join());
    line.push(to);
  }
}

interface Shown {
  piece: Piece;
  el: HTMLElement;
  /** Где её место на карте: середина, в точках карты. */
  goal: Point;
  half: number;
  /** Где лежит в мире и где её дом в лотке. */
  x: number; y: number; home: Point;
  turn: number; size: number;
  /** Лежит на карте, но боком: крутить можно прямо там. */
  laid: boolean;
}

class JigsawGame implements Game {
  private play: Play;
  private game: Jigsaw;
  private sheet = pic('map_paper');
  private map: SVGSVGElement;
  private red: SVGPathElement;
  private line = border();
  private length: number[] = [0];
  private shown: Shown[];
  private hand = pic('hand_marker', 'mini-jigsaw__hand');
  private roll = pic('tape_roll', 'mini-jigsaw__roll');
  /** Изолента и имена поставленных: лежат поверх всех кусков. */
  private stuck: { el: HTMLElement; at: Point; turn: number }[] = [];
  private held: Shown | null = null;
  private grab = { x: 0, y: 0, dx: 0, dy: 0, moved: false };
  private lost = false;
  private size = { x: 0, y: 0, k: 1 };
  private jerk = 0;

  constructor(play: Play) {
    this.play = play;
    this.game = newJigsaw(Math.random, REGIONS.map(({ id }) => id), play.ease);
    const holes = Object.values(MAP_REGIONS).map(({ path }) => path).join('');
    this.map = svg(`<svg class="mini-jigsaw__map" viewBox="${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}" aria-hidden="true">
      <clipPath id="jigsaw-sheet"><rect x="${VIEW.x + 6}" y="${VIEW.y + 6}" width="${VIEW.w}" height="${VIEW.h}"/></clipPath>
      <g class="mini-jigsaw__rest" clip-path="url(#jigsaw-sheet)">${MAP_REST.map((d) => `<path d="${d}"/>`).join('')}</g>
      <path class="mini-jigsaw__edge" d="${holes}"/><path class="mini-jigsaw__hole" d="${holes}"/><path class="mini-jigsaw__red"/></svg>`) as unknown as SVGSVGElement;
    this.red = this.map.querySelector('.mini-jigsaw__red')!;
    this.line.forEach(([x, y], i) => { if (i) this.length.push(this.length[i - 1]! + Math.hypot(x - this.line[i - 1]![0], y - this.line[i - 1]![1])); });
    this.shown = this.game.pieces.map((piece) => this.make(piece));
    play.world.append(this.sheet, this.map, this.roll, this.hand, ...this.shown.map(({ el }) => el));
    this.count();
  }

  private make(piece: Piece): Shown {
    const path = piece.id === 'extra' ? EXTRA : MAP_REGIONS[piece.id].path;
    const { x, y, w, h: high } = box(path);
    const pad = 6;
    const view = `${x - pad} ${y - pad} ${w + pad * 2} ${high + pad * 2 + 5}`;
    const el = h('div', { class: `mini-jigsaw__piece is-${piece.id}` },
      svg(`<svg viewBox="${view}" aria-hidden="true"><path class="is-under" d="${path}" transform="translate(0 5)"/><path d="${path}"/></svg>`),
      piece.id === 'extra' ? '' : h('img', { src: art(`emblem_${piece.id}`), alt: '', draggable: 'false' }), h('b', {}, PIECES[piece.id]));
    el.style.setProperty('--w', String(w + pad * 2));
    el.style.setProperty('--h', String(high + pad * 2 + 5));
    return { piece, el, goal: [x + w / 2, y + high / 2 + 2.5], half: Math.max(w, high) / 2, x: 0, y: 0, home: [0, 0], turn: piece.turn * 90, size: REST, laid: false };
  }

  begin(): void {
    if (this.lost) { wipe(this.game); this.lost = false; }
  }

  layout(): void {
    const { w, h: high, tall, top, low } = this.play;
    const room = high - top - low;
    const k = tall ? Math.min((w - 26) / VIEW.w, (room * 0.54) / VIEW.h) : Math.min((room - 8) / VIEW.h, (w * 0.5) / VIEW.w);
    const [pw, ph] = [VIEW.w * k, VIEW.h * k];
    const x = tall ? (w - pw) / 2 : 16, y = top + (tall ? 6 : 4);
    this.size = { x, y, k };
    for (const el of [this.sheet, this.map]) Object.assign(el.style, { width: `${pw}px`, height: `${ph}px`, left: `${x}px`, top: `${y}px` });
    put(this.roll, w - (tall ? 84 : 92), high - low - (tall ? 66 : 74), -14);
    this.play.world.style.setProperty('--map', k.toFixed(4));
    this.hand.style.width = `${430 * k}px`;
    // Лоток: сетка из семи мест рядом с картой или под ней.
    const area = tall ? { x: 8, y: y + ph + 6, w: w - 16, h: high - low - y - ph - 6 } : { x: x + pw + 10, y: top, w: w - x - pw - 20, h: room };
    const cols = tall ? (area.w / area.h > 1.5 ? 4 : 3) : area.w / area.h > 0.95 ? 3 : 2;
    const rows = Math.ceil(this.shown.length / cols);
    this.shown.forEach((one, i) => {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, this.shown.length - row * cols);
      one.home = [area.x + (area.w * ((i % cols) + 0.5)) / inRow, area.y + (area.h * (row + 0.5)) / rows];
      if (one.piece.done || one.laid) [one.x, one.y] = this.spot(one.goal);
      else if (one !== this.held) [one.x, one.y] = one.home;
    });
    this.stick();
    this.pose(1);
  }

  private spot = ([x, y]: Point): Point => [this.size.x + (x - VIEW.x) * this.size.k, this.size.y + (y - VIEW.y) * this.size.k];

  private count(): void {
    const left = this.shown.filter(({ piece }) => piece.done).length;
    this.play.score(`Областей ${MINI.of(left, REGIONS.length)}`);
  }

  press(x?: number, y?: number): void {
    if (x === undefined || y === undefined) return;
    const { k } = this.size;
    const near = this.shown.filter(({ piece }) => !piece.done).map((one) => ({ one, off: Math.hypot(one.x - x, one.y - y) - one.half * k * one.size })).sort((a, b) => a.off - b.off)[0];
    if (!near || near.off > 16) return;
    this.held = near.one;
    this.grab = { x, y, dx: near.one.x - x, dy: near.one.y - y, moved: false };
    this.play.world.append(near.one.el);
    sound('card');
  }

  move(x: number, y: number): void {
    const { held, grab } = this;
    if (!held) return;
    if (!grab.moved && Math.hypot(x - grab.x, y - grab.y) < TAP) return;
    if (!grab.moved) { grab.moved = true; held.laid = false; }
    const lift = matchMedia('(pointer: coarse)').matches ? LIFT : 0;
    held.x = clamp(x + grab.dx * 0.4, 20, this.play.w - 20);
    held.y = clamp(y + grab.dy * 0.4 - lift, 20, this.play.h - 20);
  }

  release(): void {
    const { held, grab } = this;
    this.held = null;
    if (!held) return;
    if (!grab.moved) {
      turnPiece(held.piece);
      held.turn += 90;
      sound('flap');
      if (held.laid) this.drop(held);
      return;
    }
    this.drop(held);
  }

  private drop(one: Shown): void {
    const { x, y, k } = this.size;
    const over = one.x > x - 10 && one.x < x + VIEW.w * k + 10 && one.y > y - 10 && one.y < y + VIEW.h * k + 10;
    if (!over) { this.home(one); return; }
    const [gx, gy] = this.spot(one.goal);
    const did = dropPiece(this.game, one.piece, one.piece.id === 'extra' ? Infinity : Math.hypot(one.x - gx, one.y - gy) / k);
    if (did === 'done') {
      [one.x, one.y] = [gx, gy];
      one.laid = false;
      this.jerk = 1;
      // Поставленный лежит под всеми, но над картой.
      this.map.after(one.el);
      if (!calm.matches) replay(one.el, 'is-set');
      this.fix(one);
      sound('log');
      this.count();
      return;
    }
    if (did === 'turn') {
      if (!one.laid) this.play.shout(PIECE_SAID.turn, gx, gy - 40, true);
      one.laid = true;
      [one.x, one.y] = [gx, gy];
      sound('crack');
      return;
    }
    slip(this.game);
    this.play.shout(PIECE_SAID[did], one.x, one.y - 30, true);
    sound('miss');
    this.home(one);
  }

  /** Встал: вместо подписи переговорщика настоящее имя, а держит его синяя изолента. */
  private fix({ el, piece }: Shown): void {
    if (piece.id === 'extra') return;
    el.querySelector('b')!.remove();
    const { x, y, w, h: high } = box(MAP_REGIONS[piece.id].path);
    const [fx, fy, turn] = TAPES[piece.id];
    const add = (made: HTMLElement, at: Point, tilt = 0) => { this.stuck.push({ el: made, at, turn: tilt }); this.play.world.append(made); };
    add(h('div', { class: 'mini-jigsaw__tape' }, pic(`tape_${1 + ((this.stuck.length / 2) % 3)}`)), [x + w * fx, y + high * fy], turn);
    add(h('b', { class: 'mini-jigsaw__name' }, REGION_TEXTS[piece.id].title), [x + w / 2, y + high * 0.76]);
    this.stick();
  }

  private stick(): void { for (const { el, at, turn } of this.stuck) put(el, ...this.spot(at), turn); }

  private home(one: Shown): void {
    one.laid = false;
    [one.x, one.y] = one.home;
  }

  frame(dt: number, time: number, on: boolean): void {
    if (on) {
      const end = tickJigsaw(this.game, dt);
      if (end === 'won') this.play.won(1500);
      else if (end) {
        this.lost = true;
        if (this.held) this.home(this.held);
        this.held = null;
        this.play.miss(end, 1300);
      }
    }
    this.jerk = Math.max(0, this.jerk - dt * 2.2);
    this.pose(Math.min(1, dt * 16));
    this.draw(time, on);
  }

  private at = new Map<Shown, [number, number, number, number]>();
  private pose(soft: number): void {
    for (const one of this.shown) {
      const full = one.piece.done || one.laid || (one === this.held && this.grab.moved);
      const goal: [number, number, number, number] = [one.x, one.y, one.turn, full ? 1 : REST];
      const now = this.at.get(one) ?? goal;
      // В руке — сразу за пальцем, домой и на место — плавно.
      const step = one === this.held && this.grab.moved ? Math.min(1, soft * 2) : soft;
      const next = now.map((v, i) => v + (goal[i]! - v) * step) as typeof goal;
      this.at.set(one, next);
      one.size = next[3];
      put(one.el, next[0], next[1], next[2], next[3]);
      one.el.classList.toggle('is-held', one === this.held && this.grab.moved);
    }
  }

  /** Красная линия и рука, что её ведёт. */
  private draw(time: number, on: boolean): void {
    const { line, length, game } = this;
    const all = length.at(-1)!;
    const goal = all * game.line;
    let i = length.findIndex((v) => v >= goal);
    if (i < 1) i = 1;
    const [a, b] = [line[i - 1]!, line[i]!];
    const t = clamp((goal - length[i - 1]!) / (length[i]! - length[i - 1]! || 1), 0, 1);
    const tip: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    this.red.setAttribute('d', `M${[...line.slice(0, i), tip].map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}`);
    const [x, y] = this.spot(tip);
    const won = game.pieces.every(({ id, done }) => done || id === 'extra');
    // Сложил — руку с маркером убирают со стола.
    this.away += ((won ? 1 : 0) - this.away) * 0.06;
    const wobble = on && !calm.matches ? Math.sin(time * 23) * 2.4 : 0;
    put(this.hand, x + wobble - (this.jerk * 40 + this.away * 700), y + wobble * 0.6 - (this.jerk * 26 + this.away * 200), this.jerk * -7);
  }
  private away = 0;
}

export const PIECE_IDS = Object.keys(MAP_REGIONS) as RegionId[];

export const jigsaw: GameKind = {
  make: (play) => new JigsawGame(play),
  icon: 'map_puzzle', bg: 'bg_desk',
  arts: ['map_paper', 'hand_marker', 'tape_1', 'tape_2', 'tape_3', 'tape_roll', ...PIECE_IDS.map((id) => `emblem_${id}`)],
};
