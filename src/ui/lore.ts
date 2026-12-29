// «Звідки це?»: нажал на вещь или трибуну — рядом встаёт листок с настоящей историей и ссылкой. Игра не останавливается.
// Тексты в data/lore.ts, какая вещь что рассказывает — в data/decor.ts. О том, что вещи нажимаются, говорит значок «?»:
// он стоит на одной вещи, о которой игрок ещё не читал. Слова рядом с ним видно один раз за игру.
import { LORE, type LoreId } from '../data/lore.ts';
import { T } from '../data/texts.ts';
import type { GameState } from '../game/state.ts';
import { h, replay } from './dom.ts';
import type { Layer } from './hit.ts';
import { sourceLink } from './paper.ts';
import { play } from './sound.ts';
import type { Stage } from './stage.ts';

/** Сколько висит листок, мс: на открытие и на каждый знак. */
const READ_MS = [4500, 60] as const;
/** Нажали мимо прибора сразу после удара по нему — это промах, а не вопрос, мс. */
const MISS_MS = 700;
/** Во столько раз круг, где листок не открыть, больше прибора. */
const MISS_ZONE = 1.12;
/** Вещи только что встали или подпрыгнули: значок ждёт, пока улягутся, мс. */
const SETTLE_MS = 900;
/** Картинки могли ещё ехать: столько раз значок ищет себе место. */
const TRIES = 4;
/** Слова у значка стоят столько мс и уезжают в кружок. Пропали раньше, чем за seen, — прочитать их не успели, и они выйдут ещё раз. */
const WORDS = { stay: 6000, seen: 1200 };
/** Промах пальцем и мышью, точек экрана. */
const SLACK = { finger: 13, mouse: 5 };
const EDGE = 8;
const STEP = 10;
/** Листок стоит чуть в стороне от места нажатия, туда тянется хвостик. */
const ASIDE = 20;
/** Чего листок по возможности не закрывает, насколько это важно и сколько места вокруг, в долях размера. */
const KEEP: readonly [selector: string, weight: number, around?: number][] = [
  ['.gauge', 25, 0.05], ['.hud > *', 40], ['.menu', 40], ['.toast', 40], ['.play button:not(.gauge, .ask)', 8, 0.08], ['.buff', 5], ['.bubble', 5], ['.hero', 2.5],
];
/** Поверх этого значок не встаёт. */
const BUSY = '.play button:not(.gauge, .ask), .hud > *, .menu, .toast';
/** Лицо героя на его картинке: ширина и высота в долях роста. По бокам и ниже закрывать можно. */
const FACE = [0.4, 0.56] as const;
/** Уже этого сцена узкая: облачко и листок на ней вместе не помещаются. */
const NARROW = 760;
/** Ближе этого к облачку — листок его задевает, и на это время оно уходит. */
const TALK = 36;

const coarse = matchMedia('(pointer: coarse)');
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Точки вещи, где может встать значок: сначала те, что ближе к правому верхнему углу. */
const SPOTS = Array.from({ length: 121 }, (_, i): [x: number, y: number] => [((i % 11) + 0.5) / 11, (Math.floor(i / 11) + 0.5) / 11])
  .sort(([ax, ay], [bx, by]) => Math.hypot(1 - ax, ay) - Math.hypot(1 - bx, by));

export class LoreNote {
  readonly el = h('div', { class: 'lore', role: 'status', hidden: true });
  readonly ask = h('button', { class: 'ask', type: 'button', 'aria-label': `${T.loreAsk}?`, hidden: true, onclick: (e: MouseEvent) => this.answer(e) }, h('span', {}, T.loreAsk), h('b', {}, '?'));
  private stage: Stage;
  private onRead: (id: LoreId) => void;
  private id: LoreId | null = null;
  private thing: Element | null = null;
  /** На чём стоит значок. */
  private asked: Layer | null = null;
  /** С какого времени рядом с ним слова. */
  private wordsAt = Infinity;
  /** Листок, который закрыло это же нажатие: снова он не откроется. */
  private closed: LoreId | null = null;
  private until = 0;
  private hitAt = -Infinity;
  private movedAt = 0;
  /** На что значок уже смотрел. Поменялась сцена, вещи или экран — ищет место заново. */
  private key = '';
  private askAt = Infinity;
  private tries = 0;

  constructor(stage: Stage, onRead: (id: LoreId) => void) {
    this.stage = stage;
    this.onRead = onRead;
    const { play: scene, gauge } = stage;
    addEventListener('pointerdown', (e) => {
      const on = e.target as Node;
      // Удары по прибору листок не закрывают: читать можно и не останавливаясь.
      if (gauge.el.contains(on)) { this.hitAt = performance.now(); return; }
      this.closed = this.id;
      if (!this.el.contains(on)) this.hide();
    }, { capture: true, passive: true });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.hide(); });
    scene.addEventListener('click', (e) => { if (e.target === scene) this.tap(e.clientX, e.clientY); });
    scene.addEventListener('pointermove', (e) => {
      const now = performance.now();
      if (e.pointerType !== 'mouse' || e.target !== scene || now - this.movedAt < 60) return;
      this.movedAt = now;
      scene.style.cursor = !this.hushed && this.at(e.clientX, e.clientY)?.lore ? 'pointer' : '';
    });
    // Прочитал и нажал на сам листок — закрылся. Ссылка открывает источник и листок не трогает.
    this.el.addEventListener('click', (e) => { if (!(e.target as Element).closest('a')) this.hide(); });
    this.el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.until = Infinity; });
    this.el.addEventListener('pointerleave', () => { if (this.open) this.until = performance.now() + READ_MS[0] / 2; });
    addEventListener('resize', () => this.hide());
  }

  get open(): boolean { return !this.el.hidden; }

  /** На что нажали. Чуть мимо маленькой вещи — тоже на неё. У самого прибора — ни на что. */
  private at(x: number, y: number): Layer | undefined {
    const box = this.stage.gauge.el.getBoundingClientRect();
    if (Math.hypot(x - box.left - box.width / 2, y - box.top - box.height / 2) < (box.width / 2) * MISS_ZONE) return undefined;
    const layers = this.stage.layers();
    const top = (px: number, py: number) => layers.find((layer) => layer.hit(px, py));
    const first = top(x, y);
    if (first?.lore) return first;
    const slack = coarse.matches ? SLACK.finger : SLACK.mouse;
    for (let i = 0; i < 8; i++) {
      const near = top(x + Math.cos((i * Math.PI) / 4) * slack, y + Math.sin((i * Math.PI) / 4) * slack);
      if (near?.lore) return near;
    }
    return first;
  }

  /** Хвилина мовчання: вещей на сцене не видно, и рассказывать они ничего не должны. */
  private get hushed(): boolean { return this.stage.el.classList.contains('is-silent'); }

  private tap(x: number, y: number): void {
    if (this.hushed || performance.now() - this.hitAt < MISS_MS) return;
    // На узкой сцене полоска события стоит там же, где встал бы листок.
    if (this.narrow && this.stage.play.querySelector('.toast:not([hidden])')) return;
    const thing = this.at(x, y);
    if (thing?.lore && thing.lore !== this.closed) this.show(thing.lore, thing.el, x, y);
  }

  /** Нажали на сам значок: он может свисать с вещи. */
  private answer(e: MouseEvent): void {
    const box = this.ask.getBoundingClientRect();
    const { asked } = this;
    if (asked?.lore) this.show(asked.lore, asked.el, e.clientX || box.left + box.width / 2, e.clientY || box.top + box.height / 2);
  }

  private get narrow(): boolean { return this.stage.play.clientWidth <= NARROW; }

  private show(id: LoreId, thing: Element, x: number, y: number): void {
    const { title, text, source } = LORE[id];
    this.hide();
    this.id = id;
    this.thing = thing;
    this.el.replaceChildren(h('b', {}, title), h('p', {}, text), h('small', {}, `${T.source}: `, sourceLink(source)));
    this.el.hidden = false;
    this.ask.hidden = true;
    this.settle(x, y);
    replay(this.el, 'is-in');
    // Свежекупленная вещь ещё носит is-new: без неё, когда листок закроется, она не выпрыгнет второй раз.
    thing.classList.remove('is-new');
    replay(thing, 'is-poked');
    thing.classList.add('is-told');
    this.until = performance.now() + READ_MS[0] + READ_MS[1] * text.length;
    play('reveal');
    this.onRead(id);
  }

  hide(): void {
    if (!this.open) return;
    this.el.hidden = true;
    this.thing?.classList.remove('is-told', 'is-poked');
    this.stage.play.classList.remove('is-quiet');
    this.thing = this.id = null;
    // Следующий значок появляется не сразу.
    this.key = '';
  }

  /** Место рядом с нажатием, где листок меньше всего закрывает. */
  private settle(x: number, y: number): void {
    const { play: scene } = this.stage;
    const room = scene.getBoundingClientRect();
    const [w, height, px, py] = [this.el.offsetWidth, this.el.offsetHeight, x - room.left, y - room.top];
    const keep = KEEP.flatMap(([selector, weight, around = 0]) => (selector === '.bubble' && this.narrow ? [] : [...document.querySelectorAll(selector)].flatMap((el) => {
      const box = el.getBoundingClientRect();
      if (!box.width) return [];
      const face = selector === '.hero';
      const [wide, tall] = [(face ? Math.min(box.width, box.height * FACE[0]) : box.width) * (1 + 2 * around), box.height * (face ? FACE[1] : 1 + 2 * around)];
      const [cx, y0] = [box.left - room.left + box.width / 2, box.top - room.top - (face ? 0 : box.height * around)];
      return [{ left: cx - wide / 2, right: cx + wide / 2, top: y0, bottom: y0 + tall, cost: weight / Math.min(w * height, wide * tall) }];
    })));
    let best = [EDGE, EDGE, Infinity] as [left: number, top: number, cost: number];
    for (let left = EDGE; left <= Math.max(EDGE, room.width - w - EDGE); left += STEP) {
      for (let top = EDGE; top <= Math.max(EDGE, room.height - height - EDGE); top += STEP) {
        const far = Math.hypot(Math.max(left - px, 0, px - left - w), Math.max(top - py, 0, py - top - height));
        // Само место нажатия закрывать нельзя, дальше — чем ближе, тем лучше.
        let cost = (far ? 0 : 1.5) + Math.abs(far - ASIDE) / 150;
        for (const box of keep) {
          const [across, down] = [Math.min(left + w, box.right) - Math.max(left, box.left), Math.min(top + height, box.bottom) - Math.max(top, box.top)];
          if (across > 0 && down > 0) cost += box.cost * across * down;
        }
        if (cost < best[2]) best = [left, top, cost];
      }
    }
    const [left, top] = best;
    const sides = { down: py - top - height, up: top - py, right: px - left - w, left: left - px };
    const [side, gap] = (Object.entries(sides) as [keyof typeof sides, number][]).reduce((a, b) => (b[1] > a[1] ? b : a));
    this.el.dataset.tail = gap > 0 ? side : '';
    const tail = side === 'down' || side === 'up' ? clamp(px - left, 20, w - 20) : clamp(py - top, 18, height - 18);
    this.el.style.cssText = `left:${left}px;top:${top}px;--tail:${tail.toFixed(1)}px`;
    const talk = scene.querySelector('.bubble')!.getBoundingClientRect();
    const [x0, y0] = [room.left + left, room.top + top];
    scene.classList.toggle('is-quiet', this.narrow || (x0 < talk.right + TALK && x0 + w > talk.left - TALK && y0 < talk.bottom + TALK && y0 + height > talk.top - TALK));
  }

  /** Раз в несколько кадров. on — сейчас ли до вещей. */
  update(state: GameState, on: boolean): void {
    const now = performance.now();
    if (!this.ask.hidden && now - this.wordsAt > WORDS.seen) state.loreHinted = true;
    if (now - this.wordsAt > WORDS.stay) this.ask.classList.remove('is-first');
    if (this.open && (now > this.until || (this.narrow && this.stage.play.querySelector('.toast:not([hidden])')))) this.hide();
    const { play: scene, scenery } = this.stage;
    const key = [on && !this.open, state.lore.length, scene.clientWidth, scene.clientHeight, scenery].join();
    if (key !== this.key) {
      this.key = key;
      this.ask.hidden = true;
      this.askAt = on && !this.open ? now + SETTLE_MS : Infinity;
      this.tries = TRIES;
    }
    if (now < this.askAt) return;
    this.tries--;
    this.askAt = this.point(state) || !this.tries ? Infinity : now + SETTLE_MS * 2;
  }

  /** Значок встаёт на верхнюю непрочитанную вещь, туда, где её видно, и ничего нужного не закрывает. false — такой нет. */
  private point({ lore: read, loreHinted }: GameState): boolean {
    const { play: scene, gauge } = this.stage;
    const room = scene.getBoundingClientRect();
    const layers = this.stage.layers();
    // Слова видит только тот, кто их ещё не видел и сам ни на что не нажимал.
    const words = !loreHinted && !read.length;
    this.ask.classList.toggle('is-first', words);
    this.ask.hidden = false;
    // На вещи стоит кружок, слова — слева от него: они уедут, а он останется на месте.
    const r = this.ask.offsetHeight / 2;
    const [before, after] = [this.ask.offsetWidth - r + 4, r + 4];
    this.ask.hidden = true;
    const busy = [...document.querySelectorAll(BUSY)].map((el) => el.getBoundingClientRect()).filter(({ width }) => width);
    const dial = gauge.el.getBoundingClientRect();
    const [dx, dy] = [dial.left + dial.width / 2, dial.top + dial.height / 2];
    const inside = (x: number) => clamp(x, room.left + before, room.right - after);
    const free = (x: number, y: number, strict: boolean) => !busy.some((box) => x + after > box.left && x - before < box.right && y + after > box.top && y - after < box.bottom)
      && (!strict || Math.hypot(Math.max(0, x - before - dx, dx - x - after), Math.max(0, Math.abs(y - dy) - after)) > dial.width / 2);
    // Сначала там, где он и на прибор не заходит, и сдвигать его с вещи не надо. Не нашлось — лишь бы не на кнопку.
    for (const strict of [true, false]) for (const layer of layers) {
      if (!layer.lore || read.includes(layer.lore)) continue;
      const box = layer.el.getBoundingClientRect();
      const spot = SPOTS.map(([sx, sy]) => [box.left + box.width * sx, box.top + box.height * sy] as const).find(([x, y]) =>
        x > room.left + 16 && x < room.right - 16 && y > room.top + 16 && y < room.bottom - 16
        && (!strict || inside(x) === x) && free(inside(x), y, strict)
        && document.elementFromPoint(x, y) === scene && layers.find((one) => one.hit(x, y)) === layer);
      if (!spot) continue;
      this.asked = layer;
      this.ask.hidden = false;
      this.ask.style.cssText = `right:${(room.right - inside(spot[0]) - r).toFixed(1)}px;top:${(spot[1] - room.top).toFixed(1)}px`;
      this.wordsAt = words ? performance.now() : Infinity;
      return true;
    }
    return false;
  }
}
