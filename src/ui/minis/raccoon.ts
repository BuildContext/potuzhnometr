// «Єнот летить додому»: река едет навстречу, медведи стоят друг на друге, сверху аэростат с сеткой. Правила — game/minis/raccoon.ts.
import { RACCOON as R } from '../../data/balance.ts';
import { RACCOON_SAID as SAID } from '../../data/minis.ts';
import { backOff, hopOf, metres, netOf, newFlight, nextGate, tall, tickFlight, topOf, type Crash, type Flight, type Gate, type Hat } from '../../game/minis/raccoon.ts';
import { calm, h } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { Spring } from '../spring.ts';
import { play as sound } from '../sound.ts';
import { clamp, flash, mix, pic, put, say, smooth, swap } from './kit.ts';

/** Где на фоне горизонт, доля его высоты, и соотношение сторон. */
const HORIZON = 0.5;
const VIEW = 16 / 9;
/** Точки мира правил: рост медведя, ширина картинок, где на картинке ступни. */
const BEAR = 104;
const POSE = { bear_net: { w: 113, foot: 54.5 }, bear_caught: { w: 116, foot: 58 }, bear_swing: { w: 118, foot: 33.5 } } as const;
const BALLOON = { w: 262, net: [45, 404], under: 100 } as const;
const DRONE = { w: 172, x: 47, y: 55 };
/** Что говорит єнот, когда впереди помеха с этим номером. Перебивать медведей не станет: подождёт. */
const TALKS: Partial<Record<number, keyof typeof SAID.raccoon>> = { 1: 'net', 2: 'hats', 4: 'washer', 6: 'circus' };
/** Какая доля облачка у медведей слева от них: там оно єнота не закрывает. То же число — в стилях. */
const CRY = 0.78;
/** Сколько секунд видны слова єнота и медведей. */
const READ = { raccoon: 1.7, bears: 1.4 };
/** Дрон, которого сбила шапка, падает не отвесно: какая доля хода у него осталась. */
const FALLS = 0.4;
/** Куда у шапки смотрит нос, градусы: взлетает — вверх, падает — вниз. */
const nose = (vy: number) => clamp(vy / 12, -42, 42);
/** Берега. w — ширина левого, лёжа и стоя, shore — где он кончается. from — через сколько точек после финиша начинается правый, lawn — где на нём садиться,
 *  grass — насколько трава выше воды, sign — середина доски над дверью, доли картинки. */
const CAGE = { w: [440, 420], shore: [100, 250] } as const;
const HOME = { w: 820, from: 150, lawn: 262, grass: 84, sign: [0.746, 0.578] } as const;
const FACES = ['bear_base_1', 'bear_base_2', 'bear_base_3'];

interface Stand {
  gate: Gate;
  /** Плот и пирамида снизу, аэростат с сеткой сверху. */
  low: HTMLElement;
  tower: HTMLElement;
  raft: HTMLElement;
  bears: HTMLImageElement[];
  high: HTMLElement;
  shout: HTMLElement;
  /** До какой секунды полёта видно его облачко. */
  until: number;
  lean: Spring;
  passed: boolean;
}
/** Шапка в полёте. born — когда вылетела, shift — с чего начинает покачиваться. spin — отскочила и кувыркается. */
interface Cap { el: HTMLElement; born: number; shift: number; turn: number; spin: number }
/** Медведь, который уже падает в воду или плавает. */
interface Falling { el: HTMLImageElement; x: number; y: number; vx: number; vy: number; turn: number; spin: number; wet: boolean; stand: Stand; top: boolean }

class RaccoonGame implements Game {
  private play: Play;
  private flight: Flight;
  private view = pic('bg_river', 'mini-raccoon__view');
  private waves = [0.55, 0.78, 1].map((deep) => h('div', { class: 'mini-raccoon__waves', style: `opacity: ${deep * 0.8}` }));
  private cage = pic('bank_cage');
  private home = pic('bank_home');
  /** Пена там, где берег уходит в воду. */
  private surf = [0, 1].map(() => h('i', { class: 'mini-raccoon__surf' }));
  private shade = h('i', { class: 'mini-raccoon__shade' });
  private drone = pic('drone_glad', 'mini-raccoon__drone');
  private words = h('p', { class: 'mini__bubble is-above', hidden: true });
  private sign = h('b', { class: 'mini-raccoon__sign' }, SAID.home);
  private stands: Stand[];
  private hats = new Map<Hat, Cap>();
  private falling: Falling[] = [];
  private tilt = new Spring(90, 9);
  private up = false;
  private ended: Crash | 'won' | null = null;
  /** Сколько секунд прошло с конца попытки и с начала игры. */
  private after = 0;
  private clock = 0;
  private scared = 0;
  private buzz = 0;
  /** Что єнот уже сказал, что скажет, как только медведи замолчат, и до какой секунды видны его слова. */
  private said = new Set<string>();
  private next: keyof typeof SAID.raccoon | null = null;
  private until = 0;
  /** Слова под єнотом: сверху край сетки, его надо видеть. */
  private below = false;
  private size = { zoom: 1, front: 300, sea: 600, w: 0, shore: 0 };

  constructor(play: Play) {
    this.play = play;
    const { sea, zoom } = this.measure();
    this.flight = newFlight(Math.random, clamp((sea - play.top - 6) / zoom, 480, 800), play.ease);
    this.stands = this.flight.gates.map((gate, i) => this.stand(gate, i));
    play.world.append(this.view, ...this.waves.slice(0, 2), this.cage, this.home, this.sign, ...this.surf, ...this.stands.flatMap(({ low, high }) => [high, low]), this.waves[2]!, this.shade, ...this.stands.map(({ shout }) => shout), this.drone, this.words);
    this.count();
  }

  private stand(gate: Gate, index: number): Stand {
    // Нижний нарисован последним: он держит верхнего за лапы.
    const bears = Array.from({ length: gate.bears }, (_, i) => {
      const top = i === gate.bears - 1;
      const el = pic(top ? 'bear_net' : FACES[(i + index) % FACES.length]!, 'mini-raccoon__bear');
      if (top) this.pose(el, 'bear_net'); else el.style.width = `${(BEAR * 573) / 672}px`;
      return el;
    });
    const raft = pic('bear_raft');
    const tower = h('div', { class: 'mini-raccoon__tower' }, h('div', { class: 'mini-raccoon__raft' }, raft), ...[...bears].reverse());
    const shout = h('p', { class: 'mini__bubble is-above mini-raccoon__cry', hidden: true });
    const net = h('div', { class: 'mini-raccoon__net' }, pic('net'));
    return {
      gate, tower, raft, bears, shout, until: 0, lean: new Spring(60, 5), passed: false,
      low: h('div', { class: 'mini-raccoon__low', hidden: !gate.bears }, h('i', { class: 'mini__foam' }), tower),
      high: h('div', { class: 'mini-raccoon__high', hidden: gate.net === null }, net, pic('balloon', 'mini-raccoon__balloon', BALLOON.w)),
    };
  }

  /** Меняет позу, а ступни остаются на месте. */
  private pose(el: HTMLImageElement, name: keyof typeof POSE): void {
    swap(el, name);
    el.style.width = `${POSE[name].w}px`;
    el.style.translate = `-${POSE[name].foot}% -100%`;
    el.style.transformOrigin = `${POSE[name].foot}% 100%`;
  }

  begin(): void {
    this.up = false;
    if (this.ended) backOff(this.flight);
    this.ended = null;
    this.after = 0;
    this.tilt = new Spring(90, 9);
    swap(this.drone, 'drone_glad');
    this.drone.className = 'mini__pic mini-raccoon__drone';
    this.drone.hidden = this.shade.hidden = false;
    for (const { bears, gate, passed } of this.stands) if (gate.bears && !passed) this.pose(bears.at(-1)!, 'bear_net');
    this.sweep();
    this.next = null;
    this.talk('start');
  }

  press(): void { this.up = true; }
  release(): void { this.up = false; }

  /** Где вода и крупно ли всё. Стоя неба больше, и єнот ближе к краю: иначе помеху видно слишком поздно. */
  private measure() {
    const { w, h: high, tall: phone, top, low } = this.play;
    const sea = phone ? Math.min(high - low - 100, high * 0.85) : high - Math.max(low + 30, 92);
    const zoom = this.flight ? Math.min(1, (sea - top - 6) / this.flight.high) : 1;
    this.size = { zoom, sea, w, front: phone ? w * 0.23 : clamp(w * 0.26, 220, 460), shore: CAGE.shore[phone ? 1 : 0] };
    return this.size;
  }

  layout(): void {
    const { w, h: high } = this.play;
    const { zoom, sea } = this.measure();
    // Горизонт — на своём месте, а картинка закрывает всё до низа. Выше неё — небо того же цвета.
    const line = sea - (this.play.tall ? 250 : 190);
    const tallest = Math.max((high - line) / (1 - HORIZON), (w * 1.16) / VIEW, this.play.tall ? 0 : line / HORIZON);
    this.view.style.height = `${tallest}px`;
    this.view.style.width = `${tallest * VIEW}px`;
    this.view.style.top = `${line - tallest * HORIZON}px`;
    this.waves.forEach((el, i) => { el.style.width = `${w + 420}px`; el.style.top = `${mix(line + 40, sea + 34, i / 2)}px`; });
    // Левый берег начинается за краем экрана, каким бы широким тот ни был.
    this.cage.style.width = `${this.play.tall ? CAGE.w[1] * zoom : Math.max(CAGE.w[0] * zoom, this.size.front + CAGE.shore[0] * zoom + 6)}px`;
    this.home.style.width = `${HOME.w * zoom}px`;
    this.drone.style.width = `${DRONE.w * zoom}px`;
    for (const { gate, low, high: above } of this.stands) {
      for (const el of [low, above]) el.style.setProperty('--zoom', String(zoom));
      if (gate.net === null) continue;
      // Аэростат — под самым потолком, но не дальше, чем достаёт картинка сетки. Поверх него дрон не пройдёт.
      const long = clamp(this.flight.high - BALLOON.under - gate.net, ...BALLOON.net);
      above.style.setProperty('--long', `${long}px`);
    }
    this.draw(0, 0);
  }

  frame(dt: number, time: number, on: boolean): void {
    const { flight } = this;
    this.clock += dt;
    for (const { shout, until } of this.stands) if (this.clock > until) shout.hidden = true;
    if (on) {
      const { end, thrown } = tickFlight(flight, dt, this.up, Math.random);
      this.hum(dt);
      if (thrown) this.throws(thrown);
      if (end) this.finish(end);
      this.count();
    } else {
      // На карточке с правилами река стоит, а плоты качаются.
      flight.time += this.ended ? 0 : dt;
      this.after += dt;
      this.settle(dt);
    }
    this.draw(dt, time);
  }

  private count(): void { this.play.score(SAID.left(metres(this.flight))); }

  private hum(dt: number): void {
    this.buzz -= dt;
    if (this.buzz > 0) return;
    this.buzz = 0.1;
    sound('buzz', this.up ? 1 : 0);
  }

  /** Єнот говорит каждое один раз за игру. */
  private talk(what: keyof typeof SAID.raccoon): void {
    if (this.said.has(what)) return;
    this.said.add(what);
    this.next = what;
  }

  private speak(): void {
    if (this.clock > this.until) this.words.hidden = true;
    if (!this.next || this.stands.some(({ passed, shout }) => passed && !shout.hidden)) return;
    say(this.words, SAID.raccoon[this.next]);
    this.below = this.next === 'net';
    this.until = this.clock + READ.raccoon;
    this.next = null;
  }

  private throws(gate: Gate): void {
    const stand = this.stands.find((one) => one.gate === gate)!;
    stand.lean.push(-260);
    sound('flap');
    this.cry(stand, SAID.throws);
  }

  /** Летящему вслед кричат уже из-под плота: над медведями в это время єнот и сетка. */
  private cry(stand: Stand, text: string): void {
    stand.shout.className = `mini__bubble mini-raccoon__cry ${stand.passed ? 'is-under' : 'is-above'}`;
    say(stand.shout, text);
    stand.until = this.clock + READ.bears;
  }

  private finish(end: Crash | 'won'): void {
    this.ended = end;
    this.after = 0;
    const { flight, size } = this;
    const [x, y] = [this.x(flight.x), this.y(flight.y)];
    if (end === 'won') { this.play.won(3600); return; }
    // Не успел сказать — скажет со второй попытки.
    if (this.next) this.said.delete(this.next);
    this.next = null;
    this.words.hidden = true;
    this.shake(end);
    const stand = this.stands.find(({ gate }) => gate === nextGate(flight));
    if (end === 'bear' && stand) {
      // Єнот уже в сачке: дрона отдельно больше нет.
      this.pose(stand.bears.at(-1)!, 'bear_caught');
      stand.lean.push(150);
      this.drone.hidden = this.shade.hidden = true;
      sound('flap');
    } else if (end === 'net') {
      swap(this.drone, 'raccoon_net');
      this.drone.classList.add('is-net');
      sound('clank');
    } else if (end === 'hat') {
      swap(this.drone, 'drone_fear');
      this.tilt.push(420);
      sound('clank');
    } else this.dunk();
    // В сетке єнот висит выше, чем летел: слово — под ним.
    this.play.shout(SAID.crash[end], x + 40, end === 'net' ? y + 70 * size.zoom : Math.max(this.play.top + 40, y - 120 * size.zoom), true);
    this.play.miss(end, end === 'hat' ? 1700 : 1300);
  }

  /** Река встала, а шапки летят как летели и только потом теряют ход. Та, что попала, отскакивает вверх. */
  private shake(end: Crash): void {
    const { flight } = this;
    for (const hat of flight.hats) hat.vx -= flight.speed * (end === 'hat' ? 1 - FALLS : 1);
    if (end !== 'hat') return;
    const far = ({ x, y }: Hat) => Math.hypot(x - flight.x, y - flight.y);
    const hit = flight.hats.reduce((a, b) => (far(b) < far(a) ? b : a));
    const was = nose(hit.vy);
    hit.vx = flight.speed * FALLS - 60;
    hit.vy = 360;
    const cap = this.hats.get(hit);
    if (cap) Object.assign(cap, { spin: 560, turn: was - nose(hit.vy) });
  }

  /** Плюх: из воды торчат єнот и дрон. */
  private dunk(): void {
    const { sea, zoom } = this.size;
    sound('splash');
    flash(this.play.world, pic('splash', 'mini__splash'), this.x(this.flight.x), sea + 6);
    this.flight.y = 0;
    swap(this.drone, 'raccoon_wet');
    this.drone.style.width = `${DRONE.w * zoom}px`;
    this.drone.classList.add('is-wet');
    this.shade.hidden = true;
  }

  /** Попытка кончилась, а картинка ещё живёт: падает, качается или садится дома. */
  private settle(dt: number): void {
    const { flight, after } = this;
    for (const hat of flight.hats) {
      hat.vx *= Math.exp(-1.8 * dt);
      hat.x += hat.vx * dt;
      hat.y += hat.vy * dt;
      hat.vy -= 760 * dt;
    }
    flight.hats = flight.hats.filter(({ y }) => y > 0);
    if (this.ended === 'hat' && !this.drone.classList.contains('is-wet')) {
      flight.vy -= 900 * dt;
      flight.y += flight.vy * dt;
      flight.x += flight.speed * FALLS * dt;
      if (flight.y < 30) this.dunk();
    }
    if (this.ended === 'won') this.land(dt, after);
  }

  /** Дом: дрон снижается над травой, єнот прыгает, дрон улетает, а єнот уже с кавуном. */
  private land(dt: number, t: number): void {
    const { flight } = this;
    const stop = flight.end + HOME.from + HOME.lawn;
    if (t < 1.5) {
      flight.x += (stop - flight.x) * Math.min(1, dt * 3.4);
      flight.y += (HOME.grass + 150 - flight.y) * Math.min(1, dt * 3.2);
      return;
    }
    if (this.said.has('home')) return;
    this.said.add('home');
    swap(this.drone, 'drone_free');
    this.drone.classList.add('is-free');
    const { zoom } = this.size;
    const jump = pic('raccoon_jump', 'mini__pic--foot mini-raccoon__jump', 128 * zoom);
    const [x, y] = [this.x(flight.x) + 6 * zoom, this.y(HOME.grass)];
    flash(this.play.world, jump, x, y);
    setTimeout(() => {
      if (!this.drone.isConnected) return;
      const sits = pic('raccoon_home', 'mini__pic--foot mini-raccoon__sits', 150 * zoom);
      Object.assign(sits.style, { left: `${x + 70 * zoom}px`, top: `${y + 6}px` });
      this.play.world.append(sits);
      sound('reveal');
      this.play.shout(SAID.homeShout, x + 80 * zoom, y - 230 * zoom);
    }, 620);
  }

  /** Пролетел: верхний махнул вслед, и вся пирамида посыпалась в воду. */
  private topple(stand: Stand): void {
    const { gate, bears, low } = stand;
    stand.passed = true;
    if (!gate.bears) return;
    const mark = this.stands.filter((one) => one.passed && one.gate.bears).length - 1;
    this.words.hidden = true;
    this.cry(stand, SAID.passed[mark % SAID.passed.length]!);
    this.pose(bears.at(-1)!, 'bear_swing');
    setTimeout(() => {
      if (!low.isConnected) return;
      bears.forEach((bear, i) => {
        bear.hidden = true;
        const el = pic(i === bears.length - 1 ? 'bear_fly' : FACES[(mark + i) % FACES.length]!, 'mini-raccoon__faller', BEAR * 0.9 * this.size.zoom);
        this.play.world.insertBefore(el, this.shade);
        const share = (i + 1) / bears.length;
        this.falling.push({ el, x: gate.x + 20 * share, y: R.raft + R.step * i + BEAR / 2, vx: 60 + 230 * share, vy: 120 + 90 * share, turn: 0, spin: 160 + 160 * Math.random(), wet: false, stand, top: i === bears.length - 1 });
      });
    }, calm.matches ? 0 : 190);
  }

  /** Всё, что падало, исчезает: єнот снова перед той же помехой. */
  private sweep(): void {
    for (const { el } of this.falling) el.remove();
    this.falling = [];
    for (const { el } of this.hats.values()) el.remove();
    this.hats.clear();
    for (const { shout } of this.stands) shout.hidden = true;
  }

  private y(high: number): number { return this.size.sea - high * this.size.zoom; }
  private x(at: number): number { return this.size.front + (at - this.camera) * this.size.zoom; }

  /** Правый берег встал к краю экрана — дальше летит только єнот. */
  private get camera(): number {
    const { w, front, zoom } = this.size;
    return Math.min(this.flight.x, this.flight.end + HOME.from + HOME.w - (w - front) / zoom);
  }

  private draw(dt: number, time: number): void {
    const { flight, size: { zoom, sea, w } } = this;
    const still = calm.matches ? 0 : 1;
    const way = this.camera * zoom;
    const front = this.x(flight.x);
    put(this.view, -(this.view.offsetWidth - w) * clamp(this.camera / flight.end, 0, 1), 0);
    this.waves.forEach((el, i) => put(el, -((way * [0.45, 0.72, 1][i]!) % 400), Math.sin(time * 1.3 + i * 2) * 3 * still));
    put(this.cage, this.x(this.size.shore) - this.cage.offsetWidth, sea - this.cage.offsetHeight + 8 * zoom);
    const [home, roof] = [this.x(flight.end + HOME.from), sea - this.home.offsetHeight + 8 * zoom];
    put(this.home, home, roof);
    for (const [i, bank] of [this.cage, this.home].entries()) {
      this.surf[i]!.style.width = `${bank.offsetWidth}px`;
      put(this.surf[i]!, i ? home : this.x(this.size.shore) - bank.offsetWidth, sea + 8 * zoom);
    }
    put(this.sign, home + this.home.offsetWidth * HOME.sign[0], roof + this.home.offsetHeight * HOME.sign[1], -1, zoom);
    for (const stand of this.stands) this.drawStand(stand, dt, time * still);
    this.drawHats(dt);
    this.drawFalling(dt, time * still);

    // Дрон кренится туда, куда летит. В сетке висит вместе с ней.
    const { ended, drone } = this;
    this.tilt.step(dt, ended === 'hat' ? 160 : clamp(-flight.vy / 26, -11, 11));
    const shake = Math.sin(time * 31) * 1.1 * still;
    const y = this.y(flight.y);
    if (drone.classList.contains('is-wet')) put(drone, front, sea + 22 * zoom + Math.sin(time * 2.4) * 4 * still);
    else if (drone.classList.contains('is-net')) put(drone, front, y - 96 * zoom, Math.sin(time * 5) * 9 * Math.exp(-this.after) * still);
    else if (drone.classList.contains('is-free')) put(drone, front + 420 * zoom * smooth((this.after - 1.7) / 1.8), y - 60 * zoom - 640 * zoom * smooth((this.after - 1.6) / 2.2), -9);
    else put(drone, front, y + shake, this.tilt.value);
    this.shade.style.opacity = clamp(1.05 - flight.y / 420, 0.12, 0.8).toFixed(2);
    put(this.shade, front, sea + 14 * zoom, 0, zoom * mix(1.15, 0.6, clamp(flight.y / 420, 0, 1)));
    if (!ended) this.fear(dt);
    this.speak();
    const under = this.below || y - 190 * zoom < this.play.top + 40;
    this.words.classList.toggle('is-under', under);
    this.words.classList.toggle('is-above', !under);
    this.speech(this.words, front, y + (under ? 96 : -108) * zoom);
  }

  private drawStand(stand: Stand, dt: number, time: number): void {
    const { gate, low, tower, raft, bears, high, shout, lean } = stand;
    const { flight, size: { zoom, sea, w } } = this;
    const x = this.x(gate.x);
    if (!stand.passed && !this.ended && flight.x > gate.x) this.topple(stand);
    const near = x > -260 * zoom && x < w + 320 * zoom;
    for (const el of [low, high]) el.style.visibility = near ? '' : 'hidden';
    if (!near) return;
    lean.step(dt);
    const wave = Math.sin(time * 1.7 + gate.shift);
    if (gate.bears) {
      low.style.transform = `translate(${x.toFixed(1)}px, ${(sea + wave * 3).toFixed(1)}px) scale(${zoom.toFixed(3)})`;
      // Чем выше пирамида, тем сильнее её качает.
      put(tower, 0, 0, wave * 0.5 * Math.sqrt(gate.bears) + lean.value * 0.3);
      put(raft, 0, 0);
      bears.forEach((el, i) => {
        const top = i === bears.length - 1;
        put(el, Math.sin(time * 2.6 + gate.shift + i * 1.3) * 1.6 * i, -R.raft - R.step * i - (top ? hopOf(gate, flight.time) : 0), top ? lean.value : 0);
      });
      if (!bears[0]!.hidden) this.speech(shout, x, stand.passed ? this.deep(shout) : sea - (tall(gate.bears) + 8) * zoom, CRY);
    }
    if (gate.net !== null) high.style.transform = `translate(${x.toFixed(1)}px, ${this.y(netOf(gate, flight.time)).toFixed(1)}px) rotate(${(Math.sin(time * 1.1 + gate.shift) * 1.2).toFixed(2)}deg) scale(${zoom.toFixed(3)})`;
  }

  /** Облачко у того, кто говорит. У края экрана отступает, чтобы поместиться целиком, а хвостик остаётся при говорящем. left — какая доля слева от него. */
  private speech(el: HTMLElement, x: number, y: number, left = 0.5): void {
    if (el.hidden) return;
    const wide = el.offsetWidth;
    const at = clamp(x, wide * left + 10, Math.max(wide * left + 10, this.size.w - wide * (1 - left) - 10));
    put(el, at, y);
    el.style.setProperty('--tail', `${(100 * clamp(left + (x - at) / wide, 0.12, 0.88)).toFixed(1)}%`);
  }

  /** Где облачко под плотом. */
  private deep(el: HTMLElement): number { return Math.min(this.size.sea + 40 * this.size.zoom, this.play.h - el.offsetHeight - 10); }

  /** Ушанка летит носом вперёд по своей дуге и чуть покачивается, каждая в свой такт. Из лапы вылетает мелкой и сразу вырастает. */
  private drawHats(dt: number): void {
    const { zoom, sea } = this.size;
    const { hats } = this.flight;
    for (const hat of hats) {
      let cap = this.hats.get(hat);
      if (!cap) {
        cap = { el: pic('fur_hat_2', 'mini-raccoon__hat', 72 * zoom), born: this.clock, shift: this.hats.size * 2.4, turn: 0, spin: 0 };
        this.hats.set(hat, cap);
        this.play.world.insertBefore(cap.el, this.shade);
      }
      const age = this.clock - cap.born;
      if (!calm.matches) cap.turn += cap.spin * dt;
      const rock = calm.matches ? 0 : Math.sin(age * 6.5 + cap.shift) * 9;
      put(cap.el, this.x(hat.x), this.y(hat.y), cap.turn + nose(hat.vy) + rock, 0.5 + 0.5 * smooth(age / 0.16));
    }
    for (const [hat, { el }] of this.hats) {
      if (hats.includes(hat)) continue;
      const x = this.x(hat.x);
      if (hat.y <= 0 && x > 0) flash(this.play.world, pic('splash', 'mini__splash', 84 * zoom), x, sea + 6);
      el.remove();
      this.hats.delete(hat);
    }
  }

  private drawFalling(dt: number, time: number): void {
    const { zoom, sea } = this.size;
    this.falling = this.falling.filter((one) => {
      const { el } = one;
      if (!one.wet) {
        one.vy -= 760 * dt;
        one.x += one.vx * dt;
        one.y += one.vy * dt;
        one.turn += one.spin * dt;
        if (one.y < 8) {
          one.wet = true;
          sound('splash');
          flash(this.play.world, pic('splash', 'mini__splash', 120 * zoom), this.x(one.x), sea + 6);
          swap(el, 'bear_wet');
          el.classList.add('is-wet');
          el.style.width = `${132 * zoom}px`;
        }
      }
      const x = this.x(one.x);
      if (x < -200) { el.remove(); return false; }
      if (one.top) this.speech(one.stand.shout, x, this.deep(one.stand.shout), CRY);
      if (one.top && x < -70 * zoom) one.stand.shout.hidden = true;
      if (one.wet) put(el, x, sea + 16 * zoom + Math.sin(time * 3 + one.x) * 3); else put(el, x, this.y(one.y), one.turn);
      return true;
    });
  }

  /** Єнот пугается, когда летит прямо в помеху. */
  private fear(dt: number): void {
    const { flight } = this;
    const gate = nextGate(flight);
    const { h: tallness } = R.body;
    const bad = gate && gate.x - flight.x < 340
      && ((gate.bears && flight.y - tallness / 2 < topOf(gate, flight.time) + 6) || flight.y + tallness / 2 > netOf(gate, flight.time) - 6);
    const hat = flight.hats.some(({ x, y }) => x > flight.x && x - flight.x < 330 && Math.abs(y - flight.y) < 84);
    if (bad || hat || flight.y < tallness * 0.75) this.scared = 0.35;
    this.scared -= dt;
    swap(this.drone, this.scared > 0 ? 'drone_fear' : 'drone_glad');
    const words = gate && gate.x - flight.x < (gate.hats ? R.hat.from : 440) && TALKS[flight.gates.indexOf(gate)];
    if (words) this.talk(words);
    if (flight.end - flight.x < 640) this.talk('melon');
  }
}

export const raccoon: GameKind = {
  make: (play) => new RaccoonGame(play),
  icon: 'drone_glad',
  arts: ['bg_river', 'bank_cage', 'bank_home', 'drone_glad', 'drone_fear', 'drone_free', 'raccoon_net', 'raccoon_wet', 'raccoon_jump', 'raccoon_home', ...FACES,
    'bear_net', 'bear_caught', 'bear_swing', 'bear_fly', 'bear_wet', 'bear_raft', 'balloon', 'net', 'fur_hat_2', 'splash'],
};
