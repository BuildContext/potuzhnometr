// «Демонтаж зайвого моста»: фламинго с турбиной. Первое касание — угол, второе — сила. Правила — game/minis/flamingo.ts.
// Прилетел — перья во все стороны, а сам уже стоит на опоре вместо пролёта: под конец там заповедник.
import { FLAMINGO } from '../../data/balance.ts';
import { BRIDGE_DOWN, BRIDGE_SIGN, MINI } from '../../data/minis.ts';
import { aimAt, flight, launch, pullAt, type Strait } from '../../game/minis/flamingo.ts';
import { h } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { play as sound } from '../sound.ts';
import { Bits, flash, pic, put, swap } from './kit.ts';

/** Время полёта идёт чуть быстрее, чем в правилах: так веселее. */
const FAST = 1.25;
/** Следующая птица садится на буй через столько секунд. */
const NEXT = 1.05;
const SPANS = ['span_flat', 'span_arch', 'span_flat'];
/** Точки полёта, которые показаны заранее. Начинаются за стрелкой: она стоит в GAP точках от птицы. */
const DOTS = 12;
const GAP = 84;
const ARROW = 128;
/** Ширина летящей и мокрой птицы к росту той, что на буе: иначе она худеет в полёте. */
const FLY = 1.4;
const WET = 0.92;

class BridgeGame implements Game {
  private play: Play;
  private strait: Strait = { spans: [], deck: 0, reach: 0, slow: 1 };
  private spans = SPANS.map((name) => pic(name, 'mini-bridge__span'));
  private piers = [0, 1, 2, 3].map(() => pic('bridge_pier', 'mini-bridge__pier'));
  /** Слева моста уже нет: торчит обломок. */
  private stub = pic('span_stub');
  private foam = this.piers.map(() => h('i', { class: 'mini__foam' }));
  private sign = h('b', { class: 'mini-bridge__sign' }, BRIDGE_SIGN);
  /** Всё, что над водой: ниже неё не видно ни опор, ни упавших пролётов. */
  private air = h('div', { class: 'mini__air' }, ...this.piers, this.stub, ...this.spans, this.sign);
  private bird = pic('flamingo_buoy', 'mini-bridge__bird');
  private buoy = pic('flamingo_buoy', 'mini-bridge__buoy');
  private arrow = h('div', { class: 'mini-bridge__arrow' }, h('i'));
  private dots = Array.from({ length: DOTS }, () => h('i', { class: 'mini-bridge__dot' }));
  private up = [true, true, true];
  private feathers = new Bits();
  private flock: { el: HTMLElement; pier: number }[] = [];
  private stage: 'aim' | 'pull' | 'fly' | 'rest' = 'aim';
  private clock = 0;
  private angle = 45;
  private power = 0.8;
  private goal: ReturnType<typeof launch> = { span: -1, time: 0 };
  private size = { x: 0, y: 0, span: 0, deck: 0, sea: 0, bird: 0 };

  constructor(play: Play) {
    this.play = play;
    this.bird.hidden = true;
    play.world.append(this.air, ...this.foam, this.buoy, ...this.dots, this.arrow, this.bird);
    this.count();
  }

  begin(): void { this.reload(); }

  private count(): void { this.play.score(`Прольотів ${MINI.of(this.up.filter((one) => !one).length, SPANS.length)}`); }

  private reload(): void {
    this.stage = 'aim';
    this.clock = 0;
    swap(this.buoy, 'flamingo_buoy');
    this.buoy.hidden = false;
    this.bird.hidden = true;
  }

  layout(): void {
    const { w, h: high, tall, ease } = this.play;
    const nest = tall ? 78 : 128;
    const from = tall ? 236 : w * 0.42;
    const span = (w - from) / 3;
    const y = high * (tall ? 0.7 : 0.76);
    // Стоя пролёты короче: и мост ниже, иначе до ближнего не добросить.
    const deck = tall ? 90 : 150;
    this.size = { x: nest, y, span, deck: y - deck, sea: y + 34, bird: tall ? 150 : 170 };
    const start = from - nest;
    this.strait = {
      spans: SPANS.map((_, i) => ({ from: start + i * span, to: start + (i + 1) * span, up: this.up[i]! })),
      deck, reach: (start + 3 * span + deck) * 1.05, slow: 1 - FLAMINGO.easier * ease,
    };
    const { sea } = this.size;
    // Дорога — там, куда бьёт птица, а плита под ней лежит на опорах.
    const seat = this.size.deck + span * 0.09;
    this.air.style.width = `${w}px`;
    this.air.style.height = `${sea}px`;
    this.air.style.setProperty('--fall', `${sea - seat + 20}px`);
    // left и top, а не put: падая, пролёт крутится вокруг своей середины.
    this.spans.forEach((el, i) => { Object.assign(el.style, { width: `${span + 2}px`, left: `${from + i * span}px`, top: `${seat}px` }); el.classList.toggle('is-down', !this.up[i]); });
    const wide = span * (tall ? 0.3 : 0.24);
    this.piers.forEach((el, i) => { el.style.width = `${wide}px`; put(el, from + i * span, seat - 2); });
    this.foam.forEach((el, i) => { el.style.width = `${wide * 1.25}px`; put(el, from + i * span, sea); });
    this.stub.style.width = `${span * 0.525}px`;
    put(this.stub, from - span * 0.5, seat - span * 0.43);
    // Табличка прикручена к верхушке арки.
    put(this.sign, from + span * 1.5, seat - span * 0.47);
    for (const one of this.flock) this.perch(one);
    this.buoy.style.height = `${this.size.bird}px`;
    this.bird.style.width = `${this.size.bird * FLY}px`;
    put(this.buoy, nest, sea + 22);
    this.pose(0, 0);
  }

  press(): void {
    if (this.stage === 'aim') {
      this.angle = aimAt(this.clock, this.strait.slow);
      this.stage = 'pull';
      this.clock = 0;
      sound('click', 0.4);
      return;
    }
    if (this.stage !== 'pull') return;
    this.power = pullAt(this.clock, this.strait.slow);
    this.goal = launch(this.strait, this.angle, this.power, -34);
    this.stage = 'fly';
    this.clock = 0;
    this.buoy.hidden = true;
    this.bird.hidden = false;
    this.bird.classList.remove('is-wet');
    this.bird.style.width = `${this.size.bird * FLY}px`;
    sound('jet');
    this.pose(0, 0);
  }

  frame(dt: number, time: number, on: boolean): void {
    this.clock += dt;
    if (on && this.stage === 'fly' && this.clock * FAST >= this.goal.time) this.land();
    else if (on && this.stage === 'rest' && this.clock > NEXT) this.reload();
    this.pose(time, dt);
  }

  private land(): void {
    const { span, time } = this.goal;
    const { x } = flight(this.strait, this.angle, this.power, time);
    const at = this.size.x + x;
    this.bird.hidden = true;
    this.stage = 'rest';
    this.clock = 0;
    if (span < 0) {
      sound('splash');
      const seen = Math.min(at, this.play.w - 70);
      flash(this.play.world, pic('splash', 'mini__splash'), seen, this.size.sea);
      swap(this.bird, 'flamingo_wet');
      this.bird.hidden = false;
      this.bird.classList.add('is-wet');
      this.bird.style.width = `${this.size.bird * WET}px`;
      put(this.bird, seen, this.size.sea + 26);
      this.play.miss('near', 1400);
      return;
    }
    sound('boom');
    this.up[span] = this.strait.spans[span]!.up = false;
    const mid = this.size.x + (this.strait.spans[span]!.from + this.strait.spans[span]!.to) / 2;
    this.burst(at, this.size.deck - 14);
    this.play.shout(BRIDGE_DOWN[this.up.filter((one) => !one).length - 1] ?? BRIDGE_DOWN[0]!, mid, Math.max(this.play.top + 44, this.size.deck - this.size.span * 1.22));
    if (span === 1) swap(this.spans[span]!, 'span_broken');
    this.spans[span]!.classList.add('is-down');
    if (span === 1) this.sign.classList.add('is-down');
    setTimeout(() => { if (this.air.isConnected) { sound('splash'); flash(this.play.world, pic('splash', 'mini__splash'), mid, this.size.sea); } }, 620);
    setTimeout(() => { if (this.air.isConnected) this.settle(span); }, 700);
    this.count();
    if (this.up.every((one) => !one)) this.play.won(1700);
  }

  /** Перья во все стороны, а потом они долго кружат над водой. */
  private burst(x: number, y: number): void {
    const { span } = this.size;
    flash(this.play.world, pic('feathers_1', 'mini-bridge__boom', span * 0.95), x, y);
    flash(this.play.world, pic('feathers_2', 'mini-bridge__boom is-wide', span * 1.25), x, y);
    for (let i = 0; i < 15; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.9 + Math.random() * 1.7) * span;
      this.feathers.add(this.play.world, {
        el: pic(`feather_${1 + (i % 3)}`, 'mini-bridge__feather', span * (0.09 + Math.random() * 0.08)), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - span * 0.9,
        turn: Math.random() * 360, spin: Math.random() * 120 - 60, weight: span * 1.25, drag: 2.1, sway: span * 0.09, life: 2 + Math.random() * 1.6,
      });
    }
  }

  /** Там, где был пролёт, остаётся стоять фламинго. */
  private settle(pier: number): void {
    const one = { el: pic('flamingo_proud', 'mini-bridge__proud'), pier };
    this.flock.push(one);
    this.perch(one);
    this.play.world.insertBefore(one.el, this.buoy);
    sound('flap');
  }

  private perch({ el, pier }: { el: HTMLElement; pier: number }): void {
    const { span, deck, x } = this.size;
    el.style.height = `${span * 0.62}px`;
    el.style.left = `${x + this.strait.spans[pier]!.from}px`;
    el.style.top = `${deck + span * 0.1}px`;
  }

  private pose(time: number, dt: number): void {
    this.feathers.frame(dt);
    const { x, y } = this.size;
    const { slow } = this.strait;
    const aims = this.stage === 'aim' || this.stage === 'pull';
    const angle = this.stage === 'aim' ? aimAt(this.clock, slow) : this.angle;
    const power = this.stage === 'pull' ? pullAt(this.clock, slow) : 0.75;
    this.arrow.hidden = !aims;
    this.dots.forEach((el, i) => {
      if (!aims) { el.hidden = true; return; }
      const at = flight(this.strait, angle, power, 0.1 + i * 0.07);
      el.hidden = Math.hypot(at.x, at.y) < GAP + ARROW + 44;
      put(el, x + at.x, y - at.y, 0, 1 - i * 0.045);
    });
    if (aims) {
      const [low, high] = FLAMINGO.power;
      const share = this.stage === 'pull' ? (power - low) / (high - low) : 0;
      this.arrow.style.transform = `translate(${x}px, ${y}px) rotate(${(-angle).toFixed(1)}deg) translate(${GAP}px)`;
      this.arrow.style.setProperty('--pull', share.toFixed(3));
      this.arrow.classList.toggle('is-pull', this.stage === 'pull');
      return;
    }
    if (this.stage !== 'fly') return;
    const at = flight(this.strait, this.angle, this.power, this.clock * FAST);
    swap(this.bird, `flamingo_fly_${1 + (Math.floor(time * 12) % 2)}`);
    put(this.bird, x + at.x, y - at.y, -at.turn);
  }
}

export const bridge: GameKind = {
  make: (play) => new BridgeGame(play),
  icon: 'flamingo_buoy', bg: 'bg_strait',
  arts: ['flamingo_buoy', 'flamingo_fly_1', 'flamingo_fly_2', 'flamingo_wet', 'span_flat', 'span_arch', 'span_broken', 'span_stub', 'bridge_pier', 'splash', 'feathers_1', 'feathers_2', 'feather_1', 'feather_2', 'feather_3', 'flamingo_proud'],
};
