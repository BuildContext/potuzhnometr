// Событие: полоска под счётом. Игра не останавливается, на решение 15 секунд.
import * as B from '../data/balance.ts';
import { EVENT_TEXTS, NEWS, T } from '../data/texts.ts';
import { hidnistShare } from '../game/cases.ts';
import { soften } from '../game/economy.ts';
import type { EventId, GameState } from '../game/state.ts';
import { art } from './art.ts';
import { h, replay } from './dom.ts';
import { percent, short } from './format.ts';
import { pointed } from './marks.ts';

/** Полоска встаёт под палец: первые мгновения кнопки не нажимаются. */
const LOCK_MS = 600;
/** Сколько висит сообщение без кнопок. */
const NOTE_MS = 4200;
/** Сколько ещё висит, когда попап над ним закрыли. */
const COVERED_MS = 2200;

/** Клавиши ответов. Цифры заняты списком прокачки. */
const KEYS = ['Q', 'E'];

interface Choice { tag?: string; text: string; note?: string }

export class Toast {
  readonly el = h('div', { class: 'toast', role: 'status', hidden: true });
  private fuse = h('i', { class: 'toast__fuse' });
  private choices: HTMLButtonElement[] = [];
  private showing: EventId | null = null;
  private readyAt = 0;
  private until = 0;
  /** Сообщения, которые пришли, пока на экране событие или прошлое сообщение. */
  private queue: [icon: string, title: string, text: string][] = [];
  /** Картинка сообщения, которое сейчас на экране. */
  private noted = '';
  private onAnswer: (yes: boolean, el: HTMLElement) => void;

  constructor(onAnswer: (yes: boolean, el: HTMLElement) => void) { this.onAnswer = onAnswer; }

  /** Где кончается полоска, точек от верха сцены. 0 — её нет. */
  get bottom(): number { return this.el.hidden ? 0 : this.el.offsetTop + this.el.offsetHeight; }

  /** Событие началось. */
  show(state: GameState): void {
    const { active } = state.events;
    if (!active) return;
    const { id } = active;
    const words = EVENT_TEXTS[id];
    const buttons: Choice[] = [];
    let { text } = words;
    if (id === 'news') {
      const [victory, plain] = NEWS[active.variant % NEWS.length]!;
      buttons.push(
        { tag: words.yes, text: victory, note: `${T.newsDoes}, ${T.costsHidnist(percent(B.NEWS.cost * soften(state)))}` },
        { tag: words.no, text: plain, note: T.givesHidnist(short(hidnistShare(state, B.NEWS.reward))) });
    } else if (words.yes) {
      buttons.push({ text: words.yes });
      if (words.no) buttons.push({ text: words.no });
    }
    if (id === 'shashlyk') text = `${T.shashlykDoes} ${text}`;
    if (id === 'blackout') text = `${T.blackoutDoes(percent(B.BLACKOUT.loss * soften(state)))} ${text}`;
    this.build(id === 'silence' ? 'event_candle' : `event_${id}`, words.title, text, buttons);
    this.showing = id;
    this.el.dataset.event = id;
    this.until = Infinity;
  }

  /** Чем кончилось: без кнопок, само уходит. Несколько подряд ждут друг друга, а событие — даже когда его полоска уже спряталась. */
  note(icon: string, title: string, text: string): void {
    if (!this.el.hidden || this.showing) { this.queue.push([icon, title, text]); return; }
    this.build(icon, title, text, []);
    this.noted = icon;
    this.el.dataset.event = 'note';
    this.until = performance.now() + NOTE_MS;
  }

  /** То, о чём просило сообщение с этой картинкой, уже сделано. */
  forget(icon: string): void {
    this.queue = this.queue.filter(([one]) => one !== icon);
    if (this.noted === icon) this.hide();
  }

  private build(icon: string, title: string, text: string, choices: Choice[]): void {
    this.readyAt = performance.now() + LOCK_MS;
    this.choices = choices.map(({ tag, text: words, note }, i) => {
      const el = h('button', { class: 'toast__go', type: 'button', onclick: () => this.press(i + 1) },
        tag ? h('i', {}, tag) : '', h('b', {}, words), note ? h('small', {}, ...pointed(note)) : '', h('kbd', { 'aria-hidden': 'true' }, KEYS[i]!));
      return el;
    });
    this.el.replaceChildren(
      h('div', { class: 'toast__head' }, h('img', { src: art(icon), alt: '', draggable: 'false' }),
        h('div', {}, h('b', {}, title), text ? h('span', {}, ...pointed(text)) : '')),
      this.choices.length ? h('div', { class: 'toast__choices' }, ...this.choices) : '',
      this.fuse);
    this.fuse.style.transform = 'scaleX(0)';
    this.el.hidden = false;
    replay(this.el, 'is-in');
  }

  /** Кнопка или клавиша Q, E: 1 — первая. */
  press(n: number): void {
    const el = this.choices[n - 1];
    if (el && this.showing && performance.now() > this.readyAt) this.onAnswer(n === 1, el);
  }

  hide(): void {
    this.showing = null;
    this.noted = '';
    this.choices = [];
    this.el.hidden = true;
    const next = this.queue.shift();
    if (next) this.note(...next);
  }

  /** Игра началась заново: старые новости никому не нужны. */
  clear(): void {
    this.queue = [];
    this.hide();
  }

  /** covered — поверх открыт попап или карточка: сообщение их дождётся, иначе его никто не прочтёт. */
  frame(state: GameState, covered: boolean): void {
    if (this.el.hidden) return;
    if (covered) this.until = Math.max(this.until, performance.now() + COVERED_MS);
    const { active } = state.events;
    // Состояние главнее: после «Почати з нуля» или долгого сна события уже нет.
    if (this.showing && active?.id !== this.showing) { this.hide(); return; }
    if (performance.now() > this.until) { this.hide(); return; }
    if (active && this.showing) {
      const whole = active.id === 'silence' ? B.SILENCE.seconds : B.EVENT_SECONDS;
      this.fuse.style.transform = `scaleX(${Math.max(0, active.left / whole).toFixed(3)})`;
      // Про свет решать нечего: прочитал, и хватит.
      if (active.id === 'blackout' && active.left < B.EVENT_SECONDS - 7) this.el.hidden = true;
    }
  }
}
