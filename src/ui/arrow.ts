// Стрелка Арестовича. Начинается на фліпчарте и с каждым рубежом «Маркера» уползает дальше: на стену, над головой, за край.
import { calm, svg } from './dom.ts';

type Point = readonly [x: number, y: number];
/** Рубежи по порядку, у каждого свой кусок ломаной. Точки героя: 0;0 — середина верха трибуны. */
type Route = readonly (readonly Point[])[];

/** Широкий экран: лист слева, стена и потолок над головой, правая стена. */
const WIDE: Route = [
  [[-590, 60], [-545, -20], [-505, 25], [-452, -90]],
  [[-425, -40], [-392, -215]],
  [[-350, -170], [-300, -330]],
  [[-262, -300], [-190, -520], [60, -560]],
  [[250, -500], [300, -555], [420, -420], [470, -500]],
  [[560, -330], [610, -400], [640, -130], [745, -270]],
];
/** Телефон стоя: места по бокам мало, зато над головой свободно. */
const TALL: Route = [
  [[-395, -60], [-365, -125], [-335, -95], [-295, -190]],
  [[-280, -160], [-262, -275]],
  [[-300, -330], [-275, -420]],
  [[-235, -390], [-190, -540], [60, -585]],
  [[260, -520], [330, -585], [440, -470], [500, -560]],
  [[600, -450], [650, -520], [760, -330]],
];

/** Быстрота маркера, точек в секунду. */
const SPEED = 620;
const tall = matchMedia('(max-aspect-ratio: 9/10)');

export class Arrow {
  readonly el = svg('<svg class="arrow" viewBox="-800 -620 1600 1000" aria-hidden="true"><path class="arrow__line"/><path class="arrow__tip" d="M-40 -30 L0 0 L-40 30"/></svg>');
  private line = this.el.querySelector('.arrow__line')!;
  private tip = this.el.querySelector('.arrow__tip')!;
  private rung = 0;
  private points: Point[] = [];
  /** Длина пути до конца каждого рубежа. */
  private ends: number[] = [0];
  private drawn = -1;
  private length = 0;

  constructor() {
    this.route();
    tall.addEventListener('change', () => { this.route(); this.jump(); });
  }

  private route(): void {
    this.points = [];
    this.ends = [0];
    let length = 0;
    for (const part of tall.matches ? TALL : WIDE) {
      for (const point of part) {
        const last = this.points.at(-1);
        if (last) length += Math.hypot(point[0] - last[0], point[1] - last[1]);
        this.points.push(point);
      }
      this.ends.push(length);
    }
  }

  /** rung — сколько рубежей пройдено. jump — сцена только что сменилась, рисовать на глазах нечего. */
  set(rung: number, jump: boolean): void {
    this.rung = rung;
    this.el.classList.toggle('is-off', rung === 0);
    if (jump) this.jump();
  }

  private jump(): void {
    this.length = this.ends[this.rung]!;
    this.drawn = -1;
    this.draw();
  }

  frame(dt: number): void {
    const goal = this.ends[this.rung]!;
    if (this.length === goal) return;
    this.length = calm.matches || this.length > goal ? goal : Math.min(goal, this.length + SPEED * dt);
    this.draw();
  }

  private draw(): void {
    if (this.drawn === this.length) return;
    this.drawn = this.length;
    let left = this.length;
    let [x, y] = this.points[0]!;
    let turn = 0;
    let d = `M${x} ${y}`;
    for (const [nx, ny] of this.points.slice(1)) {
      if (left <= 0) break;
      const size = Math.hypot(nx - x, ny - y);
      const share = Math.min(1, left / size);
      turn = (Math.atan2(ny - y, nx - x) * 180) / Math.PI;
      x += (nx - x) * share;
      y += (ny - y) * share;
      left -= size;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    this.line.setAttribute('d', d);
    this.tip.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})`);
  }
}
