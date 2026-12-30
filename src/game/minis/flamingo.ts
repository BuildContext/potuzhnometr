// «Демонтаж зайвого моста»: первое касание останавливает угол, второе — силу. Птица летит по дуге и садится на пролёт или рядом.
import { FLAMINGO } from '../../data/balance.ts';

/** Где что стоит, в точках экрана: гнездо — в нуле, x вправо, y вверх. */
export interface Strait {
  spans: { from: number; to: number; up: boolean }[];
  /** Высота полотна моста над гнездом. */
  deck: number;
  /** Куда долетает самый сильный бросок под 45 градусов. */
  reach: number;
  slow: number;
}

/** Туда и обратно за period секунд: 0 → 1 → 0. */
const sway = (time: number, period: number) => 1 - Math.abs(((time / period) % 1) * 2 - 1);

/** Угол в градусах через time секунд после начала. */
export const aimAt = (time: number, slow = 1): number => {
  const [low, high] = FLAMINGO.angle;
  return low + (high - low) * sway(time * slow, FLAMINGO.turn);
};
/** Сила, доля полной скорости. */
export const pullAt = (time: number, slow = 1): number => {
  const [low, high] = FLAMINGO.power;
  return low + (high - low) * sway(time * slow, FLAMINGO.pull);
};

const G = 900;
/** Скорость броска: полная сила под 45 градусов долетает как раз до reach. */
const speedOf = (strait: Strait, power: number) => Math.sqrt(G * strait.reach) * power;

/** Где птица через time секунд полёта. */
export function flight(strait: Strait, angle: number, power: number, time: number): { x: number; y: number; turn: number } {
  const v = speedOf(strait, power);
  const a = (angle * Math.PI) / 180;
  const [vx, vy] = [v * Math.cos(a), v * Math.sin(a) - G * time];
  return { x: vx * time, y: v * Math.sin(a) * time - (G * time * time) / 2, turn: (Math.atan2(vy, vx) * 180) / Math.PI };
}

/** Когда она на пути вниз окажется на высоте level. null — так высоко не поднимется. */
export function fallsTo(strait: Strait, angle: number, power: number, level: number): number | null {
  const vy = speedOf(strait, power) * Math.sin((angle * Math.PI) / 180);
  const under = vy * vy - 2 * G * level;
  return under < 0 ? null : (vy + Math.sqrt(under)) / G;
}

/** На какой пролёт она сядет и когда. span −1 — мимо: тогда time — это когда она уже в воде, на высоте sea. */
export function launch(strait: Strait, angle: number, power: number, sea: number): { span: number; time: number } {
  const time = fallsTo(strait, angle, power, strait.deck);
  if (time !== null) {
    const { x } = flight(strait, angle, power, time);
    const span = strait.spans.findIndex(({ from, to, up }) => up && x > from - FLAMINGO.body && x < to + FLAMINGO.body);
    if (span >= 0) return { span, time };
  }
  return { span: -1, time: fallsTo(strait, angle, power, sea)! };
}
