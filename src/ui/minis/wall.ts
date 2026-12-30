// «Стіна»: семь столбиков кирпичей, сверху тянутся руки. Правила — game/minis/wall.ts.
import { WALL } from '../../data/balance.ts';
import { WALL_BOARD, WALL_OUCH, WALL_SAID } from '../../data/minis.ts';
import { extend, FULL, laid, newWall, percent, tapWall, tickWall, type Hand, type Wall } from '../../game/minis/wall.ts';
import { calm, h, replay, setText } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { play as sound } from '../sound.ts';
import { clamp, pic, put, say, smooth, swap } from './kit.ts';

/** Разных кирпичей на листе. */
const BRICKS = 6;
/** Поза руки: тянется пустая, несёт кирпич, получила по пальцам. */
const POSES = { suit: ['grab_suit', 'grab_suit_brick', 'grab_suit_ouch'], rich: ['grab_rich', 'grab_rich_brick', 'grab_rich_ouch'], mason: ['grab_mason', 'grab_mason_brick', 'grab_mason_ouch'] } as const;
/** Ширина руки к ширине кирпича: кирпич в ней такой же, как в стене. */
const HAND = 1.2;
/** На сколько кирпича пальцы заходят на верхний, доля его высоты. */
const GRIP = 0.38;

interface Arm { el: HTMLElement; img: HTMLImageElement; hand: Hand; x: number; y: number }

class WallGame implements Game {
  private play: Play;
  private wall: Wall;
  private pile = h('div', { class: 'mini-wall__pile' });
  private bricks: HTMLImageElement[][];
  private stock = h('div', { class: 'mini-wall__stock' }, pic('brick_pallet'));
  private fresh = Array.from({ length: WALL.stock }, (_, i) => pic(`brick_${1 + (i % BRICKS)}`, 'mini-wall__spare'));
  private due = h('span');
  private board = h('div', { class: 'mini-wall__board' }, pic('wall_board'), h('p', {}, h('b', {}, WALL_BOARD.title), this.due));
  private words = h('p', { class: 'mini__bubble is-above mini-wall__words' });
  private arms = new Map<number, Arm>();
  private ouch = 0;
  private late = false;
  private size = { x: 0, base: 0, w: 100, h: 60 };

  constructor(play: Play) {
    this.play = play;
    this.wall = newWall(Math.random, play.ease);
    this.bricks = Array.from({ length: WALL.cols }, (_, col) => Array.from({ length: WALL.rows }, (_, row) => pic(`brick_${1 + ((col * 5 + row * 3) % BRICKS)}`, 'mini-wall__brick')));
    this.pile.append(...this.bricks.flat());
    this.stock.append(...this.fresh);
    play.world.append(this.board, this.pile, this.stock, this.words);
    this.words.hidden = true;
    this.build();
    this.tell();
  }

  begin(): void {
    if (this.late) extend(this.wall);
    this.late = false;
    for (const { el } of this.arms.values()) el.remove();
    this.arms.clear();
    this.build();
  }

  layout(): void {
    const { w, h: high, tall, low } = this.play;
    const wide = tall ? (w - 20) / (WALL.cols + 0.5) : Math.min((w - 330) / (WALL.cols + 0.5), 112);
    this.size = { w: wide, h: wide / (tall ? 1.5 : 1.75), x: 0, base: high * 0.862 };
    this.size.x = (w - wide * (WALL.cols + 0.5)) / 2;
    const { x, base, h: tallBrick } = this.size;
    this.bricks.forEach((col, c) => col.forEach((el, r) => {
      Object.assign(el.style, { width: `${wide + 1}px`, height: `${tallBrick + 1}px`, left: `${x + (c + (r % 2 ? 0.5 : 0)) * wide}px`, top: `${base - (r + 1) * tallBrick}px` });
    }));
    // Поддон и щит стоят на земле: лёжа по бокам, а стоя — за стеной, над её последним рядом.
    const side = tall ? 220 : Math.min(210, x + 20);
    const foot = tall ? base - (WALL.rows + 0.25) * tallBrick : high - low - 8;
    this.stock.style.width = `${side}px`;
    put(this.stock, tall ? 14 : 10, foot);
    this.board.style.width = `${tall ? 250 : Math.min(230, x + 30)}px`;
    put(this.board, w - (tall ? 262 : Math.min(230, x + 30) + 6), foot);
    put(this.words, tall ? 130 : side / 2 + 10, foot - side * 0.86);
    this.build();
    for (const arm of this.arms.values()) arm.el.style.width = `${wide * HAND}px`;
    this.frame(0, 0, false);
  }

  press(x?: number, y?: number): void {
    if (x === undefined || y === undefined) return;
    const { x: left, base, w, h: tallBrick } = this.size;
    // Рука длинная: бить можно куда угодно, лишь бы по ней.
    const near = [...this.arms.values()].filter(({ hand }) => hand.stage !== 'ouch').map((arm) => ({ arm, off: Math.abs(arm.x - x) })).sort((a, b) => a.off - b.off)[0];
    if (near && near.off < w * 0.62 && y < base) { this.tap(near.arm.hand.col); return; }
    if (y < base - (WALL.rows + 0.7) * tallBrick || y > base + tallBrick * 0.8) return;
    const row = Math.floor((base - y) / tallBrick);
    this.tap(clamp(Math.floor((x - left) / w - (row % 2 ? 0.5 : 0)), 0, WALL.cols - 1));
  }

  key(code: string): boolean {
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (!n || Number(n[1]) > WALL.cols) return false;
    this.tap(Number(n[1]) - 1);
    return true;
  }

  private tap(col: number): void {
    const { wall } = this;
    const from = wall.cols[col]!;
    const did = tapWall(wall, col);
    if (!did) return;
    if (did.did === 'empty') { say(this.words, WALL_SAID.empty); sound('crack'); return; }
    if (did.did === 'lay') {
      this.drop(col, from);
      sound('log');
      this.tell();
      this.build();
      return;
    }
    const arm = this.arms.get(did.hand.id)!;
    const at = { x: arm.x, y: Math.max(this.play.top + 60, arm.y - this.size.h * 1.7) };
    if (did.did === 'shield') { sound('clank'); if (!calm.matches) replay(arm.el, 'is-shield'); this.play.shout(WALL_SAID.shield, at.x, at.y, true); return; }
    sound(did.did === 'friend' ? 'miss' : 'cardboard');
    this.play.shout(did.did === 'friend' ? WALL_SAID.friend : WALL_OUCH[this.ouch++ % WALL_OUCH.length]!, at.x, at.y, did.did === 'friend');
    // Кирпич вернулся на место.
    if (wall.cols[col]! > from) this.drop(col, from);
    this.tell();
    this.build();
  }

  /** Новый кирпич падает сверху и ложится. */
  private drop(col: number, row: number): void { if (!calm.matches) replay(this.bricks[col]![row]!, 'is-laid'); }

  /** За какой ряд взялась рука. С кирпичом — тот, откуда он или куда ляжет, без него — самый верхний. */
  private row = ({ col, brick }: Hand): number => Math.max(0, this.wall.cols[col]! - (brick ? 0 : 1));

  private columnX(col: number, row: number): number { return this.size.x + (col + 0.5 + (row % 2 ? 0.5 : 0)) * this.size.w; }

  private build(): void {
    this.bricks.forEach((col, c) => col.forEach((el, r) => { el.hidden = r >= this.wall.cols[c]!; }));
    this.fresh.forEach((el, i) => { el.hidden = i >= this.wall.stock; });
  }

  private tell(): void { this.play.score(`${String(percent(this.wall)).replace('.', ',')}%`); }

  frame(dt: number, _time: number, on: boolean): void {
    const { wall } = this;
    if (on) {
      const before = wall.stock;
      const { took, gave, end } = tickWall(wall, dt, Math.random);
      for (const col of gave) this.drop(col, wall.cols[col]! - 1);
      if (took.length) sound('flap');
      if (gave.length) sound('log');
      if (took.length || gave.length || wall.stock !== before) { this.build(); this.tell(); }
      if (wall.stock > before && !this.words.hidden) say(this.words, '');
      if (end === 'won') this.play.won(1400);
      else if (end) { this.late = true; this.play.miss(end, 900); }
    }
    setText(this.due, WALL_BOARD.due(Math.max(0, Math.ceil(wall.due - wall.time))));
    this.reach(dt);
  }

  /** Руки: появились, потянулись, ушли. После конца они просто уезжают вверх. */
  private reach(dt: number): void {
    const { wall, size } = this;
    const { top } = this.play;
    const live = new Set(wall.hands.map(({ id }) => id));
    for (const hand of wall.hands) {
      if (this.arms.has(hand.id)) continue;
      const img = pic(POSES[hand.kind][hand.brick ? 1 : 0]);
      const el = h('div', { class: `mini-wall__arm is-${hand.kind}` }, h('i'), img);
      el.style.width = `${size.w * HAND}px`;
      this.play.world.insertBefore(el, this.words);
      this.arms.set(hand.id, { el, img, hand, x: 0, y: -size.h });
      sound('card');
    }
    for (const [id, arm] of this.arms) {
      const { hand, el, img } = arm;
      const row = this.row(hand);
      const goal = size.base - (hand.brick ? row : row + 1 - GRIP) * size.h;
      const share = clamp(hand.time / (hand.stage === 'ouch' ? WALL.ouch : WALL.hand[hand.stage] * 0.86), 0, 1);
      const start = top - size.h;
      const gone = !live.has(id) || laid(wall) >= FULL;
      if (gone) arm.y -= dt * 1500;
      else if (hand.stage === 'down') arm.y = start + (goal - start) * smooth(share);
      else if (hand.stage === 'hold') arm.y = goal + (calm.matches ? 0 : Math.sin(hand.time * 50) * 2);
      else if (hand.stage === 'up') arm.y = goal - (goal - start + size.h * 2) * share * share;
      else arm.y -= dt * (share < 0.35 ? 0 : 1500);
      swap(img, POSES[hand.kind][hand.stage === 'ouch' ? 2 : hand.brick ? 1 : 0]);
      const shake = hand.stage === 'ouch' && !calm.matches ? Math.sin(hand.time * 60) * 9 : 0;
      // Получила по пальцам — уходит оттуда же, где была.
      if (hand.stage !== 'ouch') arm.x = this.columnX(hand.col, row);
      put(el, arm.x + shake, arm.y);
      if (arm.y < -size.h * 3) { el.remove(); this.arms.delete(id); }
    }
  }
}

export const wall: GameKind = {
  make: (play) => new WallGame(play),
  icon: 'brick_pallet', bg: 'bg_wall',
  arts: ['brick_pallet', 'wall_board', ...Array.from({ length: BRICKS }, (_, i) => `brick_${i + 1}`), ...Object.values(POSES).flat()],
};
