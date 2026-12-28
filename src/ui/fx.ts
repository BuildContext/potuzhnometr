// Вылетающие числа, искры и конфетти на одном прозрачном холсте поверх игры.
import { calm, h } from './dom.ts';

const INK = '#2b1c12';
const NOTES = ['#a4c993', '#8fb87f', '#b4d3a2'];
const FONT = '"Dela Gothic One", "Rubik Variable", sans-serif';

interface Word {
  x: number; y: number; vx: number; vy: number; age: number; life: number;
  text: string; size: number; color: string; tilt: number;
}
interface Bit {
  x: number; y: number; vx: number; vy: number; age: number; life: number;
  size: number; color: string; spin: number; turn: number; shape: 0 | 1 | 2 | 3; pull: number;
}

export class Fx {
  readonly el = h('canvas', { class: 'fx', 'aria-hidden': 'true' });
  private ctx = this.el.getContext('2d')!;
  private words: Word[] = [];
  private bits: Bit[] = [];
  private dirty = false;
  private ratio = 1;

  constructor() {
    const fit = () => {
      this.ratio = Math.min(2, devicePixelRatio || 1);
      this.el.width = Math.round(innerWidth * this.ratio);
      this.el.height = Math.round(innerHeight * this.ratio);
    };
    fit();
    addEventListener('resize', fit);
  }

  /** Открылась бумажка: числа не должны лететь поверх текста. */
  clearWords(): void { this.words = []; }

  word(x: number, y: number, text: string, size: number, color: string, big = false): void {
    if (this.words.length > 28) this.words.shift();
    // На телефоне герой прямо над прибором: числа не должны долетать до лица.
    const lift = Math.min(1, innerHeight / 900);
    this.words.push({
      x, y, text, size, color, age: 0,
      vx: (Math.random() - 0.5) * (big ? 40 : 240),
      vy: (big ? -120 : -230 - Math.random() * 90) * lift,
      life: big ? 1.25 : 0.85,
      tilt: (Math.random() - 0.5) * (big ? 0.16 : 0.3),
    });
  }

  burst(x: number, y: number, count: number, colors: string[], power = 1): void {
    const amount = calm.matches ? Math.ceil(count / 4) : count;
    for (let i = 0; i < amount; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (140 + Math.random() * 320) * power;
      this.bit(x, y, Math.cos(a) * v, Math.sin(a) * v - 120 * power, 5 + Math.random() * 7, 0.45 + Math.random() * 0.4, colors, 900);
    }
  }

  /** Купюры веером из щели: вправо и вверх, потом падают, переворачиваясь. */
  bills(x: number, top: number, bottom: number, size: number): void {
    const amount = calm.matches ? 4 : 20;
    for (let i = 0; i < amount; i++) {
      const y = top + (bottom - top) * ((i + Math.random()) / amount);
      this.bit(x, y, size * (3 + Math.random() * 15), -size * (5 + Math.random() * 13), size * (0.8 + Math.random() * 0.45), 1.1 + Math.random() * 0.7, NOTES, size * 26, 3);
    }
  }

  /** Дождь из бумажек при выходе нового героя. */
  confetti(colors: string[]): void {
    const amount = calm.matches ? 20 : 130;
    for (let i = 0; i < amount; i++) {
      const left = i % 2 === 0;
      this.bit(
        left ? -10 : innerWidth + 10, innerHeight * (0.35 + Math.random() * 0.3),
        (left ? 1 : -1) * (260 + Math.random() * innerWidth * 0.75), -420 - Math.random() * 560,
        8 + Math.random() * 9, 2 + Math.random() * 1.4, colors, 760,
      );
    }
  }

  private bit(x: number, y: number, vx: number, vy: number, size: number, life: number, colors: string[], pull: number, shape = Math.floor(Math.random() * 3)): void {
    if (this.bits.length > 320) return;
    this.bits.push({
      x, y, vx, vy, size, life, pull, age: 0,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      spin: (Math.random() - 0.5) * 16, turn: Math.random() * 6,
      shape: shape as Bit['shape'],
    });
  }

  /** Купюра: волнистая бумажка с кружком. Переворачивается, пока летит. */
  private note({ size, color, age, spin }: Bit): void {
    const { ctx } = this;
    const [w, t] = [size / 2, size / 4];
    ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(age * spin)));
    ctx.beginPath();
    ctx.moveTo(-w, -t);
    ctx.quadraticCurveTo(-w / 3, -t * 1.5, 0, -t);
    ctx.quadraticCurveTo(w / 3, -t * 0.5, w, -t);
    ctx.lineTo(w, t);
    ctx.quadraticCurveTo(w / 3, t * 1.5, 0, t);
    ctx.quadraticCurveTo(-w / 3, t * 0.5, -w, t);
    ctx.closePath();
    ctx.lineWidth = Math.max(2, size * 0.09);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, t * 0.55, 0, 7);
    ctx.fillStyle = '#dcedcd';
    ctx.fill();
    ctx.lineWidth *= 0.55;
    ctx.stroke();
  }

  frame(dt: number): void {
    const { ctx, ratio } = this;
    const empty = !this.words.length && !this.bits.length;
    if (empty && !this.dirty) return;
    // Сначала сбросить поворот последнего числа, иначе сотрётся не весь холст.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.el.width, this.el.height);
    this.dirty = !empty;
    if (empty) return;

    this.bits = this.bits.filter((b) => (b.age += dt) < b.life);
    for (const b of this.bits) {
      b.vy += b.pull * dt;
      b.vx *= 1 - 1.6 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
      const fade = Math.min(1, (b.life - b.age) / 0.25);
      ctx.setTransform(ratio, 0, 0, ratio, b.x * ratio, b.y * ratio);
      ctx.rotate(b.turn);
      ctx.scale(fade, fade);
      ctx.beginPath();
      if (b.shape === 3) { this.note(b); continue; }
      if (b.shape === 0) ctx.arc(0, 0, b.size / 2, 0, 7);
      else if (b.shape === 1) ctx.rect(-b.size / 2, -b.size / 3, b.size, b.size / 1.5);
      else { ctx.moveTo(0, -b.size / 1.6); ctx.lineTo(b.size / 1.8, b.size / 2); ctx.lineTo(-b.size / 1.8, b.size / 2); ctx.closePath(); }
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = b.color;
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    this.words = this.words.filter((w) => (w.age += dt) < w.life);
    for (const w of this.words) {
      w.vy *= 1 - 2.4 * dt;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      const t = w.age / w.life;
      const pop = t < 0.12 ? 0.5 + (t / 0.12) * 0.75 : t < 0.24 ? 1.25 - ((t - 0.12) / 0.12) * 0.25 : 1;
      ctx.setTransform(ratio, 0, 0, ratio, w.x * ratio, w.y * ratio);
      ctx.rotate(w.tilt);
      ctx.scale(pop, pop);
      ctx.globalAlpha = Math.min(1, (1 - t) / 0.3);
      ctx.font = `${w.size}px ${FONT}`;
      ctx.lineWidth = Math.max(4, w.size * 0.2);
      ctx.strokeStyle = INK;
      ctx.strokeText(w.text, 0, 0);
      ctx.fillStyle = w.color;
      ctx.fillText(w.text, 0, 0);
      ctx.globalAlpha = 1;
    }
  }
}
