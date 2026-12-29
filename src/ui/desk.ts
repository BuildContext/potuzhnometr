// Стол у края сцены: диктофон, папка под шлагбаумом, газета с викториной и два рычага Зеленского.
// Нажатие открывает бумажку. Что меняется от ответа, решает game/cases.ts, здесь только показ.
import * as B from '../data/balance.ts';
import { CASES, HIMPROM_CARD, LEVER_CARDS, PETTY_CARDS, TAPES, type Card } from '../data/cards.ts';
import { loreOf } from '../data/lore.ts';
import { QUESTIONS, type Question } from '../data/quotes.ts';
import { SCENES } from '../data/scenes.ts';
import { SCENE_TEXTS, T, TAPE_SAID } from '../data/texts.ts';
import {
  answerHimprom, answerPetty, callMontage, canPassLaw, canPause, casesOpen, giveToNabu, hidnistShare, passLaw, pettyMoney,
  pullPause, repealLaw, waitingTape,
} from '../game/cases.ts';
import { FOLDER_SCENE, isMap, unit } from '../game/economy.ts';
import { answerQuiz, pickQuestion, quizWaits } from '../game/events.ts';
import type { CaseItem, GameState } from '../game/state.ts';
import { art } from './art.ts';
import { h, pick, replay, setText } from './dom.ts';
import { clock, duration, full, percent, short, withUnit } from './format.ts';
import { medalsSheet } from './medals.ts';
import { Paper, sourceLink, type Action } from './paper.ts';
import { play } from './sound.ts';

const LEVER_SCENE = SCENES.findIndex(({ id }) => id === 'zelensky');

type ItemId = 'recorder' | 'folder' | 'quiz' | 'back' | 'pause' | 'law';

interface Item {
  id: ItemId;
  el: HTMLButtonElement;
  count: HTMLElement;
  label: HTMLElement;
}

interface Host {
  /** После «Почати з нуля» состояние другое, поэтому не хранится, а спрашивается. */
  state(): GameState;
  /** Бумажка открылась или закрылась. */
  toggled(open: boolean): void;
  /** Слова в облачко. */
  tell(text: string): void;
  /** Вылетает из места нажатия: «+83 гідності». */
  gain(text: string, from: HTMLElement, good: boolean): void;
  save(): void;
}

/** Плёнка этого уровня папки: какой по счёту он куплен, такая и карточка. */
export function tapeCard(state: GameState, item: CaseItem): Card {
  const list = TAPES[item.kind];
  const nth = state.cases.items.filter(({ kind }) => kind === item.kind).indexOf(item);
  return list[Math.min(nth, list.length - 1)]!;
}

const folderName = (kind: B.FolderKind) =>
  (kind === 'himprom' ? '«Хімпром»' : SCENE_TEXTS[FOLDER_SCENE]!.rows[kind]?.name ?? kind);

export class Desk {
  /** На любой сцене, где есть что решать. */
  readonly tray = h('div', { class: 'tray' });
  /** Там, где в играх стоит пауза. Только у Зеленского. */
  readonly levers = h('div', { class: 'levers' });
  readonly paper: Paper;
  private host: Host;
  private items: Item[];
  /** Вопрос держится, пока на него не ответят: закрыть и открыть заново не поможет. */
  private question: Question | null = null;

  constructor(host: Host) {
    this.host = host;
    this.paper = new Paper((open) => host.toggled(open));
    this.items = [
      this.add('quiz', 'tray_quiz', T.quiz, () => this.quiz()),
      this.add('folder', 'case_dynasty', T.folder, () => this.folder()),
      this.add('recorder', 'tray_recorder', T.recorder, () => this.recorder()),
      this.add('back', 'lever_cardboard', T.lawBack, () => this.back()),
      this.add('law', 'lever_cardboard', T.law, () => this.law()),
      this.add('pause', 'lever_pause', T.pause, () => this.pause()),
    ];
  }

  private add(id: ItemId, icon: string, name: string, open: () => void): Item {
    const count = h('b', { class: 'tray__count' });
    const label = h('span', { class: 'tray__label' });
    const el = h('button', { class: `tray__item tray__item--${id}`, type: 'button', hidden: true, title: name, 'aria-label': name, onclick: open },
      h('img', { src: art(icon), alt: '', draggable: 'false' }), count, label);
    (id === 'pause' || id === 'law' ? this.levers : this.tray).append(el);
    return { id, el, count, label };
  }

  /** Возвращает true, если на столе появилось новое. */
  update(): boolean {
    const state = this.host.state();
    const { cases, levers, timers, view } = state;
    const tapes = cases.items.filter(({ status }) => status === 'tape').length;
    const folders = (cases.himprom === 'offer' ? 1 : 0) + (cases.petty ? 1 : 0);
    const onLevers = view === LEVER_SCENE && casesOpen(state);
    let fresh = false;
    for (const { id, el, count, label } of this.items) {
      const [on, n, text] = ((): [boolean, number, string] => {
        switch (id) {
          case 'recorder': return [
            cases.items.length > 0 && (tapes > 0 || view === FOLDER_SCENE || isMap(view)), tapes, T.hours(full(Math.floor(state.stats.recorded))),
          ];
          case 'folder': return [folders > 0, folders, ''];
          case 'quiz': return [quizWaits(state), 0, ''];
          case 'back': return [levers.law > 0, 0, clock(levers.law)];
          case 'law': return [onLevers && canPassLaw(state), 0, ''];
          case 'pause': return [onLevers, 0, timers.pause > 0 ? clock(timers.pause) : levers.pauseIn > 0 ? clock(levers.pauseIn) : ''];
        }
      })();
      if (on && el.hidden) { fresh = true; replay(el, 'is-new'); }
      el.hidden = !on;
      if (!on) continue;
      setText(count, n ? String(n) : '');
      setText(label, text);
      el.classList.toggle('is-calling', n > 0 || id === 'quiz');
      if (id === 'pause') {
        el.classList.toggle('is-held', timers.pause > 0);
        el.classList.toggle('is-off', timers.pause <= 0 && !canPause(state));
      }
    }
    return fresh;
  }

  /** Новая плёнка: диктофон вздрагивает. */
  shake(): void {
    const recorder = this.items.find(({ id }) => id === 'recorder')!;
    replay(recorder.el, 'is-new');
  }

  /* ---------- диктофон ---------- */

  private recorder(): void {
    const state = this.host.state();
    const tape = waitingTape(state);
    if (tape) { this.tape(tape); return; }
    const montages = state.cases.items.filter(({ status }) => status === 'montage');
    this.paper.show({
      icon: 'tray_recorder', label: T.recorder, title: T.hours(full(Math.floor(state.stats.recorded))),
      text: state.levers.law > 0 ? T.tapeHeld : T.tapeQuietText,
      extra: montages.length ? h('ul', { class: 'paper__list' }, h('li', { class: 'paper__caption' }, T.montages), ...montages.map((item) => {
        const give = h('button', {
          type: 'button',
          onclick: () => {
            giveToNabu(state, item);
            play('stamp');
            this.host.save();
            this.recorder();
          },
        }, T.giveUp);
        return h('li', {}, h('img', { src: art(`case_${item.kind}`), alt: '' }),
          h('span', {}, `${folderName(item.kind)}: ${tapeCard(state, item).title}`), give);
      })) : undefined,
      actions: [this.done()],
    });
  }

  private tape(item: CaseItem): void {
    const state = this.host.state();
    const card = tapeCard(state, item);
    const { series, status, stamp } = CASES[item.kind];
    const waiting = state.cases.items.filter((other) => other.status === 'tape').length;
    play('tape');
    this.paper.show({
      icon: `case_${item.kind}`, label: [T.tape, series, waiting > 1 ? T.moreTapes(waiting - 1) : ''].filter(Boolean).join(' · '),
      title: card.title, text: card.text, status, stamp: card.stamp ?? stamp,
      actions: [
        {
          text: T.tapeNabu, note: T.tapeNabuDoes(short(hidnistShare(state, B.TAPE_REWARD))),
          run: (el) => {
            const reward = giveToNabu(state, item);
            this.answered(item, card, pick(TAPE_SAID.nabu), reward ? T.givesHidnist(short(reward)) : '', el, true);
          },
        },
        {
          text: T.tapeMontage, note: T.tapeMontageDoes, bad: true,
          run: (el) => { callMontage(item); this.answered(item, card, pick(TAPE_SAID.montage), '', el, false); },
        },
      ],
    });
  }

  /** Плёнка решена. Ждёт ещё одна — она выходит следом. */
  private answered(item: CaseItem, card: Card, said: string, gain: string, el: HTMLElement, good: boolean): void {
    play('stamp');
    if (gain) this.host.gain(gain, el, good);
    this.host.save();
    const state = this.host.state();
    this.reveal(`case_${item.kind}`, `${T.tape} · ${CASES[item.kind].series}`, card, said, waitingTape(state) ? {
      text: T.nextTape,
      run: () => {
        const next = waitingTape(state);
        if (next) this.tape(next); else this.paper.close();
      },
    } : undefined);
  }

  /** Ответ дан: что вышло и откуда история. До ответа источника на карточке нет, иначе он подсказывает. */
  private reveal(icon: string, label: string, { title, source }: Card, said: string, next: Action = this.done()): void {
    this.paper.show({ icon, label, title, text: said, source, actions: [next] });
  }

  /* ---------- папки, которые приносят сами ---------- */

  private folder(): void {
    const state = this.host.state();
    const { cases } = state;
    if (cases.himprom === 'offer') this.himprom(state);
    else if (cases.petty) this.petty(state, cases.petty);
  }

  private himprom(state: GameState): void {
    const { status, stamp } = CASES.himprom;
    const { title, text } = HIMPROM_CARD;
    const refused = short(hidnistShare(state, B.HIMPROM.reward));
    const answer = (agree: boolean) => (el: HTMLElement) => {
      answerHimprom(state, agree);
      this.settle('case_himprom', HIMPROM_CARD, agree ? T.himpromTaken : T.himpromRefused, agree ? T.costsHidnist(percent(B.HIMPROM.cost)) : T.givesHidnist(refused), el, !agree);
    };
    this.paper.show({
      icon: 'case_himprom', label: T.folder, title, text, status, stamp,
      actions: [
        { text: T.himpromYes, note: `${T.incomeFor(B.HIMPROM.mult, duration(B.HIMPROM.seconds))}, ${T.costsHidnist(percent(B.HIMPROM.cost))}`, bad: true, run: answer(true) },
        { text: T.himpromNo, note: T.givesHidnist(refused), run: answer(false) },
      ],
    });
  }

  private petty(state: GameState, id: B.PettyId): void {
    const card = PETTY_CARDS[id];
    const refused = short(hidnistShare(state, B.PETTY.reward));
    const money = withUnit(pettyMoney(state) / unit(state.view), state.view);
    const answer = (take: boolean) => (el: HTMLElement) => {
      answerPetty(state, take);
      this.settle(`case_${id}`, card, take ? T.pettyTaken : T.pettyRefused, take ? T.costsHidnist(percent(B.PETTY.cost)) : T.givesHidnist(refused), el, !take);
    };
    this.paper.show({
      icon: `case_${id}`, label: T.folder, title: card.title, text: card.text,
      actions: [
        { text: T.pettyYes, note: `+${money}, ${T.costsHidnist(percent(B.PETTY.cost))}`, bad: true, run: answer(true) },
        { text: T.pettyNo, note: T.givesHidnist(refused), run: answer(false) },
      ],
    });
  }

  private settle(icon: string, card: Card, said: string, gain: string, el: HTMLElement, good: boolean): void {
    play('stamp');
    this.host.gain(gain, el, good);
    this.host.save();
    this.reveal(icon, T.folder, card, said);
  }

  /* ---------- «Було чи вигадали?» ---------- */

  private quiz(): void {
    const state = this.host.state();
    if (!this.question || state.quiz.asked.includes(this.question.id)) this.question = pickQuestion(state, Math.random);
    const { question } = this;
    if (!question) return;
    const answer = (believed: boolean) => (el: HTMLElement) => {
      const points = answerQuiz(state, question, believed);
      const right = believed === !!question.source;
      this.question = null;
      play(right ? 'full' : 'stamp');
      if (points) this.host.gain(T.givesHidnist(short(points)), el, true);
      this.host.save();
      this.paper.show({
        icon: 'tray_quiz', label: T.quiz, title: right ? T.quizRight : T.quizWrong,
        text: question.source ? `${T.quizReal} ${question.about ?? ''}` : T.quizFake, source: question.source,
        actions: [this.done()],
      });
    };
    this.paper.show({
      icon: 'tray_quiz', label: T.quiz, title: question.text,
      actions: [{ text: T.quizTrue, run: answer(true) }, { text: T.quizFalse, run: answer(false) }],
    });
  }

  /* ---------- рычаги ---------- */

  private pause(): void {
    const state = this.host.state();
    if (state.timers.pause > 0) { this.host.tell(T.pauseSaid); return; }
    if (!canPause(state)) { this.host.tell(T.pauseIn(duration(state.levers.pauseIn))); return; }
    this.lever('pause', T.pauseYes, T.pauseDoes, T.pauseTag, () => { pullPause(state); return T.pauseSaid; });
  }

  private law(): void {
    const state = this.host.state();
    if (canPassLaw(state)) this.lever('law', T.lawYes, T.lawDoes, undefined, () => { passLaw(state); return T.lawSaid; });
  }

  private lever(id: 'pause' | 'law', text: string, note: string, stamp: string | undefined, pull: () => string): void {
    const { stats, levers } = this.host.state();
    const card = LEVER_CARDS[id];
    const icon = id === 'pause' ? 'lever_pause' : 'lever_cardboard';
    // Рычаг дёргают не раз: источник отдельным листом выходит только впервые, потом он сразу на карточке.
    const known = id === 'pause' ? stats.paused > 0 : levers.lawUsed;
    this.paper.show({
      icon, label: T.lever, title: card.title, text: card.text, source: known ? card.source : undefined, stamp,
      actions: [
        {
          text, note, bad: true,
          run: () => {
            const said = pull();
            play('stamp');
            this.host.save();
            if (!known) { this.reveal(icon, T.lever, card, said); return; }
            this.paper.close();
            this.host.tell(said);
          },
        },
        { text: T.leave, run: () => this.paper.close() },
      ],
    });
  }

  private back(): void {
    // Что вышло и что об этом сказать, экран заметит сам: закон кончается и без кнопки.
    repealLaw(this.host.state());
    this.host.save();
  }

  /* ---------- «Звідки це все» ---------- */

  /** Всё, на что игрок уже ответил и о чём прочитал у вещей: чужие факты без источника не оставляем, но и не подсказываем. */
  sources(): void {
    const state = this.host.state();
    const { cases, stats, levers, quiz, lore } = state;
    const seen: { title: string; text: string; source: Card['source'] }[] = [
      ...cases.items.filter(({ status }) => status !== 'quiet' && status !== 'tape').map((item) => tapeCard(state, item)),
      ...(cases.himprom === 'taken' || cases.himprom === 'refused' ? [HIMPROM_CARD] : []),
      ...cases.pettyDone.map((id) => PETTY_CARDS[id]),
      ...(stats.paused > 0 ? [LEVER_CARDS.pause] : []),
      ...(levers.lawUsed ? [LEVER_CARDS.law] : []),
      ...QUESTIONS.flatMap(({ id, text, about, source }) => (source && quiz.asked.includes(id) ? [{ title: text, text: about ?? '', source }] : [])),
      ...lore.flatMap((id) => loreOf(id) ?? []),
    ];
    this.paper.show({
      icon: 'event_news', label: T.sources, title: T.sourcesTitle, long: true,
      text: seen.length ? T.sourcesNote : T.sourcesEmpty,
      extra: h('ul', { class: 'paper__facts' }, ...seen.map(({ title, text, source }) =>
        h('li', {}, h('b', {}, title), text ? h('span', {}, text) : '', sourceLink(source)))),
      actions: [this.done()],
    });
  }

  /** Страница медалей из меню. */
  medals(): void { this.paper.show({ ...medalsSheet(this.host.state()), actions: [this.done()] }); }

  private done(): Action {
    return { text: T.got, run: () => this.paper.close() };
  }
}
