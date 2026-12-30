// ВЛК: комиссия сидит с нашей стороны стола, черга заходит с другой. Две печати. Правила — game/minis/board.ts.
import { EYE_CHART, MINI, PATIENTS, STAMPS, type Patient } from '../../data/minis.ts';
import { callNext, judge, newBoard, tickBoard, type Board } from '../../game/minis/board.ts';
import { h, replay, setText } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { play as sound } from '../sound.ts';
import { mix, pic, put, say, smooth } from './kit.ts';

/** Картинка каждого и его рост в точках мира. */
const LOOKS: Record<string, [art: string, tall: number]> = {
  bear: ['fit_1', 300], skeleton: ['fit_skeleton', 330], stool: ['fit_stool', 210], cat: ['cat_out', 300], snail: ['snail', 230],
  snowman: ['fit_snowman', 330], gnome: ['fit_gnome', 310], scarecrow: ['fit_scarecrow', 340], cactus: ['fit_cactus', 300],
  mannequin: ['fit_mannequin', 340], lamp: ['fit_lamp', 350], raccoon: ['trophy_raccoon', 290],
  deputy: ['vip_deputy', 380], prosecutor: ['vip_prosecutor', 380], judge: ['vip_judge', 380], major: ['vip_major', 380],
  mindich: ['mindich_idle', 380], zelensky: ['zelensky_idle', 380], arestovych: ['arestovych_idle', 380], diplomat: ['diplomat_idle', 380],
};
/** На какой доле высоты фона кончается стена. */
const SKIRTING = 0.835;
/** Секунды: подойти к столу и уйти. */
const COME = 0.3;
const LEAVE = 0.42;

interface Guest { el: HTMLElement; one: Patient }

class BoardGame implements Game {
  private play: Play;
  private board: Board;
  private guests: Guest[] = [];
  private note = h('p', { class: 'mini-board__note' });
  private name = h('b', { class: 'mini-board__name' });
  private bar = h('i');
  private time = h('div', { class: 'mini-board__time' }, this.bar);
  private desk = h('div', { class: 'mini-board__desk' });
  private room = pic('bg_vlk');
  private chart = h('div', { class: 'mini-board__chart', 'aria-hidden': 'true' }, ...EYE_CHART.map((line) => h('b', {}, line)));
  private stamps = ([true, false] as const).map((yes) => h('button', {
    class: `mini-board__stamp ${yes ? 'is-yes' : 'is-no'}`, type: 'button', onpointerdown: () => this.stamp(yes),
  }, pic(yes ? 'stamp_yes' : 'stamp_no'), h('b', {}, yes ? STAMPS.yes : STAMPS.no)));
  private stage: 'come' | 'judge' | 'leave' | 'stop' = 'stop';
  private clock = 0;
  private yes = true;
  private begun = false;
  private size = { x: 0, floor: 0, k: 1, step: 200, high: 0 };

  constructor(play: Play) {
    this.play = play;
    this.board = newBoard(Math.random, PATIENTS, play.ease);
    this.guests = this.board.queue.map((one) => {
      const [name, tall] = LOOKS[one.id]!;
      const img = pic(name);
      img.style.height = `${tall}px`;
      return { one, el: h('div', { class: 'mini-board__guest' }, img) };
    });
    // Кто дальше в очереди, тот стоит за другими.
    play.world.append(this.room, this.chart, ...[...this.guests].reverse().map(({ el }) => el), this.desk, this.name, this.time, ...this.stamps, this.note);
    this.note.hidden = true;
    this.time.hidden = this.name.hidden = true;
    this.count();
  }

  begin(): void {
    // После промаха заходит следующий: этому печать уже поставили.
    if (this.begun && !callNext(this.board)) { this.play.won(300); return; }
    this.begun = true;
    this.come();
  }

  private count(): void { this.play.score(MINI.of(Math.min(this.board.at + 1, this.board.queue.length), this.board.queue.length)); }

  private come(): void {
    this.stage = 'come';
    this.clock = 0;
    this.count();
    setText(this.name, this.board.queue[this.board.at]!.name);
    this.name.hidden = this.time.hidden = false;
    this.bar.style.transform = 'scaleX(1)';
  }

  layout(): void {
    const { w, h: high, tall, top, low } = this.play;
    const stamp = tall ? 268 : 216;
    const desk = low + stamp * 0.62;
    // Над головой стоя — ещё имя, время и листок с ответом.
    const air = high - desk - top;
    this.size = { x: w / 2, floor: high - desk + 8, k: tall ? Math.min(1.42, (air - 207) / 380) : Math.min(1.06, (air - 120) / 380), step: tall ? 190 : 200, high };
    // Плинтус на фоне — чуть выше стола: за ним видно пол, на нём стоит очередь.
    const room = Math.max(high, (w * 9) / 16);
    this.room.style.height = `${room}px`;
    const [left, up] = [(w - (room * 16) / 9) / 2, high - desk - 58 - room * SKIRTING];
    put(this.room, left, up);
    // Белая доска на фоне пустая: буквы пишет игра.
    this.chart.style.fontSize = `${room * 0.0128}px`;
    put(this.chart, left + room * 0.2747, up + room * 0.432);
    this.desk.style.height = `${desk}px`;
    this.desk.style.width = `${w}px`;
    put(this.desk, 0, high - desk);
    this.stamps.forEach((el, i) => {
      el.style.width = `${stamp}px`;
      const side = tall ? 158 : Math.min(330, w / 2 - stamp / 2 - 14);
      put(el, w / 2 + (i ? side : -side) - stamp / 2, high - low - stamp * 1.18 - (tall ? 6 : -4));
    });
    this.time.style.width = `${tall ? 300 : 240}px`;
    const name = tall ? this.size.floor - 380 * this.size.k - 118 : high - desk + 12;
    put(this.name, w / 2, name);
    put(this.time, w / 2, name + (tall ? 58 : 44));
    this.note.style.maxWidth = `${w - 32}px`;
    put(this.note, w / 2, top + (tall ? 14 : 4));
    this.pose();
  }

  key(code: string): boolean {
    if (code !== 'ArrowLeft' && code !== 'ArrowRight' && code !== 'KeyA' && code !== 'KeyD') return false;
    this.stamp(code === 'ArrowLeft' || code === 'KeyA');
    return true;
  }

  private stamp(yes: boolean): void {
    if (this.stage !== 'judge') return;
    const { one, el } = this.guests[this.board.at]!;
    const how = judge(this.board, yes);
    replay(this.stamps[yes ? 0 : 1]!, 'is-hit');
    sound('stamp');
    el.append(h('b', { class: `mini-board__mark ${yes ? 'is-yes' : 'is-no'}` }, yes ? STAMPS.yes : STAMPS.no));
    this.yes = yes;
    this.clock = 0;
    if (how === 'right') {
      say(this.note, `${one.name}: ${one.why}`);
      this.stage = 'leave';
      return;
    }
    this.stage = 'stop';
    say(this.note, `${one.name}: ${one.why}`);
    // Отпустили придатного — комиссия передумала сама.
    if (how === 'fit') el.append(h('b', { class: 'mini-board__mark is-yes is-late' }, STAMPS.yes));
    else el.classList.add('is-angry');
    this.play.miss(how, 1500);
  }

  frame(dt: number, _time: number, on: boolean): void {
    if (on) this.step(dt);
    this.pose();
  }

  private step(dt: number): void {
    const { board } = this;
    this.clock += dt;
    if (this.stage === 'come' && this.clock >= COME) { this.stage = 'judge'; this.clock = 0; }
    else if (this.stage === 'judge') {
      const late = tickBoard(board, dt);
      this.bar.style.transform = `scaleX(${(board.left / board.limit).toFixed(3)})`;
      this.time.classList.toggle('is-low', board.left < board.limit * 0.35);
      if (late) { this.stage = 'stop'; sound('miss'); this.play.miss('late', 700); }
    } else if (this.stage === 'leave' && this.clock >= LEAVE) {
      if (callNext(board)) this.come();
      else { this.stage = 'stop'; this.name.hidden = this.time.hidden = true; this.play.won(300); }
    }
  }

  /** Кто где стоит: у стола, за ним очередь вправо, а кто отстоял — ушёл. Недоторканных забирают наверх. */
  private pose(): void {
    const { x, floor, k, step, high } = this.size;
    const { at } = this.board;
    this.guests.forEach(({ el }, i) => {
      const line = i - at;
      const shown = line >= 0 && line < 4;
      el.style.visibility = shown ? 'visible' : 'hidden';
      if (!shown) return;
      const near = this.stage === 'come' ? 1 - smooth(this.clock / COME) : this.stage === 'leave' ? (line ? 0 : 0) : 0;
      const place = line + (this.begun ? near : 1);
      const size = mix(k, k * 0.62, Math.min(1, place));
      let [px, py] = [x + (place <= 1 ? place * step * 1.45 : step * (1.45 + (place - 1) * 0.82)), floor - Math.min(1, place) * 40];
      if (line === 0 && this.stage === 'leave') {
        const t = (this.clock / LEAVE) ** 2;
        if (this.yes) px -= t * (x + 260); else py -= t * high;
      }
      put(el, px, py, 0, size);
      el.style.filter = place > 0.5 ? 'brightness(.82)' : '';
    });
  }
}

export const board: GameKind = {
  make: (play) => new BoardGame(play),
  icon: 'stamp_yes',
  arts: ['bg_vlk', 'stamp_yes', 'stamp_no', ...Object.values(LOOKS).map(([name]) => name)],
};
