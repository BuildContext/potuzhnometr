// «Мініпокер»: стол, за ним Трамп, твои три карты лицом вверх, его — рубашкой. Правила — game/minis/poker.ts.
import { POKER } from '../../data/balance.ts';
import { COMBO_NAMES, MINI, POKER_BUTTONS, POKER_OPEN, POKER_SAID, RANKS } from '../../data/minis.ts';
import { COMBOS, decide, newPoker, nextDeal, rate, tickPoker, type PlayingCard, type Poker } from '../../game/minis/poker.ts';
import { calm, h, pick, replay, setText } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { Crew, partsOf } from '../puppet.ts';
import { play as sound, playVoice } from '../sound.ts';
import { clamp, pic, put, say } from './kit.ts';

const HERO = 'trump';
/** Карта: высота к ширине. */
const RATIO = 520 / 377;
/** Дальний край стола, доля экрана. */
const EDGE = 0.48;
/** Картинка кабинета: ширина к высоте и её полосы, доли высоты. Сукно тянется под любой экран, комната и золотой борт — нет. */
const WIDE = 16 / 9;
const ROOM = [0, 0.6574] as const;
const CLOTH = [0.6574, 0.9115] as const;
const RAIL = [0.9115, 0.9678] as const;
/** Сколько секунд карты летят на стол, переворачиваются и лежат открытыми. */
const DEAL = 0.55;
const TURN = 0.24;
const SHOW = 2;
/** Масти кривыми: в шрифте телефона они превращаются в эмодзи. Пики, черви, бубны, трефы. */
const SUITS = [
  'M50 4C62 24 92 40 92 62A20 20 0 0 1 57 74C58 84 62 90 68 96H32C38 90 42 84 43 74A20 20 0 0 1 8 62C8 40 38 24 50 4Z',
  'M50 94C40 76 6 58 6 32A22 22 0 0 1 50 24A22 22 0 0 1 94 32C94 58 60 76 50 94Z',
  'M50 4C60 22 72 38 88 50C72 62 60 78 50 96C40 78 28 62 12 50C28 38 40 22 50 4Z',
  'M50 6A21 21 0 0 1 68 38A21 21 0 1 1 57 72C58 84 62 90 68 96H32C38 90 42 84 43 72A21 21 0 1 1 32 38A21 21 0 0 1 50 6Z',
];

/** Полоса картинки: сама она стоит в окошке своего размера. */
const strip = (): HTMLElement => h('div', { class: 'mini-poker__strip' }, pic('bg_poker'));
function show(el: HTMLElement, [from, to]: readonly [number, number], y: number, high: number, w: number, wide: number, full = high / (to - from)): void {
  el.style.height = `${high}px`;
  put(el, 0, y);
  const img = el.firstElementChild as HTMLElement;
  Object.assign(img.style, { width: `${wide}px`, height: `${full}px` });
  put(img, (w - wide) / 2, high - to * full);
}

interface Held { el: HTMLElement; back: HTMLElement; face: HTMLElement; shut: boolean; flip: number }

class PokerGame implements Game {
  private play: Play;
  private game: Poker;
  private trump = new Crew();
  /** Ниже края стола его не видно. */
  private seat = h('div', { class: 'mini-poker__seat' }, h('div', { class: 'mini__doll' }, ...this.trump.els));
  private doll = this.seat.firstElementChild as HTMLElement;
  private room = strip();
  private cloth = strip();
  private rail = strip();
  /** Его фишки: проиграл раздачу — башня ниже. */
  private tower = h('div', { class: 'mini-poker__tower' }, pic('chips_tower'));
  private paper = pic('deal_paper', 'mini__pic--foot');
  private cola = pic('cola', 'mini__pic--foot');
  private words = h('p', { class: 'mini__bubble mini-poker__words' });
  private his: Held[] = [];
  private mine: Held[] = [];
  private verdict = h('b', { class: 'mini-poker__verdict' });
  private ladder = h('ol', { class: 'mini-poker__ladder' }, ...COMBOS.map((combo) => h('li', {}, COMBO_NAMES[combo].short)));
  private bar = h('i');
  private timer = h('div', { class: 'mini-poker__time' }, this.bar);
  private chips = Array.from({ length: POKER.chips }, () => pic('chip'));
  private pass = h('button', { class: 'mini-poker__go is-pass', type: 'button' }, h('b', {}, POKER_BUTTONS.pass), h('span', {}, ...this.chips));
  private open = h('button', { class: 'mini-poker__go', type: 'button' }, h('b', {}, POKER_BUTTONS.open));
  private stage: 'idle' | 'deal' | 'think' | 'show' = 'idle';
  private clock = 0;
  private started = false;
  private size = { his: 80, mine: 110, x: 0, hisY: 0, mineY: 0 };

  constructor(play: Play) {
    this.play = play;
    this.game = newPoker(Math.random, play.ease);
    this.trump.dress(HERO, HERO);
    this.words.hidden = this.verdict.hidden = true;
    this.pass.addEventListener('click', () => this.choose(false));
    this.open.addEventListener('click', () => this.choose(true));
    play.world.append(this.room, this.seat, this.cloth, this.rail, this.paper, this.cola, this.tower, this.verdict, this.timer, this.ladder, this.pass, this.open, this.words);
    this.count();
  }

  begin(): void {
    if (this.started) nextDeal(this.game, Math.random);
    this.started = true;
    this.lay();
  }

  private count(): void {
    this.play.score(`Угода ${MINI.of(this.game.wins, POKER.wins)}`);
    this.chips.forEach((el, i) => el.classList.toggle('is-out', i >= this.game.chips));
    this.tower.style.setProperty('--left', String(1 - this.game.wins / (POKER.wins + 1)));
  }

  /** Новая раздача: шесть карт на стол, и он что-то говорит. */
  private lay(): void {
    const { deal } = this.game;
    for (const { el } of [...this.his, ...this.mine]) el.remove();
    this.his = deal.his.map((card) => this.card(card, true));
    this.mine = deal.mine.map((card) => this.card(card, false));
    this.play.world.append(...this.his.map(({ el }) => el), ...this.mine.map(({ el }) => el), this.words);
    this.verdict.hidden = true;
    const { combo } = rate(deal.mine);
    [...this.ladder.children].forEach((el, i) => el.classList.toggle('is-on', COMBOS[i] === combo));
    this.stage = 'deal';
    this.clock = 0;
    this.speak(pick(POKER_SAID[deal.mood]), deal.mood);
    this.count();
    this.place();
    sound('card');
  }

  private card({ rank, suit }: PlayingCard, shut: boolean): Held {
    const back = pic('card_back');
    const mark = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${SUITS[suit]}"/></svg>`;
    const face = h('span', { class: `mini-poker__face${suit === 1 || suit === 2 ? ' is-red' : ''}` }, pic('card_face'), h('b', {}, RANKS[rank]!.mark));
    face.insertAdjacentHTML('beforeend', mark);
    const el = h('div', { class: 'mini-poker__card' }, h('div', { class: 'mini-poker__flip' }, back, face));
    return { el, back, face, shut, flip: shut ? 1 : 0 };
  }

  /** Как говорит, так и играет: кричит — тычет пальцем, спокоен — просто говорит, молчит — почти не двигается. */
  private speak(text: string, how: 'loud' | 'plain' | 'quiet'): void {
    say(this.words, text);
    this.words.classList.toggle('is-loud', how === 'loud');
    this.words.classList.toggle('is-quiet', how === 'quiet');
    if (how === 'loud') { this.trump.jump(0.8); this.trump.strike(1); }
    if (how !== 'quiet') playVoice('hello', HERO, text, this.trump.mouth);
  }

  layout(): void {
    const { w, h: high, tall, top, low } = this.play;
    const edge = Math.round(high * EDGE);
    // Комната стоит на краю стола и закрывает всё, что над ним.
    const wide = Math.max(w, (edge / ROOM[1]) * WIDE);
    const board = Math.round(Math.min((wide / WIDE) * (RAIL[1] - RAIL[0]), low + 4));
    show(this.room, ROOM, 0, edge, w, wide, wide / WIDE);
    show(this.cloth, CLOTH, edge, high - edge - board + 1, w, wide);
    show(this.rail, RAIL, high - board, board, w, wide);
    Object.assign(this.seat.style, { width: `${w}px`, height: `${edge}px` });
    this.doll.style.setProperty('--h', `${(edge - top - (tall ? 120 : 4)) / 0.677}px`);
    put(this.doll, w / 2, edge);
    const floor = high - low;
    if (tall) {
      // Сверху вниз: его карты, шкала, мои карты, ряд комбинаций, кнопки. Карты — сколько осталось.
      const room = floor - edge;
      const [buttons, gap] = [clamp(room * 0.16, 84, 112), clamp(room * 0.034, 8, 22)];
      const mine = Math.min(176, (room - buttons - gap - 96) / 1.66 / RATIO);
      this.size = { his: mine * 0.66, mine, x: w / 2, hisY: edge + gap + (mine * 0.66 * RATIO) / 2, mineY: floor - buttons - 18 - 38 - gap / 2 - (mine * RATIO) / 2 };
      const wide = (w - 52) / 2;
      for (const [el, x] of [[this.pass, 20], [this.open, w - 20 - wide]] as const) { Object.assign(el.style, { width: `${wide}px`, height: `${buttons}px` }); el.style.setProperty('--wide', `${wide}px`); put(el, x, floor - buttons - 8); }
      put(this.ladder, w / 2, floor - buttons - 18 - 34, 0, Math.min(1, (w - 14) / (this.ladder.offsetWidth || 1)));
    } else {
      // Кнопки по бокам от моих карт: в узком окне и те, и другие меньше.
      const room = floor - edge;
      const mine = Math.min(122, (room - 88) / 1.62 / RATIO, (w / 2 - 195) / 1.75);
      this.size = { his: mine * 0.62, mine, x: w / 2, hisY: edge + 8 + (mine * 0.62 * RATIO) / 2, mineY: floor - 50 - (mine * RATIO) / 2 };
      const wide = Math.min(232, w / 2 - mine * 1.75 - 38);
      for (const [el, x] of [[this.pass, w / 2 - mine * 1.75 - 28 - wide], [this.open, w / 2 + mine * 1.75 + 28]] as const) { Object.assign(el.style, { width: `${wide}px`, height: '98px' }); el.style.setProperty('--wide', `${wide}px`); put(el, x, this.size.mineY - 49); }
      put(this.ladder, w / 2, floor - 40);
    }
    const { mine, mineY, his, hisY, x } = this.size;
    this.timer.style.width = `${mine * 2.6}px`;
    put(this.timer, x, mineY - (mine * RATIO) / 2 - (tall ? 26 : 21));
    // Рядом с его картами: слева угода, справа фишки, а на широком экране ещё и кола.
    const [foot, side] = [hisY + (his * RATIO) / 2 + 6, his * 1.62];
    this.cola.hidden = tall;
    for (const [el, size, at] of [[this.paper, tall ? 1.15 : 1.9, tall ? -0.68 : -1.5], [this.tower, tall ? 0.72 : 0.92, tall ? 0.52 : 1.15], [this.cola, 1.05, 2.75]] as const) {
      el.style.width = `${his * size}px`;
      put(el, x + Math.sign(at) * side + his * at, foot);
    }
    put(this.verdict, x, hisY + (his * RATIO) / 2 + (tall ? 4 : 0));
    const doll = (edge - top) * 0.9;
    this.words.classList.toggle('is-above', tall);
    this.words.style.maxWidth = `${tall ? w - 60 : Math.min(360, w / 2 - doll * 0.42 - 40)}px`;
    if (tall) put(this.words, w / 2, top + 98); else put(this.words, w / 2 + doll * 0.44, top + (edge - top) * 0.36);
    this.place();
  }

  /** Карты по местам: пока летят, они ещё за столом. */
  private place(): void {
    const { his, mine, x, hisY, mineY } = this.size;
    const t = this.stage === 'deal' && !calm.matches ? this.clock / DEAL : 1;
    const from = this.play.h * 0.1;
    for (const [cards, wide, y, gap, lag] of [[this.his, his, hisY, 1.12, 0], [this.mine, mine, mineY, 1.1, 0.25]] as const) {
      cards.forEach((card, i) => {
        const go = clamp((t - lag - i * 0.12) / 0.5, 0, 1);
        const ease = 1 - (1 - go) ** 3;
        const turn = Math.cos(Math.PI * card.flip);
        card.el.style.width = `${wide}px`;
        card.el.style.opacity = go ? '1' : '0';
        put(card.el, x + (i - 1) * wide * gap * ease, y - (1 - ease) * from, (i - 1) * 4 + (1 - ease) * 40);
        (card.el.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0.03, Math.abs(turn)).toFixed(3)})`;
        card.back.hidden = turn > 0;
        card.face.hidden = turn <= 0;
      });
    }
  }

  key(code: string): boolean {
    const open = { ArrowLeft: false, Digit1: false, ArrowRight: true, Digit2: true }[code];
    if (open !== undefined) this.choose(open);
    return open !== undefined;
  }

  private choose(open: boolean, late = false): void {
    if (this.stage !== 'think') return;
    const { deal } = this.game;
    const { did, end } = decide(this.game, open);
    this.stage = 'show';
    this.clock = 0;
    for (const card of this.his) card.shut = false;
    const name = COMBO_NAMES[rate(deal.his).combo];
    this.verdict.textContent = name.full(RANKS[rate(deal.his).top]!);
    this.verdict.hidden = false;
    replay(this.verdict, 'is-pop');
    sound('card');
    this.count();
    const { x, mineY, mine } = this.size;
    if (did === 'won') {
      this.trump.nod(1.2);
      this.speak(pick(POKER_SAID.won), 'plain');
      sound('full');
      this.play.shout(pick(POKER_OPEN), x, mineY - mine * 0.2);
      if (end === 'won') this.play.won(1800);
    } else if (did === 'lost') {
      this.trump.laugh(1500);
      this.speak(pick(POKER_SAID.lost), 'plain');
      this.play.miss('lost', 1900);
    } else {
      this.speak(late ? POKER_SAID.late : pick(deal.open ? POKER_SAID.fooled : POKER_SAID.folded), 'plain');
      if (deal.open) this.trump.laugh(900);
      if (end === 'broke') this.play.miss('broke', 1700);
    }
  }

  frame(dt: number, time: number, on: boolean): void {
    this.trump.frame(dt, time);
    const { game } = this;
    this.clock += dt;
    if (on) {
      if (this.stage === 'deal' && this.clock > DEAL + 0.1) { this.stage = 'think'; this.clock = 0; }
      else if (this.stage === 'think') { if (tickPoker(game, dt)) this.choose(false, true); }
      else if (this.stage === 'show' && this.clock > SHOW) { nextDeal(game, Math.random); this.lay(); }
    }
    for (const card of [...this.his, ...this.mine]) {
      const to = card.shut ? 1 : 0;
      card.flip = card.flip < to ? Math.min(to, card.flip + dt / TURN) : Math.max(to, card.flip - dt / TURN);
    }
    const left = clamp(1 - game.time / game.limit, 0, 1);
    this.bar.style.transform = `scaleX(${left.toFixed(3)})`;
    this.timer.classList.toggle('is-low', left < 0.35);
    this.timer.style.visibility = this.stage === 'show' ? 'hidden' : 'visible';
    this.pass.disabled = this.open.disabled = this.stage !== 'think';
    setText(this.pass.firstElementChild!, game.chips ? POKER_BUTTONS.pass : POKER_BUTTONS.last);
    this.place();
  }
}

export const poker: GameKind = {
  make: (play) => new PokerGame(play),
  icon: 'chips_tower',
  arts: ['bg_poker', 'card_back', 'card_face', 'chip', 'chips_tower', 'deal_paper', 'cola', ...partsOf(HERO)],
};
