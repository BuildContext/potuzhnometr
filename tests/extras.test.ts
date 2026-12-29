// Поле с минами, подарки, гости, медали, концовки, круги, вещи вокруг героя. Запуск: npm test
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import * as B from '../src/data/balance.ts';
import { artsOf, decorOf, RUNGS, type Prop } from '../src/data/decor.ts';
import { LORE, loreOf, PODIUM_LORE } from '../src/data/lore.ts';
import { PODIUMS } from '../src/data/podiums.ts';
import { CASH, gapOf, SAFE, SAFE_BITS, safeOf, SEALS } from '../src/data/safe.ts';
import { SCENES, type RowKind } from '../src/data/scenes.ts';
import { CATCH_TEXTS, ENDING_TEXTS, FIELD_TEXTS, inSeason, isPromise, MEDAL_TEXTS, SCENE_TEXTS, SEASONS, STEP_TEXTS, T } from '../src/data/texts.ts';
import { WORDS } from '../src/data/words.ts';
import { buy, catchIt, click, offline, openingSummary, openNext, takeStep, tick } from '../src/game/actions.ts';
import { callMontage, giveToNabu, passLaw } from '../src/game/cases.ts';
import { autoIncome, autoRate, force, guestOf, isMap, maxLevel, nextNeed, unit } from '../src/game/economy.ts';
import { ENDINGS, endingOf, lastSeason, markEnding, newSeason } from '../src/game/endings.ts';
import { startEvent, tickEvents } from '../src/game/events.ts';
import { clearField, heatAt, isDone, newField, sniff, type Field, type Find } from '../src/game/field.ts';
import { MEDALS, newMedals } from '../src/game/medals.ts';
import { deserialize, serialize } from '../src/game/save.ts';
import { newGame, type GameState } from '../src/game/state.ts';
import { dialOf } from '../src/ui/dials/index.ts';
import { placeholder } from '../src/ui/placeholders.ts';
import { power, short } from '../src/ui/format.ts';
import { A, ALL, close, count, D, IDS, K, M, N, P, pay, row, seeded, upTo, W, Z } from './help.ts';

/* ---------- поле ---------- */

/** Поле, где находки лежат по этим клеткам, остальное пусто. */
function fieldWith(finds: Partial<Record<number, Find>>): Field {
  return { ...newField(seeded()), cells: Array.from({ length: B.FIELD.cols * B.FIELD.rows }, (_, i) => ({ find: finds[i] ?? null, open: false })) };
}

test('поле: на нём ровно столько мин, косточек и хлама, сколько задумано, и каждый раз по-новому', () => {
  const places = new Set<string>();
  const random = seeded(7);
  for (let i = 0; i < 200; i++) {
    const { cells, tries, found } = newField(random);
    const finds = cells.map(({ find }) => find);
    assert.equal(cells.length, B.FIELD.cols * B.FIELD.rows);
    assert.deepEqual([count(finds, 'mine'), count(finds, 'bone'), count(finds, 'boot') + count(finds, 'can')], [B.FIELD.mines, B.FIELD.bones, B.FIELD.junk]);
    assert.ok(cells.every(({ open }) => !open) && tries === B.FIELD.tries && found === 0);
    places.add(finds.join());
  }
  assert.ok(places.size > 190);
});

test('поле: мина попытки не стоит, косточка её добавляет, остальное тратит', () => {
  const field = fieldWith({ 0: 'mine', 1: 'bone', 2: 'boot', 3: 'can', 19: 'mine', 18: 'mine' });
  const { tries } = field;
  assert.equal(sniff(field, 0), 'mine');
  assert.deepEqual([field.found, field.tries], [1, tries]);
  assert.equal(sniff(field, 0), null, 'второй раз в ту же ямку не лезут');
  assert.equal(sniff(field, 1), 'bone');
  assert.equal(field.tries, tries + 1);
  assert.deepEqual([sniff(field, 2), sniff(field, 3), sniff(field, 4)], ['boot', 'can', 'nothing']);
  assert.equal(field.tries, tries - 2);
  assert.equal(sniff(field, 99), null);
});

test('поле: подсказка зависит от ближайшей ненайденной мины и меняется, когда её нашли', () => {
  // 5 клеток в ряду. Мины в левом верхнем углу и в правом нижнем.
  const field = fieldWith({ 0: 'mine', 19: 'mine' });
  assert.deepEqual([1, 5, 6].map((at) => heatAt(field, at)), ['hot', 'hot', 'hot'], 'по диагонали тоже рядом');
  assert.deepEqual([2, 7, 12].map((at) => heatAt(field, at)), ['warm', 'warm', 'warm']);
  assert.equal(heatAt(field, 15), 'cold');
  sniff(field, 0);
  assert.deepEqual([1, 6, 12].map((at) => heatAt(field, at)), ['cold', 'cold', 'warm']);
});

test('поле: проиграть нельзя, а награда зависит от того, сколько нашёл сам', () => {
  for (const mine of [0, 1, B.FIELD.mines]) {
    const s = upTo(D);
    s.minute = 9000;
    pay(s);
    takeStep(s);
    const before = { balance: s.balance, earned: s.scenes[D]!.earned, nezlamnist: s.nezlamnist };
    const field = newField(seeded(3));
    const mines = field.cells.flatMap(({ find }, i) => (find === 'mine' ? [i] : []));
    const empty = field.cells.flatMap(({ find }, i) => (find === null ? [i] : []));
    mines.slice(0, mine).forEach((at) => sniff(field, at));
    for (const at of empty) if (!isDone(field)) sniff(field, at);
    assert.ok(isDone(field));
    const { money, points } = clearField(s, field);
    const share = mine / B.FIELD.mines;
    close(money, 9000 * B.FIELD.minutes * share);
    assert.equal(points, Math.round(nextNeed(upTo(D), 'nezlamnist') * B.FIELD.reward * share));
    close(s.balance, before.balance + money);
    close(s.nezlamnist, before.nezlamnist + points);
    assert.equal(s.stats.fields, share === 1 ? 1 : 0);
  }
  const lazy = upTo(D);
  lazy.minute = 9000;
  assert.deepEqual(clearField(lazy, null), { money: 0, points: 0 }, 'всё сделал Патрон — награды нет, но и беды нет');
});

test('поле: все мины нашёл сам — минуту доход втрое больше, и клик, и автофарм', () => {
  const finds = Array.from({ length: B.FIELD.mines }, (_, i) => i);
  const field = fieldWith(Object.fromEntries(finds.map((at) => [at, 'mine' as const])));
  const s = upTo(D);
  s.scenes[D]!.levels = { click: 4, auto: 5 };
  const income = () => [click(s, () => 1).gain, autoIncome(s, D), autoIncome(s, A)];
  const usual = income();
  // Одной не хватило, не сыграл вовсе — обычная награда, и всё.
  for (const at of finds) {
    clearField(s, at ? field : null);
    assert.equal(s.timers.sapper, 0, `найдено ${at}`);
    assert.equal(sniff(field, at), 'mine');
  }
  clearField(s, field);
  assert.equal(s.timers.sapper, B.FIELD.seconds);
  assert.equal(B.FIELD.seconds, 60, 'слова на поле обещают хвилину');
  income().forEach((now, i) => close(now, usual[i]! * B.FIELD.mult));
  for (const text of [T.fieldPrize(B.FIELD.mult), T.fieldWon(B.FIELD.mult), T.tripled(B.FIELD.mult)]) assert.ok(text.includes(`×${B.FIELD.mult}`) && text.includes('хвилину'), text);
  // Второе поле подряд минуту начинает заново, а не складывает. Под открытым окном она идёт: это игра решила прерваться, а не игрок.
  tickEvents(s, 20, true, Math.random);
  assert.equal(s.timers.sapper, B.FIELD.seconds - 20);
  clearField(s, field);
  assert.equal(s.timers.sapper, B.FIELD.seconds);
  tickEvents(s, B.FIELD.seconds, true, Math.random);
  assert.equal(s.timers.sapper, 0);
  income().forEach((now, i) => close(now, usual[i]!));
  clearField(s, field);
  offline(s, 3600);
  assert.equal(s.timers.sapper, 0, 'пока игра закрыта, минута проходит');
});

test('поле: у каждой находки и подсказки есть слова', () => {
  for (const key of ['mine', 'bone', 'boot', 'can', 'hot', 'warm', 'cold'] as const) assert.ok(FIELD_TEXTS.said[key].length && FIELD_TEXTS.said[key].every(Boolean), key);
  assert.ok(FIELD_TEXTS.all && FIELD_TEXTS.rest && FIELD_TEXTS.heat.hot && FIELD_TEXTS.heat.warm && FIELD_TEXTS.heat.cold);
  for (const { id } of B.STEPS) assert.ok(STEP_TEXTS[id].ready && STEP_TEXTS[id].name({ title: '', what: 'х', to: 'на х', said: '' }));
});

/* ---------- подарки с крыльями ---------- */

/** На каких секундах пролетает подарок. */
function flights(s: GameState, seconds: number, random = seeded(5)): number[] {
  const at: number[] = [];
  for (let t = 1; t <= seconds; t++) {
    tick(s, 1);
    for (const { what } of tickEvents(s, 1, false, random)) if (what === 'fly') at.push(t);
  }
  return at;
}

test('подарок летит уже у Патрона: первый на 50-й секунде, дальше раз в минуту-две', () => {
  const at = flights(newGame(), 5000);
  assert.equal(at[0], B.CATCH.first);
  assert.ok(at.length > 30);
  at.slice(1).forEach((t, i) => {
    const pause = t - at[i]! - B.CATCH.flight;
    assert.ok(pause >= B.CATCH.every[0] - 1 && pause <= B.CATCH.every[1] + 1, `${pause} с`);
  });
});

test('подарок ждёт, пока открыта карточка, и не летит в хвилину мовчання', () => {
  const s = upTo(K);
  for (let t = 0; t < 500; t++) assert.deepEqual(tickEvents(s, 1, true, Math.random), []);
  s.events.flyIn = 0.5;
  startEvent(s, 'silence', Math.random);
  for (let t = 1; t < B.SILENCE.seconds; t++) assert.deepEqual(tickEvents(s, 1, false, Math.random), []);
  assert.ok(tickEvents(s, 1, false, Math.random).every(({ what }) => what !== 'fly'));
  assert.deepEqual(tickEvents(s, 1, false, Math.random).map(({ what }) => what), ['fly']);
});

test('поймал: клики вдвое сильнее на 12 секунд, автофарм прежний', () => {
  const s = upTo(A);
  s.scenes[A]!.levels = { auto: 3 };
  const [plain, auto] = [click(s, () => 1).gain, autoIncome(s, A)];
  catchIt(s);
  close(click(s, () => 1).gain, plain * B.CATCH.mult);
  assert.equal(autoIncome(s, A), auto);
  tickEvents(s, B.CATCH.seconds - 1, true, Math.random);
  close(click(s, () => 1).gain, plain * B.CATCH.mult);
  tickEvents(s, B.CATCH.seconds, false, Math.random);
  close(click(s, () => 1).gain, plain);
  assert.equal(s.stats.caught, 1);
});

/* ---------- гости ---------- */

test('гость: и он, и хозяин фармят в полтора раза чаще, остальные как прежде', () => {
  const s = upTo(D);
  const hosts = SCENES.flatMap(({ guest }, i) => (guest ? [i] : []));
  assert.deepEqual(hosts, [Z, M, K, W, N]);
  for (const host of hosts) {
    const from = SCENES.findIndex(({ id }) => id === SCENES[host]!.guest);
    assert.ok(from >= 0 && from < host, 'в гости ходят только те, кого уже открыли');
    s.scenes.forEach((scene) => { delete scene.levels.guest; });
    const before = ALL.slice(0, D).map((i) => autoRate(s, i));
    assert.equal(guestOf(s, host), -1);
    s.balance = 1e40;
    assert.ok(buy(s, host, row(host, 'guest')));
    assert.equal(guestOf(s, host), from);
    before.forEach((rate, i) => close(autoRate(s, i), rate * (i === host || i === from ? B.GUEST_MULT : 1)));
    assert.equal(buy(s, host, row(host, 'guest')), false, 'второй раз не зовут');
  }
});

/* ---------- медали ---------- */

test('медали: у каждой название, картинка и достижимое условие', () => {
  assert.equal(new Set(MEDALS.map(({ id }) => id)).size, MEDALS.length);
  assert.deepEqual(MEDALS.map(({ id }) => id).sort(), Object.keys(MEDAL_TEXTS).sort());
  assert.equal(new Set(Object.values(MEDAL_TEXTS).map(({ title }) => title)).size, MEDALS.length);
  assert.deepEqual(newMedals(newGame()), [], 'в новой игре наград нет');
  // Кто прошёл всё и попробовал всё, получает все медали.
  const s = upTo(D);
  s.scenes.forEach((scene, i) => { for (const def of SCENES[i]!.rows) scene.levels[def.kind] = Math.min(50, maxLevel(def)); });
  s.scenes[0]!.shifts = 12;
  s.regions = B.REGIONS.length;
  s.season = 1;
  s.endings = [...ENDINGS];
  s.levers.lawUsed = true;
  s.quiz.right = 7;
  s.cases.items = [...Array(5).fill({ kind: 'dynasty', status: 'seized' }), ...Array(5).fill({ kind: 'carthage', status: 'montage' })];
  Object.assign(s.stats, {
    clicks: 3000, crits: 150, caught: 10, promises: 23, away: 8 * 3600, still: 180, paused: 540, silences: 1, beavers: 3, bills: 2, fields: 3, shamed: true,
  });
  const got = newMedals(s).map(({ id }) => id);
  assert.deepEqual(MEDALS.map(({ id }) => id).filter((id) => !got.includes(id)), []);
  assert.deepEqual(newMedals(s), [], 'дважды одну не дают');
});

test('медаль прибавляет 1% к клику у всех героев и остаётся, даже если условие пропало', () => {
  const s = upTo(M);
  const before = ALL.slice(0, M + 1).map((i) => force(s, i));
  s.stats.clicks = 100;
  assert.deepEqual(newMedals(s).map(({ id }) => id), ['finger']);
  before.forEach((f, i) => close(force(s, i), f * (1 + B.MEDAL_MULT)));
  s.stats.clicks = 0;
  assert.deepEqual([newMedals(s).length, s.medals], [0, ['finger']]);
});

test('медали за тишину и ночной эфир считаются по самому долгому разу', () => {
  const s = upTo(Z);
  tick(s, 100);
  click(s, () => 1);
  tick(s, 40);
  assert.equal(s.stats.still, 100);
  offline(s, 9 * 3600);
  assert.equal(s.stats.away, 0, 'без «Стріму 24/7» эфира не было');
  s.scenes[A]!.levels.offline = 1;
  offline(s, 9 * 3600);
  assert.equal(s.stats.away, B.OFFLINE_MAX_HOURS * 3600);
});

/* ---------- концовки и круги ---------- */

test('концовка зависит от плёнок и рычагов', () => {
  const play = (change: (s: GameState) => void) => { const s = upTo(D); change(s); return endingOf(s); };
  const tapes = (...status: GameState['cases']['items'][0]['status'][]) => (s: GameState) => {
    s.cases.items = status.map((one) => ({ kind: 'dynasty', status: one }));
  };
  assert.equal(play(() => {}), 'clean', 'папок не брал');
  assert.equal(play(tapes('quiet', 'quiet')), 'clean', 'плёнок ещё не было');
  assert.equal(play(tapes('seized', 'seized', 'montage')), 'clean');
  assert.equal(play(tapes('seized', 'montage')), 'clean', 'поровну — прощается');
  assert.equal(play(tapes('seized', 'montage', 'tape')), 'tape', 'не ответил — тоже ответ');
  assert.equal(play((s) => { s.levers.lawUsed = true; }), 'tape');
  assert.equal(play((s) => { s.levers.lawUsed = true; s.stats.paused = B.ENDING_PAUSED; }), 'pause');
  assert.equal(play((s) => { s.stats.paused = B.ENDING_PAUSED - 1; }), 'clean');
});

test('все три концовки можно получить настоящими ответами', () => {
  for (const [ending, answer] of [['clean', giveToNabu], ['tape', (_: GameState, item: Parameters<typeof callMontage>[0]) => callMontage(item)]] as const) {
    const s = upTo(N);
    s.balance = 1e40;
    for (let i = 0; i < 3; i++) buy(s, N, row(N, 'dynasty'));
    for (let t = 0; t < 1000; t++) tick(s, 1);
    for (const item of s.cases.items) answer(s, item);
    pay(s);
    assert.ok(openNext(s));
    assert.equal(markEnding(s), ending);
    markEnding(s);
    assert.deepEqual(s.endings, [ending], 'одна и та же второй раз не считается');
  }
  assert.deepEqual(Object.keys(ENDING_TEXTS).sort(), [...ENDINGS].sort());
  assert.equal(B.ENDING_PAUSED % B.PAUSE.seconds, 0, 'пауз до концовки целое число');
});

test('новый круг: всё с нуля и сильнее, а медали, концовки и отвеченные вопросы остаются', () => {
  const s = upTo(D);
  Object.assign(s, { regions: B.REGIONS.length, medals: ['finger', 'again'], endings: ['tape'], free: true, hinted: true, lore: ['bus'], loreHinted: true });
  s.quiz = { next: 3, asked: ['a', 'b'], right: 1 };
  passLaw(s);
  const next = newSeason(s);
  const { season, medals, endings, quiz, hinted, lore, loreHinted, ...rest } = next;
  const { season: _, medals: __, endings: ___, quiz: ____, hinted: _____, lore: ______, loreHinted: _______, ...fresh } = newGame();
  assert.deepEqual(rest, fresh);
  assert.deepEqual([season, medals, endings, quiz], [1, ['finger', 'again'], ['tape'], { next: B.QUIZ.every, asked: ['a', 'b'], right: 1 }]);
  assert.deepEqual([hinted, loreHinted], [true, true], 'подсказки в новом круге не повторяют');
  assert.deepEqual(lore, ['bus'], 'о прочитанном второй раз не спрашивают');
  close(click(next, () => 1).gain, B.SEASON_MULT[1] * (1 + 2 * B.MEDAL_MULT));
  assert.equal(newSeason(newSeason(next)).season, lastSeason, 'после «2-3 років» снова «2-3 роки»');
  assert.deepEqual([B.SEASON_MULT.length, SEASONS.length], [3, 3]);
  assert.deepEqual(deserialize(serialize(next, 0), 0)!.state, next);
});

test('завеса обещает ровно то, что выйдет: и во втором круге, и с медалями', () => {
  for (const season of [0, 1, 2]) {
    const s = upTo(Z);
    Object.assign(s, { season, medals: ['finger', 'very', 'tape'] });
    const { times, oldClick } = openingSummary(s);
    pay(s);
    assert.ok(openNext(s));
    close((click(s, () => 1).gain * unit(M)) / (oldClick * unit(Z)), times);
  }
});

test('в новом круге обещают уже не неділі', () => {
  assert.equal(inSeason('Ще 2-3 неділі.', 0), 'Ще 2-3 неділі.');
  assert.equal(inSeason('Ще 2-3 неділі. Максимум 2-3 неділі.', 1), 'Ще 2-3 місяці. Максимум 2-3 місяці.');
  assert.ok(isPromise(inSeason('Ще 2-3 неділі.', 1)) && isPromise(inSeason('Ще 2-3 неділі.', 2)));
});

/* ---------- вещи вокруг героя и картинки ---------- */

const files = new Set(readdirSync(new URL('../assets/sprites/', import.meta.url)).map((name) => name.replace(/\.\w+$/, '')));
const question = placeholder('такого рисунка нет');
/** Есть файл или рисунок кодом, а не знак вопроса. */
const drawn = (name: string) => files.has(name) || placeholder(name) !== question;

/** Игра, где у сцены index все строки прокачаны до lvl. */
function grown(index: number, lvl: number): GameState {
  const s = upTo(D);
  for (const def of SCENES[index]!.rows) s.scenes[index]!.levels[def.kind] = Math.min(lvl, maxLevel(def));
  s.regions = isMap(index) ? Math.min(lvl, B.REGIONS.length) : 0;
  const houses = s.scenes[N]!.levels.dynasty ?? 0;
  s.cases.items = Array.from({ length: houses }, (_, i) => ({ kind: 'dynasty', status: i % 2 ? 'seized' : 'quiet' }));
  return s;
}

test('у каждой картинки игры есть файл или рисунок', () => {
  const names = [
    ...ALL.flatMap((i) => [...artsOf(i), SCENES[i]!.background, SCENES[i]!.flies, ...SCENES[i]!.rows.map(({ icon }) => icon)]),
    ...Object.keys(PODIUMS), ...Object.keys(SAFE), ...Object.keys(SAFE_BITS),
    ...MEDALS.map(({ icon }) => icon), 'medal', 'seal', 'cafe_table', 'gauge_stand', 'boom', 'map_face', 'map_light', 'cardboard', 'bg_field',
    ...['mound', 'hole', 'found', 'bone', 'boot', 'can', 'sign'].map((name) => `mine_${name}`),
    ...B.REGIONS.map(({ id }) => `emblem_${id}`), ...ENDINGS.map((id) => `final_${id}`),
    ...['news', 'blackout', 'shashlyk', 'beaver', 'candle'].map((name) => `event_${name}`),
    ...[...Object.keys(B.FOLDERS), ...B.PETTY_IDS].map((name) => `case_${name}`),
    ...['potuzhnist', 'nezlamnist', 'hidnist'].map((name) => `icon_${name}`), 'tray_recorder', 'tray_quiz', 'lever_pause', 'lever_cardboard',
  ];
  assert.deepEqual([...new Set(names)].filter((name) => !drawn(name)), []);
  assert.equal(drawn('такого рисунка нет'), false);
});

test('у каждого героя и образа есть части для анимации', () => {
  for (const { hero, looks = [] } of SCENES) {
    for (const part of ['idle', 'head', 'body', 'arm']) assert.ok(files.has(`${hero}_${part}`), `${hero}_${part}`);
    // Образ может взять у героя голову или тело, но хоть что-то у него должно быть своё.
    for (const look of looks) assert.ok([...files].some((name) => name.startsWith(`${look}_`)), look);
  }
});

/** По уровню на каждую ступень, какие только бывают у вещей. */
const GROWTH = [0, 1, 3, 5, 8, 12, 15, 18, 25, 40, 70, 100];

test('вещи: каждая стоит на своём месте, купленное видно, на телефоне тоже', () => {
  for (const i of ALL) {
    let most = 0;
    for (const lvl of GROWTH) {
      const props = decorOf(grown(i, lvl), i);
      const name = `${IDS[i]} ${lvl}`;
      assert.equal(new Set(props.map(({ id }) => id)).size, props.length, `${name}: два одинаковых места`);
      for (const prop of props) assert.ok(prop.at || prop.phone || prop.perch || prop.table, `${name}: ${prop.id} негде стоять`);
      for (const prop of props) assert.ok(!prop.perch || (!prop.phone && !prop.table), `${name}: у ${prop.id} на телефоне два места`);
      for (const { at, phone } of props) for (const spot of [at, phone]) assert.ok(!spot || (spot.every(Number.isFinite) && spot[2] > 0), name);
      // Гость приходит в своём нынешнем образе: его портрет и так на экране.
      assert.deepEqual(props.map(({ art }) => art).filter((art) => !artsOf(i).has(art) && !art.endsWith('_idle')), [], `${name}: не загружено заранее`);
      if (lvl <= 15) assert.ok(props.length >= most, `${name}: вещей стало меньше`);
      most = Math.max(most, props.length);
    }
    // Вещи не множатся, а меняются, поэтому считаем новое на экране. Стрелка Арестовича рисуется отдельно.
    const [before, after] = [0, 15].map((lvl) => decorOf(grown(i, lvl), i));
    const fresh = after!.filter(({ id, art }) => !before!.some((old) => old.id === id && old.art === art));
    assert.ok(fresh.length >= 3, `${IDS[i]}: прокачка почти не видна`);
    assert.ok(after!.filter(({ phone, perch, table }) => phone || perch || table).length >= 2, `${IDS[i]}: на телефоне пусто`);
  }
});

test('вещи растут не сразу: на 5, 15 и 40 уровне, а в конце игры последняя ступень ближе', () => {
  /** На каких уровнях строки меняется то, что стоит на сцене. */
  const changes = (i: number, kind: RowKind): number[] => {
    const seen = (lvl: number) => {
      const s = upTo(D);
      s.scenes[i]!.levels = { [kind]: lvl };
      return decorOf(s, i).map(({ id, art }) => `${id} ${art}`).join();
    };
    return Array.from({ length: 100 }, (_, n) => n + 1).filter((lvl) => seen(lvl) !== seen(lvl - 1));
  };
  for (const [i, kind] of [[Z, 'click'], [Z, 'auto'], [Z, 'point'], [M, 'click'], [M, 'auto'], [M, 'volunteer'], [K, 'click'], [W, 'click']] as const) {
    assert.deepEqual(changes(i, kind), RUNGS, `${IDS[i]}, ${kind}`);
  }
  // До сорокового уровня у Міндіча и на карте почти никто не доходит: последнюю картинку надо успеть увидеть.
  for (const i of [N, D]) for (const kind of ['click', 'auto'] as const) assert.equal(changes(i, kind).at(-1), 25, `${IDS[i]}, ${kind}`);
  // У крита уровней десять, и последняя ступень не дальше.
  for (const i of ALL) assert.ok(Math.max(0, ...changes(i, 'crit')) <= B.CRIT.max, IDS[i]);
});

test('вещи: ступень меняет вещь, а не ставит вторую такую же', () => {
  // Повторяются нарочно: очередь бусов, одно лицо на всех экранах, «дуже» стопкой и зачинені двері.
  const many = new Set(['bus_front', 'host_head', 'plaque', 'exit_shut']);
  const screens: Record<string, (prop: Prop) => unknown> = { широкий: ({ at, table }) => at ?? table, телефон: ({ phone, perch, table }) => phone ?? perch ?? table };
  for (const i of ALL) for (const lvl of GROWTH) for (const [screen, seen] of Object.entries(screens)) {
    const arts = decorOf(grown(i, lvl), i).filter(seen).map(({ art }) => art).filter((art) => !many.has(art));
    assert.equal(new Set(arts).size, arts.length, `${IDS[i]} ${lvl}, ${screen}: ${arts}`);
  }
  // На картинке со словами их место известно, а вещь с таблички берёт своё слово.
  for (const [art, words] of Object.entries(WORDS)) {
    assert.ok(files.has(art), `${art}: слова есть, картинки нет`);
    for (const [text, x, y, size] of words) assert.ok(text && x > 0 && x < 100 && y > 0 && y < 100 && size > 2 && text.split('*').length % 2, `${art}: ${text}`);
  }
});

test('партнери: занепокоєння покупают один раз, дальше двери и рамки меняются сами, по очереди', () => {
  const s = upTo(W);
  const seen = () => decorOf(s, W).filter(({ id }) => id === 'door' || id === 'frames').map(({ art }) => art);
  assert.deepEqual(seen(), []);
  s.stats.seconds = 5000;
  s.scenes[W]!.levels.concern = 1;
  assert.deepEqual(seen(), ['frames_3', 'door_3'], 'купили до обновления: ждать заново незачем');
  s.scenes[W]!.levels.concern = 0;
  s.balance = 1e9 * unit(W);
  s.nezlamnist = s.hidnist = 1e6;
  assert.ok(buy(s, W, row(W, 'concern')));
  assert.equal(s.stats.worriedAt, 5000);
  const at = (minutes: number) => { s.stats.seconds = 5000 + minutes * 60; return seen(); };
  assert.deepEqual([0, 1.5, 3, 4.5, 6, 7.5, 90].map(at), [
    ['door_1'], ['frames_1', 'door_1'], ['frames_1', 'door_2'], ['frames_2', 'door_2'], ['frames_2', 'door_3'], ['frames_3', 'door_3'], ['frames_3', 'door_3'],
  ]);
});

test('Арестович: дверь за каждый стрим, до тридцать третьей, последняя открыта', () => {
  const doors = (lvl: number) => {
    const s = grown(A, 0);
    s.scenes[A]!.levels.auto = lvl;
    return decorOf(s, A).filter(({ id }) => id.startsWith('exit_')).map(({ art, text }) => `${text}${art === 'exit_open' ? '!' : ''}`);
  };
  assert.deepEqual([0, 1, 3, 12, 33, 100].map(doors), [[], ['1!'], ['1', '2', '3!'], ['9', '10', '11', '12!'], ['30', '31', '32', '33!'], ['30', '31', '32', '33!']]);
});

test('Патрон: награда за каждую четверть пути к следующему герою', () => {
  const board = (share: number) => {
    const s = newGame();
    s.scenes[0]!.earned = share * unit(0) * SCENES[0]!.next!.price;
    return decorOf(s, 0).find(({ id }) => id === 'board')?.art;
  };
  assert.deepEqual([0, 0.24, 0.25, 0.5, 0.75, 1, 5].map(board), [undefined, undefined, 'board_1', 'board_2', 'board_3', 'board_3', 'board_3']);
  assert.equal(decorOf(upTo(A), 0).find(({ id }) => id === 'board')?.art, 'board_4', 'открыли следующего — все четыре');
});

test('подписи к вещам: на каждой сцене есть о чём прочитать, и каждая подпись кому-то нужна', () => {
  const used = new Set<string>();
  for (const i of ALL) {
    const { id, podium } = SCENES[i]!;
    // Стрелка — не вещь: она рассказывает то же, что фліпчарт.
    const own = new Set([...(podium ? [PODIUM_LORE[podium]] : []), ...GROWTH.flatMap((lvl) => decorOf(grown(i, lvl), i).flatMap(({ lore }) => lore ?? []))]);
    assert.ok(own.size >= 2, `${id}: подписей ${own.size}`);
    own.forEach((lore) => used.add(lore));
  }
  assert.deepEqual([...used].sort(), Object.keys(LORE).sort());
});

test('подписи к вещам: коротко, с источником и датой, о справах — без приговора', () => {
  const all = Object.entries(LORE);
  assert.equal(new Set(all.map(([, { title }]) => title)).size, all.length);
  for (const [id, { title, text, source }] of all) {
    assert.ok(title.length <= 24 && text.length <= 130, `${id}: ${title.length} и ${text.length} знаков`);
    assert.ok(new URL(source.url).protocol === 'https:' && source.name && /^(\d\d\.\d\d\.20\d\d|досьє)$/.test(source.date), id);
    assert.equal(loreOf(id)!.title, title);
  }
  for (const id of ['laundry', 'wash', 'bank', 'dynasty', 'gates'] as const) assert.ok(/[Вв]ирок/.test(LORE[id].text), id);
  assert.equal(loreOf('такой уже нет'), undefined);
});

test('ТЦК: машины отдельно от людей, у каждого образа свои', () => {
  const cars = (look: number) => {
    const s = grown(K, 15);
    s.scenes[K]!.levels.dash = look;
    return decorOf(s, K).map(({ art }) => art).filter((art) => /^tck_/.test(art)).sort();
  };
  assert.deepEqual([0, 1, 2].map(cars), [[], ['tck_van'], ['tck_police_left', 'tck_police_right']]);
});

test('кордони: за каждую область на полке трофей с биркой, бобры и трактор меняются, а не множатся', () => {
  const M = SCENES.length - 1;
  const on = (lvl: number, regions: number) => { const s = grown(M, lvl); s.regions = regions; return decorOf(s, M); };
  assert.ok(!on(100, 0).some(({ id }) => id === 'shelf' || id === 'train'), 'полки без трофеев нет');
  for (let n = 1; n <= B.REGIONS.length; n++) {
    const shelf = on(1, n).filter(({ id }) => id.startsWith('trophy_'));
    assert.deepEqual(shelf.map(({ id, lore, tag }) => [id, !!lore, !!tag]), B.REGIONS.slice(0, n).map(({ id }) => [`trophy_${id}`, true, true]));
  }
  for (const id of ['beavers', 'tow', 'cotton']) {
    const arts = [5, 8, 15, 25].map((lvl) => on(lvl, 0).filter((prop) => prop.id === id).map(({ art }) => art));
    assert.ok(arts.every((list) => list.length === 1), `${id}: вещь одна`);
    assert.ok(new Set(arts.flat()).size >= 3, `${id}: ступени не отличаются`);
  }
});

test('дома «Династії» под арестом стоят с печатью', () => {
  const houses = decorOf(grown(N, 5), N).filter(({ art }) => art.startsWith('house_'));
  assert.equal(houses.length, 5);
  assert.equal(houses.filter(({ sealed }) => sealed).length, 2);
});

test('у каждого подарка есть слово, у каждой сцены свой', () => {
  for (const { id, flies } of SCENES) assert.ok(CATCH_TEXTS[flies], id);
  assert.ok(SCENE_TEXTS[P]!.phrases.length);
});

/* ---------- большие числа ---------- */

test('большие числа названы словами до дециліонів, дальше степень', () => {
  const said = (n: number) => [short(n), power(n)].map((text) => text.replaceAll('\u00a0', ' '));
  assert.deepEqual(said(2.5e24), ['2,5 сптлн', '2,5 сптлн']);
  assert.deepEqual(said(14e27), ['14 октлн', '14 октлн']);
  assert.deepEqual(said(140e30), ['140 нонлн', '140 нонлн']);
  assert.deepEqual(said(9e33), ['9 дцлн', '9 дцлн']);
  assert.deepEqual(said(1.5e37), ['1,5·10^37', '1,5·10^37']);
  // Округление не оставляет «1000 тис.» вместо миллиона.
  assert.deepEqual([999_400, 999_600, 999.6e6].map((n) => said(n)[0]), ['999 тис.', '1 млн', '1 млрд']);
  for (let e = 0; e < 40; e++) for (const text of said(9.996 * 10 ** e)) assert.ok(text.length <= 10 && !/NaN|undefined|e\+/.test(text), text);
});

/* ---------- трибуны, сейф и приборы ---------- */

test('у каждого героя своя трибуна и свой прибор, у ТЦК трибуны нет', () => {
  const podiums = SCENES.map(({ podium }) => podium);
  assert.deepEqual(ALL.filter((i) => !podiums[i]), [SCENES.findIndex(({ id }) => id === 'tck')]);
  assert.equal(podiums[N], 'safe');
  assert.equal(new Set(podiums).size, SCENES.length);
  assert.deepEqual(podiums.filter((name) => name && name !== 'safe').sort(), Object.keys(PODIUMS).sort());
  assert.equal(new Set(SCENES.map(({ id }) => dialOf(id).id)).size, SCENES.length);
});

test('трибуны закрывают прибор сзади и достают до земли', () => {
  // Точки трибуны: прибор — круг радиусом 271 с серединой в 450;341, крышка от 20 до 880.
  for (const [name, [x, y, w, h]] of Object.entries(PODIUMS)) {
    assert.ok(x <= 20 && x + w >= 880, `${name}: крышка уже, чем надо`);
    assert.ok(y <= 2 && y + h > 341 + 271, `${name}: не закрывает прибор`);
  }
});

test('сейф: пачка за каждый уровень «Готівки», щель всё шире', () => {
  const s = upTo(N);
  assert.deepEqual(ALL.filter((i) => safeOf(upTo(D), i)), [N]);
  assert.deepEqual(safeOf(s, N), { cash: 0, seals: 0 });
  assert.equal(gapOf(0), 0);
  assert.equal(CASH.length, maxLevel(row(N, 'crit')));
  for (let lvl = 1; lvl <= CASH.length; lvl++) {
    s.scenes[N]!.levels.crit = lvl;
    assert.equal(safeOf(s, N)!.cash, lvl);
    assert.ok(gapOf(lvl) > gapOf(lvl - 1));
  }
});

test('сейф: печать НАБУ только за отданную папку, и не больше двух', () => {
  const s = upTo(N);
  s.cases.items = [{ kind: 'midas', status: 'quiet' }, { kind: 'midas', status: 'tape' }, { kind: 'midas', status: 'montage' }];
  assert.equal(safeOf(s, N)!.seals, 0);
  giveToNabu(s, s.cases.items[1]!);
  assert.equal(safeOf(s, N)!.seals, 1);
  s.cases.items = Array.from({ length: 5 }, () => ({ kind: 'dynasty', status: 'seized' }));
  assert.equal(safeOf(s, N)!.seals, SEALS.length);
});

test('у каждого прибора на месте числа, стрелка, поломки и заплатки', () => {
  for (const { id } of SCENES) {
    const dial = dialOf(id);
    const picture = dial.draw();
    const has = (what: string) => assert.ok(picture.includes(what), `${id}: нет ${what}`);
    ['gauge__face', 'gauge__word', 'gauge__total', 'data-n="min"', 'data-n="max"', 'data-n="was"', 'data-n="now"'].forEach(has);
    dial.hands.forEach(({ part }) => has(`class="${part}"`));
    [1, 2, 3].forEach((stage) => has(`data-stage="${stage}"`));
    [1, 2, 3, 4].forEach((repairs) => has(`data-patch="${repairs}"`));
    // Показывает первая: она сама идёт по шкале, а не догоняет другую.
    assert.ok(dial.hands[0]!.behind === undefined && dial.hands[0]!.to > dial.hands[0]!.from);
  }
});

test('замок: V начинает между 55 и 0, а на полной шкале стоит между 10 и 15', () => {
  const [vee, ring] = dialOf('mindich').hands;
  /** Число под V: на ободе их двенадцать, через 30 градусов. */
  const under = (v: number, r: number) => ((((v - r) % 360) + 360) % 360) / 6;
  assert.equal(under(vee!.from, ring!.from), 57.5);
  assert.equal(under(vee!.to, ring!.to), 12.5);
  // Обод идёт навстречу.
  assert.ok(vee!.to > vee!.from && ring!.to < ring!.from);
});
