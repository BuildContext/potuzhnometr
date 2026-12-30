// «Арестовалол». Новини встают рядом со зрительницей и толкают стрелку к панике, капли справа — ко сну. Правила — game/minis/drops.ts.
import { DROPS } from '../../data/balance.ts';
import { NEWS_FLOOD } from '../../data/minis.ts';
import { drip, newDrops, tickDrops, type Drops } from '../../game/minis/drops.ts';
import { h, pick, svg } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { Crew, partsOf } from '../puppet.ts';
import { Spring } from '../spring.ts';
import { play as sound } from '../sound.ts';
import { mix, pic, put } from './kit.ts';
import { Lady, LADY_ARTS } from './lady.ts';

const { lead, stay, places } = DROPS.show;
/** Сколько секунд новость гаснет. */
const FADE = 0.2;
/** Высота места для новости и сколько она в ширину, не больше. */
const ROW = 100;
const WIDE = 270;
/** Карточки висят чуть криво, у каждого места свой наклон. */
const TILT = [-1.4, 1.2, -1];
const HERO = 'arestovych';

/** Две строки вместо одной: такую карточку читаешь одним взглядом. */
const halves = (text: string): string => {
  const gaps = [...text.matchAll(/ /g)].map(({ index }) => index);
  const at = gaps.reduce((a, b) => (Math.abs(b - text.length / 2) < Math.abs(a - text.length / 2) ? b : a));
  return `${text.slice(0, at)}\n${text.slice(at + 1)}`;
};

/** Дуга шкалы от доли a до доли b: 0 — слева, 1 — справа. */
const arc = (a: number, b: number, r: number) => {
  const at = (v: number) => { const t = Math.PI * (1 - v); return `${(230 + r * Math.cos(t)).toFixed(1)} ${(222 - r * Math.sin(t)).toFixed(1)}`; };
  return `M${at(a)} A${r} ${r} 0 0 1 ${at(b)}`;
};
const [low, high] = DROPS.calm;
const DIAL = `<svg class="mini-drops__dial" viewBox="0 0 460 262" aria-hidden="true">
  <path d="M20 222 A210 210 0 0 1 440 222 V240 C440 250 434 256 424 256 H36 C26 256 20 250 20 240 Z" fill="#fbeed3" stroke="#2b1c12" stroke-width="7"/>
  <path d="${arc(0, 1, 158)}" stroke="#2b1c12" stroke-width="58" fill="none"/>
  <path d="${arc(0.012, low, 158)}" stroke="#6f98a8" stroke-width="46" fill="none"/>
  <path d="${arc(low, high, 158)}" stroke="#8d9247" stroke-width="46" fill="none"/>
  <path d="${arc(high, 0.988, 158)}" stroke="#d4482d" stroke-width="46" fill="none"/>
  <text x="92" y="247">Спить</text><text x="368" y="247">Паніка</text>
  <g class="mini-drops__needle"><path d="M230 58 L242 222 H218 Z" fill="#2b1c12"/></g><circle cx="230" cy="222" r="19" fill="#eda62b" stroke="#2b1c12" stroke-width="7"/>
</svg>`;

interface News { el: HTMLElement; at: number; text: string; place: number }
interface Drop { el: HTMLElement; time: number }

class DropsGame implements Game {
  private play: Play;
  private rules: Drops = newDrops(Math.random);
  private dial = svg(DIAL);
  private needle = this.dial.querySelector<SVGGElement>('.mini-drops__needle')!;
  private lady = new Lady();
  private table = h('div', { class: 'mini-drops__table' });
  private doctor = new Crew();
  private doll = h('div', { class: 'mini__doll mini__doll--whole' }, ...this.doctor.els);
  private jar = pic('drops_jar', 'mini-drops__jar');
  private tilt = new Spring(210, 13);
  private news: News[] = [];
  private drops: Drop[] = [];
  private shown = 0;
  /** Какие новости уже были: пока не прошли все такие же громкие, ни одна не повторяется. */
  private said = new Set<string>();
  /** Середины мест для новостей и сколько новостей уже вышло. */
  private hooks: { x: number; y: number }[] = [];
  private count = 0;
  /** Откуда и куда летит капля: горлышко пузырька и чашка. */
  private spot = { cup: { x: 0, y: 0 }, neck: { x: 0, y: 0 } };

  constructor(play: Play) {
    this.play = play;
    this.doctor.dress(HERO, HERO);
    play.world.append(this.doll, this.table, this.lady.el, this.jar, this.dial);
    this.shown = DROPS.start;
    // Счёт стоит с самого начала: от него зависит высота шапки, а под ней новости.
    this.clock();
  }

  private clock(): void { this.play.score(`Ще ${Math.max(0, Math.ceil(DROPS.seconds - this.rules.time))} с`); }

  begin(): void {
    this.rules = newDrops(Math.random, this.play.ease);
    for (const { el } of [...this.news, ...this.drops]) el.remove();
    this.news = [];
    this.drops = [];
    this.count = 0;
    this.lady.reset();
  }

  layout(): void {
    const { w, h: high, tall, top, low } = this.play;
    // Стоя шкала слева, а новости справа от неё, лёжа шкала посередине, а новости слева от зрительницы.
    const dial = tall ? 340 : Math.min(400, w - WIDE - 32);
    const block = tall ? places * ROW : dial * 0.57;
    const under = top + (tall ? 6 : 2) + block;
    // Край стола: ниже него у зрительницы только локти.
    const desk = high - low - (tall ? 40 : 16);
    const viewer = Math.min(desk - under + (tall ? -10 : 34), tall ? 600 : 480);
    const doctor = Math.min(high - under + (tall ? 0 : 70), tall ? 710 : 640);
    const cx = tall ? 186 : Math.max(w / 2 - 110, Math.min(390, w - 410));
    const dx = tall ? 510 : cx + 295;
    // На высоком телефоне над головами просторно: шкала с новостями встаёт посередине этого места.
    const wall = under - block + (tall ? Math.max(0, Math.min(desk - viewer, high - 6 - doctor) - under - 10) / 2 : 0);
    this.dial.style.width = `${dial}px`;
    put(this.dial, tall ? 12 : Math.max((w - dial) / 2, WIDE + 20), wall + (block - dial * 0.57) / 2);
    const x = tall ? w - 12 - WIDE / 2 : Math.max(cx - viewer * 0.36, WIDE + 14) - WIDE / 2;
    this.hooks = Array.from({ length: places }, (_, i) => ({ x, y: wall + (tall ? 0 : 40) + ROW * (i + 0.5) }));
    for (const one of this.news) this.hang(one);
    this.table.style.width = `${w}px`;
    this.table.style.height = `${high - desk}px`;
    put(this.table, 0, desk);
    this.lady.place(cx, desk, viewer);
    this.doll.style.setProperty('--h', `${doctor}px`);
    put(this.doll, dx, high - 6);
    // Кулак героя: в точках его картинки это 100 от левого края и 486 от верха, картинка 448×880.
    const fist = { x: dx + (doctor * (100 - 224)) / 880, y: high - 6 - doctor * (1 - 486 / 880) };
    this.jar.style.width = `${doctor * 0.15}px`;
    this.spot = { neck: fist, cup: this.lady.spots.cup };
    this.pose(0, 0);
  }

  press(): void {
    const { rules } = this;
    drip(rules);
    this.tilt.push(-420);
    this.doctor.strike(0.7);
    sound('drop');
    const el = h('i', { class: 'mini-drops__drop' });
    this.play.world.append(el);
    this.drops.push({ el, time: 0 });
  }

  private pose(dt: number, time: number): void {
    const { neck } = this.spot;
    const turn = -58 + this.tilt.step(dt);
    put(this.jar, neck.x, neck.y, turn);
    const { at } = this.rules;
    // Стрелка догоняет: толчок виден, но без рывков.
    this.shown += (at - this.shown) * Math.min(1, dt * 14);
    this.needle.style.transform = `rotate(${((this.shown - 0.5) * 176).toFixed(1)}deg)`;
    this.lady.frame(dt, time, this.shown);
  }

  frame(dt: number, time: number, on: boolean): void {
    this.doctor.frame(dt, time);
    if (on) this.step(dt);
    this.pose(dt, time);
    this.fade();
    this.fly(dt, on);
  }

  /** Новость встаёт на следующее место и никуда не едет: её надо успеть прочесть. */
  private tell({ at, size }: Drops['news'][number]): void {
    const place = this.count++ % places;
    this.news.find((one) => one.place === place)?.el.remove();
    this.news = this.news.filter((one) => one.place !== place);
    const same = NEWS_FLOOD.filter((one) => one.size === size).map((one) => one.text);
    const free = () => same.filter((one) => !this.said.has(one));
    // Все такие уже были: снова можно любую, кроме тех, что ещё висят.
    if (!free().length) for (const one of same) if (!this.news.some((old) => old.text === one)) this.said.delete(one);
    const text = pick(free());
    this.said.add(text);
    const one = { el: h('b', { class: `mini-drops__news is-${size}` }, halves(text)), at, text, place };
    this.news.push(one);
    this.hang(one);
    this.play.world.append(one.el);
  }

  private hang({ el, place }: News): void { const { x, y } = this.hooks[place]!; put(el, x, y, TILT[place % TILT.length]); }

  /** Подействовала — вспыхнула по краю, повисела и погасла. */
  private fade(): void {
    const { time } = this.rules;
    this.news = this.news.filter(({ el, at }) => {
      el.classList.toggle('is-hit', time >= at);
      el.classList.toggle('is-gone', time >= at + stay);
      if (time < at + stay + FADE) return true;
      el.remove();
      return false;
    });
  }

  private step(dt: number): void {
    const { rules, play } = this;
    for (const item of rules.news) if (item.at - rules.time <= lead && !this.news.some(({ at }) => at === item.at)) this.tell(item);
    const { came, end } = tickDrops(rules, dt);
    if (came.length) {
      this.lady.hit(came.includes('big') ? 1 : came.includes('mid') ? 0.6 : 0.35);
      sound(came.includes('big') ? 'event' : 'flap');
    }
    this.clock();
    if (!end) return;
    if (end === 'won') { this.doctor.laugh(900); play.won(900); return; }
    this.lady.finish(end);
    play.miss(end, 1700);
  }

  private fly(dt: number, on: boolean): void {
    const { spot } = this;
    this.drops = this.drops.filter((one) => {
      one.time += dt;
      const t = one.time / DROPS.drop.flight;
      if (t >= 1) {
        one.el.remove();
        if (on) this.lady.sip();
        return false;
      }
      const from = { x: spot.neck.x - 58, y: spot.neck.y + 6 };
      put(one.el, mix(from.x, spot.cup.x, t), mix(from.y, spot.cup.y, t * t) - 26 * Math.sin(Math.PI * t), 0);
      return true;
    });
  }
}

export const drops: GameKind = {
  make: (play) => new DropsGame(play),
  icon: 'drops_1', bg: 'bg_1',
  arts: ['drops_jar', ...LADY_ARTS, ...partsOf(HERO)],
};
