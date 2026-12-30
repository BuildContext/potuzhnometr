// Центр экрана: фон, вещи вокруг героя, сам герой за трибуной, облачко с фразой и прибор.
import { arrowOf, artsOf, decorOf } from '../data/decor.ts';
import { PODIUM_LORE, type LoreId } from '../data/lore.ts';
import { safeOf } from '../data/safe.ts';
import { SCENES } from '../data/scenes.ts';
import { CARDBOARD } from '../data/texts.ts';
import { CAT_FROM } from '../game/actions.ts';
import { isMap, wearStage } from '../game/economy.ts';
import { sceneAt, type GameState } from '../game/state.ts';
import { Arrow } from './arrow.ts';
import { art, heroOf, lookOf } from './art.ts';
import { CAT_ARTS } from './bonus.ts';
import { Decor, type Shown } from './decor.ts';
import { calm, h, replay, unbroken } from './dom.ts';
import { Gauge } from './gauge.ts';
import { painted, type Layer } from './hit.ts';
import { MAP_ARTS, MapView } from './map.ts';
import { Podium } from './podium.ts';
import { Crew, isPair, partsOf } from './puppet.ts';
import { isHere, later, ready, saving } from './ready.ts';
import { Safe, SAFE_ARTS } from './safe.ts';
import { Spring } from './spring.ts';

/** Где за спиной героя стоят картонки: % ширины слева, % высоты снизу, наклон. По очереди с двух сторон. */
const SIGNS: [left: number, up: number, tilt: number][] = [
  [24, 60, -7], [77, 56, 6], [17, 38, 5], [90, 76, -6], [33, 80, 4], [70, 34, -5], [15, 82, -4], [91, 40, 7], [66, 86, -3],
];

/** С какой длины слова в облачке мельче, знаков. */
const LONG = 58;

/** Дольше этого новую сцену не ждём, мс: лучше выйти без героя, чем не выйти. */
const SCENE_MS = 4000;
/** Без вещей вокруг войти можно: столько ждём и их, мс. */
const PROPS_MS = 1200;
/** Герой вышел позже, чем начал говорить: слова после этого ещё висят, мс. */
const WORDS_MS = 2600;
/** Картинка не скачалась: когда пробовать снова, мс. */
const RETRY_MS = 3000;

/** Толчок на крите: куда сдвигается трибуна, точек. */
const JOLT = [[0, 0], [-7, 4], [6, -4], [-3, 2], [0, 0]] as const;

const wait = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); });
/** Трибуна сцены: у Міндіча это сейф из нескольких картинок, у ТЦК её нет. */
const podiumArts = (index: number): string[] => { const { podium } = SCENES[index]!; return podium === 'safe' ? SAFE_ARTS : podium ? [podium] : []; };
/** Фон и трибуна сцены. */
const backdrop = (index: number) => [SCENES[index]!.background, ...podiumArts(index)];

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
  /** Всё, что стоит на сцене. */
  readonly play: HTMLElement;
  private banner = h('div', { class: 'banner', 'aria-hidden': 'true' });
  private bg = h('img', { class: 'stage__bg', alt: '', draggable: 'false', decoding: 'sync' });
  private rays = h('div', { class: 'stage__rays' });
  private podium = new Podium();
  /** Вместо трибуны у Міндіча. */
  readonly safe = new Safe();
  /** Картинки нынешней трибуны. */
  private stands: string[] = [];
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
  private arrow = new Arrow(this.podium.el);
  private furnished = -1;
  /** В каком образе герой должен стоять. Пока его картинки едут, стоит в прежнем. */
  private wearing = '';
  /** Героя на сцене ещё нет: картинки едут. */
  private away = false;
  private words = h('span');
  /** Чьи слова в облачке, если говорит не герой: у карты это навигатор. */
  private by = h('img', { class: 'bubble__by', alt: '', draggable: 'false', hidden: true });
  private bubble = h('div', { class: 'bubble' }, this.by, this.words);
  private bubbleUntil = 0;
  private heat = 0;
  private heatShown = 0;

  constructor() {
    this.play = h('div', { class: 'play' },
      this.decor.planes.back, this.arrow.el, this.signs, ...this.hero.els, this.decor.planes.front, this.podium.el, this.arrow.front, this.safe.el, this.stand, this.boom, this.decor.planes.near,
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

  /** Везёт на сцену всё, что на ней видно сразу. До этого экран не меняется: прежняя сцена стоит как стояла. */
  async fetch(state: GameState, index: number, hero: string, look: string): Promise<void> {
    const must = ready([...partsOf(hero, look), ...backdrop(index)]);
    const props = ready([...decorOf(state, index).map((prop) => prop.art), `${hero}_idle`, SCENES[index]!.flies, ...(isMap(index) ? MAP_ARTS : [])]);
    await Promise.race([Promise.all([must, Promise.race([props, wait(PROPS_MS)])]), wait(SCENE_MS)]);
  }

  /** hero и look — кто у трибуны. У карты это не герой сцены, а гость. */
  setScene(index: number, hero: string, look: string): void {
    const scene = SCENES[index]!;
    document.documentElement.dataset.scene = scene.id;
    const { podium } = scene;
    const safe = podium === 'safe';
    this.stands = podiumArts(index);
    this.place(this.bg, [scene.background], () => { this.bg.src = art(scene.background); });
    this.podium.el.hidden = safe || !podium;
    this.safe.el.hidden = !safe;
    this.boom.hidden = !safe;
    if (podium === 'safe') this.place(this.safe.el, this.stands, () => this.safe.dress());
    else if (podium) this.place(this.podium.el, this.stands, () => this.podium.put(podium));
    this.gauge.dress(scene.id);
    this.play.dataset.look = look;
    const here = isHere(this.cast(hero, look));
    this.show(here);
    // Герой тот же, а новая трибуна ещё едет: он уходит и выйдет вместе с ней. То же, если одеться он ещё не успел.
    if (!here || this.hero.look !== look) this.wearing = '';
    this.dress(hero, look);
    this.hero.enter();
    this.bubbleUntil = 0;
  }

  /** Без чего герой не выходит. Трибуна тоже: без неё он висит в воздухе. */
  private cast(hero: string, look: string): string[] { return [...partsOf(hero, look), ...this.stands]; }

  private show(on: boolean): void {
    if (on && this.away && this.bubbleUntil) replay(this.bubble, 'is-pop');
    this.away = !on;
    this.hero.show(on);
  }

  /** Чужая картинка на новой сцене не задерживается: своя ещё едет — место пустое. */
  private place(el: HTMLElement, names: string[], put: () => void): void {
    const key = names.join();
    el.dataset.art = key;
    const here = isHere(names);
    el.classList.toggle('is-away', !here);
    if (here) put();
    else void this.bring(names, () => el.dataset.art === key, () => { put(); el.classList.remove('is-away'); });
  }

  /** Ждёт картинки, сколько понадобится, и ставит их, если они ещё нужны. Пропала сеть — пробует снова. */
  private async bring(names: string[], needed: () => boolean, put: () => void): Promise<void> {
    while (!(await ready(names))) {
      if (!needed()) return;
      await wait(RETRY_MS);
    }
    if (needed()) put();
  }

  /** Что понадобится дальше, качается в фоне: сначала для этой сцены, потом следующая, потом все, к кому можно вернуться. */
  stock(state: GameState): void {
    const { view } = state;
    const { hero, looks = [], cast = [] } = SCENES[view]!;
    const next = SCENES[view + 1];
    const names = [...artsOf(view), ...looks.flatMap((look) => partsOf(hero, look)), ...cast.flatMap((one) => partsOf(one.hero))];
    if (next) names.push(...partsOf(next.hero), ...backdrop(view + 1), ...artsOf(view + 1, 0), next.flies, ...(isMap(view + 1) ? MAP_ARTS : []));
    // Картонка на приборе и значок «піймав» пригодятся у любого героя.
    names.push('cardboard', 'fly_jar');
    if (view + 1 >= CAT_FROM) names.push(...Object.values(CAT_ARTS));
    if (!saving()) {
      const others = state.scenes.map((_, i) => i).filter((i) => i !== view).reverse();
      // К карте выходят все по очереди, и двое тоже: там за двоих говорит первый.
      names.push(...others.flatMap((i) => [lookOf(state, i), ...(isPair(lookOf(state, i)) ? [heroOf(state, i)] : [])].flatMap((look) => partsOf(heroOf(state, i), look))));
      names.push(...others.flatMap(backdrop), ...others.flatMap((i) => decorOf(state, i).map((prop) => prop.art)));
    }
    later(names);
  }

  /** Вещи вокруг героя и износ прибора — по покупкам. Возвращает то, что появилось только что. */
  furnish(state: GameState): HTMLElement[] {
    const { view } = state;
    const moved = view !== this.furnished;
    this.furnished = view;
    this.arrow.set(arrowOf(state, view), moved);
    const scene = sceneAt(state, view);
    this.gauge.wear(wearStage(scene), scene.repairs, !moved);
    const safe = safeOf(state, view);
    return [...(safe ? this.safe.set(safe, moved) : []), ...this.decor.update(view, decorOf(state, view))];
  }

  /** Меняется, когда на сцене встало что-то новое или вышел другой герой. */
  get scenery(): string { return `${this.furnished}${this.wearing}${this.away}${this.decor.key}`; }

  /** Для расстановки в ?dev. */
  get things(): Shown[] { return this.decor.things; }

  /** Что нарисовано на сцене, сверху вниз: по этому списку ищут, на что нажали. Герой молчит, но то, что за ним, закрывает. */
  layers(): Layer[] {
    const picture = (el: HTMLElement, lore?: LoreId): Layer => {
      const imgs = el.classList.contains('is-away') ? [] : [...el.querySelectorAll('img')];
      return { el, lore, hit: (x, y) => imgs.some((img) => painted(img, x, y)) };
    };
    const podium = SCENES[this.furnished]?.podium;
    return [
      ...this.decor.layers('near'),
      ...(podium ? [picture(podium === 'safe' ? this.safe.el : this.podium.el, PODIUM_LORE[podium])] : []),
      ...this.decor.layers('front'),
      ...this.hero.els.map((el) => picture(el)),
      ...(this.arrow.on ? [{ el: this.arrow.el, lore: 'weeks' as const, hit: (x: number, y: number) => this.arrow.hit(x, y) }] : []),
      ...this.decor.layers('back'),
    ];
  }

  /** Герой переодевается, когда все картинки нового образа на месте, а до этого стоит как стоял.
   *  true — уже переоделся. Двоим нужно больше места, это решают стили по data-look. */
  dress(hero: string, look: string): boolean {
    if (look === this.wearing) return false;
    this.wearing = look;
    const wear = () => {
      this.play.dataset.look = look;
      this.hero.dress(hero, look);
      this.show(true);
    };
    const parts = this.cast(hero, look);
    if (isHere(parts)) { wear(); return true; }
    const { stands } = this;
    void this.bring(parts, () => look === this.wearing && stands === this.stands, () => { wear(); this.hero.enter(); });
    return false;
  }

  /** by — кто говорит, если не герой: его картинка встаёт в облачко, а хвостик пропадает. */
  say(text: string, seconds = 2.6, by = ''): void {
    this.words.replaceChildren(...unbroken(text));
    this.by.hidden = !by;
    if (by) this.by.src = art(by);
    this.bubble.classList.toggle('is-radio', !!by);
    // Длинная реплика мельче, иначе облачко на телефоне дорастает до таймера.
    this.bubble.classList.toggle('is-long', text.length > LONG);
    this.bubbleUntil = performance.now() + seconds * 1000;
    if (!by) this.bubble.dataset.who = this.hero.turn();
    this.bubble.classList.add('is-on');
    replay(this.bubble, 'is-pop');
  }

  /** Слова не гаснут, пока герой их договаривает. */
  holdWords(ms = 500): void {
    if (this.bubbleUntil) this.bubbleUntil = Math.max(this.bubbleUntil, performance.now() + ms);
  }

  /** Надпись самого прибора: наклейка поперёк циферблата. */
  announce(text: string): void {
    this.banner.replaceChildren(...text.split('. ').map((line) => h('span', {}, line)));
    replay(this.banner, 'is-on');
  }

  /** Крит: лучи за героем и толчок. Трясутся трибуна, прибор и герой, а вещи вокруг, облачко и кнопки стоят. */
  blast(): void {
    replay(this.rays, 'is-on');
    if (calm.matches) return;
    const push = (el: Element, from = '0px') => el.animate(
      JOLT.map(([x, y]) => ({ translate: `calc(${from} + ${x}px) ${y}px` })), { duration: 240 });
    for (const el of [this.podium.el, this.arrow.front, this.safe.el, this.stand, this.boom, this.gauge.el, ...this.hero.els]) push(el);
    this.safe.shudder();
    // Что стоит на трибуне, едет вместе с ней. Эти вещи и так сдвинуты на полширины влево.
    const { front, near } = this.decor.planes;
    for (const el of [...front.children, ...(this.podium.el.hidden ? [] : near.children)]) push(el, '-50%');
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
    if (this.away) this.holdWords(WORDS_MS);
    if (performance.now() > this.bubbleUntil) this.bubble.classList.remove('is-on');
    this.heat = Math.max(0, this.heat - dt * 0.42);
    if (Math.abs(this.heat - this.heatShown) > 0.015) {
      this.heatShown = this.heat;
      this.el.style.setProperty('--heat', this.heat.toFixed(3));
    }
  }
}
