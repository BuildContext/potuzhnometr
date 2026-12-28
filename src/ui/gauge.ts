// Потужнометр: он же главная кнопка. Стрелка на пружине, поэтому каждый клик её бьёт. Корпус у каждого героя свой,
// рисунки лежат в ui/dials, а здесь то, что у всех общее: числа, пружины, износ и заплатки.
import type { SceneId } from '../data/scenes.ts';
import { GAUGE_WORDS, T } from '../data/texts.ts';
import { art } from './art.ts';
import { dialOf } from './dials/index.ts';
import type { Dial, Hand } from './dials/parts.ts';
import { calm, h, replay, setText, svg } from './dom.ts';
import { full, short } from './format.ts';
import { Spring } from './spring.ts';

type NumberName = 'min' | 'mid' | 'max' | 'was' | 'now';

/** Часть, которая крутится: стрелка, обод, колесо. */
interface Turning { hand: Hand; el: SVGGElement; spring: Spring; turn: string }

/** Нарисованный прибор и всё, что в нём меняется. */
interface Face {
  dial: Dial;
  pic: SVGSVGElement;
  body: SVGGElement;
  turning: Turning[];
  word: Element;
  total: Element;
  numbers: Partial<Record<NumberName, SVGTextElement>>;
  hurts: SVGGElement[];
  patches: SVGGElement[];
  board: Element | null;
}

function build(dial: Dial): Face {
  const pic = svg(dial.draw());
  const all = <E extends Element>(selector: string) => [...pic.querySelectorAll<E & Element>(selector)] as E[];
  const turning = dial.hands.map((hand): Turning => {
    const spring = new Spring(...hand.spring);
    spring.value = hand.from;
    return { hand, spring, el: pic.querySelector<SVGGElement>(`.${hand.part}`)!, turn: '' };
  });
  return {
    dial, pic, turning,
    body: pic.querySelector('.gauge__face')!,
    word: pic.querySelector('.gauge__word')!,
    total: pic.querySelector('.gauge__total')!,
    numbers: Object.fromEntries(all<SVGTextElement>('[data-n]').map((el) => [el.dataset.n!, el])),
    hurts: all<SVGGElement>('[data-stage]'),
    patches: all<SVGGElement>('[data-patch]'),
    board: pic.querySelector('.gauge__board'),
  };
}

export class Gauge {
  readonly el = h('button', { class: 'gauge', type: 'button', 'aria-label': `${T.title}: ${T.hintTap}` });
  private faces = new Map<Dial, Face>();
  private face!: Face;
  private stage = 0;
  private repairs = 0;
  /** Через сколько секунд стрелка разбитого прибора снова обессилеет. */
  private faintIn = 0;
  private value = 0;
  private over = false;
  private rangeKey = '';
  private sweepLeft = 0;

  constructor() { this.dress('patron'); }

  /** Прибор этой сцены. */
  dress(scene: SceneId): void {
    const dial = dialOf(scene);
    if (this.face?.dial === dial) return;
    let face = this.faces.get(dial);
    if (!face) this.faces.set(dial, face = build(dial));
    this.face = face;
    this.el.dataset.dial = dial.id;
    this.el.replaceChildren(face.pic);
    this.rangeKey = '';
    this.show(false);
  }

  /** stage — насколько прибор побит, repairs — сколько на нём заплаток. now — это случилось на глазах, а не пришло с новой сценой. */
  wear(stage: number, repairs: number, now: boolean): void {
    if (stage === this.stage && repairs === this.repairs) return;
    this.stage = stage;
    this.repairs = repairs;
    this.show(now);
  }

  private show(now: boolean): void {
    const { stage, repairs, face } = this;
    this.el.dataset.worn = String(stage);
    // После ремонта бьётся другая сторона: там, где скотч, уже держится.
    this.el.classList.toggle('is-mirrored', repairs % 2 === 1);
    // Картонку приделают на третьем ремонте. Качать её на старте игры незачем, а на ремонт раньше — самое время.
    if (repairs >= 2) face.board?.setAttribute('href', art('cardboard'));
    const turn = (el: SVGGElement, on: boolean) => {
      if (on && now && !el.classList.contains('is-on')) replay(el, 'is-fresh');
      el.classList.toggle('is-on', on);
    };
    for (const el of face.hurts) turn(el, stage >= Number(el.dataset.stage));
    for (const el of face.patches) turn(el, repairs >= Number(el.dataset.patch));
  }

  /** value: 0-1. over: шкала заполнена или сцена уже пройдена, стрелку колотит у упора. */
  set(value: number, over: boolean, range: [number, number], total: number): void {
    const { word, total: sum, numbers } = this.face;
    this.value = value;
    this.over = over;
    const digits = full(total);
    setText(sum, digits);
    sum.classList.toggle('is-long', digits.length > 7);
    const said = over ? T.full : this.stage === 3 ? T.barely : GAUGE_WORDS[Math.min(3, Math.floor(value * 4))]!;
    setText(word, said);
    word.classList.toggle('is-long', said.length > 10);
    this.el.classList.toggle('is-over', over);
    const key = range.join();
    if (key === this.rangeKey) return;
    const first = this.rangeKey === '';
    this.rangeKey = key;
    const [from, to] = range.map(short) as [string, string];
    const put = (name: NumberName, text: string) => {
      const el = numbers[name];
      if (!el) return;
      setText(el, text);
      // «250 млрд» шире таблички.
      el.classList.toggle('is-long', text.length > 7);
    };
    put('min', from);
    put('mid', short((range[0] + range[1]) / 2));
    put('max', to);
    // На картонке: прошлый предел зачёркнут, новый дописан от руки.
    put('was', from);
    put('now', to);
    if (numbers.now) numbers.now.style.fontSize = `${Math.min(29, 150 / to.length)}px`;
    if (!first) replay(this.el, 'is-shifting');
  }

  /** Удар от клика: стрелка подпрыгивает и догоняет своё место. */
  kick(power = 1): void {
    for (const { hand, spring } of this.face.turning) spring.push((hand.kick ?? 0) * power * (0.5 + this.value / 2));
  }

  press(down: boolean): void {
    this.el.classList.toggle('is-down', down);
  }

  /** Включение прибора у нового героя: стрелка пробегает всю шкалу туда и обратно. */
  sweep(): void {
    this.sweepLeft = 0.75;
  }

  frame(dt: number, time: number): void {
    const { dial, turning } = this.face;
    this.sweepLeft = Math.max(0, this.sweepLeft - dt);
    const share = this.sweepLeft > 0 || this.over ? dial.full : this.value;
    // Разбитый прибор еле держит стрелку: время от времени она падает и доползает обратно.
    const faint = this.stage === 3 && !this.over && !calm.matches && (this.faintIn -= dt) <= 0;
    if (faint) this.faintIn = 1.4 + Math.random() * 2.2;
    const nerves = (this.over ? 3.2 : 1.6 * this.value ** 5) * (Math.sin(time * 61) + Math.sin(time * 97) * 0.6);
    const lead = turning[0]!.spring;
    for (const one of turning) {
      const { hand, spring } = one;
      if (this.repairs < (hand.since ?? 0)) continue;
      if (faint) spring.push(hand.slip ?? 0);
      spring.step(dt, hand.behind === undefined ? hand.from + (hand.to - hand.from) * share : lead.value - hand.behind);
      if (hand.beyond) spring.value = Math.max(hand.from - hand.beyond[0], Math.min(hand.to + hand.beyond[1], spring.value));
      const [x, y] = hand.pivot ?? [200, 200];
      const turn = `rotate(${(spring.value + nerves * (hand.nerve ?? 0)).toFixed(2)} ${x} ${y})`;
      // Стоит на месте — не перерисовываем.
      if (turn === one.turn) continue;
      one.turn = turn;
      one.el.setAttribute('transform', turn);
    }
  }

  /** Встряска корпуса при крите. Прикрученный к трибуне вздрагивает вместе с ней. */
  jolt(): void {
    if (this.face.dial.fixed) return;
    this.face.body.animate(
      [{ transform: 'rotate(0)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(2.4deg)' }, { transform: 'rotate(0)' }],
      { duration: 260, easing: 'ease-out' },
    );
  }
}
