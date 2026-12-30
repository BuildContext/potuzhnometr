// «Боброва гребля»: бобёр растит колоду, роняет её на следующую опору и идёт по ней. Правила — game/minis/dam.ts.
import { DAM } from '../../data/balance.ts';
import { BANKS, DAM_PERFECT, MINI } from '../../data/minis.ts';
import { cross, grow, land, newDam, type Dam } from '../../game/minis/dam.ts';
import { h, pick } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { play as sound } from '../sound.ts';
import { clamp, flash, mix, pic, put, swap } from './kit.ts';

/** Колода падает столько секунд, бобёр идёт столько точек в секунду. */
const FALL = 0.36;
const WALK = 430;
const THICK = 30;
/** Берег: его ширина. Доли ширины — где на картинке ходят: ниже верхнего края досок, а справа ниже намёта. */
const BANK = 420;
const LEFT_TOP = 0.028;
const RIGHT_TOP = 0.32;
const PIER_TOP = 0.031;
/** Бобёр стоит левее колоды: столько от края опоры до его середины. */
const STAND = 76;
/** Через столько секунд после промаха он в воде. */
const SPLASH = 0.6;

class DamGame implements Game {
  private play: Play;
  private dam: Dam;
  /** Берега, опоры и колоды видно только над водой. Бобёр и пена — перед ними, едут вместе. */
  private river = h('div', { class: 'mini-dam__river' });
  private front = h('div', { class: 'mini-dam__river' });
  private air = h('div', { class: 'mini__air' }, this.river);
  private banks = [pic('bank_left', 'mini-dam__bank'), pic('bank_right', 'mini-dam__bank')];
  private signs = [h('b', { class: 'mini-dam__sign' }, BANKS.right), h('b', { class: 'mini-dam__sign' }, BANKS.left)];
  private piers: HTMLImageElement[];
  private foam: HTMLElement[];
  private logs: HTMLElement[] = [];
  private beaver = pic('beaver_hold', 'mini__pic--foot');
  /** Правый край каждой опоры, где ставят колоду. Ноль — край правого берега. */
  private edges: number[] = [0];
  private stage: 'wait' | 'grow' | 'fall' | 'walk' | 'sink' | 'home' = 'wait';
  private clock = 0;
  private how: ReturnType<typeof land> = 'ok';
  /** Где бобёр и откуда смотрим, в точках дороги. */
  private x = -STAND;
  private cam = 0;
  private tick = 0;
  private size = { left: 200, deck: 420, water: 600, end: 0 };

  constructor(play: Play) {
    this.play = play;
    this.dam = newDam(Math.random, play.ease);
    for (const { gap, pier } of this.dam.spans) this.edges.push(this.edges.at(-1)! + gap + pier);
    this.piers = this.dam.spans.slice(0, -1).map(() => pic('dam_pier', 'mini-dam__pier'));
    this.foam = [...this.piers, ...this.banks].map(() => h('i', { class: 'mini__foam' }));
    this.river.append(...this.piers, ...this.banks, ...this.signs);
    this.front.append(...this.foam, this.beaver);
    play.world.append(this.air, this.front);
    this.count();
  }

  begin(): void {
    // После промаха — та же опора, колоду растим заново.
    this.logs.splice(this.dam.at).forEach((el) => el.remove());
    this.dam.log = 0;
    this.stage = 'wait';
    this.x = this.edges[this.dam.at]! - STAND;
    swap(this.beaver, 'beaver_hold');
  }

  private count(): void { this.play.score(`Прольотів ${MINI.of(this.dam.at, DAM.spans)}`); }

  layout(): void {
    const { w, h: high, tall } = this.play;
    const deck = Math.round(high * (tall ? 0.6 : 0.63));
    const water = deck + (tall ? 190 : 170);
    const left = tall ? 118 : Math.min(260, w * 0.24);
    const shore = this.edges.at(-1)! - this.dam.spans.at(-1)!.pier;
    // Дальше берега река не едет: его правый край — у края экрана.
    this.size = { left, deck, water, end: shore + BANK - (w - left) };
    this.air.style.width = `${w}px`;
    this.air.style.height = `${water}px`;
    const foam = (i: number, mid: number, wide: number, high = wide / 4.2) => { Object.assign(this.foam[i]!.style, { width: `${wide}px`, height: `${high}px` }); put(this.foam[i]!, mid, water); };
    this.piers.forEach((el, i) => {
      const { pier } = this.dam.spans[i]!;
      const x = this.edges[i + 1]! - pier;
      el.style.width = `${pier}px`;
      put(el, x, deck - pier * PIER_TOP);
      foam(i, x + pier / 2, pier * 1.1);
    });
    const [from, to] = this.banks as [HTMLImageElement, HTMLImageElement];
    for (const el of this.banks) el.style.width = `${BANK}px`;
    put(from, 6 - BANK, deck - BANK * LEFT_TOP);
    put(to, shore, deck - BANK * RIGHT_TOP);
    foam(this.piers.length, -BANK / 2, BANK * 1.04, 26);
    foam(this.piers.length + 1, shore + BANK / 2 + 14, BANK * 1.04, 26);
    // Таблички прибиты к обрыву: наверху их закрывал бобёр.
    put(this.signs[0]!, -Math.min(left, 230) / 2 + 2, deck + 62);
    put(this.signs[1]!, shore + 116, deck + 62);
    this.beaver.style.height = '154px';
    this.cam = Math.min(this.edges[this.dam.at]!, this.size.end);
    this.logs.forEach((el, i) => this.lie(el, i, 90));
    this.pose(0, 0);
  }

  press(): void {
    if (this.stage !== 'wait') return;
    this.stage = 'grow';
    this.tick = 0;
    const el = h('div', { class: 'mini-dam__log' });
    this.logs.push(el);
    this.river.append(el);
    this.lie(el, this.dam.at, 0);
  }

  release(): void { if (this.stage === 'grow') this.drop(); }

  private drop(): void {
    this.stage = 'fall';
    this.clock = 0;
    this.how = land(this.dam);
    this.logs.at(-1)!.style.height = `${this.dam.log}px`;
  }

  /** Колода стоит на краю опоры и падает вправо. turn: 0 — стоит, 90 — лежит. */
  private lie(el: HTMLElement, i: number, turn: number, down = 0): void {
    el.style.transform = `translate(${this.edges[i]!}px, ${this.size.deck + down}px) translate(${-THICK}px, -100%) rotate(${turn.toFixed(1)}deg)`;
  }

  frame(dt: number, time: number, on: boolean): void {
    this.clock += dt;
    const { dam } = this;
    const log = this.logs.at(-1);
    if (this.stage === 'grow' && on) {
      const full = grow(dam, dt);
      log!.style.height = `${dam.log}px`;
      this.lie(log!, dam.at, 0);
      this.tick -= dt;
      if (this.tick <= 0) { this.tick = 0.075; sound('click', dam.log / DAM.max); }
      if (full) this.drop();
    } else if (this.stage === 'fall') {
      const t = Math.min(1, this.clock / FALL);
      this.lie(log!, dam.at, 90 * t * t);
      if (t === 1) this.landed();
    } else if (this.stage === 'sink') {
      // Не легла: уходит дальше вниз, бобёр прыгает следом.
      const t = this.clock;
      this.lie(log!, dam.at, 90 + (this.how === 'short' ? 60 : 24) * Math.min(1, t * 2.4), 460 * Math.max(0, t - 0.12) ** 2);
    }
    this.pose(dt, time);
  }

  private landed(): void {
    const { dam, how, size } = this;
    const el = this.logs.at(-1)!;
    this.clock = 0;
    if (how === 'short' || how === 'long') {
      this.stage = 'sink';
      sound('log');
      setTimeout(() => {
        if (!this.river.isConnected) return;
        this.splash(this.edges[dam.at]! + dam.log * (how === 'short' ? 0.55 : 0.8));
        el.hidden = true;
      }, 520);
      this.play.miss(how, 1500);
      return;
    }
    sound('log');
    this.stage = 'walk';
    if (how === 'perfect') this.play.shout(pick(DAM_PERFECT), this.size.left + this.edges[dam.at]! - this.cam + dam.log, size.deck - 130);
  }

  private splash(x: number): void {
    sound('splash');
    flash(this.front, pic('splash', 'mini__splash'), x, this.size.water);
  }

  private walk(dt: number): void {
    const { dam } = this;
    const goal = this.edges[dam.at + 1]! - (dam.at === dam.spans.length - 1 ? 20 : STAND);
    this.x = Math.min(goal, this.x + WALK * dt);
    if (this.x < goal) return;
    const home = cross(dam);
    this.count();
    if (!home) { this.stage = 'wait'; swap(this.beaver, 'beaver_hold'); return; }
    this.stage = 'home';
    swap(this.beaver, 'beaver_joy');
    this.play.won(1300);
  }

  private pose(dt: number, time: number): void {
    const { left, deck, water } = this.size;
    if (this.stage === 'walk') { swap(this.beaver, `beaver_walk_${1 + (Math.floor(time * 9) % 2)}`); this.walk(dt); }
    const at = Math.min(this.dam.at, this.edges.length - 1);
    // Смотрим от края нынешней опоры, а пока бобёр идёт — вместе с ним.
    const goal = this.stage === 'walk' ? Math.max(this.edges[at]!, this.x + STAND) : this.edges[at]!;
    this.cam += (Math.min(goal, this.size.end) - this.cam) * Math.min(1, dt * 7);
    for (const el of [this.river, this.front]) el.style.transform = `translateX(${(left - this.cam).toFixed(1)}px)`;
    if (this.stage === 'sink') {
      // Летит кувырком, в воде — уже на спине.
      const t = Math.min(1, this.clock / SPLASH);
      const to = this.edges[at]! + 78;
      if (t === 1 && this.clock - dt < SPLASH) { swap(this.beaver, 'beaver_swim'); this.splash(to); }
      put(this.beaver, mix(this.x, to, t), mix(deck, water + 22, t * t) - 90 * Math.sin(Math.PI * t) + (t === 1 ? 5 * Math.sin(time * 3) : 0), t === 1 ? 0 : 75 * t);
      return;
    }
    const onLog = this.stage === 'walk' && this.x > this.edges[at]! - 20 && this.x < this.edges[at + 1]! - this.dam.spans[at]!.pier + 40;
    const walks = this.stage === 'walk' ? Math.sin(time * 26) : 0;
    const hop = this.stage === 'home' ? Math.abs(Math.sin(time * 7)) * 26 : Math.abs(walks) * 7;
    put(this.beaver, this.x, deck - (onLog ? THICK - 4 : 0) + 5 - hop, this.stage === 'grow' ? clamp(Math.sin(time * 30) * 1.2, -1.2, 1.2) : walks * 4);
  }
}

export const dam: GameKind = {
  make: (play) => new DamGame(play),
  icon: 'beaver_salute', bg: 'bg_dnipro',
  arts: ['post_tip', 'post_tile', 'bank_left', 'bank_right', 'dam_pier', 'splash', 'beaver_hold', 'beaver_walk_1', 'beaver_walk_2', 'beaver_swim', 'beaver_joy'],
};
