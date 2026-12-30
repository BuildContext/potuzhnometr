// «Навігатор»: дорога бежит навстречу, впереди трактор, за ним на верёвке танк. Правила — game/minis/route.ts.
import { ROUTE_CAUGHT, ROUTE_HIT, ROUTE_POSTS, SATNAV } from '../../data/minis.ts';
import { ahead, clearRoute, newRoute, pace, steer, tickRoute, type Route, type Thing, type ThingKind } from '../../game/minis/route.ts';
import { calm, h, pick, replay, svg } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { play as sound } from '../sound.ts';
import { clamp, pic, put, say, swap } from './kit.ts';

/** Дорога на картинках. По долям её высоты и ширины: где горизонт и докуда дорога у нижнего края. ratio — ширина к высоте.
 * up — где горизонт на экране, use — какую часть дороги занимают полосы: лёжа она широкая и трактор терялся бы за танком. */
const VIEWS = {
  wide: { art: 'bg_route', ratio: 16 / 9, sky: 0.42, edge: 0.42, up: 0.27, use: 0.68 },
  tall: { art: 'bg_route_tall', ratio: 9 / 16, sky: 0.366, edge: 0.54, up: 0.35, use: 1 },
};
/** Насколько резко всё растёт, подъезжая. Меряется той же секундой пути, что и правила. */
const DEEP = 0.62;
/** Докуда видно и на сколько секунд сзади едет танк. */
const FAR = 3.4;
const TAIL = 0.2;
/** Во сколько раз танк ближе к нам, чем трактор. */
const CLOSE = 1 / (1 - TAIL / DEEP);
/** Ширина трактора и танка к ширине полосы. */
const TRACTOR = 0.9;
const TANK = 0.86;
/** Медведь бежит туда же, куда и мы, поэтому приближается медленнее. */
const RUNS = 0.5;
/** Ширина каждого к ширине полосы. */
const WIDE: Record<ThingKind, number> = { mine: 0.66, hole: 0.86, hedgehog: 0.72, cow: 0.86, bear: 0.74 };
const ART: Record<ThingKind, string> = { mine: 'road_mine', hole: 'mine_hole', hedgehog: 'road_hedgehog', cow: 'road_cow', bear: 'bear_away_1' };
/** Что стоит вдоль дороги, и через сколько секунд пути. */
const SIDES = 7;
const STEP = 0.52;
/** Сколько пралок помещается на танке. */
const STACK = 4;
const METERS = 1991;
const isPost = (i: number) => i % 5 === 3;

interface Shown { thing: Thing; el: HTMLElement; img: HTMLImageElement }
interface Fly { el: HTMLElement; time: number; x: number; y: number; side: number; size: number }

class RouteGame implements Game {
  private play: Play;
  private route: Route;
  private view = pic(VIEWS.wide.art);
  private ground = svg('<svg class="mini-route__ground" aria-hidden="true"><path class="is-rut"/><path class="is-dash"/><path class="is-rope"/></svg>');
  private lines = [...this.ground.querySelectorAll('path')];
  private sides = Array.from({ length: SIDES * 2 }, (_, i) => (isPost(i)
    ? h('div', { class: 'mini-route__post' }, pic('road_post'), h('b', {}, ROUTE_POSTS[Math.floor(i / 5) % ROUTE_POSTS.length]!))
    : pic('road_sunflowers', 'mini__pic--foot')));
  private tractor = h('div', { class: 'mini-route__car' }, h('i', { class: 'mini-route__shade' }), pic('tow_tractor'));
  private loot = h('div', { class: 'mini-route__loot' });
  private tank = h('div', { class: 'mini-route__car' }, h('i', { class: 'mini-route__shade' }), pic('tow_tank'), this.loot);
  private nav = pic('satnav');
  private words = h('p', { class: 'mini__bubble mini-route__words' });
  private shown: Shown[] = [];
  private flying: Fly[] = [];
  private said = 0;
  private puff = 0;
  private jolt = 0;
  private ended = false;
  private road = { x: 0, sky: 0, near: 0, lane: 200, side: 1.8 };

  constructor(play: Play) {
    this.play = play;
    this.route = newRoute(Math.random, play.ease);
    play.world.append(this.view, this.ground, ...this.sides, this.tractor, this.tank, this.nav, this.words);
    this.show();
    say(this.words, SATNAV[0]!);
    this.count();
  }

  private show(): void {
    for (const { el } of this.shown) el.remove();
    this.shown = this.route.things.map((thing) => {
      const img = pic(ART[thing.kind]);
      const el = h('div', { class: 'mini-route__thing' }, h('i', { class: 'mini-route__shade' }), img);
      el.hidden = true;
      this.play.world.append(el);
      return { thing, el, img };
    });
  }

  begin(): void {
    if (this.ended) { clearRoute(this.route); this.show(); }
    this.ended = false;
    for (const el of [this.tractor, this.tank]) el.classList.remove('is-hit');
  }

  layout(): void {
    const { w, h: high, tall, top, low } = this.play;
    const { art, ratio, sky, edge, up, use } = tall ? VIEWS.tall : VIEWS.wide;
    swap(this.view, art);
    // Картинка закрывает экран, а горизонт стоит, где велено.
    const size = Math.max((high * up) / sky, (high * (1 - up)) / (1 - sky), w / ratio);
    const y = clamp(high * up - size * sky, high - size, 0);
    this.view.style.height = `${size}px`;
    this.view.style.width = `${size * ratio}px`;
    put(this.view, (w - size * ratio) / 2, y);
    const horizon = y + size * sky;
    // Танк стоит на нижнем краю, а трактор — там, где до него дотянется верёвка.
    const near = horizon + (high - low - (tall ? 20 : 10) - horizon) / CLOSE;
    const third = ((near - horizon) * edge * ratio) / (1 - sky) * (2 / 3);
    const lane = Math.min(third * use, (w / 2 - 8) / (1 + TANK / 2) / CLOSE);
    this.road = { x: w / 2, sky: horizon, near, lane, side: (third * 1.78) / lane };
    this.ground.setAttribute('viewBox', `0 0 ${w} ${high}`);
    this.ground.style.width = `${w}px`;
    this.ground.style.height = `${high}px`;
    const nav = tall ? 150 : 158;
    this.nav.style.width = `${nav}px`;
    put(this.nav, tall ? 14 : 26, top + (tall ? 10 : 4));
    this.words.style.maxWidth = `${tall ? w - nav - 60 : 330}px`;
    put(this.words, (tall ? 14 : 26) + nav + 22, top + (tall ? 10 : 4) + nav * 0.36);
    this.pose(0, 0);
  }

  press(x?: number): void { if (x !== undefined) this.turn(x < this.spot(this.route.head, 0).x ? -1 : 1); }

  key(code: string): boolean {
    const side = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[code];
    if (side) this.turn(side);
    return !!side;
  }

  private turn(side: number): void { if (steer(this.route, this.route.lane + side)) sound('flap'); }

  private count(): void {
    this.play.score(`Ще ${Math.ceil(ahead(this.route) * METERS)} м`);
  }

  frame(dt: number, time: number, on: boolean): void {
    const { route } = this;
    if (on) {
      const { caught, end, at } = tickRoute(route, dt);
      for (const bear of caught) this.catch(bear);
      this.motor(dt);
      this.count();
      const line = Math.min(SATNAV.length - 1, Math.floor((1 - ahead(route)) * SATNAV.length));
      if (line !== this.said) { this.said = line; say(this.words, SATNAV[line]!); }
      if (end === 'won') { this.ended = true; this.play.won(1500); }
      else if (end) this.crash(end, at!);
    } else if (this.ended && ahead(route) === 0) route.way += dt * pace(route);
    this.pose(time, dt);
  }

  private motor(dt: number): void {
    this.puff -= dt * pace(this.route);
    if (this.puff > 0) return;
    this.puff = 0.15;
    sound('motor', 0.4 + 0.35 * (pace(this.route) - 1));
  }

  private crash(end: 'mine' | 'tank', thing: Thing): void {
    this.ended = true;
    this.jolt = 1;
    const { x, y } = this.spot(thing.lane, end === 'tank' ? -TAIL : 0);
    sound(thing.kind === 'mine' ? 'boom' : thing.kind === 'hedgehog' ? 'clank' : 'miss');
    this.play.shout(ROUTE_HIT[thing.kind as keyof typeof ROUTE_HIT], x, y - this.road.lane * 1.15, true);
    if (!calm.matches) replay(end === 'mine' ? this.tractor : this.tank, 'is-hit');
    this.play.miss(end, 1200);
  }

  /** Догнали: медведь кубарем в соняшники, пралка — на танк. */
  private catch(bear: Thing): void {
    const seen = this.shown.find(({ thing }) => thing === bear)!;
    const { x, y, size } = this.spot(bear.lane, 0);
    seen.el.hidden = true;
    const el = pic('bear_fly', 'mini-route__fly');
    el.style.width = `${this.road.lane * 0.8}px`;
    this.play.world.append(el);
    this.flying.push({ el, time: 0, x, y: y - this.road.lane * 0.4, side: bear.lane ? 1 : -1, size });
    sound('flap');
    const n = this.loot.childElementCount;
    if (n < STACK) this.loot.append(h('i', { class: `mini-route__washer is-${n}` }, pic('road_washer')));
    this.play.shout(pick(ROUTE_CAUGHT), x, y - this.road.lane * 1.2);
  }

  /** Точка дороги на экране: полоса и сколько секунд до неё ехать. */
  private spot(lane: number, z: number): { x: number; y: number; size: number } {
    const { x, sky, near, lane: wide } = this.road;
    const size = 1 / (1 + z / DEEP);
    return { x: x + (lane - 1) * wide * size, y: sky + (near - sky) * size, size };
  }

  private pose(time: number, dt: number): void {
    const { route, road, play } = this;
    const { lane } = road;
    const place = (el: HTMLElement, at: { x: number; y: number; size: number }, wide: number, tilt = 0) => {
      // Ширину даём настоящую, а не масштабом: иначе вблизи всё мыльное.
      const w = wide * lane;
      if (el.style.width !== `${w}px`) el.style.width = `${w}px`;
      put(el, at.x, at.y, tilt, at.size);
      el.style.zIndex = String(Math.round(at.size * 100));
    };
    for (const { thing, el, img } of this.shown) {
      const left = thing.at - route.way;
      const z = left * (thing.kind === 'bear' && left > 0 ? RUNS : 1);
      const seen = !thing.over && z < FAR && z > -DEEP * 0.62;
      if (el.hidden === seen) el.hidden = !seen;
      if (!seen) continue;
      const at = this.spot(thing.lane, z);
      if (thing.kind === 'bear') {
        swap(img, `bear_away_${1 + (Math.floor(time * 9) % 2)}`);
        at.y -= calm.matches ? 0 : Math.abs(Math.sin(time * 28)) * 9 * at.size;
      }
      place(el, at, WIDE[thing.kind]);
      el.style.opacity = clamp((FAR - z) / 0.5, 0, 1).toFixed(2);
    }
    this.sides.forEach((el, i) => {
      const row = Math.floor(i / 2);
      const z = ((((row * STEP - route.way) % (SIDES * STEP)) + SIDES * STEP) % (SIDES * STEP)) - DEEP * 0.55;
      const at = this.spot(1 + (i % 2 ? 1 : -1) * road.side * (1 + (row % 3) * 0.14), z);
      place(el, at, (isPost(i) ? 0.36 : 0.42) * road.side);
      el.style.opacity = clamp((SIDES * STEP - DEEP * 0.55 - z) / 0.6, 0, 1).toFixed(2);
    });
    this.jolt = Math.max(0, this.jolt - dt * 1.6);
    const shake = calm.matches ? 0 : 1;
    const front = this.spot(route.head, 0);
    const back = this.spot(route.tail, -TAIL);
    const lean = (route.lane - route.head) * 7 * shake;
    front.y += Math.sin(route.way * 46) * 1.6 * shake - Math.sin(this.jolt * Math.PI) * 60 * shake;
    back.y += Math.sin(route.way * 39 + 1) * 2 * shake;
    place(this.tractor, front, TRACTOR, lean + Math.sin(this.jolt * 9) * 12 * shake);
    place(this.tank, back, TANK, (route.head - route.tail) * 9 * shake);
    this.paint(front, back);
    this.flying = this.flying.filter((one) => {
      one.time += dt;
      const t = one.time / 0.9;
      if (t >= 1) { one.el.remove(); return false; }
      put(one.el, one.x + one.side * t * play.w * 0.52, one.y - Math.sin(t * Math.PI * 0.8) * play.h * 0.3, one.side * t * 620, one.size * (1 - 0.5 * t));
      return true;
    });
  }

  /** Штрихи между полосами, колеи и верёвка. */
  private paint(front: { x: number; y: number }, back: { x: number; y: number }): void {
    const { way } = this.route;
    const { lane } = this.road;
    const quad = (at: number, from: number, to: number, wide: number) => {
      const [a, b] = [this.spot(at, to), this.spot(at, from)];
      const f = (v: number) => v.toFixed(1);
      return `M${f(a.x - wide * a.size)} ${f(a.y)}L${f(a.x + wide * a.size)} ${f(a.y)}L${f(b.x + wide * b.size)} ${f(b.y)}L${f(b.x - wide * b.size)} ${f(b.y)}Z`;
    };
    let dash = '', rut = '';
    const every = 0.44;
    for (let z = -((way % every) + every * 0.9); z < FAR; z += every) {
      const from = Math.max(z, -DEEP * 0.6);
      if (z + 0.2 > from) for (const at of [0.5, 1.5]) dash += quad(at, from, z + 0.2, lane * 0.028);
      // Камешки и трещины: у каждого своё место поперёк дороги, но бегут вместе со штрихами.
      const n = Math.round((z + way) / every);
      for (const k of [0, 1]) {
        const from2 = Math.max(z + 0.1 + k * 0.17, -DEEP * 0.6);
        rut += quad(((n * 7919 + k * 104729) % 28) / 10 - 0.4, from2, from2 + 0.045, lane * (0.05 + ((n * 31 + k * 17) % 5) * 0.012));
      }
    }
    const hook = { x: front.x, y: front.y - lane * 0.2 };
    const nose = { x: back.x, y: back.y - lane * 0.34 };
    this.lines[0]!.setAttribute('d', rut);
    this.lines[1]!.setAttribute('d', dash);
    this.lines[2]!.setAttribute('d', `M${hook.x.toFixed(1)} ${hook.y.toFixed(1)} Q${((hook.x + nose.x) / 2).toFixed(1)} ${(nose.y + lane * 0.12).toFixed(1)} ${nose.x.toFixed(1)} ${nose.y.toFixed(1)}`);
  }
}

export const route: GameKind = {
  make: (play) => new RouteGame(play),
  icon: 'map_tractor',
  arts: ['bg_route', 'bg_route_tall', 'tow_tractor', 'tow_tank', 'satnav', 'bear_away_1', 'bear_away_2', 'bear_fly', 'road_washer', 'road_sunflowers', 'road_post', ...Object.values(ART)],
};
