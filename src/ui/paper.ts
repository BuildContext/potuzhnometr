// Бумажка поверх игры: плёнка, папка, викторина, рычаг, список источников.
// Пока она открыта, кликать нельзя, автофарм идёт. Закрыть можно и не решив: дело подождёт.
import type { Source } from '../data/cards.ts';
import { T } from '../data/texts.ts';
import { art } from './art.ts';
import { h, replay } from './dom.ts';
import { pointed } from './marks.ts';

export interface Action {
  text: string;
  /** Что будет, мелко под словами кнопки. */
  note?: string;
  /** Соблазн красный, остальное жёлтое. */
  bad?: boolean;
  run(el: HTMLElement): void;
}

export interface Sheet {
  icon: string;
  /** Строка над заголовком: «Плівка · Міндічгейт». */
  label: string;
  title: string;
  text?: string;
  /** Чем дело кончилось на сегодня. */
  status?: string;
  stamp?: string;
  source?: Source;
  extra?: Node;
  actions: Action[];
  /** Список: заголовок мельче, прокрутка внутри. */
  long?: boolean;
}

/** Бумажка встаёт под палец: второй тап по инерции ничего не решает. */
const LOCK_MS = 450;

/** Ссылка на источник. Страница чужая, поэтому о нашей ей знать нечего. */
export const sourceLink = ({ name, date, url }: Source) =>
  h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, `${name}, ${date}`);

export class Paper {
  readonly el = h('div', { class: 'paper', hidden: true, role: 'dialog', 'aria-modal': 'true', tabindex: -1 });
  private box = h('div', { class: 'paper__box' });
  private readyAt = 0;
  private onToggle: (open: boolean) => void;

  constructor(onToggle: (open: boolean) => void) {
    this.onToggle = onToggle;
    this.el.append(this.box);
    // Тап мимо бумажки — то же, что «Потім».
    this.el.addEventListener('click', (e) => { if (e.target === this.el) this.later(); });
    this.el.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.later(); });
  }

  get open(): boolean { return !this.el.hidden; }

  show({ icon, label, title, text, status, stamp, source, extra, actions, long }: Sheet): void {
    const fresh = this.el.hidden;
    this.readyAt = performance.now() + LOCK_MS;
    this.el.setAttribute('aria-label', title);
    this.box.className = `paper__box${long ? ' is-long' : ''}`;
    this.box.replaceChildren(
      h('button', { class: 'paper__close', type: 'button', 'aria-label': T.later, title: T.later, onclick: () => this.later() }),
      h('header', { class: 'paper__head' }, h('img', { src: art(icon), alt: '', draggable: 'false' }),
        h('div', {}, h('small', {}, label), h('h2', {}, title))),
      h('div', { class: 'paper__body' },
        text ? h('p', { class: 'paper__text' }, text) : '',
        status ? h('p', { class: 'paper__status' }, status) : '',
        source ? h('p', { class: 'paper__source' }, `${T.source}: `, sourceLink(source)) : '',
        extra),
      stamp ? h('span', { class: 'paper__stamp', 'aria-hidden': 'true' }, stamp) : '',
      actions.length ? h('div', { class: `paper__actions${actions.some(({ note }) => note) ? ' has-notes' : ''}` }, ...actions.map((action) => {
        const el = h('button', {
          class: `paper__go${action.bad ? ' is-bad' : ''}`, type: 'button',
          onclick: () => { if (performance.now() > this.readyAt) action.run(el); },
        }, h('b', {}, action.text), action.note ? h('small', {}, ...pointed(action.note)) : '');
        return el;
      })) : '');
    this.el.hidden = false;
    replay(this.box, 'is-in');
    this.el.focus({ preventScroll: true });
    if (fresh) this.onToggle(true);
  }

  close(): void {
    if (this.el.hidden) return;
    this.el.hidden = true;
    this.onToggle(false);
  }

  private later(): void {
    if (performance.now() > this.readyAt) this.close();
  }
}
