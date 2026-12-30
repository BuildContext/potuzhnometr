// «Арестовалол». Новини летят слева и толкают стрелку к панике, капли справа — ко сну. Правила — game/minis/drops.ts.
import { DROPS } from '../../data/balance.ts';
import { NEWS_FLOOD } from '../../data/minis.ts';
import { drip, newDrops, tickDrops, type Drops, type Size } from '../../game/minis/drops.ts';
import { h, pick, svg } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { Crew, partsOf } from '../puppet.ts';
import { Spring } from '../spring.ts';
import { play as sound } from '../sound.ts';
import { mix, pic, put } from './kit.ts';
import { Lady, LADY_ARTS } from './lady.ts';

/** За сколько секунд до удара новость видно. */
const LEAD = 1.15;
const HERO = 'arestovych';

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

interface News { el: HTMLElement; at: number; y: number; size: Size; hit: number }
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
  private said = '';
  /** Куда что летит: голова, чашка и горлышко пузырька. */
  private spot = { head: { x: 0, y: 0 }, cup: { x: 0, y: 0 }, neck: { x: 0, y: 0 } };

  constructor(play: Play) {
    this.play = play;
    this.doctor.dress(HERO, HERO);
    play.world.append(this.doll, this.table, this.lady.el, this.jar, this.dial);
    this.shown = DROPS.start;
  }

  begin(): void {
    this.rules = newDrops(Math.random, this.play.ease);
    for (const { el } of [...this.news, ...this.drops]) el.remove();
    this.news = [];
    this.drops = [];
    this.lady.reset();
  }

  layout(): void {
    const { w, h: high, tall, top, low } = this.play;
    const dial = tall ? 470 : 400;
    this.dial.style.width = `${dial}px`;
    put(this.dial, (w - dial) / 2, top + (tall ? 14 : 2));
    const under = top + (tall ? 14 : 2) + dial * 0.57;
    // Край стола: ниже него у зрительницы только локти.
    const desk = high - low - (tall ? 40 : 16);
    const viewer = Math.min(desk - under + (tall ? -10 : 34), tall ? 600 : 480);
    const doctor = Math.min(high - under + (tall ? 0 : 70), tall ? 710 : 640);
    const cx = tall ? 186 : w / 2 - 110;
    const dx = tall ? 510 : w / 2 + 185;
    this.table.style.width = `${w}px`;
    this.table.style.height = `${high - desk}px`;
    put(this.table, 0, desk);
    this.lady.place(cx, desk, viewer);
    this.doll.style.setProperty('--h', `${doctor}px`);
    put(this.doll, dx, high - 6);
    // Кулак героя: в точках его картинки это 100 от левого края и 486 от верха, картинка 448×880.
    const fist = { x: dx + (doctor * (100 - 224)) / 880, y: high - 6 - doctor * (1 - 486 / 880) };
    this.jar.style.width = `${doctor * 0.15}px`;
    this.spot.neck = fist;
    Object.assign(this.spot, this.lady.spots);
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
    this.fly(dt, on);
  }

  private step(dt: number): void {
    const { rules, play } = this;
    for (const item of rules.news) {
      if (item.at - rules.time > LEAD || this.news.some(({ at }) => at === item.at)) continue;
      const text = pick(NEWS_FLOOD.filter((one) => one.size === item.size && one.text !== this.said)).text;
      this.said = text;
      const el = h('b', { class: `mini-drops__news is-${item.size}` }, text);
      play.world.append(el);
      this.news.push({ el, at: item.at, size: item.size, y: (Math.random() - 0.55) * 190, hit: 0 });
    }
    const { came, end } = tickDrops(rules, dt);
    if (came.length) {
      this.lady.hit(came.includes('big') ? 1 : came.includes('mid') ? 0.6 : 0.35);
      sound(came.includes('big') ? 'event' : 'flap');
    }
    play.score(`Ще ${Math.max(0, Math.ceil(DROPS.seconds - rules.time))} с`);
    if (!end) return;
    if (end === 'won') { this.doctor.laugh(900); play.won(900); return; }
    this.lady.finish(end);
    play.miss(end, 1700);
  }

  private fly(dt: number, on: boolean): void {
    const { rules, spot } = this;
    this.news = this.news.filter((one) => {
      const left = one.at - rules.time;
      if (left > 0) {
        const t = 1 - left / LEAD;
        // Стоя слева от неё места нет: новость пролетает над головой и падает на макушку.
        const { tall } = this.play;
        const goal = tall ? { x: spot.head.x + 165, y: spot.head.y - 205 } : { x: spot.head.x - 118, y: spot.head.y };
        put(one.el, mix(-60, goal.x, t * t * (2.2 - 1.2 * t)), goal.y + mix(one.y - (tall ? 90 : 25), 0, t * t), mix(-6, 3, t));
        return true;
      }
      if (!one.hit) one.el.classList.add('is-hit');
      one.hit += dt;
      if (one.hit < 0.3 && on) return true;
      one.el.remove();
      return false;
    });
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
