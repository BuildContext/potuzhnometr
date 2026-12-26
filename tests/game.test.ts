// Правила игры из PLAN.md, проверяются без браузера. Запуск: npm test
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import * as B from '../src/data/balance.ts';
import { SCENES } from '../src/data/scenes.ts';
import { bonusName, isPromise, SCENE_TEXTS, UNITS } from '../src/data/texts.ts';
import {
  buy, click, makeOffer, offline, openingSummary, openNext, reveal, takeBonus, tick,
} from '../src/game/actions.ts';
import {
  autoIncome, autoRate, canOpenNext, force, legacyLevels, needle, pendingBonuses, price, scaleRange,
  scaleTop, unit,
} from '../src/game/economy.ts';
import { deserialize, serialize } from '../src/game/save.ts';
import { newGame, type BonusId, type GameState } from '../src/game/state.ts';
import { power, short, withUnit } from '../src/ui/format.ts';

const row = (scene: number, kind: string) => SCENES[scene]!.rows.find((r) => r.kind === kind)!;
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

/** Номера сцен: Патрон, Арестович, Зеленский. */
const [P, A, Z] = [0, 1, 2];

/** Игра, где Патрон пройден и открыт Арестович. */
function second(): GameState {
  const s = newGame();
  s.scenes[P]!.levels = { click: 6, auto: 4, crit: 1 };
  s.balance = B.OPEN_ARESTOVYCH;
  assert.ok(openNext(s));
  return s;
}

/** Игра, где уже открыт Зеленский. */
function third(): GameState {
  const s = second();
  s.scenes[A]!.levels = { click: 10, auto: 5, dash: 1 };
  s.balance = B.OPEN_ZELENSKY * unit(A);
  assert.ok(openNext(s));
  return s;
}

test('порядок сцен: разогрев с Патроном, потом Арестович и Зеленский', () => {
  assert.deepEqual(SCENES.map((s) => s.id), ['patron', 'arestovych', 'zelensky']);
  // У каждой сцены есть тексты на все строки, единица и множитель цен.
  SCENES.forEach((scene, i) => {
    for (const { kind } of scene.rows) assert.ok(SCENE_TEXTS[i]!.rows[kind]?.said.length, `${scene.id}: ${kind}`);
    assert.ok(UNITS[i] && B.SCENE_PRICE_MULT[i]);
  });
  assert.ok(SCENE_TEXTS.length > SCENES.length, 'у последней цели есть имя');
});

test('клик даёт 1, прокачка прибавляет к базе, ривок умножает на 3', () => {
  const s = newGame();
  assert.equal(click(s, () => 1).gain, 1);
  s.scenes[0]!.levels = { click: 4, dash: 2 };
  assert.equal(force(s, 0), 45);
});

test('шкала 100 → 250 → 1000 → 2500 → 10 тыс. → 25 тыс.', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(scaleTop), [100, 250, 1000, 2500, 10_000, 25_000]);
  assert.deepEqual(scaleRange(0), [0, 100]);
  assert.deepEqual(scaleRange(2), [250, 1000]);
});

test('покупка не двигает стрелку назад, после сдвига стрелка снова внизу', () => {
  const s = newGame();
  for (let i = 0; i < 60; i++) click(s, () => 1);
  const before = needle(s, 0);
  assert.ok(buy(s, 0, row(0, 'click')));
  assert.equal(needle(s, 0), before);
  while (!pendingBonuses(s, 0)) click(s, () => 1);
  assert.equal(needle(s, 0), 1);
  makeOffer(s, 0, Math.random);
  takeBonus(s, 0, 'more');
  assert.ok(needle(s, 0) < 0.05);
});

test('каждый сдвиг даёт ×1,1, «Ще потужніше» складывается', () => {
  const s = newGame();
  s.scenes[0]!.shifts = 2;
  s.scenes[0]!.more = 3;
  close(force(s, 0), 1.1 ** 2 * 1.3);
});

test('цены: база × множитель сцены × рост, знижка 20% на 5 покупок', () => {
  const s = third();
  assert.equal(price(s, A, row(A, 'click')), Math.ceil(B.CLICK.base * B.CLICK.growth ** 10));
  assert.equal(price(s, Z, row(Z, 'auto')), 60);
  s.scenes[Z]!.sale = 5;
  assert.equal(price(s, Z, row(Z, 'auto')), 48);
  s.balance = 1e12;
  for (let i = 0; i < 5; i++) buy(s, Z, row(Z, 'click'));
  assert.equal(s.scenes[Z]!.sale, 0);
});

test('крит: до 10 уровней, шанс 2% за уровень, клик ×10', () => {
  const s = newGame();
  s.scenes[0]!.levels = { crit: 10 };
  s.balance = 1e12;
  assert.equal(buy(s, 0, row(0, 'crit')), false);
  assert.equal(click(s, () => 0.19).gain, 10);
  assert.equal(click(s, () => 0.21).gain, 1);
});

test('автофарм: 0 до первого уровня, потом 0,5 и +0,2 в секунду', () => {
  const s = newGame();
  assert.equal(autoRate(s, 0), 0);
  s.scenes[0]!.levels = { auto: 1 };
  close(autoRate(s, 0), 0.5);
  s.scenes[0]!.levels = { auto: 3 };
  close(autoRate(s, 0), 0.9);
});

test('бонусы: сначала по 2, потом по 3, без повторов, всегда есть постоянный и мгновенный', () => {
  const keep: BonusId[] = ['more', 'quote'];
  for (let run = 0; run < 400; run++) {
    const s = run % 2 ? newGame() : third();
    const i = s.scenes.length - 1;
    s.scenes[i]!.levels.auto = run % 3 ? 1 : 0;
    s.scenes[i]!.earned = scaleTop(9) * unit(i);
    for (let n = 0; n < 6; n++) {
      assert.ok(makeOffer(s, i, Math.random));
      const { options } = s.scenes[i]!.offer!;
      assert.equal(options.length, n < 2 ? 2 : 3);
      assert.equal(new Set(options).size, options.length);
      assert.ok(options.some((id) => keep.includes(id)));
      assert.ok(options.some((id) => !keep.includes(id)));
      if (i === 0) assert.ok(!options.includes('nezlamnist'));
      if (!s.scenes[i]!.levels.auto) assert.ok(!options.includes('quote'));
      takeBonus(s, i, options[0]!);
    }
  }
});

test('несколько заполненных шкал ждут в очереди', () => {
  const s = newGame();
  s.scenes[0]!.earned = 1200;
  assert.equal(pendingBonuses(s, 0), 3);
  makeOffer(s, 0, Math.random);
  takeBonus(s, 0, 'more');
  assert.equal(pendingBonuses(s, 0), 2);
});

test('транш в начале даёт не больше набранного, «клики ×3» умножают только клики', () => {
  const s = newGame();
  s.scenes[0]!.levels = { auto: 1 };
  for (let i = 0; i < 100; i++) { click(s, () => 1); tick(s, 0.1); }
  makeOffer(s, 0, Math.random);
  assert.ok(s.scenes[0]!.offer!.tranche <= s.scenes[0]!.earned);
  const auto = autoIncome(s, 0);
  s.scenes[0]!.rush = 10;
  assert.equal(click(s, () => 1).gain, 3);
  assert.equal(autoIncome(s, 0), auto);
});

test('бонусы: «Ще потужніше» общий, остальные у каждого героя называются по-своему', () => {
  const names = SCENES.flatMap((_, i) => (['quote', 'nezlamnist', 'tranche', 'rush', 'sale'] as const).map((id) => bonusName(i, id)));
  assert.ok(names.every(Boolean), 'пустых названий нет');
  assert.equal(new Set(names).size, names.length, 'названия не повторяются');
  SCENES.forEach((_, i) => assert.equal(bonusName(i, 'more'), 'Ще потужніше'));
  assert.deepEqual([bonusName(Z, 'rush'), bonusName(Z, 'sale')], ['Чарівний порошок', 'Хабар на тендер']);
});

test('чем дальше герой, тем бонусы немного больше, а «Ще потужніше» у всех одинаковый', () => {
  const take = (i: number, id: BonusId) => {
    const s = third();
    s.view = i;
    s.scenes[i]!.levels = { auto: 5 };
    s.scenes[i]!.earned = 150 * unit(i);
    s.minute = 1000;
    assert.ok(makeOffer(s, i, () => 0));
    s.scenes[i]!.offer!.options = [id];
    const was = { rate: autoRate(s, i), force: force(s, i), balance: s.balance };
    assert.ok(takeBonus(s, i, id));
    return { s, scene: s.scenes[i]!, was };
  };
  const all = [P, A, Z];
  assert.deepEqual(all.map((i) => take(i, 'rush').scene.rush), [25, 30, 35]);
  assert.deepEqual(all.map((i) => take(i, 'sale').scene.sale), [4, 5, 6]);
  assert.deepEqual(all.map((i) => take(i, 'nezlamnist').s.nezlamnist), [8, 10, 12]);
  all.forEach((i) => {
    const quote = take(i, 'quote');
    close(autoRate(quote.s, i) / quote.was.rate, 1.12 + 0.03 * i);
    const tranche = take(i, 'tranche');
    close(tranche.s.balance - tranche.was.balance, 900 + 100 * i);
    const more = take(i, 'more');
    close(force(more.s, i) / more.was.force, B.SHIFT_MULT * 1.1);
  });
});

test('у каждой записи есть слова, и у каждых слов запись', () => {
  const files = readdirSync(new URL('../assets/voice/', import.meta.url)).filter((f) => f.endsWith('.m4a')).sort();
  const wanted = SCENES.flatMap(({ id }, i) => ['intro', ...SCENE_TEXTS[i]!.onBonus.map((_, n) => n + 1)].map((part) => `${id}_${part}.m4a`)).sort();
  assert.deepEqual(files, wanted);
  assert.ok(isPromise('Потерпите 2-3 недели, максимум 5.') && isPromise('Ще 2-3 неділі.'));
});

test('переход: баланс 0, новый герой с нуля, старый фармит и даёт спадок', () => {
  const s = newGame();
  s.scenes[P]!.levels = { click: 10, auto: 5, crit: 1 };
  s.balance = B.OPEN_ARESTOVYCH - 1;
  assert.equal(canOpenNext(s), false);
  s.balance = B.OPEN_ARESTOVYCH + 500;
  const farm = autoIncome(s, P);
  const seen = openingSummary(s);
  assert.ok(openNext(s));
  assert.equal(s.balance, 0);
  assert.equal(s.view, A);
  assert.deepEqual(s.scenes[A]!.levels, {});
  assert.deepEqual(scaleRange(s.scenes[A]!.shifts), [0, 100]);
  assert.equal(autoIncome(s, P), farm);
  assert.equal(legacyLevels(s, A), 16);
  close(force(s, A), 1.16);
  close(seen.legacy, 0.16);
  tick(s, 10);
  close(s.balance, farm * 10);
  close(click(s, () => 1).gain * unit(A), 1160);
});

test('спадок копится от всех прошлых героев', () => {
  const s = third();
  assert.equal(legacyLevels(s, Z), 11 + 16);
  assert.equal(s.view, Z);
  close(click(s, () => 1).gain * unit(Z), 1.27e6);
});

test('на старой сцене можно докупать новыми деньгами, прибор там зашкаливает', () => {
  const s = third();
  for (let i = 0; i < 5; i++) click(s, () => 1);
  for (const old of [P, A]) {
    s.view = old;
    const before = force(s, Z);
    assert.ok(buy(s, old, row(old, 'click')));
    assert.ok(force(s, Z) > before);
    assert.equal(needle(s, old), 1);
    const frozen = pendingBonuses(s, old);
    for (let i = 0; i < 50; i++) click(s, () => 1);
    assert.equal(pendingBonuses(s, old), frozen);
  }
});

test('телемарафон пока не открывается, сколько ни накопи', () => {
  const s = third();
  s.balance = 1e18;
  assert.equal(openNext(s), false);
  assert.equal(s.scenes.length, 3);
});

test('строка проявляется на половине цены и больше не прячется', () => {
  const s = newGame();
  s.scenes[0]!.earned = B.CLICK.base / 2 - 1;
  reveal(s);
  assert.deepEqual(s.scenes[0]!.seen, []);
  s.scenes[0]!.earned = B.AUTO.base / 2;
  reveal(s);
  assert.deepEqual(s.scenes[0]!.seen, ['click', 'auto']);
});

test('незламність капает от пунктов', () => {
  const s = third();
  s.scenes[Z]!.levels = { point: 4 };
  tick(s, 10);
  close(s.nezlamnist, 2);
});

test('сохранение: всё возвращается как было', () => {
  const s = third();
  s.scenes[Z]!.earned = 300 * unit(Z);
  makeOffer(s, Z, Math.random);
  const back = deserialize(serialize(s, 1000), 61_000)!;
  assert.deepEqual(back.state, s);
  assert.equal(back.away, 60);
});

test('сохранение без Патрона: прогресс и числа на экране те же, Патрон уже пройден', () => {
  // Так сохраняла версия 1: Арестович — сцена 0, Зеленский — сцена 1.
  const old = {
    version: 1, balance: 54_000, nezlamnist: 3, view: 1, offersTaken: 7, minute: 900,
    scenes: [
      { levels: { click: 10, auto: 5, offline: 2 }, seen: ['click', 'auto', 'offline'], earned: 90_000, shifts: 8, more: 2, quote: 1, rush: 0, sale: 0, offer: null },
      { levels: { click: 2 }, seen: ['click'], earned: 120_000, shifts: 0, more: 0, quote: 0, rush: 0, sale: 0, offer: { options: ['more', 'tranche'], tranche: 900 } },
    ],
    stats: { seconds: 400, clicks: 900, crits: 9, buys: 17, promises: 5, openedAt: [0, 300] },
  };
  const { state: s } = deserialize(JSON.stringify({ savedAt: 0, state: old }), 0)!;
  assert.equal(s.scenes.length, 3);
  assert.equal(s.view, Z);
  // Было 54 кілопотуг у Зеленского, стало 54 мегапотуг: на экране «54».
  assert.equal(s.balance / unit(Z), old.balance / 1000);
  assert.equal(s.scenes[A]!.earned / unit(A), 90_000);
  assert.equal(s.scenes[Z]!.earned / unit(Z), 120);
  assert.deepEqual(s.scenes[A]!.levels, old.scenes[0]!.levels);
  assert.deepEqual(s.scenes[Z]!.offer, { options: ['more', 'tranche'], tranche: 900_000 });
  assert.deepEqual(s.stats.openedAt, [0, 0, 300]);
  // Клик не ослаб, а Патрону есть что докупить.
  close(force(s, A), 11 * 1.1 ** 8 * 1.2 * 1.02);
  tick(s, 0.1);
  assert.deepEqual(s.scenes[P]!.seen, ['click', 'auto', 'crit']);
  assert.ok(buy(s, P, row(P, 'click')));
  // Повторное чтение ничего не сдвигает ещё раз.
  assert.deepEqual(deserialize(serialize(s, 0), 0)!.state, s);
});

test('битое сохранение не роняет игру', () => {
  for (const bad of [null, '', '{', '[]', '{}', 'null', '{"state":{"version":99}}', '{"state":{"version":1,"scenes":[]}}']) {
    assert.equal(deserialize(bad, 0), null);
  }
  const s = newGame();
  const json = serialize(s, 0).replace('"balance":0', '"balance":null');
  assert.equal(deserialize(json, 0)!.state.balance, 0);
});

test('офлайн: без стрима ничего, со стримом 25 / 50 / 100%, не дольше 8 часов', () => {
  for (const [lvl, share] of [[0, 0], [1, 0.25], [2, 0.5], [3, 1]] as const) {
    const s = newGame();
    s.scenes[0]!.levels = { auto: 1, offline: lvl };
    close(offline(s, 3600), 0.5 * 3600 * share);
    const day = newGame();
    day.scenes[0]!.levels = { auto: 1, offline: lvl };
    close(offline(day, 24 * 3600), 0.5 * B.OFFLINE_MAX_HOURS * 3600 * share);
  }
});

test('сила клика сразу в тысячах и миллионах', () => {
  const said = ([n, text]: [number, string]) => assert.equal(power(n), text.replace(' ', '\u00a0'));
  ([
    [1, '1'], [1.5, '1,5'], [9.97, '10'], [14, '14'], [999.4, '999'], [999.6, '1к'], [1160, '1,2к'], [9960, '10к'],
    [14_000, '14к'], [14_300, '14к'], [140_000, '140к'], [999_600, '1 млн'], [1_400_000, '1,4 млн'], [25e6, '25 млн'],
    [3e9, '3 млрд'], [7e12, '7 трлн'], [2e18, '2 квнтлн'], [5e21, '5 скстлн'],
  ] as [number, string][]).forEach(said);
  assert.equal(power(14_300, 1), '14,3к');
});

test('единицы не склоняются', () => {
  for (const n of [1, 2, 5, 21]) assert.equal(withUnit(n, 1), `${n}\u00a0кілопотуг`);
  assert.equal(withUnit(14, 0), '14\u00a0потужності');
  assert.equal(short(54_000), '54\u00a0тис.');
});

test('под попапом автофарм и незламність идут, «клики ×3» ждут', () => {
  const s = third();
  s.scenes[Z]!.levels = { auto: 5, point: 2 };
  s.scenes[Z]!.rush = 10;
  const income = [P, A, Z].reduce((sum, i) => sum + autoIncome(s, i) * unit(i), 0);
  tick(s, 4, true);
  close(s.balance, income * 4);
  close(s.nezlamnist, 0.4);
  assert.equal(s.scenes[Z]!.rush, 10);
  tick(s, 4);
  close(s.balance, income * 8);
  assert.equal(s.scenes[Z]!.rush, 6);
});
