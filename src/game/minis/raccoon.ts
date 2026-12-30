// «Єнот летить додому»: держишь — дрон вверх, отпустил — вниз. Снизу медведи друг на друге, сверху сетка под аэростатом, навстречу шапки.
// x — сколько пролетел, y — высота над водой. Высоту неба даёт экран: у телефона оно выше, и медведей там больше.
import { RACCOON as R } from '../../data/balance.ts';
import type { Random } from '../actions.ts';

export interface Gate {
  x: number;
  /** Сколько медведей стоит друг на друге и насколько подпрыгивает верхний. */
  bears: number;
  hop: number;
  /** Высота нижнего края сетки и насколько она ходит вверх-вниз. null — аэростата нет. */
  net: number | null;
  sway: number;
  /** Где они в своём круге. */
  shift: number;
  /** Кидают ли отсюда шапки: одну, две или стену с одной дырой. */
  hats: 0 | 1 | 2 | 'wall';
  sent: boolean;
}

export interface Hat { x: number; y: number; vx: number; vy: number }

export interface Flight {
  x: number;
  y: number;
  vy: number;
  speed: number;
  time: number;
  /** Столько секунд дрон ещё висит сам: в начале и после промаха. */
  hang: number;
  high: number;
  end: number;
  gates: Gate[];
  hats: Hat[];
  ease: number;
}

export type Crash = 'bear' | 'net' | 'hat' | 'water';

const { w: W, h: H } = R.body;
const mix = ([from, to]: readonly [number, number], t: number) => from + (to - from) * t;
/** Высота пирамиды вместе с сачком. */
export const tall = (bears: number) => (bears ? R.raft + R.step * (bears - 1) + R.bear : 0);
const slow = (ease: number) => 1 + R.easier * ease;

export function newFlight(random: Random, high: number, ease = 0): Flight {
  let x: number = R.first;
  let from = high / 2;
  const last = R.plan.length - 1;
  const gates = R.plan.map(({ bears: b, net: n, hats = 0 }, i): Gate => {
    const share = i / last;
    // Шапкам нужно место: пока летит прошлая помеха, их не кидают.
    if (i) x += mix(R.every, share) + (hats ? R.hat.room : 0);
    const gap = Math.min(mix(R.gap, share) * slow(ease), high - tall(1));
    // Пирамида не выше, чем поместится под сеткой и чем успеет подняться дрон.
    const most = 1 + Math.floor((Math.min(high - gap, from + R.reach - gap / 2) - tall(1)) / R.step);
    const bears = b ? Math.max(1, Math.min(b, most, R.most) - (i > 3 && i < last ? Math.floor(random() * 2) : 0)) : 0;
    const low = tall(bears);
    // Сетка — на просвет выше медведей. А без них такая низкая, что придётся снижаться.
    const net = n ? low + gap + (bears ? 0 : random() * 24) : null;
    from = net === null ? Math.max(low + H, Math.min(from, high - H)) : (low + net) / 2;
    return {
      x, bears, net, hats, sent: false, shift: random() * 6,
      hop: bears && !hats && share > 0.4 ? mix(R.hop, share) / slow(ease) : 0,
      sway: net !== null && share > 0.2 ? mix(R.sway, share) / slow(ease) : 0,
    };
  });
  return { x: 0, y: high * 0.55, vy: 0, speed: R.speed[0], time: 0, hang: R.hang[0], high, end: x + R.tail, gates, hats: [], ease };
}

/** Насколько верхний медведь сейчас подпрыгнул. */
export const hopOf = ({ hop, shift }: Gate, time: number) => hop * Math.max(0, Math.sin((time + shift) * R.beat.hop));
/** Верх пирамиды и нижний край сетки: между ними и лететь. */
export const topOf = (gate: Gate, time: number) => tall(gate.bears) + hopOf(gate, time);
export const netOf = ({ net, sway, shift }: Gate, time: number) => (net ?? Infinity) + sway * Math.sin((time + shift) * R.beat.sway);

export function tickFlight(flight: Flight, dt: number, up: boolean, random: Random): { end: Crash | 'won' | null; thrown: Gate | null } {
  flight.time += dt;
  flight.speed = mix(R.speed, Math.min(1, flight.x / flight.end)) / slow(flight.ease);
  flight.x += flight.speed * dt;
  flight.hang = up ? 0 : flight.hang - dt;
  if (flight.hang <= 0) {
    flight.vy = Math.max(-R.fast, Math.min(R.fast, flight.vy + (up ? R.lift : -R.fall) * dt));
    flight.y += flight.vy * dt;
  }
  // Выше дрон не поднимется.
  if (flight.y > flight.high - H / 2) { flight.y = flight.high - H / 2; flight.vy = Math.min(0, flight.vy); }
  const thrown = toss(flight, random);
  for (const hat of flight.hats) {
    hat.x += hat.vx * dt;
    hat.y += hat.vy * dt;
    hat.vy -= R.hat.weight * dt;
  }
  // Упала в воду — уже никого не заденет.
  flight.hats = flight.hats.filter(({ y }) => y > 0);
  return { end: crash(flight), thrown };
}

/** Во что влетел. */
function crash({ x, y, time, end, gates, hats }: Flight): Crash | 'won' | null {
  if (y - H / 2 <= 0) return 'water';
  const gate = gates.find((one) => Math.abs(one.x - x) < (W + R.wide) / 2);
  if (gate?.bears && y - H / 2 < topOf(gate, time)) return 'bear';
  if (gate && y + H / 2 > netOf(gate, time)) return 'net';
  const { w, h } = R.hat;
  if (hats.some((hat) => Math.abs(hat.x - x) < (W + w) / 2 && Math.abs(hat.y - y) < (H + h) / 2)) return 'hat';
  return x >= end ? 'won' : null;
}

/** Шапки летят туда, где єнот сейчас: висишь на месте — попадут. */
function toss(flight: Flight, random: Random): Gate | null {
  const gate = flight.gates.find(({ hats, sent, x }) => hats && !sent && x > flight.x);
  if (!gate || gate.x - flight.x > R.hat.from) return null;
  gate.sent = true;
  const [x, y] = [gate.x - R.hat.reach, topOf(gate, flight.time) - R.hat.h];
  const time = (x - flight.x) / (flight.speed + R.hat.speed);
  for (const to of aims(gate.hats, flight, random)) flight.hats.push({ x, y, vx: -R.hat.speed, vy: (to - y) / time + (R.hat.weight * time) / 2 });
  return gate;
}

/** На какой высоте шапки встретят єнота. */
function aims(hats: Gate['hats'], { y, high, ease }: Flight, random: Random): number[] {
  // Уходить — туда, где больше неба.
  const side = y < high / 2 ? 1 : -1;
  if (hats === 1) return [y];
  if (hats === 2) return [y, y - side * R.hat.pair];
  const half = R.hat.hole * slow(ease) / 2;
  const hole = Math.max(half + 10, Math.min(high - half - 10, y + side * mix(R.hat.away, random())));
  const list: number[] = [];
  for (let at = hole - half; at > -10; at -= R.hat.pair) list.push(at);
  for (let at = hole + half; at < high + 10; at += R.hat.pair) list.push(at);
  return list;
}

/** Ближайшая помеха, которую ещё не пролетел. */
export const nextGate = ({ gates, x }: Flight) => gates.find((gate) => gate.x + (W + R.wide) / 2 > x);

/** После промаха — снова перед той же помехой, посередине просвета. */
export function backOff(flight: Flight): void {
  const gate = nextGate(flight);
  const before = gate ? flight.gates[flight.gates.indexOf(gate) - 1] : flight.gates.at(-1);
  flight.x = Math.max(gate ? gate.x - (gate.hats ? R.hat.from + 50 : R.again) : 0, before ? before.x + (W + R.wide) / 2 + 20 : 0);
  if (gate) gate.sent = false;
  const [low, top] = gate ? [tall(gate.bears), Math.min(flight.high, gate.net ?? Infinity)] : [0, flight.high];
  flight.y = (low + top) / 2;
  flight.vy = 0;
  flight.hang = R.hang[1];
  flight.hats = [];
}

/** Сколько метров до дома. */
export const metres = ({ end, x }: Flight) => Math.max(0, Math.ceil((end - x) / 10));
