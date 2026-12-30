// «Кава в Монако»: дорога едет навстречу, шлагбаумы поднимаются и падают, на крыше остывает кофе и сеет купюры сейф. Правила — game/minis/coffee.ts.
import { COFFEE } from '../../data/balance.ts';
import { STOPS } from '../../data/minis.ts';
import { backUp, lift, newDrive, tickDrive, warns, type Drive } from '../../game/minis/coffee.ts';
import { calm, h, replay } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { Spring } from '../spring.ts';
import { play as sound } from '../sound.ts';
import { Bits, clamp, pic, put } from './kit.ts';

/** Фоны по дороге: с какого шлагбаума каждый. */
const VIEWS = [{ art: 'road_home', from: 0 }, { art: 'road_alps', from: 3 }, { art: 'road_monaco', from: 5 }];
/** Где на фоне едут колёса, доля его высоты. */
const WHEELS = 0.865;
/** Столик — через столько точек после финиша. */
const TABLE = 400;
/** Где у сейфа дверца: доли ширины машины от заднего бампера и от колёс вверх. */
const SAFE = { x: 0.29, y: 0.6 };
/** Градусы кофе: на старте и когда его уже не пьют. */
const [HOT, COLD] = [84, 36];

class CoffeeGame implements Game {
  private play: Play;
  private drive: Drive | null = null;
  private views = VIEWS.map(({ art }) => pic(art, 'mini-road__view'));
  private dashes = h('div', { class: 'mini-road__dashes' });
  private cup = h('div', { class: 'mini-road__steam', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
  private van = h('div', { class: 'mini-road__van' }, pic('van'), this.cup);
  private gates: { el: HTMLElement; arm: HTMLElement; post: HTMLElement; far: HTMLElement }[] = [];
  private table = pic('cafe_table', 'mini__pic--foot');
  private going = false;
  private ended: 'hit' | 'cold' | 'won' | null = null;
  private tilt = new Spring(120, 9);
  private speed = 0;
  private puff = 0;
  private notes = new Bits();
  private leak = 0;
  private size = { zoom: 1, front: 300, ground: 600, w: 0 };

  constructor(play: Play) {
    this.play = play;
    play.world.append(...this.views, this.dashes, this.van);
    this.start();
  }

  private start(): void {
    this.drive = newDrive(Math.random, STOPS.length, this.play.ease);
    this.gates = this.drive.gates.map((_, i) => {
      const arm = h('div', { class: 'mini-road__arm' }, pic('gate_arm'));
      const post = pic('gate_post', 'mini-road__post');
      const far = h('div', { class: 'mini-road__sign' }, h('b', {}, STOPS[i]!));
      const el = h('div', { class: 'mini-road__gate' }, arm);
      this.play.world.insertBefore(far, this.van);
      this.play.world.insertBefore(post, this.van);
      this.play.world.append(el);
      return { el, arm, post, far };
    });
    this.play.world.insertBefore(this.table, this.van);
    this.temperature();
  }

  begin(): void {
    this.going = false;
    this.speed = 0;
    if (this.ended) backUp(this.drive!);
    this.ended = null;
    this.van.classList.remove('is-hit', 'is-cold');
  }

  layout(): void {
    const { w, h: high, tall } = this.play;
    const zoom = tall ? 0.72 : clamp(w / 1250, 0.7, 1);
    const van = COFFEE.van * zoom;
    // Колёса — где дорога на фоне, а он тянется по высоте экрана.
    const ground = high * (tall ? 0.83 : WHEELS);
    this.size = { zoom, front: van + w * (tall ? 0.035 : 0.09), ground, w };
    for (const view of this.views) {
      view.style.height = `${high}px`;
      view.style.width = `${Math.max((high * 16) / 9, w * 1.12)}px`;
    }
    this.van.style.width = `${van}px`;
    this.dashes.style.width = `${w + 400}px`;
    this.table.style.width = `${200 * zoom}px`;
    for (const { el, post, far } of this.gates) for (const one of [el, post, far]) one.style.setProperty('--zoom', String(zoom));
    this.pose();
  }

  press(): void { this.going = true; this.tilt.push(-26); }
  release(): void { this.going = false; this.tilt.push(24); }

  frame(dt: number, _time: number, on: boolean): void {
    const drive = this.drive!;
    if (on) {
      const end = tickDrive(drive, dt, this.going);
      this.speed = drive.speed;
      this.motor(dt);
      if (end) this.finish(end);
    } else if (this.ended === 'won') {
      // Доехал: катится к столику и встаёт перед ним.
      this.speed = Math.min(this.speed + 700 * dt, (drive.end + TABLE - 140 - drive.x) * 3.2);
      drive.x += this.speed * dt;
    }
    this.tilt.step(dt);
    this.pay(dt);
    this.notes.frame(dt);
    this.temperature();
    this.pose();
  }

  /** Дверца сейфа не закрыта: на ходу из него летят купюры. */
  private pay(dt: number): void {
    this.leak -= dt * (this.speed / COFFEE.speed);
    if (this.leak > 0 || this.speed < 60) return;
    this.leak = 0.16 + Math.random() * 0.3;
    this.toss(-this.speed * (0.5 + Math.random() * 0.3), -90 - Math.random() * 130);
  }

  private toss(vx: number, vy: number): void {
    const { zoom, front, ground } = this.size;
    const el = pic(`note_${1 + Math.floor(Math.random() * 4)}`, 'mini-road__note');
    el.style.width = `${(44 + Math.random() * 12) * zoom}px`;
    this.notes.add(this.play.world, {
      el, x: front - COFFEE.van * zoom * (1 - SAFE.x), y: ground - COFFEE.van * zoom * SAFE.y, vx: vx * zoom, vy: vy * zoom,
      turn: Math.random() * 60 - 30, spin: Math.random() * 240 - 120, weight: 330 * zoom, drag: 0.9, sway: 16 * zoom, life: 1.5,
    });
  }

  /** Мотор тарахтит, пока едем. */
  private motor(dt: number): void {
    this.puff -= dt * (0.4 + this.speed / COFFEE.speed);
    if (this.puff > 0 || this.speed < 30) return;
    this.puff = 0.11;
    sound('motor', this.speed / COFFEE.speed);
  }

  private finish(end: 'hit' | 'cold' | 'won'): void {
    this.ended = end;
    if (end === 'won') { this.play.won(1500); return; }
    this.speed = 0;
    if (end === 'hit') {
      sound('clank');
      if (!calm.matches) replay(this.van, 'is-hit');
      // Тряхнуло — и сейф раскрылся.
      for (let i = 0; i < 12; i++) this.toss(Math.random() * 520 - 330, -260 - Math.random() * 380);
    } else { sound('miss'); this.van.classList.add('is-cold'); }
    this.play.miss(end, 1100);
  }

  private temperature(): void {
    const { warm, time } = this.drive!;
    const share = clamp((warm - time) / COFFEE.seconds, 0, 1);
    this.play.score(`Кава ${Math.round(COLD + (HOT - COLD) * share)}°`);
    this.cup.style.opacity = share.toFixed(2);
  }

  private pose(): void {
    const drive = this.drive!;
    const { zoom, front, ground, w } = this.size;
    const at = (x: number) => front + (x - drive.x) * zoom;
    // Каждый фон медленно плывёт, пока едем по его части дороги, и сменяется у своего шлагбаума.
    const marks = VIEWS.map(({ from }) => (from ? drive.gates[from]!.x - 330 : 0));
    this.views.forEach((view, i) => {
      const [start, end] = [marks[i]!, marks[i + 1] ?? drive.end];
      const share = clamp((drive.x - start) / (end - start), 0, 1);
      put(view, -(view.offsetWidth - w) * share, 0);
      view.style.opacity = i ? clamp((drive.x - start) / 220, 0, 1).toFixed(2) : '1';
    });
    put(this.dashes, -((drive.x * zoom) % (200 * zoom)) - 100, ground + 26 * zoom);
    const bounce = calm.matches ? 0 : Math.sin(drive.x / 21) * 1.6 * (this.speed / COFFEE.speed);
    put(this.van, front - COFFEE.van * zoom, ground + bounce, clamp(this.tilt.value, -3, 3));
    drive.gates.forEach((gate, i) => {
      const { el, arm, post, far } = this.gates[i]!;
      const x = at(gate.x);
      const near = x > -500 * zoom && x < w + 300 * zoom;
      for (const one of [el, post, far]) one.style.visibility = near ? 'visible' : 'hidden';
      if (!near) return;
      // Конец стрелы — ровно там, где проверяют бампер, стойка за ним.
      const foot = x + COFFEE.van * 0.68 * zoom;
      put(el, foot, ground - 92 * zoom);
      arm.style.transform = `rotate(${(lift(gate, drive.time) * 82).toFixed(1)}deg)`;
      put(post, foot, ground - 14 * zoom);
      put(far, foot + 108 * zoom, ground - 26 * zoom);
      post.classList.toggle('is-warning', warns(gate, drive.time));
    });
    put(this.table, at(drive.end + TABLE), ground - 10 * zoom);
  }
}

export const coffee: GameKind = {
  make: (play) => new CoffeeGame(play),
  icon: 'fly_coffee',
  arts: ['van', 'note_1', 'note_2', 'note_3', 'note_4', 'gate_post', 'gate_arm', 'cafe_table', ...VIEWS.map(({ art }) => art)],
};
