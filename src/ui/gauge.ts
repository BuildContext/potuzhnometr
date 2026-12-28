// Потужнометр: он же главная кнопка. Стрелка на пружине, поэтому каждый клик её бьёт.
// Сдвиги шкалы его бьют: трещина, вторая и погнутая стрелка, дыра с дымом. Ремонт это убирает, но оставляет заплатку:
// скотч, пластырь, картонку с новым числом, вторую стрелку.
import { GAUGE_WORDS, T } from '../data/texts.ts';
import { art } from './art.ts';
import { calm, h, replay, setText, svg } from './dom.ts';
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
  /** Поломка видна с этой стадии, заплатка — после стольких ремонтов. */
  const hurt = (stage: number, inside: string) => `<g class="gauge__worn" data-stage="${stage}">${inside}</g>`;
  const patch = (repairs: number, inside: string, name = '') => `<g class="gauge__worn${name && ` ${name}`}" data-patch="${repairs}">${inside}</g>`;
  const crack = (d: string) => `<path d="${d}" stroke="#fff" stroke-opacity=".75" stroke-width="5.4"/><path d="${d}" stroke-width="2.8"/>`;
  const tape = (x: number, y: number, turn: number, w: number) => `<path transform="translate(${x} ${y}) rotate(${turn})"
    d="M${-w / 2} -12 l4 6 l-4 6 l4 6 l-4 6 H${w / 2} l-4 -6 l4 -6 l-4 -6 l4 -6 Z" fill="#f6e3a6" fill-opacity=".9" stroke="#b8964a" stroke-width="2.4"/>`;
  const strip = (turn: number) => `<g transform="rotate(${turn})"><rect x="-35" y="-10" width="70" height="20" rx="10" fill="#f3cda4" stroke-width="3.5"/>
    <rect x="-11" y="-10" width="22" height="20" fill="#e6ad7c" stroke-width="2.6"/></g>`;
  const coil = 'M0 0 q5 -17 11 0 t11 0 t11 0 t11 0 t11 0 t11 0';
  const puff = (x: number, y: number, size: number, i: number) => `<g class="gauge__puff" style="--i: ${i}"><path transform="translate(${x} ${y}) scale(${size})"
    d="M-40 20 C-62 8 -62 -20 -36 -24 C-44 -50 -12 -62 4 -46 C18 -66 52 -56 48 -30 C70 -22 66 8 42 10 C36 28 10 30 -2 18 C-12 30 -32 30 -40 20 Z" fill="#d8cfc0" stroke-width="7"/></g>`;
  return `<svg viewBox="0 0 400 416" aria-hidden="true">
    <g stroke="var(--ink)" fill="none" stroke-linecap="round" stroke-linejoin="round">${hurt(3, `${puff(306, 14, 0.62, 0)}${puff(338, -6, 0.86, 1)}${puff(322, -4, 0.7, 2)}
      <g transform="translate(62 74) rotate(-140)"><path d="${coil}" stroke-width="10"/><path d="${coil}" stroke="#d9d0bb" stroke-width="4"/><circle cx="70" r="8" fill="#d9d0bb" stroke-width="3.5"/></g>`)}</g>
    <circle cx="200" cy="216" r="192" fill="var(--ink)"/>
    <g class="gauge__face" stroke="var(--ink)" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="200" cy="200" r="188" fill="var(--accent)" stroke-width="8"/>
      <path d="${arc(174, -72, -22)}" stroke="#fff" stroke-opacity=".45" stroke-width="9"/>
      ${bolts}
      <circle class="gauge__glass" cx="200" cy="200" r="150" stroke-width="7"/>
      <path d="${arc(122, -SWEEP - 1.5, SWEEP + 1.5)}" stroke-width="33" stroke-linecap="butt"/>
      ${zone(0, 0.3, '#8d9247')}${zone(0.3, 0.58, '#eda62b')}${zone(0.58, 0.82, '#e57a2c')}${zone(0.82, 1, '#d4482d')}
      ${ticks}
      <text class="gauge__mid" data-n="mid" x="200" y="134" text-anchor="middle" fill="var(--ink)" stroke="none"></text>
      <text class="gauge__word" x="200" y="276" text-anchor="middle" fill="var(--ink)" stroke="none"></text>
      <g><rect x="128" y="288" width="144" height="37" rx="9" fill="#2b1c12" stroke-width="5"/>
        <text class="gauge__total" x="200" y="315" text-anchor="middle" fill="#ffc34d" stroke="none">0</text></g>
      ${patch(4, '<g class="gauge__second"><path d="M195 212 L198 98 Q200 92 202 98 L205 212 Z" fill="#40698c" stroke-width="4"/></g>')}
      <g class="gauge__needle" fill="#d4482d" stroke-width="5"><path class="gauge__straight" d="M190 214 L197 74 Q200 66 203 74 L210 214 Q200 226 190 214 Z"/>
        <path class="gauge__bent" d="M190 214 L194 140 L214 112 L205 78 Q208 68 214 76 L227 114 L207 146 L210 214 Q200 226 190 214 Z"/></g>
      <circle cx="200" cy="200" r="19" fill="var(--ink)" stroke="none"/><circle cx="200" cy="200" r="8" fill="var(--accent)" stroke="none"/>
      <path d="${arc(136, -64, -8)} L${at(118, -14)} A118 118 0 0 0 ${at(118, -58)} Z" fill="#fff" fill-opacity=".32" stroke="none"/>
      <g class="gauge__hurt">${hurt(1, crack('M318 128 L292 134 L284 152 L262 158 M292 134 L280 118 M284 152 L298 166'))}
        ${hurt(2, `${crack('M262 158 L244 176 M280 118 L286 100 M298 166 L322 170')}${crack('M82 246 L106 235 L110 217 L134 209 M106 235 L119 247')}`)}
        ${hurt(3, `<g transform="translate(39 19) scale(.88)"><path d="M318 122 L286 116 L262 134 L240 128 L250 156 L230 176 L262 180 L274 204 L288 178 L326 182 L306 154 Z" fill="var(--ink)" stroke-width="3"/>
          ${crack('M286 116 L274 78 M262 134 L236 108 M250 156 L214 150 M274 204 L276 238 M326 182 L344 196')}</g>${crack('M134 209 L148 191')}`)}</g>
      ${patch(1, `${tape(292, 138, -34, 92)}${tape(108, 230, 24, 80)}`)}
      ${patch(2, `${tape(108, 138, 34, 88)}<g transform="translate(76 84)">${strip(-45)}${strip(38)}</g>`)}
      <g class="gauge__plates">${plate('min', 50)}${plate('max', 350)}</g>
      ${patch(3, `<g transform="rotate(5 350 306)"><image class="gauge__board" x="289" y="258" width="122" height="94"/>
        <g transform="translate(350 303)" stroke-linecap="round"><text class="gauge__was" data-n="was" y="-11" text-anchor="middle" fill="var(--ink)" stroke="none"></text>
          <path class="gauge__strike" d="M-26 -14 L26 -21" stroke="#d4482d" stroke-width="4"/>
          <text class="gauge__now" data-n="now" y="19" text-anchor="middle" fill="var(--ink)" stroke="none"></text></g></g>`, 'gauge__card')}
      <g class="gauge__lamp"><circle class="gauge__glow" cx="200" cy="31" r="22" fill="#ffd45e" stroke="none"/><circle cx="200" cy="31" r="11" stroke-width="5"/></g>
    </g></svg>`;
}

export class Gauge {
  readonly el: HTMLButtonElement;
  private needle: SVGGElement;
  private faceEl: SVGGElement;
  private word: Element;
  private total: Element;
  private numbers: Record<'min' | 'mid' | 'max' | 'was' | 'now', SVGTextElement>;
  private spring = new Spring(190, 17);
  /** Вторая стрелка: догоняет первую и всё время опаздывает. */
  private second: SVGGElement;
  private lag = new Spring(48, 4.5);
  private hurts: SVGGElement[];
  private patches: SVGGElement[];
  private board: Element;
  private stage = 0;
  private repairs = 0;
  /** Через сколько секунд стрелка разбитого прибора снова обессилеет. */
  private faintIn = 0;
  private value = 0;
  private over = false;
  private rangeKey = '';
  private sweepLeft = 0;

  constructor() {
    this.spring.value = -SWEEP;
    const pic = svg(face());
    this.el = h('button', { class: 'gauge', type: 'button', 'aria-label': `${T.title}: ${T.hintTap}` }, pic);
    this.needle = pic.querySelector('.gauge__needle')!;
    this.second = pic.querySelector('.gauge__second')!;
    this.lag.value = -SWEEP;
    this.faceEl = pic.querySelector('.gauge__face')!;
    this.word = pic.querySelector('.gauge__word')!;
    this.total = pic.querySelector('.gauge__total')!;
    this.hurts = [...pic.querySelectorAll<SVGGElement>('[data-stage]')];
    this.patches = [...pic.querySelectorAll<SVGGElement>('[data-patch]')];
    this.board = pic.querySelector('.gauge__board')!;
    const number = (n: string) => pic.querySelector<SVGTextElement>(`[data-n=${n}]`)!;
    this.numbers = { min: number('min'), mid: number('mid'), max: number('max'), was: number('was'), now: number('now') };
  }

  /** stage — насколько прибор побит, repairs — сколько на нём заплаток. now — это случилось на глазах, а не пришло с новой сценой. */
  wear(stage: number, repairs: number, now: boolean): void {
    if (stage === this.stage && repairs === this.repairs) return;
    this.stage = stage;
    this.repairs = repairs;
    this.el.dataset.worn = String(stage);
    // После ремонта бьётся другая сторона: там, где скотч, уже держится.
    this.el.classList.toggle('is-mirrored', repairs % 2 === 1);
    // Картонку приделают на третьем ремонте. Качать её на старте игры незачем, а на ремонт раньше — самое время.
    if (repairs >= 2) this.board.setAttribute('href', art('cardboard'));
    const show = (el: SVGGElement, on: boolean) => {
      if (on && now && !el.classList.contains('is-on')) replay(el, 'is-fresh');
      el.classList.toggle('is-on', on);
    };
    for (const el of this.hurts) show(el, stage >= Number(el.dataset.stage));
    for (const el of this.patches) show(el, repairs >= Number(el.dataset.patch));
  }

  /** value: 0-1. over: шкала заполнена или сцена уже пройдена, стрелку колотит у упора. */
  set(value: number, over: boolean, range: [number, number], total: number): void {
    this.value = value;
    this.over = over;
    setText(this.total, full(total));
    const word = over ? T.full : this.stage === 3 ? T.barely : GAUGE_WORDS[Math.min(3, Math.floor(value * 4))]!;
    setText(this.word, word);
    this.el.classList.toggle('is-over', over);
    const key = range.join();
    if (key === this.rangeKey) return;
    const first = this.rangeKey === '';
    this.rangeKey = key;
    setText(this.numbers.min, short(range[0]));
    setText(this.numbers.mid, short((range[0] + range[1]) / 2));
    setText(this.numbers.max, short(range[1]));
    // На картонке: прошлый предел зачёркнут, новый дописан от руки.
    setText(this.numbers.was, short(range[0]));
    setText(this.numbers.now, short(range[1]));
    this.numbers.now.style.fontSize = `${Math.min(29, 150 / short(range[1]).length)}px`;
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
    // Разбитый прибор еле держит стрелку: время от времени она падает и доползает обратно.
    if (this.stage === 3 && !this.over && !calm.matches) {
      this.faintIn -= dt;
      if (this.faintIn <= 0) { this.faintIn = 1.4 + Math.random() * 2.2; this.spring.push(-820); }
    }
    const angle = this.spring.step(dt, target);
    this.spring.value = Math.max(-SWEEP - 8, Math.min(SWEEP + 11, angle));
    const nerves = this.over ? 3.2 : 1.6 * this.value ** 5;
    const shake = nerves * (Math.sin(time * 61) + Math.sin(time * 97) * 0.6);
    this.needle.setAttribute('transform', `rotate(${(this.spring.value + shake).toFixed(2)} 200 200)`);
    if (this.repairs >= 4) this.second.setAttribute('transform', `rotate(${(this.lag.step(dt, this.spring.value - 13) - shake).toFixed(2)} 200 200)`);
  }

  /** Встряска корпуса при крите. */
  jolt(): void {
    this.faceEl.animate(
      [{ transform: 'rotate(0)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(2.4deg)' }, { transform: 'rotate(0)' }],
      { duration: 260, easing: 'ease-out' },
    );
  }
}
