// Связывает логику с экраном: ввод, игровой цикл, подсказки, сохранение.
import * as B from '../data/balance.ts';
import { SCENES, type RowDef } from '../data/scenes.ts';
import { isPromise, SCENE_TEXTS, T } from '../data/texts.ts';
import {
  buy, click, makeOffer, offline, openingSummary, openNext, takeBonus, tick,
} from '../game/actions.ts';
import {
  autoRate, canOpenNext, force, hasSomethingToBuy, isLast, needle, pendingBonuses, scaleRange,
  unit,
} from '../game/economy.ts';
import { deserialize, SAVE_KEY, serialize } from '../game/save.ts';
import { lastScene, level, newGame, sceneAt, type BonusId, type GameState } from '../game/state.ts';
import { BonusPopup } from './bonus.ts';
import { Curtain } from './curtain.ts';
import { h, pick, replay, setText } from './dom.ts';
import { duration, power, withUnit } from './format.ts';
import { Fx } from './fx.ts';
import { Hud } from './hud.ts';
import { Menu } from './menu.ts';
import { hush, tune, wakeMusic } from './music.ts';
import { Shop } from './shop.ts';
import { play, playVoice, soundAllowed, type VoiceEvent } from './sound.ts';
import { Stage } from './stage.ts';
import { cast, cut, hasLine, sayLine, talking, voiceFrame } from './voice.ts';

/** Заставка нового героя вступает после фанфар, мс. */
const AFTER_FANFARE = 1200;
/** Дольше этого без единого кадра — значит, страницу усыпили, и считаем её закрытой. */
const ASLEEP_AFTER = 120;
const SPARKS = ['#eda62b', '#d4482d', '#fff4da', '#8d9247'];
const PARTY = ['#eda62b', '#d4482d', '#fff4da', '#8d9247', '#40698c'];

export class App {
  state: GameState;
  private stage = new Stage();
  private fx = new Fx();
  private curtain = new Curtain();
  private hud: Hud;
  private shop: Shop;
  private bonus: BonusPopup;
  private menu: Menu;
  private panel: HTMLElement;
  private tab: HTMLButtonElement;
  private tabCount = h('b');
  private rushLeft = h('span');
  private rush = h('span', { class: 'buff buff--rush', hidden: true }, h('span', { class: 'wide' }, 'Кліки '), this.rushLeft);
  private sale = h('span', { class: 'buff buff--sale', hidden: true });
  private last = performance.now();
  private slowIn = 0;
  private shownView = -1;
  private wasPending = 0;
  /** Раньше этого момента попап не встаёт: сначала видно, как стрелку зашкалило. */
  private offerAt = 0;
  private autoCarry = 0;
  private autoShown = 0;
  private lastClick = 0;
  private lastPhrase = -Infinity;
  private lastShout = -Infinity;
  /** Реплика, которая ждёт, пока дочитают прошлую. */
  private waiting: { text: string; event: VoiceEvent } | null = null;
  private untilPhrase = 0;
  private bag: string[] = [];
  private said = '';
  private tipAfter = Infinity;
  /** До первого касания браузер звук не даёт: заставка ждёт его, и другие реплики её не обгоняют. */
  private met = false;
  private introAt = Infinity;

  constructor(root: HTMLElement) {
    const saved = deserialize(this.read(), Date.now());
    this.state = saved?.state ?? newGame();

    this.hud = new Hud((i) => this.goTo(i));
    this.shop = new Shop({
      buy: (row, el) => this.buy(row, el),
      open: () => this.openNext(),
      goToLast: () => this.goTo(lastScene(this.state)),
    });
    this.bonus = new BonusPopup((id, el) => this.takeBonus(id, el));
    this.tab = h('button', {
      class: 'panel__tab', type: 'button', 'aria-label': T.shop,
      onclick: () => root.classList.toggle('is-folded'),
    }, h('span', { class: 'panel__arrow' }), this.tabCount);
    this.panel = h('aside', { class: 'panel' }, this.tab, this.shop.el);
    this.menu = new Menu(() => this.reset());
    this.stage.buffs.append(this.rush, this.sale);
    root.append(this.stage.el, this.hud.el, this.menu.el, this.panel, this.bonus.el, this.fx.el, this.curtain.el);

    this.listen();
    if (saved && saved.away > 60) this.wokeUp(saved.away);
    this.showScene();
    this.tell(sceneText(this.state.view).hello);
    void soundAllowed.then(() => this.meet());
    this.hints();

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
        if (this.bonus.open) { this.bonus.hold(); return; }
        this.bonus.press();
        this.stage.gauge.press(true);
        const box = el.getBoundingClientRect();
        this.tap(box.left + box.width * (0.35 + Math.random() * 0.3), box.top + box.height * 0.3);
      } else if (/^Digit[1-3]$/.test(e.code) && !e.repeat) {
        this.bonus.key(Number(e.code.slice(5)));
      }
    });
    addEventListener('keyup', (e) => {
      if (e.code !== 'Space') return;
      // Иначе пробел нажмёт ещё и кнопку, на которой остался фокус.
      e.preventDefault();
      this.stage.gauge.press(false);
    });
    addEventListener('pointerdown', (e) => {
      if (!this.bonus.open) this.bonus.press(e);
    }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); else this.step(); });
    addEventListener('pagehide', () => this.save());
  }

  private tap(x: number, y: number): void {
    if (this.curtain.active || this.bonus.open) return;
    const { state, stage } = this;
    const fill = needle(state, state.view);
    const { gain, crit } = click(state, Math.random);
    const compact = innerWidth < 700;
    stage.gauge.kick(crit ? 2.2 : 1);
    stage.warm();
    this.fx.word(x, y - 26, `+${power(gain * unit(state.view))}`, (crit ? 56 : 34) * (compact ? 0.78 : 1), crit ? '#ffc34d' : '#fff4da', crit);
    this.fx.burst(x, y, crit ? 26 : 4, SPARKS, crit ? 1.3 : 0.6);
    this.hud.bump();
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
    const text = pick(sceneText(this.state.view).crit);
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
      this.bag = [...sceneText(this.state.view).phrases].sort(() => Math.random() - 0.5);
      // Новый круг не должен начаться с только что сказанного.
      if (this.bag.at(-1) === this.said) this.bag.reverse();
    }
    this.say(this.bag.pop()!, 'phrase');
  }

  /** Прошлая реплика держится не меньше SPEECH_HOLD_MS. Новая ждёт своей очереди, и ждёт только последняя. */
  private say(text: string, event: VoiceEvent): void {
    if (!text) return;
    if (performance.now() - this.lastPhrase < B.SPEECH_HOLD_MS) { this.waiting = { text, event }; return; }
    this.tell(text);
    this.speak(event, text);
  }

  /** Слова в облачко сразу, без очереди и бубнежа. */
  private tell(text: string): void {
    this.waiting = null;
    this.said = text;
    this.lastPhrase = performance.now();
    if (isPromise(text)) this.state.stats.promises++;
    // На секунду дольше паузы: пока игрок кликает, фраза сменяется новой, а облачко не мигает.
    this.stage.say(text, B.SPEECH_HOLD_MS / 1000 + 1);
  }

  /** Первое касание: звук разрешён, герой здоровается. */
  private meet(): void {
    if (this.met) return;
    this.met = true;
    this.introduce();
  }

  /** Герой вышел к игроку: звучит его заставка. false — записи нет или звук выключен. */
  private introduce(): boolean {
    const { view } = this.state;
    if (!sayLine(view, 'intro', this.stage.hero.mouth)) return false;
    this.tell(sceneText(view).hello);
    return true;
  }

  private speak(event: VoiceEvent, text: string): void {
    if (talking()) return;
    playVoice(event, SCENES[this.state.view]!.hero, text, this.stage.hero.mouth);
  }

  /* ---------- покупки и бонусы ---------- */

  private buy(row: RowDef, el: HTMLElement): void {
    const { state } = this;
    const lvl = level(sceneAt(state, state.view), row.kind);
    if (!buy(state, state.view, row)) return;
    play('buy');
    replay(el, 'is-bought');
    const box = el.querySelector('.row__icon')!.getBoundingClientRect();
    this.fx.burst(box.left + box.width / 2, box.top + box.height / 2, 12, SPARKS, 0.75);
    const said = sceneText(state.view).rows[row.kind]?.said ?? [];
    this.say(row.kind === 'dash' || row.kind === 'offline' ? said[lvl] ?? '' : said[lvl % said.length] ?? '', 'buy');
    // В новом образе герой выходит к трибуне заново.
    if (this.stage.hero.dress(SCENES[state.view]!.hero, this.look())) this.stage.hero.enter();
    if (row.kind === 'dash') {
      this.stage.hero.laugh(1200);
      this.stage.blast();
      const face = this.stage.gauge.el.getBoundingClientRect();
      this.fx.burst(face.left + face.width / 2, face.top, 40, PARTY, 1.4);
    }
    this.update();
    this.hints();
  }

  private offerBonus(): void {
    const { state, bonus } = this;
    if (bonus.open || this.curtain.active || document.querySelector('.away')) return;
    if (!makeOffer(state, state.view, Math.random)) return;
    // Реплики идут по кругу: 1, 2, 3, 4 и снова 1.
    const lines = sceneText(state.view).onBonus;
    const n = sceneAt(state, state.view).shifts % (lines.length || 1);
    bonus.show(state, state.view, lines[n]);
    this.block(true);
    if (!lines[n]) return;
    this.tell(lines[n]);
    sayLine(state.view, n + 1, (open) => { bonus.mouth(open); this.stage.hero.mouth(open); });
  }

  /** Под попапом нельзя ни кликать, ни покупать. Автофарм при этом идёт. */
  private block(on: boolean): void {
    for (const el of [this.stage.el, this.hud.el, this.menu.el, this.panel]) el.inert = on;
    if (on) this.stage.gauge.press(false);
  }

  private takeBonus(id: BonusId, el: HTMLElement): void {
    const { state } = this;
    const box = el.getBoundingClientRect();
    if (!takeBonus(state, state.view, id)) return;
    this.bonus.hide();
    this.block(false);
    play('shift');
    this.fx.burst(box.left + box.width / 2, box.top + box.height / 2, 22, SPARKS, 1);
    this.stage.announce(T.shifted);
    this.wasPending = pendingBonuses(state, state.view);
    // Следующая заполненная шкала из очереди: чуть погодя, чтобы увидеть сдвиг.
    this.offerAt = performance.now() + 700;
    this.update();
  }

  /* ---------- сцены ---------- */

  private look(): string {
    const { state } = this;
    const { hero, looks } = SCENES[state.view]!;
    const dash = level(sceneAt(state, state.view), 'dash');
    return dash > 0 ? looks?.[dash - 1] ?? hero : hero;
  }

  private showScene(): void {
    const { state } = this;
    this.shownView = state.view;
    this.stage.setScene(state.view, this.look());
    // За завесой прежняя музыка только стихает, новая вступит вместе с героем.
    if (!this.curtain.active) tune(state.view);
    cast(state.view);
    this.introAt = Infinity;
    this.bag = [];
    this.waiting = null;
    this.lastPhrase = -Infinity;
    this.bonus.hide();
    this.block(false);
    this.wasPending = pendingBonuses(state, state.view);
    this.offerAt = performance.now() + 600;
    this.hud.snap(state);
    this.update();
  }

  private goTo(index: number): void {
    const { state } = this;
    if (index === state.view || index > lastScene(state) || this.curtain.active) return;
    const back = index < state.view;
    state.view = index;
    this.showScene();
    replay(this.stage.el, back ? 'from-left' : 'from-right');
    play('reveal');
    const lines = sceneText(index).back;
    if (!this.introduce() && lines.length) this.say(pick(lines), 'hello');
    if (index < lastScene(state)) { this.tipAfter = Infinity; this.hud.tip(index, false); }
  }

  private openNext(): void {
    const { state } = this;
    if (!canOpenNext(state) || this.curtain.active) return;
    const from = state.view;
    this.stage.hero.laugh(900);
    cut();
    hush();
    void this.curtain.run(openingSummary(state), from, () => {
      openNext(state);
      this.save();
      this.showScene();
    }, () => {
      tune(state.view);
      this.stage.gauge.sweep();
      this.stage.hero.enter();
      this.fx.confetti(PARTY);
      if (hasLine(state.view, 'intro')) {
        this.introAt = performance.now() + AFTER_FANFARE;
        // До заставки герой молчит.
        this.lastPhrase = performance.now();
      } else this.say(sceneText(state.view).hello, 'hello');
      this.tipAfter = state.stats.seconds + 25;
    });
  }

  /* ---------- цикл ---------- */

  /** Двигает время. Возвращает прошедшие секунды для анимаций. */
  private step(): number {
    const now = performance.now();
    const dt = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    if (dt > ASLEEP_AFTER) this.wokeUp(dt);
    else tick(this.state, dt, this.bonus.open);
    return Math.min(dt, 0.1);
  }

  private frame = (now: number): void => {
    const dt = this.step();
    const { state, stage } = this;
    if (state.view !== this.shownView) this.showScene();
    const i = state.view;
    const scene = sceneAt(state, i);
    const pending = pendingBonuses(state, i);
    const over = pending > 0 || !isLast(state, i);
    stage.gauge.set(needle(state, i), over, scaleRange(scene.shifts), scene.earned / unit(i));
    stage.gauge.frame(dt, now / 1000);
    if (now > this.introAt) { this.introAt = Infinity; this.introduce(); }
    voiceFrame();
    stage.frame(dt, now / 1000);
    this.hud.frame(state, dt);
    this.fx.frame(dt);
    this.bonus.frame(pending);
    this.showAuto(dt);
    if (!this.bonus.open) {
      if (pending > this.wasPending && isLast(state, i)) this.scaleFilled();
      if (this.waiting) this.say(this.waiting.text, this.waiting.event);
      if (pending > 0 && performance.now() > this.offerAt) this.offerBonus();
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
    this.offerAt = performance.now() + 380;
  }

  /** Автофарм виден: герой сам «нажимает» прибор, из него вылетают числа поменьше. */
  private showAuto(dt: number): void {
    const { state } = this;
    const i = state.view;
    this.autoShown -= dt;
    this.autoCarry += autoRate(state, i) * dt;
    if (this.autoCarry < 1) return;
    this.autoCarry %= 1;
    if (this.autoShown > 0 || this.curtain.active || document.hidden) return;
    this.autoShown = 0.28;
    const box = this.stage.gauge.el.getBoundingClientRect();
    const side = Math.random() < 0.5 ? 0.08 : 0.92;
    // Холст с числами лежит поверх попапа: на карточки они сыпаться не должны.
    if (!this.bonus.open) this.fx.word(box.left + box.width * side, box.top + box.height * 0.35, `+${power(force(state, i) * unit(i))}`, innerWidth < 700 ? 15 : 19, '#d9cf9a');
    this.stage.gauge.kick(0.28);
    this.stage.hero.strike(0.45);
  }

  private update(): void {
    const { state } = this;
    const i = state.view;
    this.hud.update(state);
    if (this.shop.update(state).length) play('reveal');
    const scene = sceneAt(state, i);
    this.rush.hidden = scene.rush <= 0;
    if (scene.rush > 0) setText(this.rushLeft, `×${B.BONUS_RUSH_MULT} · ${Math.ceil(scene.rush)} с`);
    this.sale.hidden = scene.sale <= 0;
    if (scene.sale > 0) setText(this.sale, `−${B.BONUS_SALE_OFF * 100}% · ${scene.sale}`);
    const can = this.shop.canBuyCount();
    setText(this.tabCount, can ? String(can) : '');
  }

  private hints(): void {
    const { state, stage } = this;
    const first = state.stats.clicks < 3;
    stage.hint.hidden = !first;
    if (first && !stage.hint.childElementCount) {
      stage.hint.append(h('b', {}, T.hintTap), h('span', { class: 'key-only' }, T.hintKey));
    }
    this.shop.hintFirst(state.stats.buys === 0);
    const before = lastScene(state) - 1;
    if (state.stats.seconds > this.tipAfter && state.view > before && hasSomethingToBuy(state, before)) {
      this.hud.tip(before, true);
    }
  }

  /* ---------- сохранение ---------- */

  private read(): string | null {
    try { return localStorage.getItem(SAVE_KEY); } catch { return null; }
  }

  save(): void {
    try { localStorage.setItem(SAVE_KEY, serialize(this.state, Date.now())); } catch { /* хранилище закрыто */ }
  }

  private reset(): void {
    this.state = newGame();
    this.save();
    this.shop.rebuild();
    this.tipAfter = Infinity;
    this.showScene();
    if (!this.introduce()) this.say(sceneText(0).hello, 'hello');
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

  /** Для панели ?dev и проверок. */
  debugEarn(units: number): void {
    const amount = units * unit(lastScene(this.state));
    this.state.balance += amount;
    sceneAt(this.state, lastScene(this.state)).earned += amount;
  }
}

const sceneText = (index: number) => SCENE_TEXTS[index]!;
