// Бот баланса: играет теми же функциями, что и браузер, только без экрана.
// Запуск: npm run bot [партий] [часть имени игрока]. Проходит всю игру, от Патрона до Крыма.
// Каждый игрок считается в своём потоке, поэтому прогон занимает секунды.
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { isFolder, SCENES, type RowDef } from '../src/data/scenes.ts';
import { MINI, OWN_START_SECONDS, REGIONS, STEPS } from '../src/data/balance.ts';
import { SCENE_TEXTS } from '../src/data/texts.ts';
import { buy, catchIt, click, makeOffer, openNext, repair, takeBonus, takeStep, tick } from '../src/game/actions.ts';
import {
  answerHimprom, answerPetty, callMontage, canPassLaw, canPause, giveToNabu, passLaw, pullPause, waitingTape,
} from '../src/game/cases.ts';
import { ENDINGS, lastSeason, markEnding, newSeason } from '../src/game/endings.ts';
import { answerEvent, answerQuiz, pickQuestion, tickEvents } from '../src/game/events.ts';
import { clearField } from '../src/game/field.ts';
import { MEDALS, newMedals } from '../src/game/medals.ts';
import { easeOf, failMini, miniAhead, passMini } from '../src/game/mini.ts';
import {
  autoIncome, canBuy, canOpenNext, canTakeStep, force, goalCost, hidnistRate, nextNeed, nezlamnistRate,
  pendingBonuses, pointsBoost, price, totalAuto, unit, wearStage, worn,
} from '../src/game/economy.ts';
import { lastScene, level, newGame, sceneAt, type BonusId, type EndingId, type GameState } from '../src/game/state.ts';

type Choice = (options: BonusId[], random: () => number) => BonusId;

interface Player {
  name: string;
  /** Кликов в секунду: первые 15 минут и потом. */
  cps: [number, number];
  /** Первые секунды на новой сцене человек осматривается и не кликает. */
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
  /** Раз во сколько секунд обходит прошлых героев. Infinity — только если без их очков не пройти. */
  rounds: number;
  /** Какой бонус берёт. По умолчанию случайный. */
  choose?: Choice;
  /** Папки: не берёт вовсе, берёт и сдаёт НАБУ, берёт и кричит «монтаж», берёт и не отвечает на плёнки. */
  folders: 'none' | 'nabu' | 'montage' | 'ignore';
  /** Берёт у «Хімпрома» и мелкие папки. */
  greedy: boolean;
  /** Дёргает рычаги Зеленского, как только можно. */
  levers: boolean;
  /** События: берёт доход сейчас, берёт очки, не успевает ответить. */
  events: 'money' | 'points' | 'miss';
  /** Какую долю летящих подарков ловит. */
  catches: number;
  /** С какой вероятностью проходит миниигру за одну попытку. Подсчитано на придуманных игроках: внимательный, обычный, рассеянный. */
  skill: number;
  /** С какой стадии чинит прибор. Infinity — никогда. */
  repairs: number;
}

const any: Choice = (options, random) => options[Math.floor(random() * options.length)]!;
const first = (...order: BonusId[]): Choice => (options, random) =>
  order.find((id) => options.includes(id)) ?? any(options, random);
const without = (...bad: BonusId[]): Choice => (options, random) => {
  const good = options.filter((id) => !bad.includes(id));
  return any(good.length ? good : options, random);
};

const HUMAN = {
  lookAround: 3, glance: 2.5, buyPause: 1.2, readPause: 3, idle: 0.12, smart: false, rounds: 90,
  folders: 'nabu', greedy: false, levers: false, events: 'points', catches: 0.5, skill: 0.62, repairs: 2,
} as const;
const USUAL = { ...HUMAN, cps: [4.5, 1.2] as [number, number] };
const PLAYERS: Player[] = [
  { ...HUMAN, name: 'бот без ошибок', cps: [4, 1], lookAround: 0, glance: 0.5, buyPause: 0, readPause: 0, idle: 0, smart: true, rounds: 20, catches: 1, skill: 0.9 },
  { ...HUMAN, name: 'азартный', cps: [6, 2.5], lookAround: 2, glance: 1.5, buyPause: 0.9, readPause: 1.5, idle: 0.05, rounds: 60, greedy: true, events: 'money', catches: 0.8, skill: 0.72 },
  { ...USUAL, name: 'обычный' },
  { ...HUMAN, name: 'неспешный', cps: [3.5, 0.6], lookAround: 4, glance: 4, buyPause: 1.5, readPause: 4, idle: 0.2, rounds: 150 },
  { ...HUMAN, name: 'ленивый', cps: [2, 0.1], glance: 8, idle: 0.2, rounds: 240, events: 'miss', catches: 0, skill: 0.45 },
  { ...USUAL, name: 'не возвращается', rounds: Infinity },
  { ...USUAL, name: 'берёт рекорды', choose: first('record', 'more', 'quote') },
  { ...USUAL, name: 'берёт сиюминутное', choose: first('rush', 'sale', 'tranche') },
  { ...USUAL, name: 'берёт автофарм', choose: first('quote') },
  { ...USUAL, name: 'берёт очки', choose: first('hidnist', 'nezlamnist') },
  { ...USUAL, name: 'избегает очков', choose: without('hidnist', 'nezlamnist') },
  { ...USUAL, name: 'берёт кота', choose: first('cat') },
  // Ремонт выгоден всегда, но и без него дойти можно.
  { ...USUAL, name: 'чинит сразу', repairs: 1 },
  { ...USUAL, name: 'чинит, когда уже дымит', repairs: 3 },
  { ...USUAL, name: 'не чинит', repairs: Infinity },
  // Папки, плёнки и рычаги: пройти можно любой дорогой.
  { ...USUAL, name: 'папок не трогает', folders: 'none' },
  { ...USUAL, name: 'всё монтаж', folders: 'montage', greedy: true, events: 'money' },
  { ...USUAL, name: 'всё монтаж и рычаги', folders: 'montage', greedy: true, levers: true, events: 'money' },
  { ...USUAL, name: 'на плёнки не отвечает', folders: 'ignore' },
  {
    ...USUAL, name: 'худшие решения', rounds: Infinity, folders: 'montage', greedy: true, levers: true, events: 'miss', catches: 0, skill: 0.35, repairs: Infinity,
    choose: first('record', 'rush', 'sale', 'tranche'),
  },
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

/** Доход за секунду в потугах, если кликать так же дальше. */
const pace = (state: GameState, cps: number) => {
  const i = lastScene(state);
  return totalAuto(state) + force(state, i) * unit(i) * cps * (1 + 0.18 * level(sceneAt(state, i), 'crit'));
};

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

/** Успеют ли накопиться очки к тому времени, когда хватит потужності. Если нет, нужны ещё пункты или волонтеры. */
function shortOf(state: GameState, kind: 'point' | 'volunteer', cps: number): boolean {
  const id = kind === 'point' ? 'nezlamnist' : 'hidnist';
  const rate = kind === 'point' ? nezlamnistRate(state) : hidnistRate(state);
  if (kind === 'volunteer' && (state.shame || (rate < 0 && state.hidnist < 60))) return true;
  const need = nextNeed(state, id) - state[id];
  if (need <= 0) return false;
  const cost = goalCost(state);
  const wait = cost ? Math.max(0, cost.price * unit(lastScene(state)) - state.balance) / pace(state, cps) : 0;
  return rate * Math.max(45, wait) < need;
}

/** Сколько можно потратить, не отодвинув цель: пока ждём очки, потужність всё равно прибывает. */
function spare(state: GameState, cps: number): number {
  const cost = goalCost(state);
  if (!cost) return state.balance;
  const goal = cost.price * unit(lastScene(state));
  const wait = (need = 0, have = 0, rate = 0) => (need <= have ? 0 : (need - have) / Math.max(rate, 1e-6));
  const points = Math.min(3600, Math.max(
    wait(cost.nezlamnist, state.nezlamnist, nezlamnistRate(state)), wait(cost.hidnist, state.hidnist, hidnistRate(state))));
  return Math.max(goal * 0.05, state.balance < goal * 0.5 ? state.balance : 0, state.balance + pace(state, cps) * points * 0.7 - goal);
}

function pick(state: GameState, player: Player, cps: number): RowDef | null {
  const i = state.view;
  const scene = sceneAt(state, i);
  const budget = spare(state, cps);
  const rows = SCENES[i]!.rows.filter((row) =>
    scene.seen.includes(row.kind) && canBuy(state, i, row) && price(state, i, row) * unit(i) <= budget
    && !(isFolder(row.kind) && player.folders === 'none'));
  const points = rows.find((row) => (row.kind === 'point' || row.kind === 'volunteer') && shortOf(state, row.kind, cps));
  if (points) return points;
  const rest = rows.filter((row) => row.kind !== 'point' && row.kind !== 'volunteer');
  if (!rest.length) return null;
  if (!player.smart) return rest.sort((a, b) => price(state, i, a) - price(state, i, b))[0]!;
  const goal = (goalCost(state)?.price ?? 0) * unit(i);
  const left = Math.max(0, goal - state.balance) / pace(state, cps);
  return rest
    .map((row) => ({ row, time: row.kind === 'bodycam' || row.kind === 'support' ? 15 : payback(state, i, row, cps) }))
    .filter(({ time }) => time < Math.max(20, left))
    .sort((a, b) => a.time - b.time)[0]?.row ?? null;
}

/** Обход прошлых героев: берёт всё, что стало мелочью. Возвращает, сколько куплено. */
function round(state: GameState, player: Player, cps: number): number {
  let bought = 0;
  for (let i = 0; i < lastScene(state); i++) {
    for (const row of SCENES[i]!.rows) {
      const points = row.kind === 'point' || row.kind === 'volunteer';
      const wanted = points && shortOf(state, row.kind as 'point' | 'volunteer', cps);
      if (player.rounds === Infinity && !wanted) continue;
      if (isFolder(row.kind) && player.folders === 'none') continue;
      for (let n = 0; n < 60 && canBuy(state, i, row); n++) {
        const cost = price(state, i, row) * unit(i);
        if (cost > (wanted ? Math.max(spare(state, cps) * 0.5, state.balance * 0.1) : state.balance * 0.01)) break;
        if (points && !shortOf(state, row.kind as 'point' | 'volunteer', cps) && cost > state.balance * 0.001) break;
        buy(state, i, row);
        bought++;
      }
    }
  }
  return bought;
}

/** Ждёт ли что-нибудь ответа: плёнка, «Хімпром», мелкая папка, вопрос. Отвечает на одно за раз. */
function answerCard(state: GameState, player: Player, random: () => number): boolean {
  const tape = waitingTape(state);
  if (tape && player.folders !== 'ignore') {
    if (player.folders === 'montage') callMontage(tape);
    else giveToNabu(state, tape);
    return true;
  }
  if (answerHimprom(state, player.greedy)) return true;
  if (state.cases.petty) { answerPetty(state, player.greedy); return true; }
  const question = pickQuestion(state, random);
  if (!question) return false;
  // Угадывает чуть лучше монетки.
  answerQuiz(state, question, !!question.source === random() < 0.65);
  return true;
}

interface Run {
  state: GameState;
  ending: EndingId | null;
  firstBonus: number;
  /** Когда открыта каждая следующая сцена, потом когда взята каждая область. */
  opened: number[];
  regions: number[];
  shifts: number;
  /** Самая длинная пауза между попапами, и она же, если считать ещё и шаги области. */
  gap: number;
  quiet: number;
  /** Где она случилась: сцена или шаг области. */
  quietAt: string;
  /** Сколько секунд цель ждала только очков, а потужності уже хватало. */
  blocked: number;
  shame: number;
  hours: number;
  /** Сколько секунд прибор ледве дихав. */
  broken: number;
  /** Сколько раз провалил миниигру трижды и всё сгорело, и сколько секунд ушло на миниигры. */
  fires: number;
  games: number;
}

/** Столько секунд идёт одна попытка вместе с карточкой. */
const TRY_SECONDS = 19;

/** Миниигра перед целью. Возвращает, пройдена ли она. На втором круге её пропускают. */
function exam(state: GameState, player: Player, random: () => number, run: Run): boolean {
  const id = miniAhead(state);
  if (!id || state.season > 0) return true;
  // После каждого пожара игра легче.
  const chance = 1 - (1 - player.skill) * 0.72 ** easeOf(state, id);
  for (let i = 0; i < MINI.tries; i++) {
    run.games += TRY_SECONDS;
    if (random() < chance) {
      passMini(state, id);
      if (id === 'field') clearField(state, i === 0);
      return true;
    }
    if (failMini(state, id).burnt) break;
  }
  run.fires++;
  return false;
}

function play(player: Player, seed: number, state = newGame(), limit = 6 * 3600): Run {
  const random = seeded(seed);
  const choose = player.choose ?? any;
  const run: Run = { state, ending: null, firstBonus: NaN, opened: [], regions: [], shifts: 0, gap: 0, quiet: 0, quietAt: '', blocked: 0, shame: 0, hours: 0, broken: 0, fires: 0, games: 0 };
  let time = 0;
  let busy = player.lookAround;
  /** Попап открыт: кликать и покупать нельзя, автофарм идёт. */
  let reading = 0;
  let clicks = 0;
  let nextGlance = player.glance;
  let nextRound = player.rounds;
  let lastBonus = 0;
  let lastNews = 0;
  const place = () => {
    const region = REGIONS[state.regions];
    return state.scenes.length === SCENES.length && region ? `${region.id}/${STEPS[state.step]!.id}` : SCENES[lastScene(state)]!.id;
  };
  const news = (where = place()) => {
    if (time - lastNews > run.quiet) { run.quiet = time - lastNews; run.quietAt = where; }
    lastNews = time;
  };
  while (time < limit) {
    const dt = time < 900 ? 0.1 : 0.25;
    const cps = player.cps[time < 900 ? 0 : 1];
    time += dt;
    tick(state, dt, reading > 0, time - (run.opened.at(-1) ?? -Infinity) < OWN_START_SECONDS);
    for (const { what } of tickEvents(state, dt, reading > 0, random)) if (what === 'fly' && random() < player.catches) catchIt(state);
    if (state.shame) run.shame += dt;
    if (worn(state, lastScene(state)) < 1) run.broken += dt;
    if (reading > 0) { reading -= dt; continue; }
    const i = state.view;
    if (pendingBonuses(state, i) > 0 && Number.isNaN(run.firstBonus)) run.firstBonus = time;
    if (busy > 0) { busy -= dt; continue; }
    if (makeOffer(state, i, random)) {
      takeBonus(state, i, choose(sceneAt(state, i).offer!.options, random), random);
      run.gap = Math.max(run.gap, time - lastBonus);
      run.shifts++;
      lastBonus = time;
      news();
      reading = player.readPause;
      continue;
    }
    if (time >= nextGlance) {
      nextGlance = time + player.glance;
      if (wearStage(sceneAt(state, i)) >= player.repairs && repair(state, i)) { busy += player.buyPause; continue; }
      newMedals(state);
      const event = state.events.active?.id;
      if (event && player.events !== 'miss') answerEvent(state, player.events === 'money' || event === 'beaver', random);
      if (answerCard(state, player, random)) { reading = player.readPause * 1.5; continue; }
      if (player.levers) {
        if (canPause(state)) pullPause(state);
        if (canPassLaw(state)) passLaw(state);
      }
      if (canOpenNext(state)) {
        const spent = run.games;
        const passed = exam(state, player, random, run);
        reading = run.games - spent;
        if (!passed) continue;
        openNext(state, true);
        run.opened.push(time);
        busy += player.lookAround;
        continue;
      }
      if (canTakeStep(state)) {
        const where = place();
        const spent = run.games;
        const mini = miniAhead(state);
        const passed = exam(state, player, random, run);
        reading = run.games - spent;
        if (!passed) continue;
        const step = takeStep(state, !!mini);
        news(where);
        if (step === 'train') run.regions.push(time);
        if (state.regions === REGIONS.length) { run.ending = markEnding(state); newMedals(state); break; }
        continue;
      }
      const cost = goalCost(state)!;
      if (state.balance >= cost.price * unit(i)) run.blocked += player.glance;
      const stuck = shortOf(state, 'point', cps) || shortOf(state, 'volunteer', cps);
      if (i > 0 && (time >= nextRound || (stuck && time >= nextRound - player.rounds + 30) || (stuck && player.rounds === Infinity))) {
        nextRound = time + player.rounds;
        const bought = round(state, player, cps);
        if (bought && player.buyPause) { busy += 3 + Math.min(12, bought * 0.35); continue; }
      }
      let row = pick(state, player, cps);
      let bought = 0;
      while (row && bought < 3 && buy(state, i, row)) { bought++; row = pick(state, player, cps); }
      if (bought) { busy += player.buyPause; continue; }
      if (time > 30 && random() < player.idle * player.glance / 6) busy += 6;
    }
    // Во время хвилини мовчання не кликает никто.
    if (state.events.active?.id === 'silence') continue;
    clicks += cps * dt;
    while (clicks >= 1) { click(state, random); clicks--; }
  }
  run.hours = state.stats.recorded;
  return run;
}

const clock = (s: number) => {
  if (Number.isNaN(s)) return 'нет';
  const [h, m, sec] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60].map((n) => String(n).padStart(2, '0'));
  return Number(h) ? `${Number(h)}:${m}:${sec}` : `${Number(m)}:${sec}`;
};

function report(player: Player, games: number): string {
  const runs = Array.from({ length: games }, (_, seed) => play(player, seed + 1));
  const again = Array.from({ length: lastSeason }, () => [] as Run[]);
  runs.forEach((run, i) => {
    let last = run;
    for (const season of again) season.push(last = play(player, i + 101, newSeason(last.state)));
  });
  const line = (get: (r: Run) => number | undefined, format: (n: number) => string, from = runs) => {
    const v = from.map((r) => get(r) ?? NaN).sort((a, b) => (Number.isNaN(a) ? 1 : Number.isNaN(b) ? -1 : a - b));
    const at = (share: number) => format(v[Math.floor((v.length - 1) * share)]!);
    return `${at(0.5)} (${at(0.1)}–${at(0.9)})`;
  };
  const crimea = (r: Run) => r.regions[REGIONS.length - 1];
  const often = (words: string[]) => {
    const count = new Map<string, number>();
    for (const word of words) count.set(word, (count.get(word) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([word, n]) => `${word} ${n}`).join(', ');
  };
  const stuck = [...runs, ...again.flat()].filter((r) => !crimea(r)).length;
  return [
    `${player.name}: Крим ${line(crimea, clock)}${stuck ? ` · НЕ ДОШЛИ: ${stuck}` : ''}`,
    `  ${player.cps.join(' и ')} клика/с, первый попап ${line((r) => r.firstBonus, (s) => `${s.toFixed(1)} с`)}`,
    `  ${SCENES.slice(1).map((_, i) => `${SCENE_TEXTS[i + 1]!.hero} ${line((r) => r.opened[i], clock)}`).join(' · ')}`,
    `  области: ${REGIONS.map((region, i) => `${region.id} ${line((r) => r.regions[i], clock)}`).join(' · ')}`,
    `  сдвигов шкалы ${line((r) => r.shifts, String)}, самая длинная пауза без попапа ${line((r) => r.gap, clock)}, без попапа и шага ${line((r) => r.quiet, clock)} [${often(runs.map((r) => r.quietAt))}], ждали только очков ${line((r) => r.blocked, clock)}, сорому ${line((r) => r.shame, clock)}, диктофон ${line((r) => r.hours, (h) => `${Math.round(h)} год`)}`,
    `  миниигры ${line((r) => r.games, clock)}, сгорело ${line((r) => r.fires, String)}, ни разу — у ${Math.round((runs.filter(({ fires }) => !fires).length / games) * 100)}%`,
    `  ремонтов ${line((r) => r.state.scenes.reduce((sum, scene) => sum + scene.repairs, 0), String)}, прибор ледве дихав ${line((r) => r.broken, clock)}, прирост очков ${(['nezlamnist', 'hidnist'] as const).map((id) => line((r) => (pointsBoost(r.state, id) - 1) * 100, (n) => `+${Math.round(n)}%`)).join(' и ')}`,
    `  концовки: ${ENDINGS.map((id) => `${id} ${runs.filter(({ ending }) => ending === id).length}`).join(', ')} · медалей ${line((r) => r.state.medals.length, String)} из ${MEDALS.length} · круги ${again.map((season) => line(crimea, clock, season)).join(' · ')}`,
  ].join('\n');
}

if (isMainThread) {
  const games = Number(process.argv[2] ?? 12);
  const queue = PLAYERS.map((player, i) => ({ player, i })).filter(({ player }) => player.name.includes(process.argv[3] ?? ''));
  const answers: string[] = [];
  const runOne = (i: number) => new Promise<string>((resolve, reject) => {
    new Worker(new URL(import.meta.url), { workerData: { i, games } }).once('message', resolve).once('error', reject);
  });
  console.log(`По ${games} партий. Медиана, в скобках у 8 партий из 10\n`);
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) answers[next.i] = await runOne(next.i);
  }));
  console.log(answers.filter(Boolean).join('\n\n'));
} else {
  const { i, games } = workerData as { i: number; games: number };
  parentPort!.postMessage(report(PLAYERS[i]!, games));
}
