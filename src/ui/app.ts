// Связывает логику с экраном: ввод, игровой цикл, подсказки, сохранение.
import * as B from '../data/balance.ts';
import { MINI, MINI_TEXTS } from '../data/minis.ts';
import { SCENES, type RowDef } from '../data/scenes.ts';
import { CATCH_TEXTS, EVENT_TEXTS, inSeason, isPromise, MEDAL_TEXTS, REGION_TEXTS, SCENE_TEXTS, SEASONS, STEP_LEFT, STEP_TEXTS, T, type SceneText } from '../data/texts.ts';
import {
  age, buyMany, catchIt, click, concerned, makeOffer, offline, openingSummary, openNext, repair, takeBonus, takeStep, tick, type Loot,
} from '../game/actions.ts';
import {
  autoRate, canOpenNext, canTakeStep, force, goalCost, hasLeft, hasSomethingToBuy, isLast, isMap, needle,
  pendingBonuses, scaleRange, soften, unit, wearStage, worn, type Points,
} from '../game/economy.ts';
import { markEnding, newSeason } from '../game/endings.ts';
import { answerEvent, tickEvents, type EventNews } from '../game/events.ts';
import { clearField } from '../game/field.ts';
import { newMedals } from '../game/medals.ts';
import { easeOf, failMini, miniAhead, passMini, triesLeft } from '../game/mini.ts';
import { deserialize, SAVE_KEY, serialize } from '../game/save.ts';
import { lastScene, level, newGame, sceneAt, type BonusId, type GameState, type Timers } from '../game/state.ts';
import { art, heroOf, lookOf, voiceOf } from './art.ts';
import { BonusPopup } from './bonus.ts';
import { Curtain } from './curtain.ts';
import { Desk } from './desk.ts';
import { h, pick, replay, setText } from './dom.ts';
import { clock, comma, duration, percent, power, short, withUnit } from './format.ts';
import { Flyer } from './flyer.ts';
import { Fx } from './fx.ts';
import { Hud } from './hud.ts';
import { LoreNote } from './lore.ts';
import { Menu } from './menu.ts';
import { Milestone } from './milestone.ts';
import { Mini } from './mini.ts';
import { GAMES } from './minis/index.ts';
import { hush, still, tune, wakeMusic } from './music.ts';
import { isPair, partsOf } from './puppet.ts';
import { isHere, ready } from './ready.ts';
import { RepairButton } from './repair.ts';
import { Shop } from './shop.ts';
import { hushMumble, play, playVoice, soundAllowed, type VoiceEvent } from './sound.ts';
import { Stage } from './stage.ts';
import { Toast } from './toast.ts';
import { canGreet, cast, castGuest, chatter, cut, greet, noMouth, recite, reciting, sayLine, talking, voiceFrame } from './voice.ts';

/** Заставка нового героя вступает после фанфар, мс. */
const AFTER_FANFARE = 1200;
/** Дольше этого приветствие не ждут: телефон мог приостановить звук посреди записи. */
const GREET_MAX_MS = 9000;
/** Столько стоит у карты каждый гость, мс. */
const GUEST_MS = 45_000;
/** Картинки следующего гостя не приехали: столько ещё стоит прежний, мс. */
const GUEST_LATE_MS = 4000;
/** На телефоне подсказка у портрета закрывает сцену: висит столько, мс. */
const TIP_MS = 6000;
/** Та же цифра в только что вставшем попапе — ещё инерция, если прошло меньше, мс. */
const DIGIT_MS = 1500;
/** Дольше этого без единого кадра — значит, страницу усыпили, и считаем её закрытой. */
const ASLEEP_AFTER = 120;
const SPARKS = ['#eda62b', '#d4482d', '#fff4da', '#8d9247'];
const PARTY = ['#eda62b', '#d4482d', '#fff4da', '#8d9247', '#40698c'];
/** Телефон, стоя или лёжа: места мало. Те же условия, что в styles.css. */
const phone = matchMedia('(max-aspect-ratio: 9/10), (max-height: 520px)');
/** Временное на всех сценах: значок и что оно делает с доходом. word — если не с доходом. */
const TIMED: { id: keyof Timers; icon: string; mult: number; word?: string }[] = [
  { id: 'caught', icon: 'fly_jar', mult: B.CATCH.mult, word: T.caught },
  { id: 'victory', icon: 'event_news', mult: B.NEWS.mult },
  { id: 'shashlyk', icon: 'event_shashlyk', mult: B.SHASHLYK.mult },
  { id: 'sapper', icon: 'mine_found', mult: B.FIELD.mult },
  { id: 'himprom', icon: 'case_himprom', mult: B.HIMPROM.mult },
  { id: 'pause', icon: 'lever_pause', mult: B.PAUSE.mult },
  { id: 'blackout', icon: 'event_blackout', mult: 0 },
];

export class App {
  state: GameState;
  /** Открыта ради расстановки вещей в ?dev, src/ui/place.ts. */
  readonly stage = new Stage();
  private fx = new Fx();
  private curtain = new Curtain();
  private milestone = new Milestone();
  private mini = new Mini();
  /** Чьи картинки уже везут: миниигра перед ближайшей целью. */
  private ahead: B.MiniId | null = null;
  private flyer = new Flyer((name, el) => this.caught(name, el));
  private hud: Hud;
  private shop: Shop;
  private bonus: BonusPopup;
  private menu: Menu;
  private panel: HTMLElement;
  private tab: HTMLButtonElement;
  private tabCount = h('b');
  private rushLeft = h('span');
  private rush = h('span', { class: 'buff buff--rush', hidden: true }, h('span', { class: 'wide' }, 'Кліки '), this.rushLeft);
  private freshLeft = h('span');
  private fresh = h('span', { class: 'buff buff--fresh', hidden: true },
    h('img', { loading: 'lazy', src: art('tool_wrench'), alt: '' }), h('span', { class: 'wide' }, T.fresh), this.freshLeft);
  private sale = h('span', { class: 'buff buff--sale', hidden: true });
  private still = h('span', { class: 'buff buff--still', hidden: true }, h('span', { class: 'wide' }, `${T.concern} `), `×${B.CONCERN_MULT}`);
  /** На узкой сцене только пустое сердце и число: слова закрыли бы предел шкалы. */
  private shame = h('span', { class: 'buff buff--shame', hidden: true, title: T.shame },
    h('img', { src: art('icon_hidnist'), alt: '' }), h('span', { class: 'wide' }, `${T.shame} `), `×${comma(B.SHAME_SHARE)}`);
  private timed = TIMED.map(({ id, icon, mult, word = T.income }) => {
    const value = h('span', { class: 'buff__value' });
    const left = h('span', { class: 'buff__left' });
    const el = h('span', { class: `buff buff--${id}`, hidden: true },
      h('img', { loading: 'lazy', src: art(icon), alt: '' }), h('span', { class: 'wide' }, mult ? word : T.noLight), value, left);
    return { id, mult, el, value, left };
  });
  private desk = new Desk({
    state: () => this.state,
    toggled: (open) => { if (open) this.block(true); else this.resume(); },
    tell: (text) => this.tell(text),
    gain: (text, from, good) => this.gain(text, from, good),
    save: () => this.save(),
  });
  private toast = new Toast((yes, el) => this.answer(yes, el));
  /** Листок у вещи, на которую нажали: откуда шутка. */
  private lore = new LoreNote(this.stage, (id) => { if (!this.state.lore.includes(id)) this.state.lore.push(id); });
  private wrench = new RepairButton(() => this.repair());
  /** Что экран уже показал: сколько вышло плёнок и действовал ли закон. */
  private tapes: number;
  private lawOn: boolean;
  private last = performance.now();
  private slowIn = 0;
  private shownView = -1;
  /** К кому игрок уже пошёл, но картинки той сцены ещё едут. −1 — никуда. */
  private heading = -1;
  private wasPending = 0;
  /** Раньше этого момента попап не встаёт: сначала видно, как стрелку зашкалило. */
  private offerAt = 0;
  private autoCarry = 0;
  private autoShown = 0;
  private lastClick = 0;
  /** Какой цифрой покупали в последний раз и когда. */
  private lastDigit = -1;
  private digitAt = -Infinity;
  private lastPhrase = -Infinity;
  private lastShout = -Infinity;
  /** Реплика, которая ждёт, пока дочитают прошлую. clip — её запись. */
  private waiting: { text: string; event: VoiceEvent; clip?: string } | null = null;
  /** Следующие слова в окне бонуса, пока звучат прошлые: навигатора — после гостя у карты, о коте — после реплики героя. */
  private queued: (() => void) | null = null;
  private untilPhrase = 0;
  /** У карты за трибуной по очереди все, кого игрок открыл. turns — сколько раз каждый там уже говорил. */
  private guest = 0;
  private turns: number[] = [];
  /** Кто выходит к карте вне очереди: вернулась область, о которой ему есть что сказать. −1 — никто. */
  private called = -1;
  private guestAt = Infinity;
  private bag: string[] = [];
  private said = '';
  private tipAfter = Infinity;
  /** Когда убрать подсказку. Infinity — висит, пока к герою не зайдут. */
  private tipUntil = -Infinity;
  /** До первого касания браузер звук не даёт: заставка ждёт его, и другие реплики её не обгоняют. */
  private met = false;
  private introAt = Infinity;
  /** Герой здоровается: окно с бонусом и события ждут, пока он не договорит. */
  private greeting = false;
  /** Раньше этого приветствие не прочитать, даже если записи нет. */
  private greetUntil = -Infinity;
  /** До этого момента стрелку нового героя двигает только он сам. Infinity — завеса ещё закрыта. */
  private ownUntil = -Infinity;

  constructor(root: HTMLElement) {
    const saved = deserialize(this.read(), Date.now());
    this.state = saved?.state ?? newGame();
    this.tapes = this.state.cases.tapes;
    this.lawOn = this.state.levers.law > 0;

    this.hud = new Hud((i) => this.goTo(i));
    this.shop = new Shop({
      buy: (row, el, times) => this.buy(row, el, times),
      goal: () => {
        if (!isMap(this.state.view)) this.openNext();
        else if (this.state.regions < B.REGIONS.length) this.takeStep();
        else this.finale(true);
      },
      goTo: (index, points) => this.goTo(Math.min(index, lastScene(this.state)), points),
    });
    this.bonus = new BonusPopup((id, el) => this.takeBonus(id, el), () => this.nextOffer());
    this.tab = h('button', {
      class: 'panel__tab', type: 'button', 'aria-label': T.shop,
      onclick: () => root.classList.toggle('is-folded'),
    }, h('span', { class: 'panel__arrow' }), this.tabCount);
    this.panel = h('aside', { class: 'panel' }, this.tab, this.shop.el);
    this.menu = new Menu(() => this.restart(newGame()), () => this.desk.sources(), () => this.desk.medals());
    this.stage.buffs.append(this.rush, this.fresh, ...this.timed.map(({ el }) => el), this.sale, this.still, this.shame);
    this.stage.side.append(this.desk.tray);
    this.stage.add(this.wrench.el, this.flyer.el, this.desk.levers, this.lore.ask, this.lore.el, this.toast.el);
    root.append(this.stage.el, this.hud.el, this.menu.el, this.panel, this.bonus.el, this.desk.paper.el, this.mini.el, this.milestone.el, this.fx.el, this.curtain.el);

    this.listen();
    if (saved && saved.away > 60) this.wokeUp(saved.away);
    this.showScene();
    const { hello, by } = this.words(this.state.view);
    this.tell(hello, by);
    void soundAllowed.then(() => this.meet());
    this.hints();
    this.finale();

    requestAnimationFrame(this.frame);
    // Пока вкладка в фоне, кадров нет, но таймер жив: автофарм продолжает идти.
    setInterval(() => { if (document.hidden) this.step(); }, 1000);
    setInterval(() => this.save(), 10_000);
  }

  /* ---------- ввод ---------- */

  private listen(): void {
    // Мышью звук можно включить на нажатии, а пальцем только на отпускании: слушаем и то и другое.
    for (const name of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) {
      addEventListener(name, wakeMusic, { capture: true, passive: true });
    }
    const { el } = this.stage.gauge;
    // pointerdown, а не click: отклик сразу под пальцем, и каждый палец считается отдельно.
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      this.stage.gauge.press(true);
      this.tap(e.clientX, e.clientY);
    });
    for (const name of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
      el.addEventListener(name, () => this.stage.gauge.press(false));
    }
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;
        if (this.curtain.active) { this.curtain.press(); return; }
        if (this.milestone.open) { this.milestone.press(); return; }
        if (this.mini.open) { this.mini.press(); return; }
        if (this.bonus.open) { this.bonus.space(); return; }
        if (this.desk.paper.open) return;
        this.bonus.press();
        this.stage.gauge.press(true);
        const box = el.getBoundingClientRect();
        this.tap(box.left + box.width * (0.35 + Math.random() * 0.3), box.top + box.height * 0.3);
        return;
      }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.mini.open) { if (this.mini.key(e.code)) e.preventDefault(); return; }
      const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
      if (digit) this.digit(Number(digit[1]), e.shiftKey);
      else if (this.paused || this.curtain.active) return;
      else if (e.code === 'KeyQ' || e.code === 'KeyE') this.toast.press(e.code === 'KeyQ' ? 1 : 2);
      else if (e.code === 'KeyR') this.repair();
    });
    addEventListener('keyup', (e) => {
      if (e.code !== 'Space') return;
      // Иначе пробел нажмёт ещё и кнопку, на которой остался фокус.
      e.preventDefault();
      this.stage.gauge.press(false);
      this.mini.release();
    });
    addEventListener('pointerdown', (e) => {
      if (!this.bonus.open) this.bonus.press(e);
    }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); else this.step(); });
    addEventListener('pagehide', () => this.save());
  }

  /** Цифра. В попапе выбирает карточку, в игре покупает строку списка по порядку, 0 — цель. all — на всё, что хватает. */
  private digit(n: number, all: boolean): void {
    const now = performance.now();
    if (this.bonus.open) {
      // Этой же цифрой только что покупали: это инерция, а не выбор.
      if (n === this.lastDigit && now - this.digitAt < DIGIT_MS) { this.digitAt = now; this.bonus.hold(); }
      this.bonus.key(n);
      return;
    }
    if (this.paused || this.curtain.active || document.querySelector('.away')) return;
    this.lastDigit = n;
    this.digitAt = now;
    this.bonus.press();
    if (n) this.shop.press(n, all); else this.shop.pressGoal();
  }

  private tap(x: number, y: number): void {
    if (this.curtain.active || this.paused) return;
    const { state, stage } = this;
    const fill = needle(state, state.view);
    // Хвилина мовчання: клик считается, но никто не шумит.
    const { silent } = this;
    const { gain, crit: lucky, concern } = click(state, Math.random);
    // Накопленное занепокоєння бьёт так же громко, как крит, только синим.
    const crit = lucky || concern;
    const compact = innerWidth < 700;
    stage.gauge.kick(crit ? 2.2 : 1);
    stage.warm();
    this.fx.word(x, y - 26, `+${power(gain * unit(state.view))}`, (crit ? 56 : 34) * (compact ? 0.78 : 1), concern ? '#a9dcf5' : crit ? '#ffc34d' : '#fff4da', crit);
    // У сейфа на ×10 вместо искр летят купюры.
    const slit = crit && !silent ? stage.safe.slit : null;
    if (slit) this.fx.bills(slit.x, slit.top, slit.bottom, stage.gauge.el.clientWidth * 0.12);
    else this.fx.burst(x, y, crit ? 26 : 4, SPARKS, crit ? 1.3 : 0.6);
    this.hud.bump();
    stage.raise(crit ? 3.4 : 1);
    if (silent) {
      play('click', fill);
      stage.hero.nod(0.5);
      return;
    }
    if (crit) {
      play('crit');
      stage.blast();
      stage.gauge.jolt();
      stage.hero.crit();
      this.shout();
    } else {
      play('click', fill);
      stage.hero.nod(1);
    }
    this.phrase(crit);
    this.hints();
  }

  /** Выкрик на крите, крупно над прибором. */
  private shout(): void {
    const now = performance.now();
    if (now - this.lastShout < B.SPEECH_HOLD_MS) return;
    this.lastShout = now;
    const { stage } = this;
    const box = stage.gauge.el.getBoundingClientRect();
    const text = inSeason(pick(this.words(this.state.view).crit), this.state.season);
    // Длинный выкрик мельче: он не должен уйти за край сцены.
    const size = Math.min(innerWidth < 700 ? 27 : 42, (stage.el.clientWidth - 24) / (text.length * 0.74));
    this.fx.word(box.left + box.width / 2, box.top - 4, text, size, '#ff8a5c', true);
    this.speak('crit', text);
  }

  /** Медленный клик — фраза каждый раз, быстрые — примерно на каждый пятый, и не раньше, чем дочитают прошлую. */
  private phrase(crit: boolean): void {
    if (!this.met) { setTimeout(() => this.meet(), 500); return; }
    const now = performance.now();
    const fast = now - this.lastClick < 650;
    this.lastClick = now;
    this.untilPhrase--;
    if (crit || this.waiting || now - this.lastPhrase < B.SPEECH_HOLD_MS || (fast && this.untilPhrase > 0)) return;
    this.untilPhrase = 4 + Math.floor(Math.random() * 3);
    if (!this.bag.length) {
      this.bag = [...this.words(this.speaker).phrases].sort(() => Math.random() - 0.5);
      // Новый круг не должен начаться с только что сказанного.
      if (this.bag.at(-1) === this.said) this.bag.reverse();
    }
    this.say(this.bag.pop()!, 'phrase');
  }

  /** Прошлая реплика держится не меньше SPEECH_HOLD_MS. Новая ждёт своей очереди, и ждёт только последняя, но записанную
   *  слова без записи не вытесняют. */
  private say(text: string, event: VoiceEvent, clip?: string): void {
    if (!text || this.silent) return;
    if (performance.now() - this.lastPhrase < B.SPEECH_HOLD_MS || reciting()) {
      if (clip || !this.waiting?.clip) this.waiting = { text, event, clip };
      return;
    }
    this.tell(text);
    if (!clip || !recite(clip, this.stage.hero.mouth)) this.speak(event, text);
  }

  /** Слова в облачко сразу, без очереди и бубнежа. by — говорит не герой, а эта вещь. */
  private tell(words: string, by?: string): void {
    const text = inSeason(words, this.state.season);
    this.waiting = null;
    this.said = words;
    this.lastPhrase = performance.now();
    if (isPromise(text)) this.state.stats.promises++;
    // На секунду дольше паузы: пока игрок кликает, фраза сменяется новой, а облачко не мигает.
    this.stage.say(text, B.SPEECH_HOLD_MS / 1000 + 1, by);
  }

  /** Первое касание: звук разрешён, герой здоровается. А если касание пришлось на попап, его реплику не перебивает. */
  private meet(): void {
    if (this.met) return;
    this.met = true;
    if (this.paused) return;
    // Слова приветствия уже стоят в облачке: без записи повторять их незачем.
    if (isMap(this.state.view)) this.introduce(); else this.greets();
    this.hearOut();
  }

  /** Окно и события подождут, пока герой не договорит. read — сколько мс его слова стоят, даже если записи нет. */
  private hearOut(read = 0): void {
    this.greeting = true;
    this.greetUntil = performance.now() + read;
  }

  /** Новый герой вышел к трибуне. Сначала здоровается, и только потом окна и события. */
  private comeOut(): void {
    const now = performance.now();
    this.ownUntil = now + B.OWN_START_SECONDS * 1000;
    const sounds = canGreet(this.voiceAt(this.state.view));
    this.hearOut(B.SPEECH_HOLD_MS + (sounds ? AFTER_FANFARE : 0));
    if (!sounds) { this.introduce(); return; }
    this.introAt = now + AFTER_FANFARE;
    // До заставки герой молчит.
    this.lastPhrase = now;
  }

  /** Сцена открылась: герой здоровается, а карту открывает навигатор. */
  private introduce(): void {
    const { view } = this.state;
    const { hello, by } = this.words(view);
    if (!isMap(view)) { if (!this.greets()) this.say(hello, 'hello'); return; }
    if (this.silent) return;
    this.tell(hello, by);
    sayLine(this.voiceAt(view), 'intro', noMouth);
    // Договорил — слово берёт гость.
    this.guestSpeaks();
  }

  /** Звучит заставка героя, а нет её — любая из реплик. false — записей нет или звук выключен. */
  private greets(): boolean {
    const said = this.silent ? null : greet(this.voiceAt(this.speaker), this.nextLine(this.speaker), this.stage.hero.mouth);
    if (!said) return false;
    const { hello, onBonus } = this.words(this.speaker);
    this.tell(said === 'intro' ? hello : onBonus[said - 1]!);
    return true;
  }

  /** Какая реплика прозвучит на ближайшем попапе. Они идут по кругу: 1, 2, 3, 4 и снова 1. */
  private nextLine(scene: number): number {
    return sceneAt(this.state, scene).offers % (this.words(scene).onBonus.length || 1) + 1;
  }

  /** Чья очередь говорить: герой сцены, а у карты — гость. Номер сцены. */
  private get speaker(): number { return this.speakerAt(this.state.view); }

  private speakerAt(view: number): number { return isMap(view) ? this.guest : view; }

  /** Кто выйдет к карте следующим. Кто речей не произносит, у карты не выступает. */
  private get guestNext(): number {
    if (this.called >= 0) return this.called;
    let next = this.guest;
    do next = (next + 1) % lastScene(this.state); while (SCENES[next]!.silent);
    return next;
  }

  /** К карте выходит следующий, как только приедут его картинки. */
  private nextGuest(): void {
    const next = this.guestNext;
    if (!isHere(this.partsAt(next)) && performance.now() < this.guestAt + GUEST_LATE_MS) return;
    // Позвали из-за области: с неё и начинает.
    if (next === this.called) this.turns[next] = 0;
    this.called = -1;
    this.guest = next;
    this.guestAt = performance.now() + GUEST_MS;
    this.bag = [];
    this.castVoices();
    if (this.stage.dress(this.who, this.look())) this.stage.hero.enter();
    this.callGuest();
    this.guestSpeaks();
  }

  /** Гость говорит по кругу всё, что у него есть о карте, а потом здоровается. О том, что ещё не вернули, молчит. */
  private guestSpeaks(): void {
    const { guest, turns } = this;
    const { onMap = [], mapSince, hello } = this.words(guest);
    const lines = !mapSince || this.state.regions > B.REGIONS.findIndex(({ id }) => id === mapSince) ? onMap : [];
    const turn = turns[guest] ?? 0;
    turns[guest] = turn + 1;
    const n = turn % (lines.length + 1);
    if (n < lines.length) this.say(lines[n]!, 'hello', `${this.voiceAt(guest)}_map_${n + 1}`);
    else if (!this.greets()) this.say(hello, 'hello');
  }

  /** Чьи записи качать первыми. */
  private castVoices(): void {
    const { view } = this.state;
    if (isMap(view)) castGuest(this.voiceAt(view), this.voiceAt(this.guest), this.voiceAt(this.guestNext));
    else cast(this.voiceAt(view), this.nextLine(view), this.voiceAt(view + 1));
  }

  /** Следующего гостя везут, пока говорит нынешний. */
  private callGuest(): void {
    if (isMap(this.state.view)) void ready(this.partsAt(this.guestNext));
  }

  /** Картинки гостя карты: у неё место на одного, за двоих говорит первый. */
  private partsAt(index: number): string[] {
    const hero = heroOf(this.state, index);
    const look = lookOf(this.state, index);
    return partsOf(hero, isPair(look) ? hero : look);
  }

  private speak(event: VoiceEvent, text: string): void {
    // Шкала полна, и сейчас встанет окно: его реплика оборвала бы эту на полуслове.
    if (talking() || this.silent || pendingBonuses(this.state, this.state.view)) return;
    if (chatter(this.voiceAt(this.speaker), this.stage.hero.mouth)) return;
    playVoice(event, this.who, text, this.stage.hero.mouth);
  }

  /** Чья кукла сейчас на сцене. */
  private get who(): string { return heroOf(this.state, this.speaker); }

  /** С чего начинаются имена его записей. */
  private voiceAt(index: number): string { return voiceOf(this.state, index); }

  /** Слова героя. За пустым креслом Міндіча говорит телефон, а у каждого из партнёров слова свои. */
  private words(index: number): SceneText {
    const text = sceneText(index);
    return { ...text, ...(text.gone && hasLeft(this.state) ? text.gone : text.cast?.[heroOf(this.state, index)]) };
  }

  /* ---------- покупки и бонусы ---------- */

  private buy(row: RowDef, el: HTMLElement, times: number): void {
    const { state, who } = this;
    const bought = buyMany(state, state.view, row, times);
    if (!bought) return;
    // Купил сразу несколько — слова от последнего.
    const lvl = level(sceneAt(state, state.view), row.kind) - 1;
    play('buy');
    replay(el, 'is-bought');
    const box = el.querySelector('.row__icon')!.getBoundingClientRect();
    this.fx.burst(box.left + box.width / 2, box.top + box.height / 2, Math.min(40, 9 + bought * 3), SPARKS, bought > 1 ? 1 : 0.75);
    const said = sceneText(state.view).rows[row.kind]?.said ?? [];
    const line = row.kind === 'dash' || row.kind === 'offline' ? said[lvl] ?? '' : said[lvl % (said.length || 1)] ?? '';
    if (this.who === who) this.say(line, 'buy'); else this.takeOver(line);
    // В новом образе герой выходит к трибуне заново.
    if (this.stage.dress(this.who, this.look())) this.stage.hero.enter();
    if (row.kind === 'dash') {
      this.stage.hero.laugh(1200);
      this.stage.blast();
      const face = this.stage.gauge.el.getBoundingClientRect();
      this.fx.burst(face.left + face.width / 2, face.top, 40, PARTY, 1.4);
    }
    this.update();
    this.hints();
  }

  /** На трибуне другой партнёр: прежний умолкает, а этот, как приедет, здоровается и говорит о покупке. */
  private takeOver(line: string): void {
    const { who } = this;
    this.bag = [];
    this.waiting = null;
    this.castVoices();
    void ready(this.partsAt(this.speaker)).then(() => {
      if (this.who !== who || this.paused) return;
      this.lastPhrase = -Infinity;
      if (!this.greets()) this.say(this.words(this.speaker).hello, 'hello');
      this.say(line, 'buy');
      this.hearOut(B.SPEECH_HOLD_MS);
    });
  }

  private repair(): void {
    const { state, stage } = this;
    if (this.paused || this.curtain.active || !wearStage(sceneAt(state, state.view))) return;
    if (!repair(state, state.view)) { this.wrench.refuse(); return; }
    play('repair');
    this.toast.forget('tool_wrench');
    const box = stage.gauge.el.getBoundingClientRect();
    this.fx.burst(box.left + box.width / 2, box.top + box.height * 0.45, 30, SPARKS, 1.2);
    stage.gauge.jolt();
    stage.announce(T.repaired(B.REPAIR.mult));
    this.say(sceneText(state.view).repair.said, 'buy');
    this.save();
    this.update();
  }

  private offerBonus(): void {
    const { state, bonus } = this;
    if (this.paused || this.curtain.active || this.heading >= 0 || document.querySelector('.away')) return;
    if (!makeOffer(state, state.view, Math.random)) return;
    const { onBonus: lines, by } = this.words(state.view);
    const n = this.nextLine(state.view) - 1;
    sceneAt(state, state.view).offers++;
    bonus.show(state, state.view, this.who, lines[n], by);
    this.block(true);
    const line = lines[n];
    if (!line) return;
    const speak = () => {
      // Гость у карты ещё не сказал своё: скажет, когда окно закроют.
      const next = this.waiting?.clip ? this.waiting : null;
      this.tell(line, by);
      this.waiting = next;
      const mouth = by ? noMouth : (open: boolean) => { bonus.mouth(open); this.stage.hero.mouth(open); };
      // Записи пока нет — герой бубнит, а навигатор молчит.
      if (!sayLine(this.voiceAt(state.view), n + 1, mouth) && !by) playVoice('hello', this.who, line, mouth);
    };
    // Того, кто у карты уже говорит, окно не ждёт, но и не обрывает.
    if (by && reciting()) this.queued = speak; else speak();
  }

  /** Открыт попап бонуса, бумажка, миниигра, карточка области или финал. */
  private get paused(): boolean { return this.bonus.open || this.milestone.open || this.mini.open || this.desk.paper.open; }

  private get silent(): boolean { return this.state.events.active?.id === 'silence'; }

  /** Под попапом нельзя ни кликать, ни покупать. Автофарм при этом идёт. */
  private block(on: boolean): void {
    for (const el of [this.stage.el, this.hud.el, this.menu.el, this.panel]) el.inert = on;
    if (!on) return;
    this.lore.hide();
    this.head(-1);
    this.stage.gauge.press(false);
    // Числа лежат на холсте поверх всего: на карточке им делать нечего.
    this.fx.clearWords();
  }

  private takeBonus(id: BonusId, el: HTMLElement): void {
    const { state } = this;
    const box = el.getBoundingClientRect();
    const scene = sceneAt(state, state.view);
    const stage = wearStage(scene);
    const taken = takeBonus(state, state.view, id, Math.random);
    if (!taken) return;
    play('shift');
    if (wearStage(scene) > stage) this.broke();
    this.fx.burst(box.left + box.width / 2, box.top + box.height / 2, 22, SPARKS, 1);
    this.wasPending = pendingBonuses(state, state.view);
    if (taken.loot) this.showLoot(taken.loot); else this.nextOffer();
    this.update();
  }

  /** Бонус выбран. Заполнено несколько шкал подряд — окно остаётся, меняются только карточки. */
  private nextOffer(): void {
    const { state, bonus } = this;
    if (makeOffer(state, state.view, Math.random)) { bonus.deal(state, state.view); return; }
    bonus.hide();
    this.block(false);
    this.stage.announce(T.shifted);
    // Успела заполниться ещё одна: чуть погодя, чтобы увидеть сдвиг.
    this.offerAt = performance.now() + 700;
  }

  /** Что сделал кот. Сохраняем сразу: перезагрузкой не переиграть. */
  private showLoot(loot: Loot): void {
    const { view } = this.state;
    this.save();
    this.bonus.reveal(view, loot);
    play('meow', loot.good ? 1 : 0);
    play(loot.good ? 'full' : 'crack');
    if (loot.good) this.fx.confetti(PARTY);
    const { onCat } = this.words(view);
    if (onCat) this.queued = () => this.bonus.say(onCat[loot.good ? 'good' : 'bad']);
  }

  /** Прибор сломался сильнее. Кто ещё ни разу не чинил, тому на последней стадии сказано, что делать. */
  private broke(): void {
    const { state } = this;
    play('crack');
    if (worn(state, state.view) === 1 || state.scenes.some(({ repairs }) => repairs)) return;
    this.toast.note('tool_wrench', T.wornOut, T.wornOutText(percent(B.WEAR.loss)));
  }

  /* ---------- сцены ---------- */

  private look(view = this.state.view): string {
    const index = this.speakerAt(view);
    const look = lookOf(this.state, index);
    // У карты места на одного: за двоих говорит первый.
    return isMap(view) && isPair(look) ? heroOf(this.state, index) : look;
  }

  /** Картинки сцены, на которую идём. Ждать их недолго, а без сети — не дольше нескольких секунд. */
  private fetch(view: number): Promise<void> {
    return this.stage.fetch(this.state, view, heroOf(this.state, this.speakerAt(view)), this.look(view));
  }

  private showScene(): void {
    const { state } = this;
    this.shownView = state.view;
    this.lore.hide();
    this.head(-1);
    this.guestAt = isMap(state.view) ? performance.now() + GUEST_MS : Infinity;
    this.stage.setScene(state.view, this.who, this.look());
    this.stage.stock(state);
    this.callGuest();
    // За завесой прежняя музыка только стихает, новая вступит вместе с героем.
    if (!this.curtain.active) tune(state.view);
    this.castVoices();
    this.introAt = Infinity;
    this.greeting = false;
    this.bag = [];
    this.waiting = null;
    this.lastPhrase = -Infinity;
    this.bonus.hide();
    this.milestone.hide();
    this.mini.hide();
    this.flyer.dress(SCENES[state.view]!.flies);
    this.desk.paper.close();
    this.block(false);
    this.wasPending = pendingBonuses(state, state.view);
    this.offerAt = performance.now() + 600;
    this.hud.snap(state);
    this.update();
  }

  /** Куда идём: на портрете крутится кольцо, пока картинки едут. */
  private head(index: number): void {
    this.heading = index;
    this.hud.wait(index);
  }

  /** Сцена меняется целиком и только когда готова: до этого стоит прежняя, и в неё можно играть.
   *  points — идём за этими очками: строка, которая их приносит, будет подсвечена. */
  private goTo(index: number, points?: Points): void {
    const { state } = this;
    if (index > lastScene(state) || this.curtain.active) return;
    this.head(index === state.view ? -1 : index);
    if (this.heading < 0) {
      // Эти очки приносит он сам: идти некуда, только показать строку.
      if (points) this.shop.want(state, points);
      return;
    }
    void this.fetch(index).then(() => {
      // Пока ехали, игрок передумал, открыл карточку или нового героя.
      if (this.heading !== index) return;
      this.arrive(index);
      if (points) this.shop.want(state, points);
    });
  }

  private arrive(index: number): void {
    const { state } = this;
    const back = index < state.view;
    state.view = index;
    this.showScene();
    replay(this.stage.el, back ? 'from-left' : 'from-right');
    play('reveal');
    const lines = this.words(index).back;
    // Окно уже ждёт: здоровается герой его репликой, иначе она оборвала бы приветствие.
    if (pendingBonuses(state, index)) this.lastPhrase = performance.now();
    // К карте вернулись: маршрут уже построен, говорит тот, кто у неё стоит.
    else if (isMap(index)) this.guestSpeaks();
    else if (this.greets()) this.hearOut();
    else if (lines.length) this.say(pick(lines), 'hello');
    if (index < lastScene(state)) this.untip();
  }

  /** Кнопка цели. Сначала миниигра нынешнего героя, потом завеса и следующий. */
  private openNext(): void {
    const { state } = this;
    if (!canOpenNext(state) || this.paused || this.curtain.active) return;
    const id = miniAhead(state);
    if (id) this.exam(id, (prize) => this.welcomeNext(prize)); else this.welcomeNext();
  }

  /** prize — поле разминировано начисто: минута втрое большего дохода пойдёт, когда новый герой уже на месте. */
  private welcomeNext(prize = false): void {
    const { state } = this;
    const from = state.view;
    this.lore.hide();
    this.stage.hero.laugh(900);
    cut();
    hush();
    this.head(-1);
    void this.curtain.run(openingSummary(state), from, this.fetch(from + 1), () => {
      openNext(state, true);
      this.ownUntil = Infinity;
      this.save();
      this.showScene();
    }, () => {
      tune(state.view);
      this.stage.gauge.sweep();
      this.stage.hero.enter();
      this.fx.confetti(PARTY);
      this.comeOut();
      this.tipAfter = state.stats.seconds + 25;
      if (prize) { state.timers.sapper = B.FIELD.seconds; this.stage.announce(T.tripled(B.FIELD.mult)); this.update(); }
    });
  }

  /** Миниигра поверх сцены: три попытки, а потом сгорает то, что стоит на кону. onPassed(true) — поле разминировано, за него награда. */
  private exam(id: B.MiniId, onPassed: (prize: boolean) => void): void {
    const { state } = this;
    const last = lastScene(state);
    const tries = triesLeft(state, id);
    let clean = tries === B.MINI.tries;
    cut();
    hushMumble();
    this.block(true);
    this.mini.start(id, {
      tries, ease: easeOf(state, id), skip: state.season > 0,
      // Сохраняем сразу: перезагрузкой попытку не вернуть.
      missed: () => {
        clean = false;
        const { left, burnt } = failMini(state, id);
        this.save();
        this.update();
        return { left, burnt: withUnit(burnt / unit(last), last) };
      },
      passed: (skipped) => {
        passMini(state, id);
        this.resume();
        const prize = id === 'field' && !skipped;
        if (prize) clearField(state, clean);
        onPassed(prize);
      },
      closed: (burnt) => {
        this.resume();
        this.update();
        if (burnt) this.say(pick(MINI.ashes), 'hello');
      },
    });
  }

  /** Шаг области: миниигра, свет, поезд. С поездом она дома, а после последней — финал. */
  private takeStep(): void {
    const { state } = this;
    if (this.paused || this.curtain.active || !canTakeStep(state)) return;
    const id = miniAhead(state);
    if (id) this.exam(id, () => this.stepTaken(id)); else this.stepTaken();
  }

  private stepTaken(mini?: B.MiniId): void {
    const { state } = this;
    const { id } = B.REGIONS[state.regions]!;
    const { title, by } = REGION_TEXTS[id];
    const step = takeStep(state, !!mini);
    if (!step) return;
    this.save();
    cut();
    this.stage.hero.laugh(1500);
    this.update();
    if (mini) {
      this.stepDone(GAMES[mini].icon, MINI_TEXTS[mini].step!.done, `${title}: ${STEP_LEFT}`);
      return;
    }
    // Последнюю область объявляет вокзал, у него вместо фанфар свой сигнал.
    play(step === 'train' && by === 'horn' ? 'chime' : 'fanfare');
    this.fx.confetti(PARTY);
    if (step === 'light') { this.stage.blast(); this.stepDone('map_light', STEP_TEXTS.light.done, `${title}: ${STEP_TEXTS.light.left}`); return; }
    this.block(true);
    // Область дома: слово берёт следующий, а если о ней есть кому сказать, то он.
    this.called = SCENE_TEXTS.findIndex(({ mapSince }) => mapSince === id);
    this.callGuest();
    this.milestone.region(state, () => {
      this.resume();
      this.guestAt = performance.now();
      this.finale();
    });
  }

  /** Полоска после шага: что готово и что осталось. */
  private stepDone(icon: string, done: string, left: string): void {
    this.toast.note(icon, done, left);
    this.save();
    this.update();
  }

  /** Все области дома: кава в Крыму, одна из трёх. Показывается, пока игрок не решит, что дальше, а потом по просьбе. */
  private finale(again = false): void {
    const { state } = this;
    if (this.paused || (state.free && !again) || state.regions < B.REGIONS.length) return;
    cut();
    hush();
    this.block(true);
    const ending = markEnding(state);
    this.medals();
    this.save();
    this.milestone.final(state, ending, () => {
      this.restart(newSeason(state));
      this.fx.confetti(PARTY);
      play('fanfare');
      this.stage.gauge.sweep();
      this.stage.announce(`${T.timerNumber} ${SEASONS[this.state.season]!.word}`);
    }, () => {
      state.free = true;
      this.save();
      tune(state.view);
      this.resume();
      this.fx.confetti(PARTY);
      this.hud.flip();
    });
  }

  /** Новые медали. Одна — с названием, несколько сразу — одной полоской. */
  private medals(): void {
    const fresh = newMedals(this.state);
    if (!fresh.length) return;
    const [first] = fresh;
    // На телефоне полоска ложится на лицо героя, поэтому там она в две строки. За что медаль, написано в меню.
    if (fresh.length === 1) this.toast.note(first!.icon, T.medalNew(MEDAL_TEXTS[first!.id].title), phone.matches ? T.medalGain : `${MEDAL_TEXTS[first!.id].text}. ${T.medalGain}`);
    else this.toast.note('medal', T.medalsNew(fresh.length), T.medalsWhere);
    play('event');
  }

  /** Поймал то, что летело мимо. */
  private caught(name: string, from: HTMLElement): void {
    if (this.paused || this.curtain.active) return;
    catchIt(this.state);
    const box = from.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    play('full');
    this.fx.burst(x, y, 34, PARTY, 1.2);
    this.fx.word(x, y, CATCH_TEXTS[name] ?? '', innerWidth < 700 ? 30 : 44, '#ffc34d', true);
    this.stage.hero.jump(0.7);
    this.update();
  }

  /* ---------- события, плёнки, закон ---------- */

  /** Что случилось за этот шаг. */
  private react(news: EventNews[]): void {
    const { state, stage, toast } = this;
    for (const item of news) {
      switch (item.what) {
        case 'start':
          toast.show(state);
          if (item.id === 'silence') this.hold(true);
          else play(item.id === 'blackout' ? 'dark' : 'event');
          break;
        case 'gone': toast.hide(); this.hold(false); break;
        case 'silence':
          this.gain(T.givesHidnist(short(item.points)), toast.el, true);
          toast.hide();
          this.hold(false);
          break;
        case 'light': toast.note('event_blackout', EVENT_TEXTS.blackout.done!, `+${short(item.points)} ${T.lacksOf.nezlamnist}`); break;
        case 'fly': this.flyer.fly(SCENES[state.view]!.flies, state.stats.caught === 0); break;
        case 'bill':
          toast.note('event_shashlyk', EVENT_TEXTS.shashlyk.done!, `−${withUnit(item.amount / unit(state.view), state.view)}`);
          play('stamp');
          break;
      }
    }
    stage.dark(state.timers.blackout > 0);
  }

  /** Хвилина мовчання началась или прошла. */
  private hold(on: boolean): void {
    this.stage.silence(on);
    if (!on) return;
    this.lore.hide();
    this.waiting = null;
    cut();
    hushMumble();
    still(B.SILENCE.seconds);
  }

  private answer(yes: boolean, from: HTMLElement): void {
    const { state, toast } = this;
    const id = state.events.active?.id;
    const got = answerEvent(state, yes, Math.random);
    if (!id || !got) return;
    const [points, kind] = got.hidnist ? [got.hidnist, 'hidnist'] as const : [got.nezlamnist ?? 0, 'nezlamnist'] as const;
    const text = got.money ? `+${withUnit(got.money / unit(state.view), state.view)}`
      : points ? `${points > 0 ? '+' : '−'}${short(Math.abs(points))} ${T.lacksOf[kind]}` : '';
    play(yes ? 'buy' : 'reveal');
    // Чем бы ни кончилась встреча, итог один.
    if (id === 'beaver') { toast.hide(); toast.note('event_beaver', EVENT_TEXTS.beaver.done!, text); }
    else { if (text) this.gain(text, from, points > 0); toast.hide(); }
    this.save();
    this.update();
  }

  /** Очки вылетают оттуда, где игрок ответил. */
  private gain(text: string, from: HTMLElement, good: boolean): void {
    const box = from.getBoundingClientRect();
    this.fx.word(box.left + box.width / 2, box.top + box.height / 2, text, innerWidth < 700 ? 21 : 30, good ? '#a9dcf5' : '#ff8a5c', true);
  }

  /** Вышла плёнка. Міндіч остаётся на месте: уезжает он только в Монако, после своей миниигры. */
  private tapeOut(): void {
    this.tapes = this.state.cases.tapes;
    play('tape');
    this.desk.shake();
  }

  /** Незалежність повернули: сами или по кнопке. */
  private lawOver(): void {
    this.lawOn = false;
    const tapes = this.state.cases.tapes - this.tapes;
    this.toast.note('lever_cardboard', T.lawBackSaid, T.lawOver(tapes));
    play('fanfare');
  }

  /** Карточка закрыта, попап бонуса следом за ней не ловит второй тап. */
  private resume(): void {
    this.block(false);
    this.offerAt = performance.now() + 700;
  }

  /* ---------- цикл ---------- */

  /** Двигает время. Возвращает прошедшие секунды для анимаций. */
  private step(now = performance.now()): number {
    const dt = Math.max(0, (now - this.last) / 1000);
    this.last = Math.max(this.last, now);
    if (dt > ASLEEP_AFTER) this.wokeUp(dt);
    else {
      tick(this.state, dt, this.paused, now < this.ownUntil);
      this.react(tickEvents(this.state, dt, this.busy, Math.random));
    }
    return Math.min(dt, 0.1);
  }

  /** Ответить на событие сейчас нельзя, поэтому они ждут. */
  private get busy(): boolean {
    return this.paused || this.curtain.active || this.greeting || document.hidden || !!document.querySelector('.away');
  }

  private frame = (now: number): void => {
    // По часам экрана, а не по своим: тогда всё, что летит, проходит за кадр одинаковый путь.
    const dt = this.step(now);
    const { state, stage } = this;
    if (state.view !== this.shownView) this.showScene();
    const i = state.view;
    const scene = sceneAt(state, i);
    const pending = pendingBonuses(state, i);
    const over = pending > 0 || !isLast(state, i);
    stage.gauge.set(needle(state, i), over, scaleRange(scene.shifts, i), scene.earned / unit(i));
    stage.gauge.frame(dt, now / 1000);
    if (now > this.introAt) { this.introAt = Infinity; this.introduce(); }
    voiceFrame();
    if (reciting()) stage.holdWords();
    else if (this.queued) {
      const speak = this.queued;
      this.queued = null;
      // Окно закрыли раньше, чем гость договорил, — слова навигатора опоздали.
      if (this.bonus.open) speak();
    }
    if (this.greeting && this.introAt === Infinity && now > this.greetUntil && (!reciting() || now > this.greetUntil + GREET_MAX_MS)) {
      this.greeting = false;
      // Между приветствием и окном — вдох.
      this.offerAt = Math.max(this.offerAt, now + 500);
    }
    stage.frame(dt, now / 1000);
    this.hud.frame(state, dt, this.mini.open || this.curtain.active);
    this.fx.frame(dt);
    this.bonus.frame(pending);
    this.toast.frame(state, this.paused || this.curtain.active);
    this.flyer.frame(this.paused || this.curtain.active || this.silent, () => this.toast.bottom);
    this.mini.frame(dt, now / 1000);
    this.showAuto(dt);
    if (!this.paused && !this.silent) {
      if (now > this.guestAt && !this.curtain.active && !talking()) this.nextGuest();
      if (pending > this.wasPending && isLast(state, i)) this.scaleFilled();
      // Игрок читает подпись к вещи или герой ещё здоровается: окно подождёт.
      const soon = pending > 0 && !this.lore.open;
      if (soon && !this.greeting && performance.now() > this.offerAt) this.offerBonus();
      // Окно вот-вот встанет: новую фразу его реплика оборвала бы на полуслове.
      else if (this.waiting && !soon) this.say(this.waiting.text, this.waiting.event, this.waiting.clip);
    }
    this.wasPending = pending;
    this.slowIn -= dt;
    if (this.slowIn <= 0) { this.slowIn = 0.12; this.update(); this.hints(); }
    requestAnimationFrame(this.frame);
  };

  private scaleFilled(): void {
    if (this.curtain.active) return;
    const box = this.stage.gauge.el.getBoundingClientRect();
    play('full');
    this.stage.hero.jump();
    this.stage.hero.laugh(800);
    this.fx.burst(box.left + box.width / 2, box.top + box.height * 0.3, 30, SPARKS, 1.2);
    this.offerAt = performance.now() + B.BONUS_AFTER_MS;
  }

  /** Автофарм виден: герой сам «нажимает» прибор, из него вылетают числа поменьше. */
  private showAuto(dt: number): void {
    const { state } = this;
    const i = state.view;
    this.autoShown -= dt;
    this.autoCarry += autoRate(state, i) * dt;
    if (this.autoCarry < 1) return;
    this.autoCarry %= 1;
    if (this.autoShown > 0 || this.curtain.active || document.hidden || this.silent) return;
    this.autoShown = 0.28;
    const box = this.stage.gauge.el.getBoundingClientRect();
    const side = Math.random() < 0.5 ? 0.08 : 0.92;
    // Холст с числами лежит поверх попапа и листка: на их слова они сыпаться не должны.
    if (!this.paused && !this.lore.open) this.fx.word(box.left + box.width * side, box.top + box.height * 0.35, `+${power(force(state, i) * unit(i))}`, innerWidth < 700 ? 15 : 19, '#d9cf9a');
    this.stage.gauge.kick(0.28);
    this.stage.hero.strike(0.45);
    this.stage.raise(0.3);
  }

  private update(): void {
    const { state } = this;
    const i = state.view;
    this.hud.update(state);
    if (this.shop.update(state).length) play('reveal');
    // Сначала закон: вместе с ним выходит всё, что он держал.
    if (this.lawOn && state.levers.law <= 0) this.lawOver();
    else if (!this.lawOn && state.levers.law > 0) { this.lawOn = true; play('cardboard'); }
    if (state.cases.tapes > this.tapes) this.tapeOut();
    if (this.desk.update()) play('reveal');
    const ahead = miniAhead(state);
    if (ahead !== this.ahead) { this.ahead = ahead; this.mini.prepare(ahead); }
    this.stage.protest(this.lawOn);
    const scene = sceneAt(state, i);
    this.rush.hidden = scene.rush <= 0;
    if (scene.rush > 0) setText(this.rushLeft, `×${B.BONUS_RUSH_MULT} · ${Math.ceil(scene.rush)} с`);
    this.stage.open(scene.rush > 0);
    this.fresh.hidden = scene.fresh <= 0;
    if (scene.fresh > 0) setText(this.freshLeft, `×${B.REPAIR.mult} · ${Math.ceil(scene.fresh)} с`);
    this.wrench.update(state);
    for (const { id, mult, el, value, left } of this.timed) {
      const seconds = state.timers[id];
      el.hidden = seconds <= 0;
      if (seconds <= 0) continue;
      setText(value, mult ? `×${comma(mult)}` : `−${percent(B.BLACKOUT.loss * soften(state))}`);
      setText(left, clock(seconds));
    }
    this.sale.hidden = scene.sale <= 0;
    if (scene.sale > 0) setText(this.sale, `−${B.BONUS_SALE_OFF * 100}% · ${scene.sale}`);
    const ready = concerned(state, i);
    this.still.hidden = !ready;
    this.stage.gauge.el.classList.toggle('is-charged', ready);
    this.shame.hidden = !(state.shame && SCENES[i]!.needsHidnist);
    if (isMap(i)) this.stage.map.update(state.regions, state.step);
    this.furnish();
    if (!this.paused && !this.curtain.active && !this.silent) this.medals();
    // Первые покупки важнее подписей: до них значка «?» нет.
    this.lore.update(state, !this.paused && !this.curtain.active && !this.silent && state.stats.buys > 2);
    const can = this.shop.canBuyCount();
    setText(this.tabCount, can ? String(can) : '');
  }

  /** Вещи вокруг героя. Новую видно по искрам. */
  private furnish(): void {
    const fresh = this.stage.furnish(this.state);
    if (!fresh.length) return;
    play('reveal');
    for (const el of fresh) {
      const box = el.getBoundingClientRect();
      if (box.width) this.fx.burst(box.left + box.width / 2, box.top + box.height / 2, 14, SPARKS, 0.8);
    }
  }

  private hints(): void {
    const { state, stage } = this;
    const first = state.stats.clicks < 3;
    stage.hint.hidden = !first;
    if (first && !stage.hint.childElementCount) {
      stage.hint.append(h('b', {}, T.hintTap), h('span', { class: 'key-only' }, T.hintKey));
    }
    this.shop.hintFirst(state.stats.buys === 0);
    this.remind();
  }

  /** «Є що докупити» у портрета прошлого героя. На телефоне один раз за игру и ненадолго, дальше хватит красной точки. */
  private remind(): void {
    const { state } = this;
    const now = performance.now();
    // Под попапом её не видно: время не идёт.
    if (this.paused && this.tipUntil > 0) this.tipUntil = Math.max(this.tipUntil, now + TIP_MS / 2);
    if (now > this.tipUntil && this.tipUntil > 0) this.untip();
    const before = lastScene(state) - 1;
    if (state.stats.seconds <= this.tipAfter || state.view <= before || !hasSomethingToBuy(state, before)) return;
    this.tipAfter = Infinity;
    if (phone.matches && state.hinted) return;
    this.hud.tip(before);
    this.tipUntil = phone.matches ? now + TIP_MS : Infinity;
    if (phone.matches) state.hinted = true;
  }

  private untip(): void {
    this.tipAfter = Infinity;
    this.tipUntil = -Infinity;
    this.hud.tip(-1);
  }

  /* ---------- сохранение ---------- */

  private read(): string | null {
    try { return localStorage.getItem(SAVE_KEY); } catch { return null; }
  }

  save(): void {
    try { localStorage.setItem(SAVE_KEY, serialize(this.state, Date.now())); } catch { /* хранилище закрыто */ }
  }

  /** Игра начинается заново: с нуля или новым кругом. */
  private restart(state: GameState): void {
    this.state = state;
    this.tapes = 0;
    this.lawOn = false;
    this.hold(false);
    this.stage.dark(false);
    this.flyer.hide();
    this.toast.clear();
    this.save();
    this.shop.rebuild();
    this.untip();
    this.guest = 0;
    this.turns = [];
    this.called = -1;
    this.showScene();
    this.introduce();
    this.hearOut();
  }

  private wokeUp(seconds: number): void {
    const { state } = this;
    const gain = offline(state, seconds);
    this.save();
    const i = lastScene(state);
    if (gain / unit(i) < 1) return;
    const box = h('div', { class: 'away' }, h('div', { class: 'away__card', role: 'dialog', 'aria-label': T.awayTitle },
      h('h2', {}, T.awayTitle),
      h('p', {}, T.awayText(duration(Math.min(seconds, B.OFFLINE_MAX_HOURS * 3600)))),
      h('b', {}, `+${withUnit(gain / unit(i), i)}`),
      h('button', { class: 'curtain__go', type: 'button', onclick: () => this.welcome(box) }, T.awayButton)));
    document.body.append(box);
  }

  /** «Забрати»: окно закрыто, попап под ним или следом за ним не ловит второй тап. */
  private welcome(box: HTMLElement): void {
    box.remove();
    play('buy');
    this.offerAt = performance.now() + 500;
    this.bonus.hold(true);
  }

  /** Для панели ?dev: сразу столько, сколько просит ближайшая цель. */
  debugGoal(): void {
    const cost = goalCost(this.state);
    if (!cost) return;
    this.state.balance = Math.max(this.state.balance, cost.price * unit(lastScene(this.state)));
    this.state.nezlamnist = Math.max(this.state.nezlamnist, cost.nezlamnist ?? 0);
    this.state.hidnist = Math.max(this.state.hidnist, cost.hidnist ?? 0);
  }

  /** Для панели ?dev: сразу следующий герой, без накопления и завесы. Здоровается, как в игре. */
  debugHero(): void {
    if (this.paused || this.curtain.active) return;
    this.debugGoal();
    if (!openNext(this.state, true)) return;
    this.save();
    this.showScene();
    this.comeOut();
  }

  /** Для панели ?dev: миниигра прямо сейчас и понарошку — ничего не сгорит и никто не откроется. */
  debugMini(id: B.MiniId, ease = 0): void {
    if (this.paused || this.curtain.active) return;
    let left: number = B.MINI.tries;
    const back = () => this.resume();
    this.block(true);
    this.mini.start(id, { tries: left, ease, skip: false, missed: () => ({ left: --left, burnt: '0' }), passed: back, closed: back });
  }

  /** Для панели ?dev: событие, подарок, викторина, плёнка и мелкая папка приходят сразу, рычаг перезаряжен. */
  debugSoon(): void {
    const { events, quiz, cases, levers } = this.state;
    events.next = events.flyIn = quiz.next = cases.nextTape = levers.pauseIn = 0;
    if (!cases.petty) cases.nextPetty = 0;
  }

  /** Для панели ?dev: шкала полна, и в окне точно есть кот. */
  debugCat(): void {
    const { state } = this;
    const scene = sceneAt(state, state.view);
    if (this.paused || !isLast(state, state.view)) return;
    if (!pendingBonuses(state, state.view)) scene.earned = scaleRange(scene.shifts, state.view)[1] * unit(state.view) * 1.001;
    scene.offer = { options: ['more', 'cat', 'rush'], tranche: 0 };
  }

  /** Для панели ?dev: прибор стареет сразу на стадию. */
  debugBreak(): void {
    for (let i = 0; i < B.WEAR.every; i++) age(this.state, this.state.view);
    this.broke();
    this.update();
  }

  /** Для панели ?dev и проверок. */
  debugPoints(points: number): void {
    this.state.nezlamnist += points;
    this.state.hidnist += points;
  }

  debugEarn(units: number): void {
    const amount = units * unit(lastScene(this.state));
    this.state.balance += amount;
    sceneAt(this.state, lastScene(this.state)).earned += amount;
  }
}

const sceneText = (index: number) => SCENE_TEXTS[index]!;
