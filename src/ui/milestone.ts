// Большие моменты карты: область вернулась и финал в Крыму. Автофарм под ними идёт, кликать нельзя.
import { REGIONS, SEASON_MULT } from '../data/balance.ts';
import { SCENES } from '../data/scenes.ts';
import { ENDING_TEXTS, REGION_TEXTS, SEASONS, T } from '../data/texts.ts';
import { ENDINGS, lastSeason } from '../game/endings.ts';
import { MEDALS } from '../game/medals.ts';
import type { EndingId, GameState } from '../game/state.ts';
import { art, faceOf } from './art.ts';
import { calm, h, replay, setText } from './dom.ts';
import { duration, full, plural } from './format.ts';
import { MapView } from './map.ts';
import { drawCard, realTime, share } from './share.ts';
import { play } from './sound.ts';
import { cut, noMouth, recite } from './voice.ts';

/** Кнопки оживают не сразу: азартный клик их не проскочит. */
const LOCK_MS = 1100;
/** Через сколько после появления цифры начинают мигать и сколько мигают, прежде чем таймер покажет 0. */
const SPIN_AFTER = 500;
const SPIN_MS = 2800;
/** Когда вступает голос: на карточке области — после сигнала, в финале — пока мигают цифры, чтобы кончить раньше фанфар. */
const SAY_AFTER = { region: 1200, final: 350 };

interface Choice {
  text: string;
  /** Что будет, мелко под словами кнопки. */
  note?: string;
  /** Не главная: помельче. */
  minor?: boolean;
  /** Окно остаётся открытым. */
  stays?: boolean;
  run(el: HTMLButtonElement): void;
}

export class Milestone {
  readonly el = h('div', { class: 'milestone', hidden: true, role: 'dialog', 'aria-modal': 'true' });
  private map = new MapView();
  private button: HTMLButtonElement | null = null;
  private readyAt = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];

  get open(): boolean { return !this.el.hidden; }

  /** Пробел. */
  press(): void {
    if (performance.now() > this.readyAt) this.button?.click();
  }

  private later(ms: number, run: () => void): void { this.timers.push(setTimeout(run, ms)); }

  /** Возвращает кнопки: их место в карточке решает тот, кто показывает. lock — сколько они ещё не нажимаются. */
  private show(name: string, label: string, lock: number, choices: Choice[], ...inside: (Node | string)[]): HTMLButtonElement[] {
    this.readyAt = performance.now() + lock;
    const buttons = choices.map(({ text, note, minor, stays, run }) => {
      const el = h('button', {
        class: minor ? 'milestone__minor' : 'curtain__go', type: 'button',
        onclick: () => {
          if (performance.now() < this.readyAt) return;
          if (!stays) this.hide();
          run(el);
        },
      }, text, note ? h('small', {}, note) : '');
      return el;
    });
    this.el.className = `milestone milestone--${name}`;
    this.el.setAttribute('aria-label', label);
    this.el.replaceChildren(...inside);
    this.el.hidden = false;
    this.later(lock, () => this.el.classList.add('is-ready'));
    return buttons;
  }

  /** Слова и картинка того, кто их произносит: навигатор или репродуктор. Без by строка обычная. */
  private said(text: string, by?: string): HTMLElement {
    return h('p', { class: `milestone__said${by ? ' is-aloud' : ''}` }, by ? h('img', { src: art(by), alt: '', draggable: 'false' }) : '', h('span', {}, text));
  }

  hide(): void {
    if (this.open) cut();
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.el.hidden = true;
    this.button = null;
  }

  /** Область только что вернулась: state уже после последнего шага. */
  region(state: GameState, onDone: () => void): void {
    const { id } = REGIONS[state.regions - 1]!;
    const text = REGION_TEXTS[id];
    const left = REGIONS.length - state.regions;
    this.map.update(state.regions - 1, 2);
    const [go] = this.show('region', T.regionTop, LOCK_MS, [{ text: T.regionButton, run: onDone }]);
    this.button = go!;
    this.el.append(h('div', { class: 'milestone__card' },
      h('img', { class: 'milestone__emblem', src: art(`emblem_${id}`), alt: '', draggable: 'false' }),
      h('p', { class: 'milestone__top' }, T.regionTop), h('h2', {}, text.title),
      h('div', { class: 'milestone__map' }, this.map.el),
      this.said(text.said, text.by),
      h('p', { class: 'milestone__gain' }, left ? `${T.regionGain}. ${T.regionLeft(left)}` : T.regionLast), go!));
    this.later(calm.matches ? 0 : 520, () => { this.map.update(state.regions); play('stamp'); });
    if (text.by) this.later(SAY_AFTER.region, () => recite(`border_${id}`, noMouth));
  }

  /** ending — чем кончился этот круг. again — начать новый, stay — остаться на карте. */
  final(state: GameState, ending: EndingId, again: () => void, stay: () => void): void {
    const { stats, season } = state;
    const { word, zero } = SEASONS[season]!;
    const next = Math.min(season + 1, lastSeason);
    const digits = h('span', { class: 'flap' }, T.timerNumber);
    const unit = h('b', {}, word);
    const stop = () => { setText(digits, '0'); setText(unit, zero); };
    const tile = (name: string, value: string) => h('li', {}, h('b', {}, value), h('span', {}, name));
    const times = (n: number) => `${full(n)} ${plural(n, ['раз', 'рази', 'разів'])}`;
    // Компания делится пополам, по сторонам от карточки: --i — который от края. На телефоне все в ряд под ней: --k — который по счёту.
    const faces = SCENES.slice(0, -1).flatMap(({ silent }, i) => (silent ? [] : [faceOf(state, i)]));
    const half = Math.ceil(faces.length / 2);
    const crowd = h('div', { class: 'final__crowd', 'aria-hidden': 'true', style: `--n: ${faces.length}` }, ...faces.map((face, k) => h('img', {
      class: k < half ? '' : 'is-right', src: art(face), alt: '', draggable: 'false', style: `--k: ${k}; --i: ${k < half ? k : faces.length - 1 - k}`,
    })));
    // Рисуется заранее: меню «Поделиться» открывают только сразу после нажатия.
    const card = drawCard(state, ending);
    card.catch(() => {});
    const { title, how } = ENDING_TEXTS[ending];
    const grows = SEASON_MULT[next]! / SEASON_MULT[season]!;
    // Пробелом кликают всю игру, поэтому новый круг им не начать: всё с нуля должно быть нарочно.
    const [go, boast, home] = this.show('final', title, calm.matches ? LOCK_MS : SPIN_AFTER + SPIN_MS, [
      { text: T.finalButton(season, SEASONS[next]!.word), note: grows > 1 ? T.finalNote(times(grows)) : T.finalSame, run: again },
      {
        text: T.share, minor: true, stays: true,
        run: (el) => {
          setText(el, T.shareSaving);
          share(card, T.shareText(word, realTime(state))).then((sent) => setText(el, sent ? T.share : T.shareSaved), () => { el.hidden = true; });
        },
      },
      { text: T.finalStay, minor: true, run: stay },
    ], h('img', { class: 'final__bg', src: art(`final_${ending}`), alt: '', draggable: 'false' }), crowd);
    const unseen = ENDINGS.filter((id) => !state.endings.includes(id));
    this.el.append(h('div', { class: 'milestone__card' },
      h('img', { class: 'milestone__emblem', src: art('emblem_crimea'), alt: '', draggable: 'false' }),
      h('div', { class: 'final__timer' }, h('small', {}, T.timerTop), h('span', {}, digits, unit)),
      this.said(T.finalSaid, 'satnav'), h('h2', {}, title), h('p', { class: 'milestone__said' }, how),
      h('ul', {},
        tile(T.finalReal(word), realTime(state)), tile(T.finalPromised, times(stats.promises)),
        tile(T.finalClicks, times(stats.clicks)), tile(T.finalShifts, times(state.offersTaken)),
        // Этого могло и не быть.
        stats.recorded >= 1 ? tile(T.finalRecorded, T.hours(full(Math.floor(stats.recorded)))) : '',
        stats.paused > 0 ? tile(T.finalPaused, duration(stats.paused)) : '',
        state.quiz.asked.length ? tile(T.finalQuiz, `${state.quiz.right} з ${state.quiz.asked.length}`) : '',
        tile(T.finalMedals, `${state.medals.length} з ${MEDALS.length}`)),
      h('p', { class: 'final__which' }, h('b', {}, T.finalWhich(state.endings.length, ENDINGS.length)),
        ...unseen.map((id) => h('span', {}, T.finalHint(ENDING_TEXTS[id].title, ENDING_TEXTS[id].hint)))),
      go!, h('div', { class: 'milestone__row' }, boast!, home!)),
    h('img', { class: 'final__table', src: art('cafe_table'), alt: '', draggable: 'false' }));
    this.later(SAY_AFTER.final, () => recite('border_final', noMouth));
    if (calm.matches) { stop(); return; }
    // Всю игру табло возвращалось к 2-3. Теперь доходит до нуля.
    for (let ms = 0; ms < SPIN_MS; ms += 110) {
      this.later(SPIN_AFTER + ms, () => { setText(digits, `${Math.ceil(Math.random() * 9)}-${Math.ceil(Math.random() * 9)}`); replay(digits, 'is-flip'); play('flap'); });
    }
    this.later(SPIN_AFTER + SPIN_MS, () => { stop(); replay(digits, 'is-zero'); play('fanfare'); });
  }
}
