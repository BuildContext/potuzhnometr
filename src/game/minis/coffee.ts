// «Кава в Монако»: держишь — машина едет, отпустил — тормозит. Шлагбаумы поднимаются и падают, кофе остывает.
import { COFFEE } from '../../data/balance.ts';
import type { Random } from '../actions.ts';

export interface Gate {
  x: number;
  /** Сколько секунд он поднят и сколько опущен. shift — где он в своём круге в начале пути. */
  open: number;
  closed: number;
  shift: number;
}

export interface Drive {
  /** Передний бампер. */
  x: number;
  speed: number;
  time: number;
  /** Где кончается дорога. */
  end: number;
  /** Сколько секунд кофе ещё тёплый. */
  warm: number;
  gates: Gate[];
}

export function newDrive(random: Random, stops: number, ease = 0): Drive {
  const kind = 1 + COFFEE.easier * ease;
  const [near, far] = COFFEE.gap;
  let x = COFFEE.first;
  const gates = Array.from({ length: stops }, (_, i): Gate => {
    if (i) x += near + random() * (far - near);
    const share = i / Math.max(1, stops - 1);
    const open = (COFFEE.open[0] + (COFFEE.open[1] - COFFEE.open[0]) * share) * kind;
    const closed = (COFFEE.closed[0] + (COFFEE.closed[1] - COFFEE.closed[0]) * share) / kind;
    return { x, open, closed, shift: random() * (open + closed) };
  });
  return { x: 0, speed: 0, time: 0, end: x + COFFEE.tail + COFFEE.van, warm: COFFEE.seconds * kind, gates };
}

/** Насколько стрела поднята: 0 — лежит, 1 — вверху. */
export function lift(gate: Gate, time: number): number {
  const at = (time + gate.shift) % (gate.open + gate.closed);
  const { swing } = COFFEE;
  if (at < swing) return at / swing;
  if (at < gate.open - swing) return 1;
  if (at < gate.open) return (gate.open - at) / swing;
  return 0;
}

/** Скоро упадёт: лампа мигает. */
export const warns = (gate: Gate, time: number) => {
  const at = (time + gate.shift) % (gate.open + gate.closed);
  return at > gate.open - COFFEE.swing - 0.5 && at < gate.open;
};

/** Стрела ниже крыши: проехать под ней нельзя. */
const blocks = (gate: Gate, time: number) => lift(gate, time) < 0.6;

export function tickDrive(drive: Drive, dt: number, going: boolean): 'hit' | 'cold' | 'won' | null {
  drive.time += dt;
  drive.speed = going
    ? Math.min(COFFEE.speed, drive.speed + COFFEE.gas * dt)
    : Math.max(0, drive.speed - COFFEE.brake * dt);
  drive.x += drive.speed * dt;
  // Бампер стрелу уже задел, а багажник ещё под ней.
  if (drive.gates.some((gate) => drive.x > gate.x && drive.x - COFFEE.van < gate.x && blocks(gate, drive.time))) return 'hit';
  if (drive.x >= drive.end) return 'won';
  return drive.time >= drive.warm ? 'cold' : null;
}

/** После промаха — снова перед тем же шлагбаумом: он только что поднялся, а кофе снова горячий ровно на остаток дороги. */
export function backUp(drive: Drive): void {
  const passed = drive.gates.filter(({ x }) => drive.x - COFFEE.van >= x).length;
  const at = passed ? drive.gates[passed - 1]!.x + COFFEE.van + 60 : 0;
  const share = (drive.end - at) / drive.end;
  drive.x = at;
  drive.speed = 0;
  drive.warm = drive.time + Math.max(COFFEE.seconds * share * 1.1, 6);
}
