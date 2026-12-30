// Миниигра во весь экран: карточка с правилами, три попытки, промахи, «Склали!» и «Згоріло».
// Сами игры — в minis/, по одной в файле, их правила — в game/minis. Здесь то, что у всех общее.
import { MINI as RULES, type MiniId } from '../data/balance.ts';
import { MINI as T, MINI_TEXTS } from '../data/minis.ts';
import { art } from './art.ts';
import { h, replay, setText } from './dom.ts';
import { GAMES } from './minis/index.ts';
import { later, ready } from './ready.ts';
import { play } from './sound.ts';

/** Мир игры в своих точках: лёжа он ростом 720, стоя шириной 640. Второй размер — какой у экрана. */
const HIGH = 720;
const WIDE = 640;
/** Стоя — с такого соотношения сторон, как и вся игра. */
const TALL = 0.9;
/** Кнопка на карточке оживает не сразу: азартный клик её не проскочит. */
const LOCK_MS = 550;
/** Промах сначала видно, потом встаёт карточка. */
const SEE_MS = 700;
/** Без картинок не начинаем, но и ждём их не вечно. */
const ARTS_MS = 6000;

/** Что игра знает об экране и чем отвечает. */
export interface Play {
  readonly world: HTMLElement;
  readonly w: number;
  readonly h: number;
  readonly tall: boolean;
  /** Сверху имя игры, снизу подсказка: ближе этих точек к краям важного не ставить. */
  readonly top: number;
  readonly low: number;
  /** Насколько легче обычного: по ступени за каждый пожар. */
  readonly ease: number;
  score(text: string): void;
  /** Подсказка внизу, если она меняется по ходу игры. */
  hint(text: string): void;
  /** Крупное слово там, где это случилось. */
  shout(text: string, x: number, y: number, bad?: boolean): void;
  /** Промах: игра замирает, kind — какой, из MINI_TEXTS. */
  miss(kind: string, after?: number): void;
  won(after?: number): void;
}

export interface Game {
  /** Начать попытку: первую или следующую. */
  begin(): void;
  /** on — игра идёт. На карточках время стоит, но герой дышит. */
  frame(dt: number, time: number, on: boolean): void;
  /** Расставить всё по местам: в начале и когда экран повернули. */
  layout(): void;
  /** Палец или пробел: нажали и отпустили. x и y — в точках мира, у пробела их нет. */
  press?(x?: number, y?: number): void;
  /** Палец едет по экрану, не отрываясь. */
  move?(x: number, y: number): void;
  /** Где курсор мыши или тачпада, в точках мира. null — целятся пальцем. */
  hover?(at: { x: number; y: number } | null): void;
  release?(): void;
  /** Другая клавиша. true — она наша. */
  key?(code: string): boolean;
}

export interface GameKind {
  make(play: Play): Game;
  /** Картинки, без которых не начинаем. */
  arts: string[];
  /** Картинка на карточке. */
  icon: string;
  /** Фон на весь экран. */
  bg?: string;
}

interface Run {
  tries: number;
  ease: number;
  /** В новом круге её уже сдавали. */
  skip: boolean;
  /** Промах. Возвращает, сколько попыток осталось, а если ни одной — что сгорело. */
  missed(): { left: number; burnt: string };
  /** Пройдена или пропущена. */
  passed(skipped: boolean): void;
  /** Закрыли, не начав, или всё сгорело. */
  closed(burnt: boolean): void;
}

type Stage = 'intro' | 'play' | 'stop' | 'miss' | 'won' | 'burnt';

export class Mini {
  private bg = h('img', { class: 'mini__bg', alt: '', draggable: 'false', decoding: 'sync' });
  private world = h('div', { class: 'mini__world' });
  private name = h('b', { class: 'mini__name' });
  private points = h('b', { class: 'mini__score' });
  private pips = Array.from({ length: RULES.tries }, () => h('i'));
  private tries = h('span', { class: 'mini__tries', role: 'img' }, h('span', {}, T.tries), ...this.pips);
  private head = h('header', { class: 'mini__head' }, this.name, this.points, this.tries);
  private tip = h('p', { class: 'mini__hint' }, h('span', { class: 'no-keys' }), h('span', { class: 'keys' }));
  private card = h('div', { class: 'mini__card' });
  readonly el = h('div', { class: 'mini', hidden: true, role: 'dialog', 'aria-modal': 'true', tabindex: -1 },
    this.bg, this.world, this.head, this.tip, this.card);
  private game: Game | null = null;
  private run: Run | null = null;
  private id: MiniId = 'field';
  private stage: Stage = 'intro';
  private scale = 1;
  private size = { w: 0, h: 0, tall: false, top: 0, low: 0 };
  private button: HTMLButtonElement | null = null;
  private readyAt = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  /** Чей палец держит экран. −1 — ничей, −2 — пробел. */
  private finger = -1;
  /** Где курсор, в точках экрана. */
  private mouse: { x: number; y: number } | null = null;

  constructor() {
    this.el.addEventListener('pointerdown', (e) => {
      if (this.stage !== 'play' || e.button !== 0 || this.finger !== -1 || (e.target as Element).closest('button')) return;
      e.preventDefault();
      this.finger = e.pointerId;
      this.point(e);
      this.game?.press?.(e.clientX / this.scale, e.clientY / this.scale);
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId === this.finger && this.stage === 'play') this.game?.move?.(e.clientX / this.scale, e.clientY / this.scale);
      this.point(e);
    });
    for (const name of ['pointerup', 'pointercancel'] as const) addEventListener(name, (e) => { if (e.pointerId === this.finger) this.lift(); });
    // Окно потеряло фокус: отпускания пробела уже не услышим.
    addEventListener('blur', () => this.lift());
    addEventListener('resize', () => { if (this.open) { this.measure(); this.game?.layout(); } });
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  get open(): boolean { return !this.el.hidden; }

  /** Какая игра на экране. */
  get playing(): MiniId | null { return this.open ? this.id : null; }

  /** Картинки ближайшей игры едут в фоне. */
  prepare(id: MiniId | null): void {
    if (id) later([...GAMES[id].arts, ...(GAMES[id].bg ? [GAMES[id].bg] : [])]);
  }

  start(id: MiniId, run: Run): void {
    const kind = GAMES[id];
    const { title, how, hint, key } = MINI_TEXTS[id];
    this.id = id;
    this.run = run;
    this.el.dataset.mini = id;
    this.el.setAttribute('aria-label', title);
    this.bg.hidden = !kind.bg;
    if (kind.bg) this.bg.src = art(kind.bg);
    setText(this.name, title);
    this.head.classList.toggle('is-long', title.length > 18);
    setText(this.points, '');
    this.tip.firstElementChild!.textContent = hint;
    this.tip.lastElementChild!.textContent = key ?? hint;
    this.lives(run.tries);
    this.world.replaceChildren();
    this.el.hidden = false;
    this.measure();
    this.game = kind.make(this.link());
    // Счёт встал в шапку: она могла стать выше.
    this.measure();
    this.game.layout();
    this.el.focus({ preventScroll: true });

    const go = this.show('intro', [
      h('img', { class: 'mini__icon', src: art(kind.icon), alt: '', draggable: 'false' }),
      h('h2', {}, title), h('p', { class: 'mini__how' }, how), h('p', { class: 'mini__rule' }, run.tries < RULES.tries ? T.left(run.tries) : T.rule),
    ], T.start, () => this.go(), [
      run.skip ? { text: T.skip, note: T.skipNote, run: () => { this.hide(); run.passed(true); } } : null,
      { text: T.later, run: () => { this.hide(); run.closed(false); } },
    ]);
    // Пока едут картинки, кнопка ждёт вместе с ними.
    go.disabled = true;
    const timer = setTimeout(() => { go.disabled = false; }, ARTS_MS);
    this.timers.push(timer);
    void ready([...kind.arts, ...(kind.bg ? [kind.bg] : [])]).then(() => { clearTimeout(timer); go.disabled = false; });
  }

  /** Запоминает, где курсор: игра могла начаться пробелом, а мышь уже стоит. */
  private point({ pointerType, clientX: x, clientY: y }: PointerEvent): void {
    this.mouse = pointerType === 'mouse' ? { x, y } : null;
    if (this.stage === 'play') this.hover();
  }

  private hover(): void { this.game?.hover?.(this.mouse && { x: this.mouse.x / this.scale, y: this.mouse.y / this.scale }); }

  private go(): void {
    this.card.hidden = true;
    this.stage = this.el.dataset.stage = 'play';
    this.button = null;
    this.el.focus({ preventScroll: true });
    this.hover();
    this.game!.begin();
  }

  /** Чем игра пользуется. Размеры меняются вместе с экраном, поэтому читаются каждый раз. */
  private link(): Play {
    const { size, run } = this;
    return {
      world: this.world,
      get w() { return size.w; }, get h() { return size.h; }, get tall() { return size.tall; }, get top() { return size.top; }, get low() { return size.low; },
      ease: run!.ease,
      score: (text) => setText(this.points, text),
      hint: (text) => { for (const el of this.tip.children) setText(el, text); },
      shout: (text, x, y, bad) => {
        const el = h('b', { class: `mini__shout${bad ? ' is-bad' : ''}`, style: `left: ${x}px; top: ${y}px` }, text);
        el.addEventListener('animationend', () => el.remove());
        this.world.append(el);
        // У края экрана слово отступает, чтобы поместиться целиком, а длинное становится мельче.
        const wide = el.offsetWidth + 28;
        if (wide > size.w) el.style.fontSize = `${(58 * size.w) / wide}px`;
        const half = Math.min(wide, size.w) / 2;
        el.style.left = `${Math.max(half, Math.min(size.w - half, x))}px`;
      },
      miss: (kind, after = SEE_MS) => { if (this.stop()) this.later(after, () => this.missed(kind)); },
      won: (after = SEE_MS) => { if (this.stop()) { play('full'); this.later(after, () => this.passed()); } },
    };
  }

  private later(ms: number, act: () => void): void { this.timers.push(setTimeout(act, ms)); }

  /** Попытка кончилась. false — она уже кончилась раньше: второй промах за тот же миг не считается. */
  private stop(): boolean {
    if (this.stage !== 'play') return false;
    this.lift();
    this.stage = this.el.dataset.stage = 'stop';
    return true;
  }

  private missed(kind: string): void {
    const { left, burnt } = this.run!.missed();
    const joke = MINI_TEXTS[this.id].miss[kind] ?? '';
    this.lives(left);
    play(left ? 'miss' : 'burn');
    if (left) {
      this.show('miss', [h('p', { class: 'mini__joke' }, joke), h('p', { class: 'mini__rule' }, T.left(left))], T.again, () => this.go());
      return;
    }
    const { run } = this;
    this.show('burnt', [
      h('div', { class: 'mini__fire', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      h('p', { class: 'mini__joke' }, joke), h('h2', {}, T.burnt), h('b', { class: 'mini__sum' }, `−${burnt}`),
      h('p', { class: 'mini__how' }, T.burntText, run!.ease < RULES.ease ? ` ${T.easier}` : ''),
    ], T.back, () => { this.hide(); run!.closed(true); });
  }

  private passed(): void {
    const { run } = this;
    play('fanfare');
    this.show('won', [h('h2', {}, T.won), h('p', { class: 'mini__joke' }, MINI_TEXTS[this.id].won)], T.onward, () => { this.hide(); run!.passed(false); });
  }

  /** Карточка. Возвращает главную кнопку: её же нажимает пробел. */
  private show(stage: Stage, inside: Node[], text: string, act: () => void, minor: ({ text: string; note?: string; run(): void } | null)[] = []): HTMLButtonElement {
    this.stage = this.el.dataset.stage = stage;
    this.readyAt = performance.now() + LOCK_MS;
    const late = (run: () => void) => () => { if (performance.now() >= this.readyAt) run(); };
    const go = h('button', { class: 'curtain__go', type: 'button', onclick: late(act) }, text);
    const rest = minor.flatMap((one) => (one ? [h('button', { class: 'milestone__minor', type: 'button', onclick: late(one.run) }, one.text, one.note ? h('small', {}, one.note) : '')] : []));
    this.card.replaceChildren(...inside, go, rest.length ? h('div', { class: 'mini__row' }, ...rest) : '');
    this.card.hidden = false;
    this.button = go;
    replay(this.card, 'is-pop');
    return go;
  }

  private lives(left: number): void {
    this.pips.forEach((pip, i) => pip.classList.toggle('is-out', i >= left));
    this.tries.setAttribute('aria-label', `${T.tries}: ${left}`);
  }

  /** Мир растягивается на весь экран, а его точка остаётся одной величины для пальца. */
  private measure(): void {
    const { clientWidth: w, clientHeight: hh } = this.el;
    if (!w || !hh) return;
    const tall = w / hh < TALL;
    this.scale = tall ? w / WIDE : hh / HIGH;
    this.el.classList.toggle('is-tall', tall);
    const top = this.head.offsetHeight + 10;
    const low = hh - this.tip.offsetTop + 8;
    Object.assign(this.size, { tall, w: w / this.scale, h: hh / this.scale, top: top / this.scale, low: low / this.scale });
    this.world.style.cssText = `width: ${this.size.w}px; height: ${this.size.h}px; transform: scale(${this.scale}); --px: ${1 / this.scale}`;
  }

  /** Пробел. На карточке это главная кнопка. */
  press(): void {
    if (this.stage !== 'play') { if (!this.button?.disabled) this.button?.click(); return; }
    if (this.finger !== -1) return;
    this.finger = -2;
    this.game?.press?.();
  }

  release(): void { if (this.finger === -2) this.lift(); }

  key(code: string): boolean { return this.stage === 'play' && !!this.game?.key?.(code); }

  private lift(): void {
    if (this.finger === -1) return;
    this.finger = -1;
    if (this.stage === 'play') this.game?.release?.();
  }

  hide(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.finger = -1;
    this.game = null;
    this.button = null;
    this.el.hidden = true;
    this.world.replaceChildren();
  }

  frame(dt: number, time: number): void {
    if (this.open) this.game?.frame(dt, time, this.stage === 'play');
  }
}
