// Герой-кукла. Голова, рука и тело — отдельные картинки на общем холсте, рот и веки лежат поверх головы.
// Режут их tools/sprite.sh, patron.sh и heroes.sh, двигает этот файл. Холст и суставы каждого героя — в styles.css.
import { art, hasOwn, hasSprite } from './art.ts';
import { calm, h, replay } from './dom.ts';
import { Spring } from './spring.ts';

const PARTS = ['arm', 'neck', 'body', 'ear_l', 'ear_r', 'head', 'mouth', 'lids'] as const;
type Part = (typeof PARTS)[number];
/** Есть только у пса: шея уходит под ошейник, уши двигаются отдельно. */
const EXTRA: readonly Part[] = ['neck', 'ear_l', 'ear_r'];

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Другой образ меняет только то, для чего есть картинка: голова у героя обычно одна на все костюмы. */
const partArt = (hero: string, look: string, part: Part) => {
  const name = hasOwn(`${look}_${part}`) ? `${look}_${part}` : `${hero}_${part}`;
  return EXTRA.includes(part) && !hasSprite(name) ? '' : art(name);
};

/** В этом образе у трибуны двое: второй нарисован отдельно, <образ>2. */
export const isPair = (look: string) => hasSprite(`${look}2_head`);

/** Чтобы новый герой или образ не появился по частям, его картинки грузятся заранее. */
export function preload(hero: string, look = hero): void {
  const names = PARTS.map((part) => partArt(hero, look, part));
  if (isPair(look)) names.push(...PARTS.map((part) => partArt(hero, `${look}2`, part)));
  if (hasSprite(`${look}_ride`)) names.push(art(`${look}_ride`));
  for (const src of new Set(names)) if (src) new Image().src = src;
}

class Puppet {
  readonly el: HTMLElement;
  private img = Object.fromEntries(PARTS.map((part) => [
    part, h('img', { class: `hero__${part}`, alt: '', draggable: 'false' }),
  ])) as Record<Part, HTMLImageElement>;
  private neck = h('div', { class: 'hero__top' }, this.img.neck);
  private head = h('div', { class: 'hero__top' }, this.img.ear_l, this.img.ear_r, this.img.head, this.img.mouth, this.img.lids);
  private figure = h('div', { class: 'hero__figure' }, this.img.arm, this.neck, this.img.body, this.head);
  private look = '';
  private dog = false;

  /** Прыжок, % роста. Плюс — вниз, за трибуну. */
  private hop = new Spring(150, 13);
  private squash = new Spring(300, 15);
  /** Наклон головы, градусы, и кивок, % роста. */
  private tilt = new Spring(170, 10);
  private bob = new Spring(260, 15);
  private arm = new Spring(240, 13);
  /** Уши, градусы. Плюс — вверх. */
  private earL = new Spring(190, 8);
  private earR = new Spring(210, 8);
  /** Пёс то дёрнет ухом, то наклонит голову. */
  private lean = 0;
  private twitchAt = performance.now() + 2500;
  private side: number;
  private laughUntil = 0;
  private mouthOpen = 0;
  private blinkAt = performance.now() + 1500;

  /** side: 1 или −1, в какую сторону кивнёт первым. Двое кивают навстречу. */
  constructor(side = 1) {
    this.side = side;
    this.el = h('div', { class: 'hero' }, this.figure);
  }

  /** Возвращает true, если герой переоделся. */
  dress(hero: string, look: string): boolean {
    if (look === this.look) return false;
    this.look = look;
    for (const part of PARTS) {
      const src = partArt(hero, look, part);
      this.img[part].hidden = !src;
      if (src) this.img[part].src = src;
    }
    this.dog = hasSprite(`${hero}_ear_l`);
    this.el.dataset.hero = hero;
    this.el.dataset.look = look;
    this.lean = 0;
    return true;
  }

  /** Выскакивает из-за трибуны. */
  enter(): void {
    if (calm.matches) return;
    this.hop.value = 72;
    this.hop.speed = 0;
    this.laughUntil = 0;
    this.mouthOpen = 0;
  }

  /** Удар по прибору: рука вниз, голова кивает то в одну, то в другую сторону. */
  nod(power: number): void {
    this.side = -this.side;
    this.tilt.push(this.side * 58 * power);
    this.bob.push(24 * power);
    this.squash.push(-0.3 * power);
    this.flap(85 * power);
    this.strike(power);
  }

  strike(power: number): void {
    // Лапа короткая: чтобы удар было видно, размах больше.
    this.arm.push(-310 * power * (this.dog ? 1.7 : 1));
  }

  /** Уши отстают от головы: она вниз, они вверх. */
  private flap(speed: number): void {
    this.earL.push(speed);
    this.earR.push(speed * 0.85);
  }

  jump(power = 1): void {
    this.flap(-190 * power);
    this.hop.push(-105 * power);
    this.squash.push(0.5 * power);
    this.arm.push(300 * power);
  }

  /** Хохочет, закрыв глаза, и трясёт рукой. */
  laugh(ms: number): void {
    this.laughUntil = performance.now() + ms;
  }

  /** Крит подбрасывает всегда, но хохот не чаще раза в 3 секунды: иначе герой не закрывает рот. */
  crit(): void {
    this.jump();
    if (performance.now() > this.laughUntil + 2400) this.laugh(600);
  }

  /** Слог: рот открыт. Каждый раз по-разному широко. */
  mouth = (open: boolean): void => {
    this.mouthOpen = open ? (Math.random() < 0.45 ? 0.64 : 1) : 0;
    if (open) {
      this.bob.push(-7);
      this.tilt.push((Math.random() - 0.5) * 22);
    }
  };

  frame(dt: number, time: number): void {
    const now = performance.now();
    const laughs = now < this.laughUntil;
    if (now > this.blinkAt + 130) this.blinkAt = now + (Math.random() < 0.18 ? 120 : 1900 + Math.random() * 3200);

    const open = laughs ? 1 : this.mouthOpen;
    this.img.mouth.style.visibility = open ? 'visible' : 'hidden';
    if (open) this.img.mouth.style.transform = `scaleY(${open})`;
    this.img.lids.style.visibility = laughs || now > this.blinkAt ? 'visible' : 'hidden';
    if (calm.matches) return;

    // Спокойный герой дышит и чуть покачивает головой, голова отстаёт от тела.
    const breath = Math.sin(time * 1.9);
    const hop = this.hop.step(dt);
    const squash = this.squash.step(dt) + 0.004 * breath;
    const tilt = this.tilt.step(dt, laughs ? 2.4 * Math.sin(time * 24) - 4 : this.lean + 1.2 * Math.sin(time * 0.9));
    const bob = this.bob.step(dt, laughs ? 0 : 0.35 + 0.3 * Math.sin(time * 1.9 - 0.8));
    const arm = this.arm.step(dt, laughs ? 13 + 11 * Math.sin(time * 20) : 1.8 * Math.sin(time * 1.3));
    this.figure.style.transform = `translateY(${hop.toFixed(2)}%) scale(${(1 - squash * 0.7).toFixed(4)}, ${(1 + squash).toFixed(4)})`;
    const turn = `translateY(${clamp(bob, -0.45, 2.6).toFixed(2)}%) rotate(${clamp(tilt, -8, 8).toFixed(2)}deg)`;
    this.head.style.transform = turn;
    this.img.arm.style.transform = `rotate(calc(${clamp(arm, -24, 30).toFixed(2)}deg * var(--swing, 1)))`;
    if (this.dog) {
      this.neck.style.transform = turn;
      this.ears(dt, laughs ? 7 * Math.sin(time * 24) : 0, now);
    }
  }

  /** Уши наклоняются вдоль линии, которой приросли к голове: она стоит на месте, и щели не бывает. */
  private ears(dt: number, target: number, now: number): void {
    if (now > this.twitchAt) {
      this.twitchAt = now + 1800 + Math.random() * 3600;
      (Math.random() < 0.5 ? this.earL : this.earR).push(150);
      if (Math.random() < 0.5) this.lean = [-3.5, 0, 2.5][Math.floor(Math.random() * 3)]!;
    }
    const left = clamp(this.earL.step(dt, target), -11, 13);
    const right = clamp(this.earR.step(dt, target), -9, 13);
    this.img.ear_l.style.transform = `skewY(${left.toFixed(2)}deg)`;
    this.img.ear_r.style.transform = `rotate(36.5deg) skewX(${(-0.9 * right).toFixed(2)}deg) scaleY(${(1 + right * 0.02).toFixed(3)}) rotate(-36.5deg)`;
  }
}

/** Кто у трибуны: один герой или двое, за ними бывает машина. Двигаются вместе, говорят по очереди. */
export class Crew {
  private first = new Puppet();
  private second = new Puppet(-1);
  private ride = h('img', { class: 'ride', alt: '', draggable: 'false', hidden: true });
  private speaker = this.first;
  private pair = false;
  /** Снизу вверх. Первой стоит машина: между ней и героями поднимаются картонки. */
  readonly els: HTMLElement[] = [this.ride, this.first.el, this.second.el];

  constructor() { this.second.el.hidden = true; }

  /** Возвращает true, если герой переоделся. */
  dress(hero: string, look: string): boolean {
    if (!this.first.dress(hero, look)) return false;
    this.pair = isPair(look);
    this.second.el.hidden = !this.pair;
    if (this.pair) this.second.dress(hero, `${look}2`);
    this.ride.hidden = !hasSprite(`${look}_ride`);
    if (!this.ride.hidden) {
      this.ride.src = art(`${look}_ride`);
      replay(this.ride, 'is-in');
    }
    this.speaker.mouth(false);
    this.speaker = this.first;
    return true;
  }

  /** Новую фразу говорит другой. Возвращает, с какой он стороны. */
  turn(): '' | 'left' | 'right' {
    if (!this.pair) return '';
    this.speaker.mouth(false);
    this.speaker = this.speaker === this.first ? this.second : this.first;
    return this.speaker === this.first ? 'left' : 'right';
  }

  mouth = (open: boolean): void => this.speaker.mouth(open);
  enter(): void { this.each((one) => one.enter()); }
  nod(power: number): void { this.each((one) => one.nod(power)); }
  strike(power: number): void { this.each((one) => one.strike(power)); }
  jump(power?: number): void { this.each((one) => one.jump(power)); }
  laugh(ms: number): void { this.each((one) => one.laugh(ms)); }
  crit(): void { this.each((one) => one.crit()); }
  frame(dt: number, time: number): void { this.each((one) => one.frame(dt, time)); }

  private each(act: (one: Puppet) => void): void {
    act(this.first);
    if (this.pair) act(this.second);
  }
}
