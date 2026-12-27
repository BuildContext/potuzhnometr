// Центр экрана: фон, вещи вокруг героя, сам герой за трибуной, облачко с фразой и прибор.
import { arrowOf, artsOf, decorOf } from '../data/decor.ts';
import { SCENES } from '../data/scenes.ts';
import { CARDBOARD } from '../data/texts.ts';
import { sceneAt, type GameState } from '../game/state.ts';
import { Arrow } from './arrow.ts';
import { art } from './art.ts';
import { Decor, preloadDecor } from './decor.ts';
import { calm, h, replay, shown, unbroken } from './dom.ts';
import { Gauge } from './gauge.ts';
import { MapView } from './map.ts';
import { Crew, preload } from './puppet.ts';
import { Spring } from './spring.ts';

/** Где за спиной героя стоят картонки: % ширины слева, % высоты снизу, наклон. По очереди с двух сторон. */
const SIGNS: [left: number, up: number, tilt: number][] = [
  [24, 60, -7], [77, 56, 6], [17, 38, 5], [90, 76, -6], [33, 80, 4], [70, 34, -5], [15, 82, -4], [91, 40, 7], [66, 86, -3],
];

/** С какой длины слова в облачке мельче, знаков. */
const LONG = 58;

export class Stage {
  readonly gauge = new Gauge();
  readonly hero = new Crew();
  readonly hint = h('div', { class: 'hint', hidden: true });
  readonly buffs = h('div', { class: 'buffs' });
  /** Столбик у правого края: временные бонусы, под ними стол. */
  readonly side = h('div', { class: 'side' }, this.buffs);
  /** Видна только на последней сцене. */
  readonly map = new MapView();
  readonly el: HTMLElement;
  private play: HTMLElement;
  private banner = h('div', { class: 'banner', 'aria-hidden': 'true' });
  private bg = h('img', { class: 'stage__bg', alt: '', draggable: 'false' });
  private rays = h('div', { class: 'stage__rays' });
  private podium = h('img', { class: 'podium', alt: '', draggable: 'false' });
  /** У ТЦК трибуны нет: прибор стоит на дороге, на ножках. */
  private stand = h('img', { class: 'stand', src: art('gauge_stand'), alt: '', draggable: 'false' });
  /** Стрела шлагбаума, градусы. Клик её приподнимает. */
  private boom = h('img', { class: 'boom', src: art('boom'), alt: '', draggable: 'false', hidden: true });
  private lift = new Spring(120, 9);
  private wideOpen = false;
  private signs = h('div', { class: 'signs', 'aria-hidden': 'true', hidden: true }, ...SIGNS.map(([left, up, tilt], i) =>
    h('span', { class: 'sign', style: `--x: ${left}%; --up: ${up}%; --tilt: ${tilt}deg; --i: ${i}` }, h('b', {}, CARDBOARD[i % CARDBOARD.length]!))));
  private candle = h('img', { class: 'candle', src: art('event_candle'), alt: '', draggable: 'false' });
  /** Всё, что приходит с покупками, стоит не на фоне, а вокруг героя: так оно видно на любом экране. */
  private decor = new Decor();
  private arrow = new Arrow();
  private furnished = -1;
  private words = h('span');
  private bubble = h('div', { class: 'bubble' }, this.words);
  private bubbleUntil = 0;
  private heat = 0;
  private heatShown = 0;

  constructor() {
    this.play = h('div', { class: 'play' },
      this.decor.back, this.arrow.el, this.signs, ...this.hero.els, this.decor.front, this.podium, this.stand, this.boom,
      h('div', { class: 'dark' }), this.candle, h('div', { class: 'aura' }),
      this.gauge.el, this.banner, this.bubble, this.hint, this.side);
    this.el = h('section', { class: 'stage' }, this.bg, h('div', { class: 'stage__map' }, this.map.el), this.rays, this.play);
  }

  /** Рычаги и полоска событий: поверх героя. */
  add(...parts: HTMLElement[]): void { this.play.append(...parts); }

  /** Картонки стоят, пока действует закон. Поднимаются по одной. */
  protest(on: boolean): void { this.signs.hidden = !on; }

  dark(on: boolean): void { this.el.classList.toggle('is-dark', on); }

  /** Хвилина мовчання: карикатуры на сцене нет, только свеча. */
  silence(on: boolean): void {
    this.el.classList.toggle('is-silent', on);
    if (on) this.bubbleUntil = 0;
  }

  /** Клик приподнимает шлагбаум, крит подбрасывает. */
  raise(power: number): void { this.lift.push(150 * power); }

  /** «Шлагбаум навстіж»: стрела наверху, пока действует бонус. */
  open(on: boolean): void { this.wideOpen = on; }

  /** hero и look — кто у трибуны. У карты это не герой сцены, а гость. */
  setScene(index: number, hero: string, look: string): void {
    const scene = SCENES[index]!;
    document.documentElement.dataset.scene = scene.id;
    this.bg.src = art(scene.background);
    this.podium.src = art(scene.podium ?? 'podium');
    this.boom.hidden = !scene.podium;
    this.dress(hero, look);
    this.hero.enter();
    this.bubbleUntil = 0;
    for (const other of scene.looks ?? []) preload(scene.hero, other);
    const next = SCENES[index + 1];
    if (next) preload(next.hero);
    void shown.then(() => {
      preloadDecor(artsOf(index));
      // Фон следующей сцены нужен сразу, как откроется завеса.
      if (next) preloadDecor([next.background, next.podium ?? 'podium', ...artsOf(index + 1, 0)]);
    });
  }

  /** Вещи вокруг героя и износ прибора — по покупкам. Возвращает то, что появилось только что. */
  furnish(state: GameState): HTMLElement[] {
    const { view } = state;
    const moved = view !== this.furnished;
    this.furnished = view;
    this.arrow.set(arrowOf(state, view), moved);
    this.gauge.wear(sceneAt(state, view).shifts);
    return this.decor.update(view, decorOf(state, view));
  }

  /** Возвращает true, если герой переоделся. Двоим нужно больше места, это решают стили по data-look. */
  dress(hero: string, look: string): boolean {
    this.play.dataset.look = look;
    return this.hero.dress(hero, look);
  }

  say(text: string, seconds = 2.6): void {
    this.words.replaceChildren(...unbroken(text));
    // Длинная реплика мельче, иначе облачко на телефоне дорастает до таймера.
    this.bubble.classList.toggle('is-long', text.length > LONG);
    this.bubbleUntil = performance.now() + seconds * 1000;
    this.bubble.dataset.who = this.hero.turn();
    this.bubble.classList.add('is-on');
    replay(this.bubble, 'is-pop');
  }

  /** Слова не гаснут, пока герой их договаривает. */
  holdWords(): void {
    if (this.bubbleUntil) this.bubbleUntil = Math.max(this.bubbleUntil, performance.now() + 500);
  }

  /** Надпись самого прибора: наклейка поперёк циферблата. */
  announce(text: string): void {
    this.banner.replaceChildren(...text.split('. ').map((line) => h('span', {}, line)));
    replay(this.banner, 'is-on');
  }

  /** Крит: лучи за героем и толчок всей сцены. */
  blast(): void {
    replay(this.rays, 'is-on');
    if (calm.matches) return;
    this.play.animate([
      { transform: 'translate(0,0)' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(6px,-4px)' },
      { transform: 'translate(-3px,2px)' }, { transform: 'translate(0,0)' },
    ], { duration: 240 });
  }

  /** Быстрые клики разогревают сцену: прибор светится, фон чуть наезжает. */
  warm(): void {
    this.heat = Math.min(1, this.heat + 0.09);
  }

  frame(dt: number, time: number): void {
    this.hero.frame(dt, time);
    this.arrow.frame(dt);
    if (!this.boom.hidden && !calm.matches) {
      const angle = this.lift.step(dt, this.wideOpen ? 52 : 0);
      this.boom.style.transform = `rotate(${Math.max(-1.5, Math.min(64, angle)).toFixed(2)}deg)`;
    }
    if (performance.now() > this.bubbleUntil) this.bubble.classList.remove('is-on');
    this.heat = Math.max(0, this.heat - dt * 0.42);
    if (Math.abs(this.heat - this.heatShown) > 0.015) {
      this.heatShown = this.heat;
      this.el.style.setProperty('--heat', this.heat.toFixed(3));
    }
  }
}
