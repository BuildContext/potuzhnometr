// Попап бонуса: встаёт поверх всего. Пока игрок не выберет, кликать и покупать нельзя, автофарм идёт.
import * as B from '../data/balance.ts';
import { SCENES } from '../data/scenes.ts';
import { BONUS_TAGS, bonusName, inSeason, T } from '../data/texts.ts';
import { bonusSize, unit } from '../game/economy.ts';
import { sceneAt, type BonusId, type GameState } from '../game/state.ts';
import { art, hasOwn } from './art.ts';
import { h, replay, setText, unbroken } from './dom.ts';
import { percent, plural, withUnit } from './format.ts';
import { pointed } from './marks.ts';

function effect(state: GameState, index: number, id: BonusId): string {
  switch (id) {
    case 'more': return `+${B.BONUS_MORE * 100}% до сили кліку`;
    case 'quote': return `+${Math.round(bonusSize(B.BONUS_QUOTE, index) * 100)}% до автофарму`;
    case 'record': return `+${Math.round(bonusSize(B.BONUS_RECORD, index) * 100)}% до сили кліку, −${B.BONUS_RECORD_COST * 100}% гідності`;
    case 'nezlamnist': case 'hidnist': return `+${percent(B.BONUS_POINTS.rate)} до приросту ${T.lacksOf[id]}, +${percent(B.BONUS_POINTS.side)} до ${id === 'hidnist' ? 'сили кліку' : 'автофарму'}`;
    case 'tranche': return `+${withUnit((sceneAt(state, index).offer?.tranche ?? 0) / unit(index), index)}`;
    case 'rush': return `Кліки ×${B.BONUS_RUSH_MULT} на ${bonusSize(B.BONUS_RUSH_SECONDS, index)} с`;
    case 'sale': {
      const n = bonusSize(B.BONUS_SALE_BUYS, index);
      return `${n} ${plural(n, ['покупка', 'покупки', 'покупок'])} дешевші на ${B.BONUS_SALE_OFF * 100}%`;
    }
  }
}

/** Значок у каждого героя свой, общий только у «Ще потужніше». */
const icon = (index: number, id: BonusId) => art(id === 'more' ? 'bonus_more' : `bonus_${id}_${SCENES[index]!.id}`);

/** Место нажатия: кнопка целиком, а если кнопки там нет, то пятно под пальцем. */
const spot = (e: PointerEvent) =>
  (e.target as Element).closest('button')?.getBoundingClientRect() ?? new DOMRect(e.clientX - 45, e.clientY - 45, 90, 90);

/** Карточки сменились на месте: столько второй клик двойного ещё не считается выбором, мс. */
const SWAP_MS = 200;

const inside = (box: DOMRect | null, e: PointerEvent) =>
  !!box && e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;

export class BonusPopup {
  readonly el: HTMLElement;
  private sub = h('span', { class: 'bonus__sub' }, T.bonusSub);
  /** Внизу говорит сам герой: попап закрывает его лицо, а голос слышен. */
  private face = h('img', { alt: '', draggable: 'false' });
  private lips = h('img', { class: 'bonus__lips', alt: '', draggable: 'false' });
  private words = h('span');
  private queue = h('span', { class: 'bonus__queue' });
  private calm = h('p', { class: 'bonus__calm' },
    h('span', { class: 'bonus__face' }, this.face, this.lips), h('span', { class: 'bonus__words' }, this.words));
  private cards = h('div', { class: 'bonus__cards' });
  private fuse = h('i', { class: 'bonus__fuse' });
  private options: BonusId[] = [];
  private shown = false;
  /** До этого момента карточки не нажимаются. */
  private lockedUntil = 0;
  /** Карточки только что сменились на следующие: ждать нечего, и промах ничего не продлевает. */
  private swapping = false;
  /** Нажатие началось уже после разблокировки. */
  private armed = false;
  /** Промежуток между нажатиями этого игрока, мс. */
  private pace = 0;
  private pressedAt = -Infinity;
  /** Место последнего нажатия. */
  private zone: DOMRect | null = null;
  private onPick: (id: BonusId, el: HTMLElement) => void;

  constructor(onPick: (id: BonusId, el: HTMLElement) => void) {
    this.onPick = onPick;
    this.el = h('div', { class: 'bonus', role: 'dialog', 'aria-modal': 'true', 'aria-label': T.bonusTitle, tabindex: -1 },
      h('div', { class: 'bonus__box' },
        h('header', { class: 'bonus__head' }, h('b', {}, T.bonusTitle), this.sub),
        this.fuse, this.cards, this.calm, this.queue));
    // Попап встаёт прямо под палец. Касание там же, где только что строчили, — это инерция:
    // оно отодвигает разблокировку. Касание в другом месте просто ждёт её конца.
    this.el.addEventListener('pointerdown', (e) => {
      if (inside(this.zone, e)) this.hold();
      this.armed = !this.locked;
      if (this.armed) this.zone = spot(e);
    }, true);
  }

  get open(): boolean { return this.shown; }
  get locked(): boolean { return performance.now() < this.lockedUntil; }

  /** Нажатие в игре, пока попапа нет: по ним известны ритм игрока и место. У пробела места нет. */
  press(e?: PointerEvent): void {
    const now = performance.now();
    const gap = now - this.pressedAt;
    this.pressedAt = now;
    // Растёт сразу, спадает постепенно: важен самый длинный из недавних промежутков.
    if (gap < B.BONUS_GAP_MS) this.pace = Math.max(gap, this.pace * 0.8 + gap * 0.2);
    if (e) this.zone = spot(e);
  }

  /** Нажатие по инерции или только что закрытое окно сверху: карточки заперты заново. Инерция — это пока заперто,
   *  а у того, кто кликает редко, и сразу после, если нажал в прежнем ритме. */
  hold(always = false): void {
    if (!this.shown) return;
    const now = performance.now();
    const inertia = !this.swapping && (this.locked || now - this.pressedAt < this.pace * B.BONUS_INERTIA);
    if (inertia) this.pressedAt = now;
    if (inertia || always) this.lock();
  }

  private lock(): void {
    const ms = Math.min(B.BONUS_LOCK_MAX_MS, Math.max(B.BONUS_LOCK_MS, this.pace * B.BONUS_LOCK_PACE));
    this.lockedUntil = performance.now() + ms;
    this.armed = false;
    this.swapping = false;
    this.el.style.setProperty('--lock', `${Math.round(ms)}ms`);
    this.el.classList.add('is-locked');
    replay(this.fuse, 'is-burning');
  }

  /** Рот на портрете, в такт записи. */
  mouth(open: boolean): void {
    // Не visibility: видимый рот внутри спрятанного попапа ловил бы клики по прибору.
    this.lips.style.opacity = open ? '1' : '0';
  }

  /** hero — кто сейчас у трибуны, line — что он при этом говорит. by — говорит не он, а эта вещь: рта у неё нет. */
  show(state: GameState, index: number, hero: string, line = '', by = ''): void {
    this.face.src = art(by || `${hero}_idle`);
    this.face.parentElement!.classList.toggle('is-thing', !!by);
    // Портрет бывает мельче фигуры, тогда у него свой рот.
    this.lips.src = art(hasOwn(`${hero}_lips`) ? `${hero}_lips` : `${hero}_mouth`);
    this.mouth(false);
    this.words.replaceChildren(...unbroken(inSeason(line || T.bonusCalm, state.season)));
    this.lay(state, index);
    this.shown = true;
    this.el.classList.add('is-on');
    replay(this.cards, 'is-dealt');
    this.lock();
    // Фокус на самом окне, а не на карточке: иначе Enter по инерции выберет первую.
    this.el.focus({ preventScroll: true });
  }

  /** Заполнена ещё одна шкала: окно и реплика те же, меняются только карточки. Ждать и читать заново нечего. */
  deal(state: GameState, index: number): void {
    this.lay(state, index);
    this.lockedUntil = performance.now() + SWAP_MS;
    this.armed = false;
    this.swapping = true;
    this.cards.classList.remove('is-dealt');
    replay(this.cards, 'is-swapped');
    replay(this.queue, 'is-bump');
    this.el.focus({ preventScroll: true });
  }

  private lay(state: GameState, index: number): void {
    this.options = sceneAt(state, index).offer!.options;
    this.cards.replaceChildren(...this.options.map((id, i) => {
      const card = h('button', {
        class: `card card--${BONUS_TAGS[id] === 'назавжди' ? 'keep' : 'now'}`, type: 'button', 'data-bonus': id,
        // detail 0 — выбор с клавиатуры: касания не было, хватает общей блокировки.
        onclick: (e: MouseEvent) => {
          if (!this.locked && (this.armed || e.detail === 0)) this.onPick(id, card);
        },
      },
      h('span', { class: 'card__icon' }, h('img', { src: icon(index, id), alt: '', draggable: 'false' })),
      h('span', { class: 'card__text' }, h('b', {}, bonusName(index, id)), h('span', {}, ...pointed(effect(state, index, id)))),
      h('span', { class: 'card__tag' }, BONUS_TAGS[id]),
      h('kbd', {}, String(i + 1)));
      return card;
    }));
  }

  hide(): void {
    this.shown = false;
    // Пока выбирал, не кликал: это не ритм.
    this.pressedAt = -Infinity;
    this.el.classList.remove('is-on');
    this.cards.classList.remove('is-swapped');
  }

  /** Клавиши 1-3. */
  key(n: number): void {
    const card = this.cards.children[n - 1] as HTMLElement | undefined;
    if (this.shown && card && !this.locked) this.onPick(this.options[n - 1]!, card);
  }

  /** pending: сколько заполненных шкал ждут. Автофарм может добавить новую, пока игрок читает. */
  frame(pending: number): void {
    if (!this.shown) return;
    if (!this.locked) this.el.classList.remove('is-locked');
    setText(this.queue, pending > 1 ? `${T.bonusMore}: ${pending - 1}` : '');
  }
}
