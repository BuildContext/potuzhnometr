// «Карти є». Показали тризуб, перевернули, меняют карты местами. Тасует кто-то большой: видно только рукава и галстук.
import { CARDS } from '../../data/balance.ts';
import { DEALER, DECOYS, MINI } from '../../data/minis.ts';
import { newRound, type Round } from '../../game/minis/cards.ts';
import { h } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { play as sound } from '../sound.ts';
import { TRIDENT } from './trident.ts';
import { mix, pic, put, say, smooth } from './kit.ts';

/** Сколько секунд карты лежат открытыми, сколько переворачиваются и сколько стоит открытый ответ. */
const SHOW = 1.5;
const TURN = 0.24;
const PAUSE = 1.15;
const RATIO = 625 / 453;

interface Card {
  el: HTMLButtonElement;
  back: HTMLElement;
  face: HTMLElement;
  trident: boolean;
  /** Где лежит: 0, 1 или 2. */
  place: number;
  /** 0 — лицом вверх, 1 — рубашкой. */
  flip: number;
  shut: boolean;
}

class CardsGame implements Game {
  private play: Play;
  private round = 0;
  private deal: Round = newRound(Math.random, 0);
  private cards: Card[] = [];
  private hands = ['hand_left', 'hand_right'].map((name, i) => h('div', { class: `mini-cards__hand${i ? ' is-right' : ''}`, 'aria-hidden': 'true' }, h('i'), pic(name)));
  /** Какую карту держит каждая рука и откуда к ней тянется. */
  private holds = [{ card: 0, x: 0, y: 0, from: { x: 0, y: 0 } }, { card: 2, x: 0, y: 0, from: { x: 0, y: 0 } }];
  private tie = pic('tie', 'mini-cards__tie');
  private words = h('p', { class: 'mini__bubble is-under mini-cards__words' });
  private stage: 'show' | 'mix' | 'pick' | 'open' = 'show';
  private clock = 0;
  private swapped = 0;
  private size = { w: 172, gap: 230, x: 0, y: 0 };

  constructor(play: Play) {
    this.play = play;
    play.world.append(this.tie, ...this.hands, this.words);
    this.lay();
  }

  begin(): void { this.lay(); }

  /** Раздать раунд: тризуб и две чужие карты лицом вверх. */
  private lay(): void {
    this.deal = newRound(Math.random, this.round, this.play.ease);
    this.cards.forEach(({ el }) => el.remove());
    const rest = [0, 1, 2].filter((place) => place !== this.deal.from);
    const jokes = DECOYS[this.round % DECOYS.length]!;
    this.cards = [0, 1, 2].map((i): Card => {
      const trident = i === 0;
      const back = pic('card_back');
      const face = h('span', { class: 'mini-cards__face' }, pic('card_face'));
      if (trident) face.insertAdjacentHTML('beforeend', TRIDENT); else face.append(h('b', {}, jokes[i - 1]!));
      const el = h('button', { class: 'mini-cards__card', type: 'button', 'aria-label': `${i + 1}` }, back, face);
      const card: Card = { el, back, face, trident, place: trident ? this.deal.from : rest[i - 1]!, flip: 0, shut: false };
      el.addEventListener('click', () => this.choose(card));
      return card;
    });
    this.play.world.append(...this.cards.map(({ el }) => el), ...this.hands);
    this.stage = 'show';
    this.clock = 0;
    this.swapped = 0;
    this.play.score(`Раунд ${MINI.of(this.round + 1, CARDS.rounds.length)}`);
    say(this.words, DEALER[this.round % DEALER.length]!);
    this.pose();
    this.holds.forEach((hold, i) => { hold.card = this.cards.findIndex(({ place }) => place === i * 2); this.reach(hold, 1); });
  }

  layout(): void {
    const { w, h: high, tall, top, low } = this.play;
    const card = tall ? 180 : Math.min(180, (w - 90) / 3.4);
    const room = high - low - top;
    this.size = { w: card, gap: Math.min(tall ? 204 : 250, (w - card - 24) / 2), x: w / 2, y: top + room * (tall ? 0.6 : 0.68) };
    for (const { el } of this.cards) el.style.width = `${card}px`;
    const up = this.size.y - (card * RATIO) / 2;
    this.tie.style.height = `${up - (tall ? 60 : 8)}px`;
    put(this.tie, w / 2, 0);
    for (const hand of this.hands) hand.style.width = `${card * 0.86}px`;
    this.words.style.maxWidth = `${tall ? 230 : 330}px`;
    put(this.words, w / 2, top + (tall ? 120 : 34));
    this.pose();
    this.holds.forEach((hold) => this.reach(hold, 1));
  }

  key(code: string): boolean {
    const digit = /^(?:Digit|Numpad)([123])$/.exec(code);
    if (!digit) return false;
    const card = this.cards.find(({ place }) => place === Number(digit[1]) - 1);
    if (card) this.choose(card);
    return true;
  }

  private choose(card: Card): void {
    if (this.stage !== 'pick') return;
    this.stage = 'open';
    this.clock = 0;
    card.shut = false;
    const { x, y } = this.spot(card.place);
    if (card.trident) {
      this.round++;
      sound('full');
      this.play.shout('Є!', x, y - this.size.w * 0.9);
      if (this.round === CARDS.rounds.length) this.play.won(1000);
      return;
    }
    sound('crack');
    // Свою карту он тоже показывает: чтобы было видно, что не обманул.
    for (const one of this.cards) if (one.trident) one.shut = false;
    this.play.miss('empty', 1400);
  }

  private spot(place: number): { x: number; y: number } {
    return { x: this.size.x + (place - 1) * this.size.gap, y: this.size.y };
  }

  frame(dt: number, _time: number, on: boolean): void {
    if (on) this.step(dt);
    for (const card of this.cards) {
      const to = card.shut ? 1 : 0;
      card.flip = card.flip < to ? Math.min(to, card.flip + dt / TURN) : Math.max(to, card.flip - dt / TURN);
    }
    this.pose();
    this.holds.forEach((hold) => this.reach(hold, this.stage === 'mix' ? Math.min(1, (this.clock / this.deal.seconds - this.swapped) * 3) : Math.min(1, dt * 12)));
  }

  private step(dt: number): void {
    this.clock += dt;
    const { swaps, seconds } = this.deal;
    if (this.stage === 'show' && this.clock > SHOW) {
      if (this.cards.every(({ shut }) => !shut)) sound('card');
      this.cards.forEach((card) => { card.shut = true; });
      if (this.clock > SHOW + TURN + 0.2) { this.stage = 'mix'; this.clock = 0; this.words.hidden = true; this.grab(); }
    } else if (this.stage === 'mix') {
      while (this.swapped < swaps.length && this.clock >= (this.swapped + 1) * seconds) {
        const [a, b] = swaps[this.swapped]!;
        for (const card of this.cards) card.place = card.place === a ? b : card.place === b ? a : card.place;
        this.swapped++;
        this.grab();
      }
      if (this.swapped === swaps.length) { this.stage = 'pick'; say(this.words, 'Де тризуб?'); }
    } else if (this.stage === 'open' && this.clock > PAUSE) this.lay();
  }

  /** Руки берутся за следующую пару. Рука, что уже на одной из этих карт, остаётся на ней. */
  private grab(): void {
    const pair = this.deal.swaps[this.swapped];
    if (!pair) return;
    sound('card');
    const need = this.cards.flatMap(({ place }, i) => (pair.includes(place) ? [i] : []));
    const free = this.holds.filter(({ card }) => !need.includes(card));
    for (const card of need) if (!this.holds.some((hold) => hold.card === card)) free.shift()!.card = card;
    for (const hold of this.holds) hold.from = { x: hold.x, y: hold.y };
  }

  /** Где карта прямо сейчас. Одна из пары идёт спереди, другая за ней. */
  private at(card: Card): { x: number; y: number; size: number; front: number } {
    const pair = this.stage === 'mix' ? this.deal.swaps[this.swapped] : undefined;
    const here = this.spot(card.place);
    if (!pair?.includes(card.place)) return { ...here, size: 1, front: 2 };
    const t = smooth(this.clock / this.deal.seconds - this.swapped);
    const to = this.spot(card.place === pair[0] ? pair[1] : pair[0]);
    const near = (card.place === pair[0]) === (this.swapped % 2 === 0);
    const arc = Math.sin(Math.PI * t);
    return { x: mix(here.x, to.x, t), y: here.y + arc * this.size.w * (near ? 0.3 : -0.26), size: 1 + arc * (near ? 0.09 : -0.09), front: near ? 3 : 1 };
  }

  private pose(): void {
    const { w } = this.size;
    for (const card of this.cards) {
      const { x, y, size, front } = this.at(card);
      const turn = Math.cos(Math.PI * card.flip);
      card.el.style.width = `${w}px`;
      card.el.style.zIndex = String(front);
      card.el.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - (w * RATIO) / 2).toFixed(1)}px) scale(${(size * Math.max(0.03, Math.abs(turn))).toFixed(3)}, ${size.toFixed(3)})`;
      card.back.hidden = turn > 0;
      card.face.hidden = turn <= 0;
      card.el.classList.toggle('is-open', this.stage === 'pick');
    }
  }

  /** Рука идёт к своей карте. Когда можно выбирать, руки убраны от карт. */
  private reach(hold: (typeof this.holds)[number], t: number): void {
    const { w } = this.size;
    const { x, y, front } = this.at(this.cards[hold.card]!);
    const i = this.holds.indexOf(hold);
    const away = this.stage !== 'mix';
    const goal = away ? { x: this.size.x + (i ? 1 : -1) * this.size.gap * 1.02, y: this.size.y - w * 0.86 } : { x, y: y - w * 0.36 };
    const from = away ? hold : hold.from;
    hold.x = mix(from.x, goal.x, smooth(t));
    hold.y = mix(from.y, goal.y, smooth(t));
    const hand = this.hands[i]!;
    hand.style.zIndex = String(away ? 0 : front + 1);
    put(hand, hold.x, hold.y);
  }
}

export const cards: GameKind = {
  make: (play) => new CardsGame(play),
  icon: 'card_back', bg: 'bg_table',
  arts: ['card_back', 'card_face', 'hand_left', 'hand_right', 'tie'],
};
