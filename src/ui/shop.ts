// Список прокачки и цель «Відкрити …».
import * as B from '../data/balance.ts';
import { isFolder, portrait, SCENES, type RowDef, type RowKind } from '../data/scenes.ts';
import { MINI_TEXTS } from '../data/minis.ts';
import { PODIUM, REGION_TEXTS, SCENE_TEXTS, STEP_TEXTS, T } from '../data/texts.ts';
import {
  autoIncome, bulk, canBuy, canReachGoal, critChance, force, goalCost, isLast, isMap, legacyLevels, MAKERS, maxLevel, pointsBoost,
  price, sourceOf, unit, type Points,
} from '../game/economy.ts';
import { miniAhead } from '../game/mini.ts';
import { level, sceneAt, type GameState } from '../game/state.ts';
import { art } from './art.ts';
import { h, replay, setText } from './dom.ts';
import { comma, outOf, percent, power, short } from './format.ts';
import { MapView } from './map.ts';
import { marked } from './marks.ts';

interface Handlers {
  /** times — сколько уровней подряд. */
  buy(row: RowDef, el: HTMLElement, times: number): void;
  /** Открыть следующего героя или сделать шаг на карте. */
  goal(): void;
  /** points — за какими очками идём. */
  goTo(index: number, points?: Points): void;
}

interface RowView {
  row: RowDef;
  /** Место в списке: сама строка и кнопка «×6» над её углом. */
  slot: HTMLElement;
  el: HTMLButtonElement;
  more: HTMLButtonElement;
  moreTimes: HTMLElement;
  moreCost: HTMLElement;
  /** Сколько уровней купит эта кнопка. */
  times: number;
  name: HTMLElement;
  effect: HTMLElement;
  brief: HTMLElement;
  price: HTMLElement;
  level: HTMLElement;
  bar: HTMLElement;
}

/** «/с» не отрывается от числа: после косой черты невидимая склейка. */
const PER_SEC = '/\u2060с';

/** Что изменится после покупки: полно для широкого экрана и коротко для телефона.
 *  Числа считает та же формула, что и игра. {hidnist} и {nezlamnist} — место для значка этих очков, см. marks.ts. */
function effect(state: GameState, index: number, row: RowDef): [wide: string, narrow: string] {
  const scene = sceneAt(state, index);
  const lvl = level(scene, row.kind);
  if (isFolder(row.kind)) {
    const { mult } = B.FOLDERS[row.kind];
    const name = SCENE_TEXTS[index]!.rows[row.kind]?.levels?.[lvl];
    const bite = `{hidnist}−${percent(B.FOLDER_EATS)}`;
    return [`${name ? `${name}: клік` : 'Клік'} ×${comma(mult)}, ${T.hidnist} ${bite}`, `Клік ×${comma(mult)} ${bite}`];
  }
  // Аппетит виден, пока его не убрали: «гідність 💙 −0,1/с».
  const bite = row.eats && level(scene, 'support') === 0
    ? `{hidnist}−${comma(row.eats * (level(scene, 'bodycam') > 0 ? B.BODYCAM_LEAVES : 1))}${PER_SEC}` : '';
  const [eats, nibbles] = bite ? [`, ${T.hidnist} ${bite}`, ` ${bite}`] : ['', ''];
  // Бонусы очков ускоряют и пункты, и волонтеров.
  const drops = (each: number, points: Points) => `+${comma(each * pointsBoost(state, points), 3)}${PER_SEC}`;
  switch (row.kind) {
    case 'dash': {
      const look = SCENE_TEXTS[index]!.rows.dash?.levels?.[lvl];
      return [`${look ? `${look}: ` : ''}клік ×${B.DASH_MULT}${eats}`, `Клік ×${B.DASH_MULT}${nibbles}`];
    }
    case 'offline': {
      const share = percent(B.OFFLINE_SHARE[lvl + 1]!);
      return [`${share} фарму, поки гра закрита`, `${share} без тебе`];
    }
    case 'point': case 'volunteer': {
      const [word, gain] = row.kind === 'point'
        ? ['Незламність', `{nezlamnist}${drops(B.POINT_NEZLAMNIST_PER_SEC, 'nezlamnist')}`]
        : ['Гідність', `{hidnist}${drops(B.VOLUNTEER_HIDNIST_PER_SEC, 'hidnist')}`];
      return [`${word} ${gain}`, gain];
    }
    case 'bodycam': return ['Буси їдять удвічі менше {hidnist}гідності', 'Їсть удвічі менше {hidnist}'];
    case 'support': return ['Буси більше не їдять {hidnist}гідність', 'Більше не їсть {hidnist}'];
    case 'guest': {
      const from = SCENES.findIndex(({ id }) => id === SCENES[index]!.guest);
      return [T.guestDoes(comma(B.GUEST_MULT), SCENE_TEXTS[from]!.whose), T.guestShort(comma(B.GUEST_MULT))];
    }
    case 'concern': return [`${B.CONCERN_WAIT} с не клікаєш: наступний клік ×${B.CONCERN_MULT}`, `${B.CONCERN_WAIT} с тиші: ×${B.CONCERN_MULT}`];
  }
  const after: GameState = {
    ...state,
    scenes: state.scenes.map((s, i) => (i === index ? { ...s, levels: { ...s.levels, [row.kind]: lvl + 1 } } : s)),
  };
  if (row.kind === 'crit') {
    const [now, then] = [percent(critChance(state, index)), percent(critChance(after, index))];
    return [`Шанс кліку ×${B.CRIT_MULT}: ${now} → ${then}`, `×${B.CRIT_MULT}: ${then}`];
  }
  const [value, word, tail] = row.kind === 'click' ? [force, 'Клік', ''] as const : [autoIncome, 'Сам', PER_SEC] as const;
  const [now, then] = [value(state, index) * unit(index), value(after, index) * unit(index)];
  // Прибавку меньше округления видно только с десятыми: 14,1к → 14,6к.
  const digits = power(now) === power(then) ? 1 : 0;
  // На телефоне переносится где угодно, иначе длинное «квнтлн» вытолкнет цену за край карточки.
  return [`${word} ${power(now, digits)} → ${power(then, digits)}${tail}${eats}`, `${word} +${power(then - now).replace('\u00a0', ' ')}${nibbles}`];
}

const written = new WeakMap<Element, string>();
/** Текст строки со значками. Переписывается, только если он другой. */
function setEffect(el: Element, text: string): void {
  if (written.get(el) === text) return;
  written.set(el, text);
  el.replaceChildren(...marked(text));
}

/** Какая клавиша нажимает строку. Стоит в углу картинки, видно только там, где есть мышь. */
const key = (n: number) => h('kbd', { class: 'row__key', 'aria-hidden': 'true' }, String(n));

/** Сколько очков уже есть из нужных. Не хватает — кнопка «Прокачати» ведёт к герою, который их приносит,
 *  а у него самого подсвечивает строку в этом же списке. */
interface NeedView { id: Points; el: HTMLButtonElement; num: HTMLElement; go: HTMLElement; who: HTMLImageElement }

export class Shop {
  readonly el: HTMLElement;
  private list = h('div', { class: 'shop__list' });
  private title = h('b');
  private note = h('span', { class: 'shop__note' });
  private goalPic = h('img', { alt: '', draggable: 'false' });
  private goalName = h('b', { class: 'goal__name' });
  /** «Слів досить»: деньги есть, не хватает очков. На телефоне не помещается. */
  private goalJoke = h('span', { class: 'wide', hidden: true }, `${T.enough} `);
  private goalText = h('span');
  private goalSum = h('span', { class: 'goal__sum' }, this.goalJoke, this.goalText);
  private goalBar = h('i');
  private goalNote = h('small', { class: 'goal__note wide' });
  /** Шаги области: мины, свет, поезд. */
  private goalSteps = h('span', { class: 'goal__steps', hidden: true }, ...B.STEPS.map(() => h('i')));
  private goal: HTMLButtonElement;
  private goalMap = new MapView();
  private needs: NeedView[];
  private empty = h('p', { class: 'shop__empty' }, T.shopEmpty);
  private rows: RowView[] = [];
  /** За какими очками сюда пришли и какой уровень был у их строки. */
  private wanted: { id: Points; view: RowView; from: number } | null = null;
  /** Ярлык над углом этой строки: сколько очков ещё не хватает. */
  private lack = h('span', { class: 'row__lack' });
  private index = -1;
  private handlers: Handlers;

  constructor(handlers: Handlers) {
    this.handlers = handlers;
    this.goal = h('button', { class: 'goal', type: 'button', onclick: () => this.onGoal() },
      h('span', { class: 'goal__pic' }, this.goalPic),
      h('span', { class: 'goal__text' }, h('span', { class: 'goal__top' }, this.goalName, this.goalSteps), h('span', { class: 'goal__bar' }, this.goalBar), this.goalSum, this.goalNote));
    this.needs = (['nezlamnist', 'hidnist'] as const).map((id) => {
      const num = h('b');
      const from = sourceOf(id);
      // lazy: строки очков спрятаны до середины игры, на старте их портретам незачем занимать сеть.
      const who = h('img', { class: 'need__who', loading: 'lazy', src: art(portrait(SCENES[from]!)), alt: '' });
      const go = h('span', { class: 'need__go' }, T.upgrade);
      const el = h('button', {
        class: 'need', type: 'button', hidden: true, title: `${SCENE_TEXTS[from]!.hero} ${T.gives} ${T[id]}`,
        onclick: () => this.handlers.goTo(from, id),
      }, h('img', { class: 'need__icon', src: art(`icon_${id}`), alt: '' }), h('span', { class: 'need__name' }, T[id]), num, go, who);
      return { id, el, num, go, who };
    });
    this.el = h('div', { class: 'shop' },
      h('header', { class: 'shop__head' }, this.title, this.note), this.list,
      h('div', { class: 'goalbox' }, this.goal, h('div', { class: 'needs' }, ...this.needs.map(({ el }) => el))));
  }

  private onGoal(): void {
    if (this.goal.classList.contains('is-done')) this.handlers.goTo(Infinity);
    else if (this.goal.matches('.is-ready, .is-free')) this.handlers.goal();
    else replay(this.goal, 'is-no');
  }

  private build(state: GameState, index: number): void {
    this.index = index;
    this.wanted = null;
    const texts = SCENE_TEXTS[index]!;
    setText(this.title, texts.hero);
    setText(this.goalNote, isMap(index) ? T.regionTakes : T.goalTakes(texts.hero));
    this.rows = SCENES[index]!.rows.map((row, i) => {
      const name = h('b', { class: 'row__name' }, texts.rows[row.kind]?.name ?? row.kind);
      const effectEl = h('span', { class: 'row__effect wide' });
      const brief = h('span', { class: 'row__effect narrow' });
      const priceEl = h('span', { class: 'row__price' });
      const levelEl = h('span', { class: 'row__level', title: T.level });
      const bar = h('i', { class: 'row__bar' });
      const el = h('button', {
        class: 'row', type: 'button', 'data-kind': row.kind,
        onclick: () => {
          if (el.classList.contains('is-can')) this.handlers.buy(row, el, 1);
          else if (!el.classList.contains('is-max')) replay(el, 'is-no');
        },
      },
      h('span', { class: 'row__icon' }, h('img', { src: art(row.icon), alt: '', draggable: 'false' }), levelEl, key(i + 1)),
      name, effectEl, brief, priceEl, bar);
      const moreTimes = h('b');
      const moreCost = h('span', { class: 'wide' });
      const more = h('button', { class: 'row__more', type: 'button', hidden: true, title: `Shift + ${i + 1}`, onclick: () => this.handlers.buy(row, el, view.times) }, moreTimes, moreCost);
      const slot = h('div', { class: 'slot', hidden: !sceneAt(state, index).seen.includes(row.kind) }, el, more);
      const view: RowView = { row, slot, el, more, moreTimes, moreCost, times: 0, name, effect: effectEl, brief, price: priceEl, level: levelEl, bar };
      return view;
    });
    this.list.replaceChildren(this.empty, ...this.rows.map((r) => r.slot));
    const next = SCENES[index + 1];
    if (next) this.goalPic.src = art(portrait(next));
    this.goal.querySelector('.goal__pic')!.replaceChildren(next ? this.goalPic : this.goalMap.el, key(0));
    this.list.scrollTop = 0;
  }

  /** Возвращает строки, которые проявились только что. */
  update(state: GameState): RowKind[] {
    const index = state.view;
    const rebuilt = index !== this.index;
    if (rebuilt) this.build(state, index);
    const scene = sceneAt(state, index);
    const fresh: RowKind[] = [];
    for (const view of this.rows) {
      const { row, el, slot, more } = view;
      if (!scene.seen.includes(row.kind)) { slot.hidden = true; continue; }
      if (slot.hidden) {
        slot.hidden = false;
        if (!rebuilt) { fresh.push(row.kind); replay(el, 'is-new'); }
      }
      const lvl = level(scene, row.kind);
      const maxed = lvl >= maxLevel(row);
      const cost = price(state, index, row);
      const can = !maxed && canBuy(state, index, row);
      el.classList.toggle('is-can', can);
      el.classList.toggle('is-max', maxed);
      el.classList.toggle('is-sale', !maxed && scene.sale > 0);
      const [wide, narrow] = maxed ? [T.max, T.max] : effect(state, index, row);
      const own = state.cases.items.filter(({ kind }) => kind === row.kind);
      const seized = own.filter(({ status }) => status === 'seized').length;
      el.classList.toggle('is-seized', seized > 0);
      el.classList.toggle('has-mark', narrow.includes('{'));
      setEffect(view.effect, seized && maxed ? T.seized(seized, own.length) : wide);
      setEffect(view.brief, seized && maxed ? T.seized(seized, own.length) : narrow);
      // Пробел перед словом обычный: рядом со значком очков длинной цене можно встать в две строки.
      const cash = maxed ? '✓' : short(cost).replace(/\u00a0(?=\D)/, ' ');
      setText(view.price, cash);
      // На телефоне «20,7 скстлн» обычным размером вылезает за край карточки.
      view.el.classList.toggle('is-long', cash.length > 9);
      setText(view.level, lvl ? String(lvl) : '');
      const share = maxed || can ? 0 : state.balance / (cost * unit(index));
      view.bar.style.transform = `scaleX(${share.toFixed(3)})`;
      // Папки берут по одной: у каждого уровня свои слова и своя плёнка. А до первой покупки хватит и одной кнопки.
      const many = can && !isFolder(row.kind) && state.stats.buys > 0 ? bulk(state, index, row) : null;
      view.times = many?.times ?? 0;
      more.hidden = view.times < 2;
      if (!many || more.hidden) continue;
      setText(view.moreTimes, T.bulk(many.times));
      setText(view.moreCost, T.bulkCost(short(many.cost)));
    }
    this.empty.hidden = scene.seen.length > 0;
    this.mark(state);
    this.updateGoal(state, index);
    return fresh;
  }

  /** Пришли сюда за очками: строка, которая их приносит, на виду и подсвечена, пока игрок не уйдёт. */
  want(state: GameState, id: Points): void {
    const view = this.rows.find(({ row }) => row.kind === MAKERS[id]);
    if (!view || view.slot.hidden) return;
    this.wanted = { id, view, from: level(sceneAt(state, this.index), view.row.kind) };
    view.slot.append(this.lack);
    const [box, list] = [view.slot.getBoundingClientRect(), this.list.getBoundingClientRect()];
    this.list.scrollTop += box.top - list.top - (list.height - box.height) / 2;
    this.mark(state);
  }

  /** Зовёт, пока не купили. Дальше только показывает, сколько ещё не хватает. */
  private mark(state: GameState): void {
    if (!this.wanted) return;
    const { id, view: { row, slot }, from } = this.wanted;
    const left = Math.ceil((goalCost(state)?.[id] ?? 0) - state[id]);
    // К нему не приходили, он тут и живёт: ярлык не должен висеть до конца сцены, галочка есть у цели.
    if (left <= 0 && isLast(state, this.index)) {
      slot.classList.remove('is-wanted', 'is-calling');
      this.lack.remove();
      this.wanted = null;
      return;
    }
    slot.classList.toggle('is-wanted', left > 0);
    slot.classList.toggle('is-calling', left > 0 && level(sceneAt(state, this.index), row.kind) === from);
    this.lack.classList.toggle('is-enough', left <= 0);
    setEffect(this.lack, left > 0 ? T.lack(`{${id}}${short(left)}`) : `${T.plenty} {${id}}`);
  }

  private updateGoal(state: GameState, index: number): void {
    const done = !isLast(state, index);
    const cost = done ? null : goalCost(state);
    const ready = !done && canReachGoal(state);
    const total = cost ? cost.price * unit(index) : 0;
    const enough = state.balance >= total;
    this.goal.classList.toggle('is-done', done);
    this.goal.classList.toggle('is-ready', ready);
    this.goal.classList.toggle('is-free', !done && !cost);
    this.goalBar.style.transform = `scaleX(${cost ? Math.min(1, state.balance / total).toFixed(4) : 1})`;

    const lacks: string[] = [];
    for (const { id, el, num, go, who } of this.needs) {
      const need = cost?.[id] ?? 0;
      el.hidden = !need;
      if (!need) continue;
      const met = state[id] >= need;
      if (!met) lacks.push(T.lacksOf[id]);
      const here = sourceOf(id) === index;
      // В первые секунды строки с этими очками ещё нет в списке: показывать нечего.
      const known = !here || sceneAt(state, index).seen.includes(MAKERS[id]);
      setText(num, met ? short(need) : `${short(Math.floor(state[id]))} / ${short(need)}`);
      go.hidden = met || !known;
      who.hidden = met || here;
      el.classList.toggle('is-here', here);
      el.classList.toggle('is-met', met);
      el.classList.toggle('is-short', !met && enough);
      el.disabled = here && go.hidden;
    }

    this.goalJoke.hidden = !lacks.length || !enough;
    const map = isMap(index);
    this.goalSteps.hidden = !map || !cost;
    const enter = SCENE_TEXTS[index + 1]?.enter ?? PODIUM;
    if (done) {
      const last = state.scenes.length - 1;
      setText(this.goalName, SCENE_TEXTS[index + 1]!.hero);
      setText(this.goalText, `${enter.done} →`);
      setText(this.note, `${T.legacyHint} ${SCENE_TEXTS[last]!.whose}`);
      return;
    }
    if (map) this.goalMap.update(state.regions, state.step);
    [...this.goalSteps.children].forEach((el, i) => el.classList.toggle('is-done', i < state.step));
    // Перед следующим героем и на первом шаге области ждёт миниигра: кнопка зовёт в неё.
    const mini = miniAhead(state);
    const game = mini ? MINI_TEXTS[mini] : null;
    const { id: step } = B.STEPS[state.step]!;
    const { name, ready: go } = step === 'mini' ? { name: game?.step?.name, ready: '' } : STEP_TEXTS[step];
    if (!cost) {
      setText(this.goalName, T.mapDone);
      setText(this.goalText, T.mapDoneSum);
    } else {
      setText(this.goalName, map ? name!(REGION_TEXTS[B.REGIONS[state.regions]!.id]) : `${T.open} ${SCENE_TEXTS[index + 1]!.whom}`);
      setText(this.goalText, ready ? game?.ready ?? (map ? go : enter.ready)
        : enough ? T.lacks(lacks.join(` ${T.and} `))
          : outOf(state.balance / unit(index), cost.price, index));
    }
    const levels = legacyLevels(state, index);
    setText(this.note, levels ? `${T.legacy}: +${levels}% до кліку` : T.shop);
  }

  /** Подсветка самой первой покупки. */
  hintFirst(on: boolean): void {
    this.rows[0]?.el.classList.toggle('is-hint', on);
  }

  /** Клавиша 1-9 — строка по порядку. all — сразу столько уровней, на сколько хватит. */
  press(n: number, all: boolean): void {
    const view = this.rows[n - 1];
    if (!view || view.slot.hidden) return;
    view.slot.scrollIntoView({ block: 'nearest' });
    (all && !view.more.hidden ? view.more : view.el).click();
  }

  /** Клавиша 0. */
  pressGoal(): void { this.goal.click(); }

  canBuyCount(): number {
    return this.rows.filter((r) => !r.slot.hidden && r.el.classList.contains('is-can')).length
      + (this.goal.classList.contains('is-ready') ? 1 : 0);
  }

  rebuild(): void { this.index = -1; }
}
