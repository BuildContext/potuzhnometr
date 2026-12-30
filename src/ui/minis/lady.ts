// Зрительница «Арестовалола»: шесть лиц, четыре халата. Лицо выбирает стрелка, а движется всё само: дышит, моргает, клюёт носом, дрожит, кричит.
import { calm, h } from '../dom.ts';
import { Spring } from '../spring.ts';
import { Bits, clamp, mix, pic, put, smooth } from './kit.ts';

/** От сна к панике. at — с какой доли шкалы это лицо, robe — какие руки. */
const FACES = [
  { art: 'viewer_sleepy', at: 0, robe: 'robe_calm' }, { art: 'viewer_calm', at: 0.27, robe: 'robe_calm' }, { art: 'viewer_worried', at: 0.57, robe: 'robe_nervous' },
  { art: 'viewer_scared', at: 0.73, robe: 'robe_nervous' }, { art: 'viewer_panic', at: 0.87, robe: 'robe_panic' },
];
const ASLEEP = { art: 'viewer_asleep', at: 0, robe: 'robe_asleep' };
type Face = (typeof FACES)[number];
const ROBES = ['robe_calm', 'robe_nervous', 'robe_panic', 'robe_asleep'];
export const LADY_ARTS = [...FACES.map(({ art }) => art), ASLEEP.art, ...ROBES, 'curler_1', 'curler_2'];

/** Кадр халата 1060×730: шея посередине сверху, край стола на 661. Голова 720×760, крупнее в 1,35 раза, подбородок на 712. */
const ROBE = { w: 1060, h: 730, desk: 661 };
const HEAD = { w: 972, h: 1026, chin: 961, up: 487 };
/** Рост от стола до макушки в тех же точках. */
export const LADY_TALL = HEAD.up + HEAD.chin - 14;
/** Стрелка дрогнула на границе — лицо не мигает: меняется, только если ушла дальше и прошло время. */
const STICKY = 0.03;
const HOLD = 0.16;

export class Lady {
  private heads = new Map([...FACES, ASLEEP].map(({ art }) => [art, pic(art)]));
  private robes = new Map(ROBES.map((art) => [art, pic(art)]));
  /** Глаза закрыты: то же лицо спящей, от него видно только полоску век. */
  private lids = pic(ASLEEP.art, 'mini-lady__lids');
  /** Ладони и манжеты — поверх волос, остальной халат сзади. */
  private hands = pic('robe_panic', 'mini-lady__hands');
  private body = h('div', { class: 'mini-lady__part' }, ...this.robes.values());
  private head = h('div', { class: 'mini-lady__part' }, ...this.heads.values(), this.lids);
  private front = h('div', { class: 'mini-lady__part' }, this.hands);
  private snore = h('div', { class: 'mini-lady__snore', 'aria-hidden': 'true' }, h('b', {}, 'Х'), h('b', {}, 'р'), h('b', {}, 'р'));
  readonly el = h('div', { class: 'mini-lady' }, this.body, this.head, this.front, this.snore);
  private face: Face = FACES[1]!;
  private since = 0;
  private tilt = new Spring(120, 8);
  private hop = new Spring(190, 9);
  private squash = new Spring(260, 10);
  private curlers = new Bits();
  private blink = 2;
  private shut = 0;
  private end: 'panic' | 'sleep' | null = null;
  private fell = 0;
  private u = 0.4;
  private at = { x: 0, y: 0 };

  constructor() { this.wear(this.face); }

  /** x — середина, desk — край стола, tall — рост от стола до макушки. */
  place(x: number, desk: number, tall: number): void {
    this.u = tall / LADY_TALL;
    this.at = { x, y: desk };
    const { u } = this;
    for (const img of [...this.robes.values(), this.hands]) Object.assign(img.style, { width: `${ROBE.w * u}px`, left: `${(-ROBE.w / 2) * u}px`, top: `${-ROBE.desk * u}px` });
    for (const img of [...this.heads.values(), this.lids]) Object.assign(img.style, { width: `${HEAD.w * u}px`, left: `${(-HEAD.w / 2) * u}px`, top: `${-HEAD.chin * u}px` });
    this.snore.style.fontSize = `${120 * u}px`;
  }

  /** Куда летят новости и куда капает: голова и чашка. */
  get spots(): { head: { x: number; y: number }; cup: { x: number; y: number } } {
    const { u, at: { x, y } } = this;
    return { head: { x, y: y - (HEAD.up + 480) * u }, cup: { x: x + 8 * u, y: y - 395 * u } };
  }

  reset(): void {
    this.end = null;
    this.fell = 0;
    this.curlers.clear();
    this.el.classList.remove('is-asleep');
    this.wear(FACES[1]!);
  }

  /** Прилетела новость: голову отбрасывает. force — насколько громкая. */
  hit(force: number): void {
    this.tilt.push(150 * force);
    this.hop.push(-420 * force);
    this.squash.push(1.6 * force);
    if (force > 0.9) this.lose(1);
  }

  /** Капля долетела: отпустило. */
  sip(): void {
    this.squash.push(-1.5);
    this.tilt.push(-26);
    this.shut = Math.max(this.shut, 0.16);
  }

  finish(end: 'panic' | 'sleep'): void {
    this.end = end;
    this.wear(end === 'panic' ? FACES.at(-1)! : ASLEEP);
    if (end === 'panic') { this.lose(6); this.hop.push(-900); } else this.el.classList.add('is-asleep');
  }

  /** Бигуди слетают с головы. */
  private lose(count: number): void {
    const { u, spots: { head } } = this;
    for (let i = 0; i < count; i++) {
      const el = pic(`curler_${1 + (i % 2)}`, 'mini-lady__curler', 118 * u);
      const side = i % 2 ? 1 : -1;
      this.curlers.add(this.el.parentElement!, {
        el, x: head.x + side * (120 + Math.random() * 200) * u, y: head.y - 330 * u, vx: side * (160 + Math.random() * 420) * u * 2, vy: -(700 + Math.random() * 500) * u * 1.6,
        turn: Math.random() * 90, spin: side * (300 + Math.random() * 400), weight: 2600 * u, drag: 0.4, sway: 0, life: 1.3,
      });
    }
  }

  private wear(face: Face): void {
    const old = this.heads.get(this.face.art)!;
    const now = this.heads.get(face.art)!;
    this.face = face;
    this.since = 0;
    // Новое лицо проступает поверх старого, старое под ним остаётся плотным: просвета между ними нет.
    for (const img of this.heads.values()) { img.classList.toggle('is-old', img === old && old !== now); img.classList.toggle('is-on', img === now); }
    for (const [art, img] of this.robes) img.hidden = art !== face.robe;
    this.hands.hidden = face.robe !== 'robe_panic';
  }

  private choose(at: number): void {
    if (this.end || this.since < HOLD) return;
    const now = FACES.indexOf(this.face);
    let next = FACES.findLastIndex((face) => at >= face.at);
    if (next > now && at < FACES[next]!.at + STICKY) next--;
    if (next < now && at > FACES[now]!.at - STICKY) next = now;
    if (next === now) return;
    // Испугалась — подскочила, успокоилась — осела.
    this.squash.push(next > now ? 1.9 : -1.1);
    if (next === FACES.length - 1) { this.lose(2); this.hop.push(-520); }
    this.wear(FACES[next]!);
  }

  /** at — где стрелка: 0 спит, 1 паника. */
  frame(dt: number, time: number, at: number): void {
    this.since += dt;
    this.choose(at);
    this.curlers.frame(dt);
    const { u, end } = this;
    const move = calm.matches ? 0 : 1;
    const fear = end === 'sleep' ? 0 : end === 'panic' ? 1 : smooth((at - 0.5) / 0.45);
    const drowsy = end ? 0 : smooth((0.34 - at) / 0.28);
    const screams = this.face.robe === 'robe_panic';
    // Клюёт носом: голова медленно падает и рывком возвращается.
    const nod = (time / 2.3) % 1;
    const droop = drowsy * (nod < 0.78 ? smooth(nod / 0.78) : 1 - smooth((nod - 0.78) / 0.12));
    this.fell += ((end === 'sleep' ? 1 : 0) - this.fell) * Math.min(1, dt * 7);
    const breath = Math.sin(time * (end === 'sleep' ? 1.9 : 2.3)) * (1 - fear);
    const shiver = fear * (Math.sin(time * 91) * 3 + Math.sin(time * 57) * 2);
    const shake = screams ? Math.sin(time * 15) * (end ? 8 : 5.5) : 0;
    const turn = this.tilt.step(dt) + move * (Math.sin(time * 0.9) * 1.3 * (1 - fear) + droop * 10 + shake + fear * Math.sin(time * 71) * 0.7) + this.fell * (17 + breath * 1.4 * move);
    const wide = clamp(this.squash.step(dt) * 0.045, -0.06, 0.06);
    const roar = screams ? 0.028 * Math.sin(time * 30) * move : 0;
    const lift = this.hop.step(dt) * 0.1;
    const x = move * (shiver + (screams ? Math.sin(time * 15) * 7 : 0));
    const neck = -HEAD.up * u;
    const down = this.fell * 212 + move * (droop * 34 - breath * 5);
    put(this.el, this.at.x, this.at.y);
    this.head.style.transform = `translate(${((x + this.fell * 26) * u).toFixed(1)}px, ${(neck + (down + lift) * u).toFixed(1)}px) rotate(${turn.toFixed(2)}deg) scale(${(1 - wide - roar * 0.5).toFixed(3)}, ${(1 + wide + roar + breath * 0.004 * move).toFixed(3)})`;
    const body = `translate(${(x * 0.35 * u).toFixed(1)}px, 0) rotate(${(move * fear * Math.sin(time * 63) * 0.5).toFixed(2)}deg) scale(${(1 - wide * 0.5).toFixed(3)}, ${(1 + wide * 0.6 + breath * 0.009 * move).toFixed(4)})`;
    this.body.style.transform = body;
    // Ладони держат голову и мотаются вместе с ней.
    this.front.style.transform = `translate(${((x * 0.8 + shake * 2) * u).toFixed(1)}px, ${(lift * 0.6 * u).toFixed(1)}px) rotate(${(shake * 0.3 * move).toFixed(2)}deg)`;
    this.wink(dt, fear);
  }

  /** Моргает: чем спокойнее, тем реже и медленнее. */
  private wink(dt: number, fear: number): void {
    this.shut -= dt;
    this.blink -= dt;
    if (this.blink < 0) { this.shut = mix(0.16, 0.08, fear); this.blink = mix(3.4, 1.1, fear) * (0.6 + Math.random() * 0.8); }
    this.lids.hidden = this.shut <= 0 || this.end !== null || this.face.at >= 0.73;
  }
}
