// Потужнометр: он же главная кнопка. Стрелка на пружине, поэтому каждый клик её бьёт.
import { GAUGE_WORDS, T } from '../data/texts.ts';
import { h, replay, setText, svg } from './dom.ts';
import { full, short } from './format.ts';
import { Spring } from './spring.ts';

const SWEEP = 118;
const point = (r: number, deg: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [200 + r * Math.cos(a), 200 + r * Math.sin(a)];
};
const at = (r: number, deg: number) => point(r, deg).map((n) => n.toFixed(1)).join(' ');
const arc = (r: number, from: number, to: number) =>
  `M${at(r, from)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(r, to)}`;
const angleOf = (share: number) => -SWEEP + share * 2 * SWEEP;

function face(): string {
  const zone = (from: number, to: number, color: string) =>
    `<path d="${arc(122, angleOf(from), angleOf(to))}" stroke="${color}" stroke-width="24" stroke-linecap="butt"/>`;
  const ticks = Array.from({ length: 21 }, (_, i) => {
    const long = i % 5 === 0;
    return `<path d="M${at(107, angleOf(i / 20))} L${at(long ? 92 : 99, angleOf(i / 20))}" stroke-width="${long ? 5 : 3}"/>`;
  }).join('');
  const bolts = [45, 315].map((deg) => {
    const [x, y] = point(169, deg);
    return `<g transform="translate(${x} ${y}) rotate(${deg})"><circle r="8" fill="#d9d0bb" stroke-width="3.5"/><path d="M-4 0 H4" stroke-width="3"/></g>`;
  }).join('');
  const plate = (n: string, x: number) =>
    `<g transform="translate(${x} 306)"><rect x="-52" y="-19" width="104" height="38" rx="10" fill="#fff4da" stroke-width="5"/><text data-n="${n}" y="8" fill="var(--ink)" stroke="none" text-anchor="middle"></text></g>`;
  return `<svg viewBox="0 0 400 416" aria-hidden="true">
    <circle cx="200" cy="216" r="192" fill="var(--ink)"/>
    <g class="gauge__face" stroke="var(--ink)" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="200" cy="200" r="188" fill="var(--accent)" stroke-width="8"/>
      <path d="${arc(174, -72, -22)}" stroke="#fff" stroke-opacity=".45" stroke-width="9"/>
      ${bolts}
      <circle cx="200" cy="200" r="150" fill="#fff4da" stroke-width="7"/>
      <path d="${arc(122, -SWEEP - 1.5, SWEEP + 1.5)}" stroke-width="33" stroke-linecap="butt"/>
      ${zone(0, 0.3, '#8d9247')}${zone(0.3, 0.58, '#eda62b')}${zone(0.58, 0.82, '#e57a2c')}${zone(0.82, 1, '#d4482d')}
      ${ticks}
      <text class="gauge__mid" data-n="mid" x="200" y="134" text-anchor="middle" fill="var(--ink)" stroke="none"></text>
      <text class="gauge__word" x="200" y="276" text-anchor="middle" fill="var(--ink)" stroke="none"></text>
      <g><rect x="128" y="288" width="144" height="37" rx="9" fill="#2b1c12" stroke-width="5"/>
        <text class="gauge__total" x="200" y="315" text-anchor="middle" fill="#ffc34d" stroke="none">0</text></g>
      <g class="gauge__needle"><path d="M190 214 L197 74 Q200 66 203 74 L210 214 Q200 226 190 214 Z" fill="#d4482d" stroke-width="5"/></g>
      <circle cx="200" cy="200" r="19" fill="var(--ink)" stroke="none"/><circle cx="200" cy="200" r="8" fill="var(--accent)" stroke="none"/>
      <path d="${arc(136, -64, -8)} L${at(118, -14)} A118 118 0 0 0 ${at(118, -58)} Z" fill="#fff" fill-opacity=".32" stroke="none"/>
      <g class="gauge__plates">${plate('min', 50)}${plate('max', 350)}</g>
      <g class="gauge__lamp"><circle class="gauge__glow" cx="200" cy="31" r="22" fill="#ffd45e" stroke="none"/><circle cx="200" cy="31" r="11" stroke-width="5"/></g>
    </g></svg>`;
}

export class Gauge {
  readonly el: HTMLButtonElement;
  private needle: SVGGElement;
  private faceEl: SVGGElement;
  private word: Element;
  private total: Element;
  private numbers: Record<'min' | 'mid' | 'max', Element>;
  private spring = new Spring(190, 17);
  private value = 0;
  private over = false;
  private rangeKey = '';
  private sweepLeft = 0;

  constructor() {
    this.spring.value = -SWEEP;
    const art = svg(face());
    this.el = h('button', { class: 'gauge', type: 'button', 'aria-label': `${T.title}: ${T.hintTap}` }, art);
    this.needle = art.querySelector('.gauge__needle')!;
    this.faceEl = art.querySelector('.gauge__face')!;
    this.word = art.querySelector('.gauge__word')!;
    this.total = art.querySelector('.gauge__total')!;
    const number = (n: string) => art.querySelector(`[data-n=${n}]`)!;
    this.numbers = { min: number('min'), mid: number('mid'), max: number('max') };
  }

  /** value: 0-1. over: шкала заполнена или сцена уже пройдена, стрелку колотит у упора. */
  set(value: number, over: boolean, range: [number, number], total: number): void {
    this.value = value;
    this.over = over;
    setText(this.total, full(total));
    const word = over ? T.full : GAUGE_WORDS[Math.min(3, Math.floor(value * 4))]!;
    setText(this.word, word);
    this.el.classList.toggle('is-over', over);
    const key = range.join();
    if (key === this.rangeKey) return;
    const first = this.rangeKey === '';
    this.rangeKey = key;
    setText(this.numbers.min, short(range[0]));
    setText(this.numbers.mid, short((range[0] + range[1]) / 2));
    setText(this.numbers.max, short(range[1]));
    if (!first) replay(this.el, 'is-shifting');
  }

  /** Удар от клика: стрелка подпрыгивает и догоняет своё место. */
  kick(power = 1): void {
    this.spring.push(260 * power * (0.5 + this.value / 2));
  }

  press(down: boolean): void {
    this.el.classList.toggle('is-down', down);
  }

  /** Включение прибора у нового героя: стрелка пробегает всю шкалу туда и обратно. */
  sweep(): void {
    this.sweepLeft = 0.75;
  }

  frame(dt: number, time: number): void {
    this.sweepLeft = Math.max(0, this.sweepLeft - dt);
    const share = this.sweepLeft > 0 ? 1.02 : this.over ? 1.03 : this.value;
    const target = angleOf(share);
    const angle = this.spring.step(dt, target);
    this.spring.value = Math.max(-SWEEP - 8, Math.min(SWEEP + 11, angle));
    const nerves = this.over ? 3.2 : 1.6 * this.value ** 5;
    const shake = nerves * (Math.sin(time * 61) + Math.sin(time * 97) * 0.6);
    this.needle.setAttribute('transform', `rotate(${(this.spring.value + shake).toFixed(2)} 200 200)`);
  }

  /** Встряска корпуса при крите. */
  jolt(): void {
    this.faceEl.animate(
      [{ transform: 'rotate(0)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(2.4deg)' }, { transform: 'rotate(0)' }],
      { duration: 260, easing: 'ease-out' },
    );
  }
}
