// Стрелка Арестовича. Начинается на листе его трибуны и с каждым рубежом «Маркера» уползает дальше: через кромку на стену,
// над головой, за край.
import { calm, svg } from './dom.ts';

type Point = readonly [x: number, y: number];
/** Рубежи по порядку, у каждого свой кусок ломаной. */
type Route = readonly (readonly Point[])[];

/** На листе, в точках трибуны: крышка от 20 до 880, её верх — ноль. Последняя точка на кромке. */
const SHEET: Route = [
  [[72, 522], [98, 418], [122, 464], [148, 306]],
  [[158, 350], [176, 0]],
];
/** По стене слева от головы: x — доля пути вбок от кромки до макушки, y — в точках героя. */
const CLIMB: Route = [[], [[0.1, -120]], [[0.24, -72], [0.52, -290]], [[0.66, -242], [1, -530]]];
/** Макушка слева, точки героя: 0;0 — середина верха трибуны. */
const CROWN = -200;
/** Дальше над головой и за край, в точках героя. Широкий экран. */
const WIDE: Route = [[], [], [], [[60, -560]], [[250, -500], [300, -555], [420, -420], [470, -500]], [[560, -330], [610, -400], [640, -130], [745, -270]]];
/** Телефон стоя: места по бокам мало, зато над головой свободно. */
const TALL: Route = [[], [], [], [[60, -585]], [[260, -520], [330, -585], [440, -470], [500, -560]], [[600, -450], [650, -520], [760, -330]]];

/** Быстрота маркера, точек в секунду. */
const SPEED = 620;
/** Ближе этого к линии — попал в неё, точек. */
const NEAR = 24;
const tall = matchMedia('(max-aspect-ratio: 9/10)');
const canvas = (more = '') => svg(`<svg class="arrow ${more}" viewBox="-800 -620 1600 1000" aria-hidden="true"><path class="arrow__line"/><path class="arrow__tip" d="M-40 -30 L0 0 L-40 30"/></svg>`);

export class Arrow {
  /** По стене, за спиной героя. */
  readonly el = canvas();
  /** Та же стрелка поверх трибуны, видна только ниже кромки. */
  readonly front = canvas('arrow--front');
  private rung = 0;
  private points: Point[] = [];
  /** Длина пути до конца каждого рубежа. */
  private ends: number[] = [0];
  private drawn = -1;
  private length = 0;
  private desk: HTMLElement;

  constructor(desk: HTMLElement) {
    this.desk = desk;
    const refit = () => { this.route(); this.jump(); };
    refit();
    // Трибуна и герой меряются по-разному, на телефоне отношение своё при каждом размере экрана.
    const size = new ResizeObserver(refit);
    size.observe(this.el);
    size.observe(desk);
    tall.addEventListener('change', refit);
  }

  /** Точка листа в точках героя. */
  private onWall(): (point: Point) => Point {
    const wall = this.el.getBoundingClientRect();
    const desk = this.desk.getBoundingClientRect();
    if (!wall.width || !desk.width) return ([x, y]) => [x - 450, y];
    const unit = wall.width / 1600;
    const k = desk.width / 900 / unit;
    const left = (desk.left - wall.left) / unit - 800;
    return ([x, y]) => [left + x * k, y * k];
  }

  private route(): void {
    const onWall = this.onWall();
    const [edge] = onWall(SHEET.at(-1)!.at(-1)!);
    const parts = (tall.matches ? TALL : WIDE).map((over, i) => [
      ...(SHEET[i] ?? []).map(onWall), ...(CLIMB[i] ?? []).map(([share, y]): Point => [edge + (CROWN - edge) * share, y]), ...over]);
    this.points = [];
    this.ends = [0];
    let length = 0;
    for (const part of parts) {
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
    for (const el of [this.el, this.front]) el.classList.toggle('is-off', rung === 0);
    if (jump) this.jump();
  }

  /** Есть ли она на этой сцене. */
  get on(): boolean { return this.rung > 0; }

  /** Попали ли в нарисованную часть. Линия тонкая, поэтому чуть рядом тоже считается. */
  hit(x: number, y: number): boolean {
    const wall = this.el.getBoundingClientRect();
    if (!this.on || !wall.width) return false;
    const [px, py] = [((x - wall.left) / wall.width) * 1600 - 800, ((y - wall.top) / wall.width) * 1600 - 620];
    let left = this.length;
    let [ax, ay] = this.points[0]!;
    for (const [bx, by] of this.points.slice(1)) {
      if (left <= 0) break;
      const size = Math.hypot(bx - ax, by - ay) || 1;
      const along = Math.max(0, Math.min(size, left, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / size));
      if (Math.hypot(px - ax - ((bx - ax) * along) / size, py - ay - ((by - ay) * along) / size) < NEAR) return true;
      [ax, ay] = [bx, by];
      left -= size;
    }
    return false;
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
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    for (const [nx, ny] of this.points.slice(1)) {
      // Остаток от сложения дробей — это уже конец, иначе наконечник повернётся за следующим куском.
      if (left < 0.01) break;
      const size = Math.hypot(nx - x, ny - y);
      const share = Math.min(1, left / size);
      turn = (Math.atan2(ny - y, nx - x) * 180) / Math.PI;
      x += (nx - x) * share;
      y += (ny - y) * share;
      left -= size;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    for (const { children: [line, tip] } of [this.el, this.front]) {
      line!.setAttribute('d', d);
      tip!.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})`);
    }
  }
}
