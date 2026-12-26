// Бот баланса: играет теми же функциями, что и браузер, только без экрана.
// Запуск: npm run bot. Проходит все сцены, которые уже есть, до цели последней.
import { SCENES, type RowDef } from '../src/data/scenes.ts';
import { SCENE_TEXTS } from '../src/data/texts.ts';
import { buy, click, makeOffer, openingSummary, openNext, takeBonus, tick } from '../src/game/actions.ts';
import {
  autoIncome, canBuy, canOpenNext, force, pendingBonuses, price, unit,
} from '../src/game/economy.ts';
import { lastScene, level, newGame, sceneAt, type GameState } from '../src/game/state.ts';

interface Player {
  name: string;
  /** Кликов в секунду. */
  cps: number;
  /** Первые секунды человек осматривается и не кликает. */
  lookAround: number;
  /** Как часто смотрит на список, с. */
  glance: number;
  /** Сколько не кликает, пока ведёт руку к списку и обратно, с. */
  buyPause: number;
  /** Сколько читает попап, с. */
  readPause: number;
  /** Доля времени, когда просто отвлёкся. */
  idle: number;
  /** true — покупает самое выгодное, false — самое дешёвое из доступного. */
  smart: boolean;
}

const PLAYERS: Player[] = [
  { name: 'бот без ошибок', cps: 4, lookAround: 0, glance: 0, buyPause: 0, readPause: 0, idle: 0, smart: true },
  { name: 'азартный', cps: 6, lookAround: 2, glance: 1.5, buyPause: 0.9, readPause: 1.5, idle: 0.05, smart: false },
  { name: 'обычный', cps: 4.5, lookAround: 3, glance: 2.5, buyPause: 1.2, readPause: 3, idle: 0.12, smart: false },
  { name: 'неспешный', cps: 3.5, lookAround: 4, glance: 4, buyPause: 1.5, readPause: 4, idle: 0.2, smart: false },
];

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** За сколько секунд покупка окупится. */
function payback(state: GameState, index: number, row: RowDef, cps: number): number {
  const income = (s: GameState) =>
    force(s, index) * cps * (1 + 0.18 * level(sceneAt(s, index), 'crit')) + autoIncome(s, index);
  const after = structuredClone(state);
  const scene = sceneAt(after, index);
  scene.levels[row.kind] = level(scene, row.kind) + 1;
  const gain = income(after) - income(state);
  return gain > 0 ? price(state, index, row) / gain : Infinity;
}

function pick(state: GameState, player: Player): RowDef | null {
  const i = state.view;
  const scene = sceneAt(state, i);
  const goal = SCENES[i]!.next.price * unit(i);
  const rows = SCENES[i]!.rows
    .filter((row) => scene.seen.includes(row.kind) && canBuy(state, i, row))
    // Перед самым открытием на дорогое уже не тратимся.
    .filter((row) => state.balance < goal * 0.5 || price(state, i, row) * unit(i) < goal * 0.05);
  if (!rows.length) return null;
  if (!player.smart) return rows.sort((a, b) => price(state, i, a) - price(state, i, b))[0]!;
  const left = (goal - state.balance) / unit(i);
  const useful = rows
    .map((row) => ({ row, time: payback(state, i, row, player.cps) }))
    .filter(({ time }) => time < Math.max(20, left / (force(state, i) * player.cps + autoIncome(state, i))))
    .sort((a, b) => a.time - b.time);
  return useful[0]?.row ?? null;
}

/** opened — когда набрано на следующую сцену, shifts — сдвиги шкалы, times — во сколько раз сильнее новый клик. */
interface Run { firstBonus: number; opened: number[]; shifts: number[]; times: number[] }

function play(player: Player, seed: number, limit = 60 * 60): Run {
  const random = seeded(seed);
  const state = newGame();
  const dt = 0.05;
  const run: Run = { firstBonus: NaN, opened: [], shifts: [], times: [] };
  const end = SCENES.length - 1;
  let time = 0;
  let busy = player.lookAround;
  /** Попап открыт: кликать и покупать нельзя, автофарм идёт. */
  let reading = 0;
  let clicks = 0;
  let nextGlance = player.glance;
  while (time < limit) {
    time += dt;
    tick(state, dt, reading > 0);
    if (reading > 0) { reading -= dt; continue; }
    const i = state.view;
    if (pendingBonuses(state, i) > 0 && Number.isNaN(run.firstBonus)) run.firstBonus = time;
    if (busy > 0) { busy -= dt; continue; }
    if (makeOffer(state, i, random)) {
      const { options } = sceneAt(state, i).offer!;
      takeBonus(state, i, options[Math.floor(random() * options.length)]!);
      reading = player.readPause;
      continue;
    }
    if (time >= nextGlance) {
      nextGlance = time + player.glance;
      if (canOpenNext(state)) {
        run.shifts.push(sceneAt(state, i).shifts);
        run.times.push(openingSummary(state).times);
        openNext(state);
        run.opened.push(time);
        busy += player.lookAround;
        continue;
      }
      let row = pick(state, player);
      let bought = 0;
      while (row && bought < 3 && buy(state, i, row)) { bought++; row = pick(state, player); }
      if (bought) { busy += player.buyPause; continue; }
      if (time > 30 && random() < player.idle * player.glance / 6) busy += 6;
    }
    clicks += player.cps * dt;
    while (clicks >= 1) { click(state, random); clicks--; }
    if (lastScene(state) === end && state.balance >= SCENES[end]!.next.price * unit(end)) {
      run.opened.push(time);
      run.shifts.push(sceneAt(state, end).shifts);
      break;
    }
  }
  return run;
}

const clock = (s: number) => Number.isNaN(s) ? '—' : `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const GAMES = 40;
console.log(`По ${GAMES} партий, бонусы случайные. Медиана (у 8 партий из 10)\n`);
for (const player of PLAYERS) {
  const runs = Array.from({ length: GAMES }, (_, seed) => play(player, seed + 1));
  const line = (get: (r: Run) => number, format: (n: number) => string) => {
    const v = runs.map(get).sort((a, b) => a - b);
    const at = (share: number) => format(v[Math.floor((v.length - 1) * share)]!);
    return `${at(0.5)} (${at(0.1)}–${at(0.9)})`;
  };
  console.log(`${player.name}, ${player.cps} клика/с`);
  console.log(`  первый попап     ${line((r) => r.firstBonus, (s) => `${s.toFixed(1)} с`)}`);
  SCENES.forEach((_, i) => {
    const more = i < SCENES.length - 1 ? `, новый клик в ${line((r) => r.times[i] ?? NaN, (n) => n.toFixed(0))} раз сильнее` : ', цель пока закрыта';
    console.log(`  ${SCENE_TEXTS[i + 1]!.hero.padEnd(16)} ${line((r) => r.opened[i] ?? NaN, clock)}, сдвигов шкалы ${line((r) => r.shifts[i] ?? NaN, String)}${more}`);
  });
  console.log();
}
