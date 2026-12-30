// Правила игры из PLAN.md, проверяются без браузера. Запуск: npm test
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import * as B from '../src/data/balance.ts';
import { CASES, HIMPROM_CARD, LEVER_CARDS, PETTY_CARDS, TAPES, type Card } from '../src/data/cards.ts';
import { MAP_REGIONS } from '../src/data/map.ts';
import { QUESTIONS } from '../src/data/quotes.ts';
import { isFolder, SCENES } from '../src/data/scenes.ts';
import { bonusName, CAT_TEXTS, EVENT_TEXTS, isPromise, NEWS, REGION_TEXTS, SCENE_TEXTS, T, UNITS } from '../src/data/texts.ts';
import {
  age, buy, buyMany, canRepair, click, makeOffer, offline, openingSummary, openNext, repair, reveal, takeBonus, takeStep, tick,
} from '../src/game/actions.ts';
import {
  answerHimprom, answerPetty, callMontage, canPassLaw, canPause, giveToNabu, hidnistShare, passLaw, pullPause, repealLaw,
  waitingTape,
} from '../src/game/cases.ts';
import {
  autoIncome, autoRate, bonusSize, bulk, canOpenNext, canReachGoal, clickForce, FOLDER_SCENE, foldersEat, force, goalCost,
  hidnistRate, isMap, legacyLevels, maxLevel, needle, nextNeed, nezlamnistRate, pendingBonuses, price, scaleRange, scaleTop,
  soften, sourceOf, totalAuto, unit, wearStage, worn,
} from '../src/game/economy.ts';
import {
  answerEvent, answerQuiz, pickQuestion, possibleEvents, quizWaits, startEvent, tickEvents,
} from '../src/game/events.ts';
import { deserialize, serialize } from '../src/game/save.ts';
import { newGame, type BonusId, type GameState } from '../src/game/state.ts';
import { outOf, power, short, withUnit } from '../src/ui/format.ts';
import { A, ALL, close, count, D, eventsOnly, IDS, K, M, N, P, pay, row, seeded, third, upTo, W, Z } from './help.ts';

test('порядок сцен: разогрев с Патроном, в конце карта', () => {
  assert.deepEqual(SCENES.map((s) => s.id), [...IDS]);
  assert.deepEqual(ALL.filter(isMap), [D], 'карта одна и последняя');
  assert.equal(FOLDER_SCENE, N);
  assert.equal(SCENE_TEXTS.length, SCENES.length);
  assert.ok(UNITS.length >= SCENES.length);
  // У каждой сцены есть тексты на все строки, единица и множитель цен.
  SCENES.forEach((scene, i) => {
    const texts = SCENE_TEXTS[i]!;
    for (const { kind } of scene.rows) assert.ok(texts.rows[kind]?.said.length, `${scene.id}: ${kind}`);
    assert.equal(count(scene.rows.map((r) => r.kind), 'click'), 1);
    assert.ok(UNITS[i] && B.SCENE_PRICE_MULT[scene.id]);
    // У карты на клики говорит гость, своих фраз у неё нет.
    assert.ok((isMap(i) ? !texts.phrases.length : texts.phrases.length >= 20) && texts.crit.length && texts.hello && texts.onBonus.length, scene.id);
    assert.ok(isMap(i) || scene.silent || texts.onMap?.length, `${scene.id}: есть что сказать у карты`);
    assert.ok(!scene.silent || !texts.onMap, `${scene.id}: у карты молчит`);
  });
});

test('клик даёт 1, прокачка прибавляет к базе, ривок умножает на 3', () => {
  const s = newGame();
  assert.equal(click(s, () => 1).gain, 1);
  s.scenes[0]!.levels = { click: 4, dash: 2 };
  assert.equal(force(s, 0), 45);
});

test('шкала 100 → 250 → 1000 → 2500 → 10 тыс. → 25 тыс.', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => scaleTop(n, P)), [100, 250, 1000, 2500, 10_000, 25_000]);
  assert.deepEqual(scaleRange(0, P), [0, 100]);
  assert.deepEqual(scaleRange(2, P), [250, 1000]);
  // На карте отметки чаще.
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => scaleTop(n, D)), [100, 200, 500, 1000, 2000]);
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
  takeBonus(s, 0, 'more', Math.random);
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

test('«×N»: на кнопке ровно столько, сколько купится, и ровно та сумма', () => {
  for (const [scene, kind, have, sale, start] of [
    [Z, 'click', 500, 0, 0], [Z, 'auto', 4200, 0, 3], [Z, 'auto', 4200, 2, 3], [Z, 'click', 1, 0, 40],
    [P, 'click', 1e9, 0, 6], [P, 'click', 1e24, 3, 6], [D, 'auto', 9000, 5, 1], [M, 'volunteer', 90_000, 1, 2], [K, 'crit', 1e15, 0, 2],
  ] as const) {
    const s = upTo(D);
    s.scenes[scene]!.levels[kind] = start;
    s.scenes[scene]!.sale = sale;
    s.balance = have * unit(scene);
    const { times, cost } = bulk(s, scene, row(scene, kind));
    const bought = buyMany(s, scene, row(scene, kind), times);
    const what = `${IDS[scene]} ${kind} на ${have}`;
    assert.equal(bought, times, what);
    close((have * unit(scene) - s.balance) / (have * unit(scene)), cost / have);
    assert.equal(s.scenes[scene]!.levels[kind], start + times, what);
    assert.equal(s.scenes[scene]!.sale, Math.max(0, sale - times), 'скидка потрачена на первые покупки');
    // Больше не купить: или денег нет, или уровни кончились.
    assert.equal(buy(s, scene, row(scene, kind)), false, `${what}: больше не купить`);
  }
});

test('«×N»: не хватает — ноль, уровни кончились — ноль, лишнего не обещает', () => {
  const s = upTo(D);
  s.balance = 0;
  assert.deepEqual(bulk(s, Z, row(Z, 'click')), { times: 0, cost: 0 });
  s.balance = 1e30;
  s.scenes[Z]!.levels.crit = 8;
  assert.equal(bulk(s, Z, row(Z, 'crit')).times, maxLevel(row(Z, 'crit')) - 8);
  s.scenes[Z]!.levels.crit = maxLevel(row(Z, 'crit'));
  assert.deepEqual(bulk(s, Z, row(Z, 'crit')), { times: 0, cost: 0 });
  // Ровно в обрез: хватает на три, и покупаются три.
  const three = upTo(Z);
  three.balance = Infinity;
  const [a, b, c] = [0, 1, 2].map((lvl) => { three.scenes[Z]!.levels.click = lvl; return price(three, Z, row(Z, 'click')); }) as [number, number, number];
  three.scenes[Z]!.levels.click = 0;
  three.balance = (a + b + c) * unit(Z);
  assert.deepEqual(bulk(three, Z, row(Z, 'click')), { times: 3, cost: a + b + c });
  assert.equal(buyMany(three, Z, row(Z, 'click'), 99), 3);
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
    s.scenes[i]!.earned = scaleTop(9, i) * unit(i);
    for (let n = 0; n < 6; n++) {
      assert.ok(makeOffer(s, i, Math.random));
      const { options } = s.scenes[i]!.offer!;
      assert.equal(options.length, n < 2 ? 2 : 3);
      assert.equal(new Set(options).size, options.length);
      assert.ok(options.some((id) => keep.includes(id)));
      assert.ok(options.some((id) => !keep.includes(id)));
      assert.ok(!options.includes('nezlamnist'), 'пунктов ещё нет, ускорять нечего');
      assert.ok(!options.includes('hidnist') && !options.includes('record'), 'до телемарафона про гідність молчат');
      if (!s.scenes[i]!.levels.auto) assert.ok(!options.includes('quote'));
      takeBonus(s, i, options[0]!, Math.random);
    }
  }
});

test('несколько заполненных шкал ждут в очереди', () => {
  const s = newGame();
  s.scenes[0]!.earned = 1200;
  assert.equal(pendingBonuses(s, 0), 3);
  makeOffer(s, 0, Math.random);
  takeBonus(s, 0, 'more', Math.random);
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
  const names = SCENES.flatMap((_, i) => [...(['quote', 'nezlamnist', 'tranche', 'rush', 'sale'] as const), ...(i < M ? [] : ['record', 'hidnist'] as const)]
    .map((id) => bonusName(i, id)));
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
    assert.ok(takeBonus(s, i, id, Math.random));
    return { s, scene: s.scenes[i]!, was };
  };
  for (const size of [B.BONUS_QUOTE, B.BONUS_RUSH_SECONDS, B.BONUS_SALE_BUYS, B.BONUS_TRANCHE_SHARE, B.BONUS_RECORD]) {
    for (const i of ALL.slice(1)) assert.ok(bonusSize(size, i) > bonusSize(size, i - 1));
  }
  const all = [P, A, Z];
  assert.deepEqual(all.map((i) => take(i, 'rush').scene.rush), [25, 35, 45]);
  assert.deepEqual(all.map((i) => take(i, 'sale').scene.sale), [4, 6, 8]);
  all.forEach((i) => {
    const quote = take(i, 'quote');
    close(autoRate(quote.s, i) / quote.was.rate, 1.12 + 0.03 * i);
    const tranche = take(i, 'tranche');
    close(tranche.s.balance - tranche.was.balance, 900 + 100 * i);
    const more = take(i, 'more');
    close(force(more.s, i) / more.was.force, B.SHIFT_MULT * 1.1);
  });
});

test('бонус очков навсегда: эти очки прибывают быстрее у всех, а сильнее только тот, кто его взял', () => {
  const s = upTo(K);
  s.scenes[Z]!.levels.point = 10;
  s.scenes[M]!.levels = { volunteer: 10, auto: 5 };
  s.scenes[K]!.levels = { auto: 5 };
  s.scenes[K]!.earned = scaleTop(9, K) * unit(K);
  const take = (id: BonusId) => {
    assert.ok(makeOffer(s, K, Math.random));
    s.scenes[K]!.offer!.options = [id];
    assert.ok(takeBonus(s, K, id, Math.random));
  };
  // Сдвиг шкалы и сам прибавляет клику. Каналы и бусы едят не долю, а сколько ели.
  const now = () => ({ points: nezlamnistRate(s), brings: hidnistRate(s) + 5 * B.BUS_EATS, rate: autoRate(s, K), force: force(s, K) / B.SHIFT_MULT ** s.scenes[K]!.shifts, other: autoIncome(s, M), nezlamnist: s.nezlamnist, hidnist: s.hidnist });
  const was = now();
  take('nezlamnist');
  const one = now();
  close(one.points / was.points, 1.05);
  close(one.rate / was.rate, 1.12);
  assert.deepEqual([one.brings, one.force, one.other, one.nezlamnist], [was.brings, was.force, was.other, was.nezlamnist], 'разом очков не дают');
  take('hidnist');
  const two = now();
  close(two.brings / was.brings, 1.05);
  close(two.force / was.force, 1.12);
  assert.deepEqual([two.points, two.rate, two.other, two.hidnist], [one.points, one.rate, was.other, was.hidnist]);
  // Второй такой же складывается с первым, а не умножается на него.
  take('hidnist');
  close(now().brings / was.brings, 1.1);
  close(now().force / was.force, 1.24);
});

test('бонус очков предлагают, только когда есть что ускорять и куда копить', () => {
  const offered = (s: GameState, i: number) => {
    const all = new Set<BonusId>();
    s.offersTaken = 10;
    s.scenes[i]!.earned = scaleTop(9, i) * unit(i);
    for (let run = 0; run < 300; run++) { makeOffer(s, i, Math.random); s.scenes[i]!.offer!.options.forEach((id) => all.add(id)); s.scenes[i]!.offer = null; }
    return (['nezlamnist', 'hidnist'] as const).filter((id) => all.has(id));
  };
  const s = upTo(M);
  assert.deepEqual(offered(s, M), []);
  s.scenes[Z]!.levels.point = 1;
  assert.deepEqual(offered(s, M), ['nezlamnist']);
  s.scenes[M]!.levels.volunteer = 1;
  assert.deepEqual(offered(s, M), ['nezlamnist', 'hidnist']);
  assert.deepEqual(offered(s, Z), ['nezlamnist'], 'до телемарафона про гідність молчат');
  const last = upTo(D);
  last.scenes[Z]!.levels.point = last.scenes[M]!.levels.volunteer = 1;
  last.regions = B.REGIONS.length;
  assert.deepEqual(offered(last, D), [], 'карта пройдена, копить не на что');
});

/* ---------- кіт у мішку ---------- */

/** Окно героя i, в котором точно есть кот. Всего вдоволь: терять есть что. */
function withCat(i: number): GameState {
  const s = upTo(i);
  s.scenes[i]!.levels = { click: 60, auto: 60 };
  s.scenes[i]!.earned = scaleTop(0, i) * unit(i) * 1.001;
  s.nezlamnist = s.hidnist = 5000;
  s.minute = 40 * unit(i);
  s.balance = 1000 * unit(i);
  s.scenes[i]!.offer = { options: ['more', 'cat', 'rush'], tranche: 0 };
  return s;
}
const stock = (s: GameState, i: number) => ({ click: s.scenes[i]!.levels.click!, auto: s.scenes[i]!.levels.auto!, nezlamnist: s.nezlamnist, hidnist: s.hidnist, power: s.balance / unit(i) });

test('кот: ходит с Зеленского третьей карточкой, вдвое реже любой другой, и рядом всегда две обычные', () => {
  const random = seeded(7);
  const offers = (i: number, taken: number, times: number) => {
    const s = upTo(D);
    s.offersTaken = taken;
    s.hidnist = 500;
    s.scenes[Z]!.levels.point = s.scenes[M]!.levels.volunteer = 5;
    s.scenes[i]!.levels.auto = 5;
    s.scenes[i]!.earned = scaleTop(9, i) * unit(i);
    return Array.from({ length: times }, () => { makeOffer(s, i, random); const { options } = s.scenes[i]!.offer!; s.scenes[i]!.offer = null; return options; });
  };
  for (const i of [P, A]) assert.ok(!offers(i, 10, 400).flat().includes('cat'), IDS[i]);
  assert.ok(!offers(K, 1, 400).flat().includes('cat'), 'в первых двух окнах его нет');
  for (const i of ALL.slice(Z)) {
    const all = offers(i, 10, 6000);
    const often = new Map<BonusId, number>();
    for (const id of all.flat()) often.set(id, (often.get(id) ?? 0) + 1);
    const cats = often.get('cat')!;
    const usual = (3 * all.length - cats) / (often.size - 1);
    assert.ok(Math.abs(cats / usual - 0.5) < 0.05, `${IDS[i]}: кот ${cats}, обычная в среднем ${usual}`);
    for (const options of all.filter((one) => one.includes('cat'))) {
      assert.equal(new Set(options).size, 3);
      assert.ok(options.some((id) => ['more', 'quote', 'record'].includes(id)) && options.some((id) => ['nezlamnist', 'hidnist', 'tranche', 'rush', 'sale'].includes(id)));
    }
  }
});

test('кот: приносит и скидывает то, что обещано, чаще приносит, и на карточке правда', () => {
  const random = seeded(11);
  for (const i of ALL.slice(Z)) {
    const seen = new Map<string, number>();
    let lucky = 0;
    const times = 3000;
    for (let run = 0; run < times; run++) {
      const s = withCat(i);
      const was = stock(s, i);
      const { minute, scenes: { [i]: scene } } = s;
      const { earned } = scene!;
      const { loot } = takeBonus(s, i, 'cat', random)!;
      const { good, kind, size } = loot!;
      if (good) lucky++;
      const now = stock(s, i);
      for (const key of Object.keys(was) as (keyof typeof was)[]) close(now[key], was[key] + (key === kind ? (good ? size : -size) : 0));
      const step = B.CAT.sizes.findIndex(({ levels, points, minutes }) => Math.abs(size - (kind === 'power' ? minutes * 40 : kind === 'click' || kind === 'auto' ? levels : points)) < 1e-6);
      assert.ok(step >= 0, `${kind}: ${size}`);
      seen.set(`${kind} ${good} ${step}`, (seen.get(`${kind} ${good} ${step}`) ?? 0) + 1);
      assert.equal(s.minute, minute, 'подарок не растит следующий подарок');
      close(s.scenes[i]!.earned, earned + (kind === 'power' && good ? size * unit(i) : 0));
      assert.deepEqual([s.scenes[i]!.offer, s.scenes[i]!.shifts, s.offersTaken], [null, 1, 1], 'шкала сдвинулась, как от любой карточки');
      if (kind === 'click' || kind === 'auto') assert.ok(s.scenes[i]!.seen.includes(kind), 'строка на виду');
    }
    assert.ok(Math.abs(lucky / times - B.CAT.good) < 0.03, `${IDS[i]}: удач ${lucky} из ${times}`);
    // Про гідність до телемарафона молчат.
    assert.equal(seen.size, (i < M ? 4 : 5) * 2 * 3, `${IDS[i]}: ${[...seen.keys()].sort().join(', ')}`);
    const sum = (part: string) => [...seen].reduce((n, [key, times]) => n + (key.includes(part) ? times : 0), 0);
    for (const kind of ['click', 'auto', 'power', 'ist']) assert.ok(Math.abs(sum(kind) / times - 0.25) < 0.03, `${IDS[i]}: ${kind} ${sum(kind)}`);
  }
});

test('кот: ниже нуля ничего не уходит, на карточке — сколько ушло на самом деле', () => {
  const random = seeded(3);
  for (let run = 0; run < 1500; run++) {
    const s = withCat(K);
    s.scenes[K]!.levels = { click: 4, auto: 7 };
    [s.nezlamnist, s.hidnist, s.balance] = [120, 33.5, 25 * unit(K)];
    const was = stock(s, K);
    const { good, kind, size } = takeBonus(s, K, 'cat', random)!.loot!;
    if (good) continue;
    assert.equal(stock(s, K)[kind], 0);
    close(size, was[kind]);
  }
});

test('кот: терять нечего — приносит, а чего нет, того не скидывает', () => {
  const random = seeded(5);
  for (let run = 0; run < 1500; run++) {
    const poor = withCat(M);
    poor.scenes[M]!.levels = {};
    poor.balance = poor.nezlamnist = poor.hidnist = poor.minute = 0;
    const gift = takeBonus(poor, M, 'cat', random)!.loot!;
    assert.ok(gift.good && gift.size >= 1, `${gift.kind} ${gift.size}`);
    assert.notEqual(gift.kind, 'power', 'за пустую минуту дарить нечего');
    const some = withCat(M);
    some.scenes[M]!.levels = { auto: 12 };
    some.balance = some.nezlamnist = 0;
    const { good, kind, size } = takeBonus(some, M, 'cat', random)!.loot!;
    assert.ok(size >= 1);
    if (!good) assert.ok(kind === 'auto' || kind === 'hidnist', kind);
  }
});

test('кот: карта пройдена — очков не приносит и не уносит, они больше не нужны', () => {
  const random = seeded(9);
  for (let run = 0; run < 500; run++) {
    const s = withCat(D);
    s.regions = B.REGIONS.length;
    const { kind } = takeBonus(s, D, 'cat', random)!.loot!;
    assert.ok(['click', 'auto', 'power'].includes(kind), kind);
  }
});

test('кот: у каждого героя, к которому он ходит, есть что сказать, и коротко', () => {
  SCENE_TEXTS.forEach(({ hero, onCat, gone }, i) => {
    assert.equal(!!onCat, i >= Z, hero);
    for (const line of [onCat, gone?.onCat].flatMap((said) => (said ? [said.good, said.bad] : []))) assert.ok(line.length > 0 && line.length <= 32, `${hero}: ${line}`);
  });
  for (const { jokes } of [CAT_TEXTS.good, CAT_TEXTS.bad]) for (const lines of Object.values(jokes)) for (const line of lines) assert.ok(line.length <= 40, line);
  assert.equal(bonusName(Z, 'cat'), 'Кіт у мішку');
});

/* ---------- износ и ремонт ---------- */

/** Прибор героя i доведён до этой стадии. */
const wearOut = (s: GameState, i: number, stage: number) => { while (wearStage(s.scenes[i]!) < stage) age(s, i); };

test('прибор стареет: каждые два сдвига хуже, стадий три', () => {
  const s = third();
  s.scenes[Z]!.levels = { auto: 3 };
  s.scenes[Z]!.earned = scaleTop(9, Z) * unit(Z);
  const stages = Array.from({ length: 9 }, () => {
    assert.ok(makeOffer(s, Z, Math.random));
    assert.ok(takeBonus(s, Z, s.scenes[Z]!.offer!.options[0]!, Math.random));
    return wearStage(s.scenes[Z]!);
  });
  assert.deepEqual(stages, [0, 1, 1, 2, 2, 3, 3, 3, 3]);
  assert.deepEqual([wearStage(s.scenes[P]!), wearStage(s.scenes[A]!)], [0, 0], 'у каждого героя свой прибор');
  assert.equal(B.REPAIR.seconds.length, 3);
});

test('прибор ледве дише: клик и автофарм слабее на 30%, но только у нынешнего героя', () => {
  const s = third();
  for (const i of [P, A, Z]) s.scenes[i]!.levels.auto = 5;
  const now = () => [P, A, Z].map((i) => [clickForce(s, i), autoIncome(s, i)] as const);
  const whole = now();
  for (const i of [P, A, Z]) wearOut(s, i, 2);
  assert.deepEqual(now(), whole, 'первые две стадии только на вид');
  for (const i of [P, A, Z]) wearOut(s, i, 3);
  now().forEach(([click, auto], i) => {
    close(click / whole[i]![0], i === Z ? 0.7 : 1);
    close(auto / whole[i]![1], i === Z ? 0.7 : 1);
  });
  // Перешёл дальше не починив — прошлый герой работает в полную силу, и завеса обещает именно это.
  const { auto, oldClick, times } = openingSummary(s);
  close(auto, whole[Z]![1]);
  pay(s);
  assert.ok(openNext(s));
  close(autoIncome(s, Z), auto);
  close((click(s, () => 1).gain * unit(M)) / (oldClick * unit(Z)), times);
});

test('ремонт: прибор как новый, на нём ещё одна заплатка, клики ×2 на 15 секунд', () => {
  const s = third();
  s.scenes[Z]!.levels = { auto: 5 };
  s.minute = 600 * unit(Z);
  const [one, auto] = [clickForce(s, Z), autoIncome(s, Z)];
  assert.equal(repair(s, Z), false, 'целый прибор не чинят');
  s.balance = 1e30;
  assert.equal(repair(s, Z), false, 'и за деньги тоже');
  wearOut(s, Z, 3);
  const { fix } = s.scenes[Z]!;
  close(fix, (600 / B.BONUS_TRANCHE_SECONDS) * unit(Z) * B.REPAIR.seconds[2]);
  s.balance = fix - 1;
  assert.deepEqual([canRepair(s, Z), repair(s, Z), s.scenes[Z]!.repairs], [false, false, 0], 'не хватает одной потуги');
  s.balance = fix + 5;
  assert.ok(canRepair(s, Z) && repair(s, Z));
  close(s.balance, 5);
  assert.deepEqual([wearStage(s.scenes[Z]!), s.scenes[Z]!.repairs, s.scenes[Z]!.fix], [0, 1, 0]);
  close(clickForce(s, Z), one * B.REPAIR.mult);
  close(autoIncome(s, Z), auto);
  assert.equal(clickForce(s, A), force(s, A), 'у других клики прежние');
  // Под попапом кликать нельзя, поэтому время стоит.
  tick(s, 60, true);
  close(clickForce(s, Z), one * B.REPAIR.mult);
  tick(s, B.REPAIR.lasts - 0.1);
  close(clickForce(s, Z), one * B.REPAIR.mult);
  tick(s, 0.2);
  close(clickForce(s, Z), one);
  // Следующая поломка считается заново.
  age(s, Z);
  assert.equal(wearStage(s.scenes[Z]!), 0);
  age(s, Z);
  assert.equal(wearStage(s.scenes[Z]!), 1);
});

test('цена ремонта: доход за 5, 15 и 45 секунд, держится до следующей поломки и нулевой не бывает', () => {
  const s = third();
  const { scenes: [, , zelensky] } = s as GameState & { scenes: [GameState['scenes'][0], GameState['scenes'][0], GameState['scenes'][0]] };
  zelensky.levels = { auto: 20 };
  const seen: number[] = [];
  for (const stage of [1, 2, 3]) {
    s.minute = 0;
    wearOut(s, Z, stage);
    close(zelensky.fix, totalAuto(s) * B.REPAIR.seconds[stage - 1]!);
    seen.push(zelensky.fix);
    s.minute = 1e20;
    age(s, Z);
    if (stage < 3) assert.equal(wearStage(zelensky), stage);
    assert.equal(zelensky.fix, seen.at(-1), 'пока не сломалось сильнее, цена не прыгает');
    s.minute = 0;
  }
  assert.ok(seen[0]! < seen[1]! && seen[1]! < seen[2]!);
  // Автофарма нет, вернулся после паузы: меньше клика в секунду не возьмут.
  const bare = newGame();
  wearOut(bare, P, 1);
  assert.equal(bare.scenes[P]!.fix, B.REPAIR.seconds[0]);
});

test('игра была закрыта: свежий ремонт прошёл, износ и заплатки остались', () => {
  const s = third();
  s.balance = 1e30;
  wearOut(s, Z, 1);
  assert.ok(repair(s, Z));
  wearOut(s, Z, 2);
  offline(s, 3600);
  const { wear, repairs, fresh, fix } = s.scenes[Z]!;
  assert.deepEqual([wear, repairs, fresh], [4, 1, 0]);
  assert.ok(fix > 0);
  assert.deepEqual(deserialize(serialize(s, 0), 0)!.state, s);
});

test('каждый чинит прибор по-своему', () => {
  const all = SCENE_TEXTS.map(({ repair: { name, said } }) => [name, said]);
  assert.equal(new Set(all.flat()).size, SCENES.length * 2);
  for (const [name, said] of all) {
    assert.ok(name!.length <= 24, `«${name}» не влезет на кнопку`);
    assert.ok(said!.length <= 60, said);
  }
});

test('у каждой записи есть слова, и у каждых слов запись', () => {
  const all = readdirSync(new URL('../assets/voice/', import.meta.url)).filter((f) => f.endsWith('.m4a')).sort();
  // Куски на клики звучат под любую фразу, своих слов у них нет.
  const files = all.filter((f) => !f.includes('_talk_'));
  assert.deepEqual(all.filter((f) => f.includes('_talk_')), [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `partners_talk_${n}.m4a`));
  // Герой либо озвучен целиком, либо только бубнит. У партнёров на трибуну выходят трое, и записи у каждого свои.
  const speakers = SCENES.flatMap(({ id, hero, cast = [{ hero, voice: id }] }, i) =>
    cast.map(({ hero, voice }) => ({ voice, ...SCENE_TEXTS[i]!, ...SCENE_TEXTS[i]!.cast?.[hero] })));
  assert.equal(speakers.length, SCENES.length + 2);
  const voiced = speakers.filter(({ voice }) => files.some((f) => f.startsWith(`${voice}_`)));
  assert.deepEqual(voiced.map(({ voice }) => voice), ['patron', 'arestovych', 'zelensky', 'marathon', 'tck', 'johnson', 'partners', 'trump', 'border']);
  const wanted = voiced.flatMap(({ voice, onBonus, onMap = [] }) => {
    // У телемарафона и ТЦК своей заставки нет: на входе звучит любая из реплик. У Джонсона записано только приветствие,
    // на окне он бубнит. У дипломата нет записи о карте.
    const intro = ['marathon', 'tck'].includes(voice) ? [] : ['intro'];
    const lines = voice === 'johnson' ? [] : onBonus.map((_, n) => n + 1);
    return [...intro, ...lines, ...(voice === 'partners' ? [] : onMap.map((_, n) => `map_${n + 1}`))].map((part) => `${voice}_${part}`);
  });
  // На карточках говорят навигатор и вокзал, в финале — навигатор.
  const cards = Object.entries(REGION_TEXTS).filter(([, { by }]) => by).map(([id]) => `border_${id}`);
  assert.deepEqual(files, [...wanted, ...cards, 'border_final'].map((name) => `${name}.m4a`).sort());
  assert.ok(T.finalSaid && SCENE_TEXTS[D]!.by);
  assert.ok(isPromise('Потерпите 2-3 недели, максимум 5.') && isPromise('Ще 2-3 неділі.'));
});

test('слова у карты: о том, что ещё не вернули, гость молчит', () => {
  const since = SCENE_TEXTS.filter(({ mapSince }) => mapSince);
  assert.deepEqual(since.map(({ mapSince }) => mapSince), ['kherson']);
  assert.ok(since.every(({ onMap, hello }) => onMap?.length && hello), 'до того он здоровается');
});

test('переход: баланс 0, новый герой с нуля, старый фармит и даёт спадок', () => {
  const s = newGame();
  s.scenes[P]!.levels = { click: 10, auto: 5, crit: 1 };
  s.balance = B.OPEN.arestovych.price - 1;
  assert.equal(canOpenNext(s), false);
  s.balance = B.OPEN.arestovych.price + 500;
  const farm = autoIncome(s, P);
  const seen = openingSummary(s);
  assert.ok(openNext(s));
  assert.equal(s.balance, 0);
  assert.equal(s.view, A);
  assert.deepEqual(s.scenes[A]!.levels, {});
  assert.deepEqual(scaleRange(s.scenes[A]!.shifts, A), [0, 100]);
  assert.equal(autoIncome(s, P), farm);
  assert.equal(legacyLevels(s, A), 16);
  close(force(s, A), 1.16);
  close(seen.legacy, 0.16);
  tick(s, 10);
  close(s.balance, farm * 10);
  close(click(s, () => 1).gain * unit(A), 1160);
});

test('новый герой только вышел: деньги прошлых идут в баланс, а его стрелку двигает он сам', () => {
  const s = upTo(K);
  s.scenes[M]!.levels = { click: 30, auto: 30 };
  tick(s, 5, false, true);
  assert.ok(s.balance > 0);
  assert.equal(s.scenes[K]!.earned, 0);
  // Свои клики и свой автофарм считаются сразу.
  s.scenes[K]!.levels.auto = 1;
  const own = autoIncome(s, K) * unit(K);
  tick(s, 2, false, true);
  close(s.scenes[K]!.earned / unit(K), (own * 2) / unit(K));
  // Осмотрелся — дальше помогают все.
  const [had, have] = [s.scenes[K]!.earned, s.balance];
  tick(s, 1);
  close((s.scenes[K]!.earned - had) / unit(K), (s.balance - have) / unit(K));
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

test('цели просят очки, но не забирают их: без незламності телемарафон не откроется', () => {
  const s = upTo(Z);
  s.balance = 1e30;
  s.nezlamnist = B.OPEN.marathon.nezlamnist - 1;
  assert.equal(openNext(s), false);
  s.nezlamnist = B.OPEN.marathon.nezlamnist;
  assert.ok(openNext(s));
  assert.equal(s.balance, 0);
  assert.equal(s.nezlamnist, B.OPEN.marathon.nezlamnist);
  // Дальше нужны оба вида очков.
  s.balance = 1e30;
  s.nezlamnist = 1e6;
  assert.equal(canReachGoal(s), false);
  s.hidnist = B.OPEN.tck.hidnist;
  assert.ok(openNext(s));
});

test('цели только растут: очки за переход не тратятся, и меньшая просьба исполнилась бы сама', () => {
  const costs = SCENES.flatMap(({ next }) => next ?? []);
  for (const id of ['nezlamnist', 'hidnist'] as const) {
    const needs = costs.map((cost) => cost[id] ?? 0);
    assert.deepEqual(needs, [...needs].sort((a, b) => a - b), id);
    // Первым эти очки просит тот, у кого они появились: раньше их взять негде.
    assert.equal(needs.findIndex((need) => need > 0), sourceOf(id), id);
    assert.ok(B.REGIONS.every((region, i) => i === 0 || region[id] > B.REGIONS[i - 1]![id]), id);
  }
});

test('карта: область возвращается за три шага, каждый просит своё, сдача остаётся', () => {
  const s = upTo(D);
  s.scenes[D]!.levels = { click: 3 };
  assert.equal(openNext(s), false, 'за картой сцен нет');
  B.REGIONS.forEach((region, n) => {
    const base = force(s, D);
    assert.ok(REGION_TEXTS[region.id].to && REGION_TEXTS[region.id].said && MAP_REGIONS[region.id].path);
    let paid = 0;
    B.STEPS.forEach((step, k) => {
      const cost = goalCost(s)!;
      paid += cost.price;
      // Мины — только потужність, свет просит всю незламність, поезд всю гідність.
      assert.deepEqual([cost.nezlamnist, cost.hidnist], [k === 1 ? region.nezlamnist : 0, k === 2 ? region.hidnist : 0]);
      s.balance = (cost.price + 7) * unit(D);
      s.nezlamnist = cost.nezlamnist! + 5;
      s.hidnist = cost.hidnist! + 3;
      assert.equal(s.stats.finishedAt, null);
      for (const short of ['balance', 'nezlamnist', 'hidnist'] as const) {
        const had = s[short];
        if (short !== 'balance' && !cost[short]) continue;
        s[short] = (short === 'balance' ? cost.price * unit(D) : cost[short]!) * 0.999;
        assert.equal(takeStep(s), null, `${step.id}: не хватает ${short}`);
        s[short] = had;
      }
      assert.equal(takeStep(s), step.id);
      close(s.balance, 7 * unit(D));
      assert.deepEqual([s.nezlamnist, s.hidnist], [5, 3]);
      close(force(s, D), base * B.REGION_MULT ** ((k + 1) / B.STEPS.length));
    });
    assert.ok(Math.abs(paid - region.price) <= 1, `${region.id}: ${paid} вместо ${region.price}`);
    assert.deepEqual([s.regions, s.step], [n + 1, 0]);
  });
  assert.equal(B.REGIONS.at(-1)!.id, 'crimea');
  assert.equal(s.stats.finishedAt, s.stats.seconds);
  assert.equal(goalCost(s), null);
  s.balance = s.nezlamnist = s.hidnist = 1e40;
  assert.equal(takeStep(s), null);
  assert.deepEqual([nextNeed(s, 'nezlamnist'), nextNeed(s, 'hidnist')], [0, 0]);
  // Очки больше ни на что не нужны, и бонусы их не предлагают.
  s.scenes[D]!.earned = scaleTop(30, D) * unit(D);
  for (let i = 0; i < 30; i++) {
    makeOffer(s, D, Math.random);
    const { options } = s.scenes[D]!.offer!;
    assert.ok(!options.includes('nezlamnist') && !options.includes('hidnist'));
    takeBonus(s, D, options[0]!, Math.random);
  }
});

test('очки, которые у области уже взяли, дальше считаются для следующей', () => {
  const s = upTo(D);
  const [one, two] = B.REGIONS;
  assert.deepEqual([nextNeed(s, 'nezlamnist'), nextNeed(s, 'hidnist')], [one.nezlamnist, one.hidnist]);
  pay(s);
  takeStep(s);
  assert.equal(nextNeed(s, 'nezlamnist'), one.nezlamnist, 'мины очков не просят');
  pay(s);
  takeStep(s);
  assert.deepEqual([nextNeed(s, 'nezlamnist'), nextNeed(s, 'hidnist')], [two.nezlamnist, one.hidnist]);
});

test('гідність: волонтеры приносят, каналы и бусы едят, бодікамера и підтримка это лечат', () => {
  const s = upTo(K);
  s.hidnist = 100;
  s.scenes[M]!.levels = { volunteer: 10 };
  close(hidnistRate(s), 0.5);
  s.scenes[M]!.levels.dash = 2;
  close(hidnistRate(s), 0.5 - 2 * B.CHANNEL_EATS);
  s.scenes[K]!.levels = { auto: 10 };
  close(hidnistRate(s), 0.3 - 10 * B.BUS_EATS);
  s.scenes[K]!.levels.bodycam = 1;
  close(hidnistRate(s), 0.3 - 5 * B.BUS_EATS);
  s.scenes[K]!.levels.support = 1;
  close(hidnistRate(s), 0.3);
  tick(s, 10);
  close(s.hidnist, 103);
});

test('гідність съели: марафон и ТЦК работают на 30%, остальные как прежде, потом всё возвращается', () => {
  const s = upTo(W);
  s.scenes[K]!.levels = { click: 4, auto: 10 };
  s.hidnist = 1;
  const before = ALL.slice(0, W + 1).map((i) => force(s, i));
  tick(s, 60);
  assert.equal(s.hidnist, 0);
  assert.ok(s.shame);
  before.forEach((f, i) => close(force(s, i), i === M || i === K ? f * B.SHAME_SHARE : f));
  s.scenes[K]!.levels.support = 1;
  s.scenes[M]!.levels.volunteer = 20;
  tick(s, 5);
  assert.ok(s.shame, 'пока гідності меньше десяти, стыдно');
  tick(s, 6);
  assert.equal(s.shame, false);
});

test('глибоке занепокоєння: 5 секунд тишины, и следующий клик ×10, но только один', () => {
  const s = upTo(W);
  const plain = click(s, () => 1).gain;
  tick(s, 60);
  close(click(s, () => 1).gain, plain);
  s.scenes[W]!.levels.concern = 1;
  tick(s, B.CONCERN_WAIT - 0.1);
  const early = click(s, () => 1);
  assert.equal(early.concern, false);
  tick(s, B.CONCERN_WAIT);
  const loud = click(s, () => 1);
  assert.ok(loud.concern);
  close(loud.gain, early.gain * B.CONCERN_MULT);
  close(click(s, () => 1).gain, early.gain);
  // Под попапом тишина не считается: там кликать нельзя.
  tick(s, 60, true);
  assert.equal(click(s, () => 1).concern, false);
});

test('рекорд: клик сильнее навсегда, но десятая часть гідності уходит', () => {
  const s = upTo(K);
  s.scenes[K]!.earned = 100 * unit(K);
  s.hidnist = 200;
  makeOffer(s, K, Math.random);
  s.scenes[K]!.offer!.options = ['record'];
  const before = force(s, K);
  assert.ok(takeBonus(s, K, 'record', Math.random));
  close(force(s, K), before * B.SHIFT_MULT * (1 + bonusSize(B.BONUS_RECORD, K)));
  close(s.hidnist, 180);
});

test('у любого открытого героя в любой момент все варианты названы и есть чем помочь', () => {
  for (let n = 0; n < SCENES.length; n++) {
    const s = upTo(n);
    s.offersTaken = 10;
    for (let i = 0; i <= n; i++) {
      s.scenes[i]!.earned = scaleTop(40, i) * unit(i);
      for (let run = 0; run < 40; run++) {
        s.hidnist = run * 3;
        assert.ok(makeOffer(s, i, Math.random));
        const { options } = s.scenes[i]!.offer!;
        assert.equal(new Set(options).size, 3);
        options.forEach((id) => assert.ok(bonusName(i, id), `${SCENES[i]!.id}: ${id}`));
        s.scenes[i]!.offer = null;
      }
    }
  }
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

/** Счётчики для медалей появились позже: в старых сохранениях их нет. */
function withoutNew<T extends Partial<GameState['stats']>>({ caught, silences, beavers, bills, fields, away, still, shamed, ...stats }: T) { return stats; }

test('сохранение версии 2: ничего не пропало, новое с нуля', () => {
  const fresh = third();
  fresh.nezlamnist = 41;
  const { hidnist, shame, regions, free, still, timers, cases, levers, events, quiz, step, season, medals, endings, ...old } = fresh;
  const { finishedAt, recorded, paused, ...rest } = old.stats;
  const stats = withoutNew(rest);
  const scenes = old.scenes.map(({ record, ...scene }) => scene);
  const back = deserialize(JSON.stringify({ savedAt: 0, state: { ...old, version: 2, stats, scenes } }), 0)!;
  assert.deepEqual(back.state, fresh);
});

test('сохранение версии 3 с картой: Міндіч встаёт перед ней, числа на экране те же', () => {
  const now = upTo(D);
  now.scenes[D]!.levels = { click: 4 };
  now.scenes[D]!.earned = 700 * unit(D);
  now.balance = 54 * unit(D);
  now.regions = 2;
  // Так было до Міндіча: карта шла сразу за партнёрами, единицы на ней в 1000 раз меньше.
  const { timers, cases, levers, events, quiz, step, season, medals, endings, ...rest } = now;
  const old = {
    ...rest, version: 3, view: D - 1, balance: now.balance / 1000,
    scenes: [...now.scenes.slice(0, N), { ...now.scenes[D]!, earned: now.scenes[D]!.earned / 1000 }],
    stats: { ...withoutNew(now.stats), openedAt: [0, 10, 20, 30, 40, 50, 70] },
  };
  const { state: s } = deserialize(JSON.stringify({ savedAt: 0, state: old }), 0)!;
  assert.deepEqual([s.scenes.length, s.view, s.regions], [D + 1, D, 2]);
  close(s.balance / unit(D), 54);
  close(s.scenes[D]!.earned / unit(D), 700);
  assert.deepEqual(s.scenes[D]!.levels, { click: 4 });
  assert.deepEqual(s.stats.openedAt, [0, 10, 20, 30, 40, 50, 70, 70]);
  // Папки не куплены, но их можно купить: всё уже проявлено.
  assert.deepEqual([s.scenes[N]!.levels, s.cases.items], [{}, []]);
  tick(s, 0.1);
  assert.equal(s.scenes[N]!.seen.length, SCENES[N]!.rows.length);
  assert.deepEqual(deserialize(serialize(s, 0), 0)!.state, s);
});

test('сохранение с сайта до этого обновления: всё на месте, а шаги, медали и круги с нуля', () => {
  const now = upTo(D);
  Object.assign(now, { regions: 3, balance: 12 * unit(D), nezlamnist: 700, hidnist: 650 });
  now.cases.items = [{ kind: 'dynasty', status: 'seized' }, { kind: 'midas', status: 'montage' }];
  now.quiz.asked = ['a'];
  const { step, season, medals, endings, lore, ...rest } = now;
  const { caught, sapper, ...timers } = now.timers;
  const { flyIn, ...events } = now.events;
  const old = { ...rest, timers, events, stats: withoutNew(now.stats) };
  const read = (state: object) => deserialize(JSON.stringify({ savedAt: 0, state }), 0)!.state;
  assert.deepEqual(read(old), now);
  // Финал досмотрен, когда концовка была одна: её засчитываем, медали придут сами.
  const done = read({ ...old, regions: B.REGIONS.length, free: true, stats: { ...withoutNew(now.stats), paused: 700 } });
  assert.deepEqual([done.regions, done.free, done.endings], [B.REGIONS.length, true, ['pause']]);
  assert.equal(goalCost(done), null);
  assert.deepEqual([read({ ...old, step: 99 }).step, read({ ...old, season: 99 }).season], [B.STEPS.length - 1, B.SEASON_MULT.length - 1]);
});

test('сохранение до «одного окна на несколько шкал»: счётчик окон и подсказка с нуля, остальное то же', () => {
  const now = third();
  now.scenes[Z]!.shifts = 7;
  const { hinted, lore, loreHinted, ...rest } = now;
  const old = { ...rest, scenes: now.scenes.map(({ offers, ...scene }) => scene) };
  const back = deserialize(JSON.stringify({ savedAt: 0, state: old }), 0)!.state;
  assert.deepEqual(back, now);
  assert.deepEqual([back.hinted, back.loreHinted, back.scenes.map(({ offers }) => offers)], [false, false, [0, 0, 0]]);
});

test('сохранение до ремонта: прибор целый, заплаток нет, взятое раньше на месте', () => {
  const now = upTo(K);
  now.scenes[K]!.shifts = 9;
  now.scenes[K]!.more = 3;
  const old = { ...now, scenes: now.scenes.map(({ nezlamnist, hidnist, wear, repairs, fix, fresh, ...scene }) => scene) };
  const { state: s } = deserialize(JSON.stringify({ savedAt: 0, state: old }), 0)!;
  assert.deepEqual(s, now);
  assert.deepEqual([wearStage(s.scenes[K]!), worn(s, K), s.scenes[K]!.shifts], [0, 1, 9]);
  // Окно с бонусом очков было открыто ещё по старым правилам: карточка срабатывает по новым.
  s.scenes[Z]!.levels.point = 4;
  s.scenes[K]!.offer = { options: ['nezlamnist'], tranche: 0 };
  assert.ok(takeBonus(s, K, 'nezlamnist', Math.random));
  close(nezlamnistRate(s), 4 * B.POINT_NEZLAMNIST_PER_SEC * 1.05);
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

test('цель пишется без округления, накопленное с той же точностью', () => {
  const said = (have: number, need: number) => outOf(have, need, Z).replaceAll('\u00a0', ' ');
  assert.equal(said(1_241_000, 1_250_000), '1,24 млн / 1,25 млн мегапотуг');
  assert.equal(said(14_800, 15_000), '14,8 тис. / 15 тис. мегапотуг');
  assert.equal(said(7, 125_000), '7 / 125 тис. мегапотуг');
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

/* ---------- Міндіч: папки, плёнки, рычаги ---------- */

/** Сцена Міндіча с большим запасом потужності и волонтерами на все папки. */
function atMindich(volunteers = 200): GameState {
  const s = upTo(N);
  s.scenes[M]!.levels = { volunteer: volunteers };
  s.balance = 1e40;
  s.hidnist = 1000;
  return s;
}
const wait = (s: GameState, seconds: number) => { for (let t = 0; t < seconds; t++) tick(s, 1); };

test('папки: сила растёт только у Міндіча, гідність утекает, у каждого уровня своя плёнка', () => {
  const s = atMindich();
  const [mine, other, rate] = [force(s, N), force(s, W), hidnistRate(s)];
  assert.equal(foldersEat(s), 0);
  assert.ok(buy(s, N, row(N, 'midas')) && buy(s, N, row(N, 'dynasty')) && buy(s, N, row(N, 'carthage')));
  const { midas, dynasty, carthage } = B.FOLDERS;
  const brings = 200 * B.VOLUNTEER_HIDNIST_PER_SEC;
  // Каждый купленный уровень ещё и прибавляет всем остальным 1% спадку.
  close(force(s, N) / mine, midas.mult * dynasty.mult * carthage.mult);
  assert.ok(force(s, W) / other < 1.03);
  close(foldersEat(s), brings * 3 * B.FOLDER_EATS);
  close(hidnistRate(s), rate - foldersEat(s));
  assert.deepEqual(s.cases.items.map(({ kind, status }) => `${kind} ${status}`), ['midas quiet', 'dynasty quiet', 'carthage quiet']);
  for (const kind of ['midas', 'dynasty', 'carthage'] as const) {
    while (buy(s, N, row(N, kind)));
    assert.equal(s.scenes[N]!.levels[kind], TAPES[kind].length);
  }
});

test('папки едят долю: сколько волонтеров ни найми, даром они не станут, но и половины не съедят', () => {
  for (const volunteers of [20, 2000]) {
    const s = atMindich(volunteers);
    s.scenes[K]!.levels = {};
    for (const kind of ['midas', 'dynasty', 'carthage'] as const) while (buy(s, N, row(N, kind)));
    s.cases.items.push({ kind: 'himprom', status: 'quiet' });
    const brings = volunteers * B.VOLUNTEER_HIDNIST_PER_SEC;
    assert.equal(s.cases.items.length, 12);
    close(foldersEat(s), brings * 12 * B.FOLDER_EATS);
    for (const item of s.cases.items) item.status = 'montage';
    close(foldersEat(s), brings * 12 * B.FOLDER_EATS * B.MONTAGE_EATS);
    assert.ok(foldersEat(s) < brings / 2);
    close(hidnistRate(s), brings - foldersEat(s));
    // Бонус гідності ускоряет волонтеров, и папки забирают ту же долю.
    s.scenes[M]!.hidnist = 2;
    close(foldersEat(s), brings * 1.1 * 12 * B.FOLDER_EATS * B.MONTAGE_EATS);
    s.scenes[M]!.levels = {};
    assert.equal(foldersEat(s), 0, 'нет волонтеров — нечего и есть');
  }
});

test('плёнки: первая через 4 минуты, дальше раз в 2,5, в том порядке, в каком брали папки', () => {
  const s = atMindich();
  wait(s, 600);
  assert.equal(s.cases.tapes, 0, 'без папок писать нечего');
  buy(s, N, row(N, 'dynasty'));
  buy(s, N, row(N, 'midas'));
  wait(s, B.TAPE_FIRST - 1);
  assert.equal(waitingTape(s), undefined);
  wait(s, 1);
  assert.equal(waitingTape(s)?.kind, 'dynasty');
  wait(s, B.TAPE_EVERY);
  assert.deepEqual(s.cases.items.map(({ status }) => status), ['tape', 'tape']);
  assert.equal(s.cases.tapes, 2);
  wait(s, 1000);
  assert.equal(s.cases.tapes, 2, 'больше писать нечего');
  assert.ok(s.stats.recorded > 0);
});

test('плёнка: НАБУ забирает папку и даёт гідність, «монтаж» ест вдвое, а сдать потом можно уже без награды', () => {
  const s = atMindich();
  const clean = force(s, N);
  buy(s, N, row(N, 'dynasty'));
  buy(s, N, row(N, 'dynasty'));
  const [one, two] = s.cases.items as [typeof s.cases.items[0], typeof s.cases.items[0]];
  assert.equal(giveToNabu(s, one), 0, 'пока тихо, сдавать нечего');
  assert.equal(callMontage(one), false);
  wait(s, B.TAPE_FIRST + B.TAPE_EVERY);
  const eats = foldersEat(s);
  const before = s.hidnist;
  const reward = giveToNabu(s, one);
  assert.equal(reward, Math.round(B.OPEN.border.hidnist * B.TAPE_REWARD));
  close(s.hidnist, before + reward);
  close(foldersEat(s), eats / 2);
  close(force(s, N), clean * B.FOLDERS.dynasty.mult);
  assert.ok(callMontage(two));
  close(foldersEat(s), eats);
  close(force(s, N), clean * B.FOLDERS.dynasty.mult);
  assert.equal(giveToNabu(s, two), 0);
  assert.equal(two.status, 'seized');
  close(force(s, N), clean);
  assert.equal(foldersEat(s), 0);
  assert.equal(giveToNabu(s, two), 0, 'второй раз не заберут');
});

test('«Хімпром» стучится после третьего уровня даха: деньги сразу за четверть гідності или гідність за отказ', () => {
  for (const agree of [true, false]) {
    const s = atMindich();
    assert.equal(answerHimprom(s, true), false);
    while (buy(s, N, row(N, 'carthage')));
    assert.equal(s.cases.himprom, 'offer');
    const before = { force: force(s, N), hidnist: s.hidnist };
    assert.ok(answerHimprom(s, agree));
    assert.equal(answerHimprom(s, agree), false, 'спрашивают один раз');
    close(force(s, N), before.force * (agree ? B.HIMPROM.mult : 1));
    close(s.hidnist, agree ? before.hidnist * (1 - B.HIMPROM.cost) : before.hidnist + hidnistShare(s, B.HIMPROM.reward));
    assert.equal(s.cases.items.some(({ kind }) => kind === 'himprom'), agree);
    wait(s, B.HIMPROM.seconds + 1);
    close(force(s, N), before.force);
  }
});

test('мелкие папки: первая через 4 минуты, следующая через 6 после ответа, всего пять', () => {
  const s = atMindich();
  wait(s, B.PETTY.first - 1);
  assert.equal(s.cases.petty, null);
  wait(s, 1);
  assert.equal(s.cases.petty, 'eggs');
  wait(s, 1000);
  assert.equal(s.cases.petty, 'eggs', 'ждёт ответа сколько нужно');
  s.minute = 100;
  const before = { balance: s.balance = 0, hidnist: s.hidnist };
  close(answerPetty(s, true), 100 * B.PETTY.minutes);
  close(s.balance, before.balance + 300);
  close(s.hidnist, before.hidnist * (1 - B.PETTY.cost));
  assert.equal(answerPetty(s, true), 0, 'вторых денег нет');
  for (const id of B.PETTY_IDS.slice(1)) {
    wait(s, B.PETTY.every);
    assert.equal(s.cases.petty, id);
    const had = s.hidnist;
    assert.equal(answerPetty(s, false), 0);
    close(s.hidnist, had + hidnistShare(s, B.PETTY.reward));
  }
  wait(s, 5000);
  assert.equal(s.cases.petty, null);
});

test('Конституція на паузі: всё ×1,5 на 3 минуты, гідність стоит, потом перезарядка 15 минут', () => {
  const early = third();
  assert.equal(pullPause(early), false, 'до Міндіча рычагов нет');
  const s = atMindich();
  buy(s, N, row(N, 'dynasty'));
  const before = force(s, Z);
  assert.ok(pullPause(s));
  close(force(s, Z), before * B.PAUSE.mult);
  assert.equal(hidnistRate(s), 0);
  const hidnist = s.hidnist;
  wait(s, B.PAUSE.seconds - 1);
  assert.equal(s.hidnist, hidnist);
  wait(s, 1);
  close(force(s, Z), before);
  assert.equal(canPause(s), false);
  wait(s, B.PAUSE.cooldown - 1);
  assert.equal(canPause(s), false);
  wait(s, 1);
  assert.ok(canPause(s));
  assert.equal(s.stats.paused, B.PAUSE.seconds);
});

test('закон: плёнки не выходят, партнёры стоят, картонки едят, а после отмены всё выходит разом', () => {
  const s = atMindich();
  for (let i = 0; i < 3; i++) buy(s, N, row(N, 'dynasty'));
  assert.equal(passLaw(s), false, 'до первой плёнки голосовать не за что');
  wait(s, B.TAPE_FIRST);
  assert.equal(s.cases.tapes, 1);
  const [rate, income] = [hidnistRate(s), autoIncome(s, W)];
  assert.ok(income > 0 && passLaw(s));
  close(hidnistRate(s), rate - B.LAW.eats);
  assert.equal(autoIncome(s, W), 0);
  wait(s, B.TAPE_EVERY * 2);
  assert.deepEqual([s.cases.tapes, s.cases.heldBack], [1, 2]);
  assert.equal(repealLaw(s), 2);
  assert.deepEqual([s.cases.tapes, s.cases.heldBack], [3, 0]);
  close(autoIncome(s, W), income);
  assert.equal(canPassLaw(s), false, 'второй раз не проголосуют');
});

test('закон сам отменяется через 9 минут, и папок без плёнок после него не остаётся', () => {
  const s = atMindich();
  for (let i = 0; i < 5; i++) buy(s, N, row(N, 'dynasty'));
  wait(s, B.TAPE_FIRST);
  passLaw(s);
  wait(s, B.LAW.seconds);
  assert.equal(s.levers.law, 0);
  assert.equal(s.cases.tapes, 1 + Math.floor(B.LAW.seconds / B.TAPE_EVERY));
  wait(s, 1000);
  assert.ok(s.cases.items.every(({ status }) => status === 'tape'));
});

/* ---------- события и викторина ---------- */

/** Проматывает время до события с этим именем. */
function untilEvent(s: GameState, id: string): void {
  let seed = 0;
  const random = () => (seed = (seed + 0.37) % 1);
  for (let t = 0; t < 40_000; t++) {
    tick(s, 1);
    if (tickEvents(s, 1, false, random).some((news) => news.what === 'start' && news.id === id)) return;
  }
  assert.fail(`${id} так и не случилось`);
}

test('события: до Зеленского тихо, потом раз в 2-4 минуты, одно и то же не идёт подряд', () => {
  const early = upTo(A);
  assert.deepEqual(possibleEvents(early), []);
  assert.deepEqual(eventsOnly(early, 1e4, false, Math.random), []);
  assert.deepEqual(possibleEvents(third()).sort(), ['blackout', 'shashlyk']);
  const s = upTo(K);
  const starts: { at: number; id: string }[] = [];
  for (let t = 0; t < 20_000; t++) {
    tick(s, 1);
    for (const news of tickEvents(s, 1, false, Math.random)) if (news.what === 'start') starts.push({ at: t, id: news.id });
  }
  assert.deepEqual(new Set(starts.map(({ id }) => id)), new Set(['news', 'blackout', 'shashlyk', 'beaver', 'silence']));
  starts.slice(1).forEach(({ at, id }, i) => {
    const gap = at - starts[i]!.at;
    assert.ok(gap >= B.EVENT_EVERY[0] && gap <= B.EVENT_EVERY[1] + B.EVENT_SECONDS + 2, `${gap} с`);
    assert.notEqual(id, starts[i]!.id);
  });
  const silent = starts.filter(({ id }) => id === 'silence').map(({ at }) => at);
  silent.slice(1).forEach((at, i) => assert.ok(at - silent[i]! >= B.SILENCE.every));
});

test('пока открыта карточка, новые события ждут', () => {
  const s = upTo(K);
  for (let t = 0; t < 2000; t++) assert.deepEqual(tickEvents(s, 1, true, Math.random), []);
  assert.equal(s.events.active, null);
  untilEvent(s, 'news');
  const { left } = s.events.active!;
  tickEvents(s, 100, true, Math.random);
  assert.equal(s.events.active!.left, left);
  assert.deepEqual(eventsOnly(s, 100, false, Math.random), [{ what: 'gone', id: 'news' }]);
  assert.equal(answerEvent(s, true, Math.random), null, 'ответить уже нельзя');
});

test('одна новость, два заголовка: доход ×2 за гідність или гідність без дохода', () => {
  for (const victory of [true, false]) {
    const s = upTo(K);
    untilEvent(s, 'news');
    s.hidnist = 100;
    const before = force(s, K);
    const { hidnist } = answerEvent(s, victory, Math.random)!;
    close(s.hidnist, 100 + hidnist!);
    close(hidnist!, victory ? -100 * B.NEWS.cost : Math.round(nextNeed(s, 'hidnist') * B.NEWS.reward));
    close(force(s, K), before * (victory ? B.NEWS.mult : 1));
    for (let t = 0; t <= B.NEWS.seconds; t++) tickEvents(s, 1, true, Math.random);
    close(force(s, K), before);
  }
});

test('свет: автофарм вдвое слабее минуту, пункты смягчают, потом прибавка незламності', () => {
  const s = upTo(K);
  const bright = autoIncome(s, M);
  assert.ok(bright > 0);
  startEvent(s, 'blackout', Math.random);
  close(autoIncome(s, M), bright * (1 - B.BLACKOUT.loss));
  s.scenes[Z]!.levels.point = 50;
  close(soften(s), 0.5);
  assert.ok(autoIncome(s, M) > bright * 0.74);
  const before = s.nezlamnist;
  const news = Array.from({ length: B.BLACKOUT.seconds + 1 }, () => tickEvents(s, 1, true, Math.random)).flat();
  assert.deepEqual(news, [{ what: 'light', points: s.nezlamnist - before }]);
  assert.ok(s.nezlamnist > before);
});

test('шашлики: ×3 на минуту, через 10 минут счёт не больше пятой части баланса', () => {
  const s = upTo(K);
  startEvent(s, 'shashlyk', Math.random);
  const before = force(s, K);
  assert.deepEqual(answerEvent(s, true, Math.random), {});
  close(force(s, K), before * B.SHASHLYK.mult);
  assert.ok(!possibleEvents(s).includes('shashlyk'), 'пока не заплатил, второй раз не зовут');
  s.balance = 1000;
  s.minute = 1e9;
  const news = Array.from({ length: B.SHASHLYK.billIn + 1 }, () => tickEvents(s, 1, true, Math.random)).flat();
  assert.deepEqual(news, [{ what: 'bill', amount: 1000 * B.SHASHLYK.billMax }]);
  close(s.balance, 800);
  close(force(s, K), before);
  startEvent(s, 'shashlyk', Math.random);
  answerEvent(s, false, Math.random);
  assert.deepEqual([s.events.bill, s.timers.shashlyk], [null, 0]);
});

test('бобер всегда о чём-то договаривается', () => {
  for (const [roll, gift] of [[0, 'money'], [0.5, 'nezlamnist'], [0.9, 'hidnist']] as const) {
    const s = upTo(K);
    s.minute = 5000;
    startEvent(s, 'beaver', Math.random);
    const got = answerEvent(s, true, () => roll)!;
    assert.deepEqual(Object.keys(got), [gift]);
    assert.ok(got[gift]! > 0);
  }
});

test('хвилина мовчання: промолчал — гідність, кликнул — ничего, но и штрафа нет', () => {
  for (const quiet of [true, false]) {
    const s = upTo(K);
    s.hidnist = 50;
    startEvent(s, 'silence', Math.random);
    assert.equal(answerEvent(s, true, Math.random), null, 'спрашивать тут нечего');
    if (!quiet) click(s, () => 1);
    const news = Array.from({ length: B.SILENCE.seconds }, () => tickEvents(s, 1, false, Math.random)).flat();
    const points = Math.round(nextNeed(s, 'hidnist') * B.SILENCE.reward);
    assert.deepEqual(news, quiet ? [{ what: 'silence', points }] : [{ what: 'gone', id: 'silence' }]);
    close(s.hidnist, quiet ? 50 + points : 50);
  }
});

test('«Було чи вигадали?»: раз в 4 минуты, без повторов, за верный ответ гідність', () => {
  assert.equal(quizWaits(third()), false);
  const s = upTo(M);
  const asked: string[] = [];
  while (asked.length < QUESTIONS.length) {
    assert.equal(pickQuestion(s, Math.random), null, 'ещё рано');
    for (let t = 0; t < B.QUIZ.every; t++) tickEvents(s, 1, false, Math.random);
    s.events.active = null;
    const question = pickQuestion(s, Math.random)!;
    const right = asked.length % 2 === 0;
    const before = s.hidnist;
    const points = answerQuiz(s, question, right === !!question.source);
    assert.equal(points > 0, right);
    close(s.hidnist, before + points);
    asked.push(question.id);
  }
  assert.equal(new Set(asked).size, QUESTIONS.length);
  assert.equal(s.quiz.right, Math.ceil(QUESTIONS.length / 2));
  tickEvents(s, 1e5, false, Math.random);
  assert.equal(quizWaits(s), false, 'вопросы кончились');
});

test('закрыл игру: временное прошло, плёнки и счёт за беседку дождались', () => {
  const s = atMindich();
  for (let i = 0; i < 2; i++) buy(s, N, row(N, 'dynasty'));
  wait(s, B.TAPE_FIRST);
  pullPause(s);
  passLaw(s);
  startEvent(s, 'shashlyk', Math.random);
  answerEvent(s, true, Math.random);
  startEvent(s, 'blackout', Math.random);
  offline(s, 3600);
  assert.ok(Object.values(s.timers).every((left) => left === 0));
  assert.deepEqual([s.levers.pauseIn, s.levers.law, s.events.active], [0, 0, null]);
  assert.equal(waitingTape(s)?.kind, 'dynasty');
  assert.equal(s.events.bill, B.EVENT_SECONDS);
});

/* ---------- факты ---------- */

test('у каждой карточки с фактом есть источник, дата и статус', () => {
  const cards: Card[] = [...Object.values(TAPES).flat(), ...Object.values(PETTY_CARDS), ...Object.values(LEVER_CARDS), HIMPROM_CARD];
  for (const { title, text, source } of cards) {
    assert.ok(title && text, title);
    assert.ok(new URL(source.url).protocol === 'https:' && source.name && /20\d\d$/.test(source.date), title);
  }
  for (const { status } of Object.values(CASES)) assert.ok(status.includes('За версією слідства'), status);
  // Плёнок столько же, сколько уровней у папки.
  for (const { kind, price: cost } of SCENES[N]!.rows) {
    if (isFolder(kind)) assert.equal(TAPES[kind].length, (cost as { max: number }).max, kind);
  }
  assert.equal(TAPES.himprom.length, 1);
});

test('вопросы викторины: у правды источник, выдумки помечены, поровну и без повторов', () => {
  const real = QUESTIONS.filter(({ source }) => source);
  const fake = QUESTIONS.filter(({ source }) => !source);
  assert.equal(new Set(QUESTIONS.map(({ id }) => id)).size, QUESTIONS.length);
  assert.equal(new Set(QUESTIONS.map(({ text }) => text)).size, QUESTIONS.length);
  assert.ok(Math.abs(real.length - fake.length) <= 4, `${real.length} и ${fake.length}`);
  for (const { id, about, source } of real) assert.ok(about && source!.url.startsWith('https://') && source!.name && source!.date, id);
  for (const { id, about } of fake) assert.ok(id.startsWith('x-') && !about, id);
  assert.ok(NEWS.length >= 8 && Object.values(EVENT_TEXTS).every(({ title }) => title));
});
