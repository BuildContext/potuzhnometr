// Миниигры: какая перед кем, попытки, пожар и правила каждой. Запуск: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../src/data/balance.ts';
import { BRIDGE_DOWN, DEALER, DECOYS, MINI, MINI_TEXTS, NEWS_FLOOD, ON_AIR, PATIENTS, PIECES, POKER_SAID, RACCOON_SAID, RANKS, SATNAV, STOPS } from '../src/data/minis.ts';
import { SCENES } from '../src/data/scenes.ts';
import { REGION_TEXTS } from '../src/data/texts.ts';
import { openNext, takeStep, tick } from '../src/game/actions.ts';
import { canOpenNext, canTakeStep, goalCost, hasLeft, isMap, unit } from '../src/game/economy.ts';
import { newSeason } from '../src/game/endings.ts';
import { foundAll, heatAt, isDone, newField, sniff } from '../src/game/field.ts';
import { atStake, easeOf, failMini, miniAhead, passMini, triesLeft } from '../src/game/mini.ts';
import { beep, newShow, tickShow } from '../src/game/minis/beep.ts';
import { callNext, judge, newBoard, tickBoard } from '../src/game/minis/board.ts';
import { newRound } from '../src/game/minis/cards.ts';
import { backUp, lift, newDrive, tickDrive, warns } from '../src/game/minis/coffee.ts';
import { cross, grow, land, newDam } from '../src/game/minis/dam.ts';
import { drip, newDrops, tickDrops } from '../src/game/minis/drops.ts';
import { aimAt, fallsTo, flight, launch, pullAt, type Strait } from '../src/game/minis/flamingo.ts';
import { dropPiece, newJigsaw, slip, tickJigsaw, turnPiece, wipe } from '../src/game/minis/jigsaw.ts';
import { COMBOS, decide, newDeal, newPoker, nextDeal, PLANS, rate, tickPoker, type Deal, type PlanId, type PlayingCard } from '../src/game/minis/poker.ts';
import { backOff, metres, netOf, newFlight, nextGate, tall, tickFlight, topOf, type Flight } from '../src/game/minis/raccoon.ts';
import { ahead, clearRoute, newRoute, steer, tickRoute } from '../src/game/minis/route.ts';
import { aim, extend, FULL, laid, newWall, percent, rowOf, spot, tapWall, tickWall, type Hand, type HandKind } from '../src/game/minis/wall.ts';
import { deserialize, serialize } from '../src/game/save.ts';
import { newGame } from '../src/game/state.ts';
import { A, close, D, N, P, pay, seeded, upTo, W } from './help.ts';

const DT = 1 / 60;
const EASES = [0, 1, 2, 3];
const share = (n: number, one: (i: number) => boolean) => Array.from({ length: n }, (_, i) => one(i)).filter(Boolean).length / n;

/* ---------- порядок, попытки, пожар ---------- */

test('миниигры: стоят в том порядке, который выбрал пользователь', () => {
  assert.deepEqual(SCENES.map(({ mini }) => mini ?? null), ['field', 'drops', 'cards', 'beep', 'board', 'poker', 'coffee', null]);
  assert.deepEqual(B.REGIONS.map(({ mini }) => mini), ['route', 'dam', 'raccoon', 'jigsaw', 'wall', 'bridge']);
  SCENES.forEach((_, i) => { if (!isMap(i)) assert.equal(miniAhead(upTo(i)), SCENES[i]!.mini ?? null); });
  const s = upTo(D);
  for (const { mini } of B.REGIONS) {
    assert.equal(miniAhead(s), mini);
    for (const [i, { id }] of B.STEPS.entries()) {
      if (i) assert.equal(miniAhead(s), null, 'свет и поезд дают без экзамена');
      pay(s);
      assert.equal(takeStep(s), id);
    }
  }
  assert.equal(miniAhead(s), null);
});

test('миниигры: три промаха, и сгорает весь баланс, а прокачка и очки остаются', () => {
  const s = upTo(A);
  s.scenes[A]!.levels = { click: 7, auto: 3 };
  s.nezlamnist = 40;
  pay(s);
  s.balance *= 1.4;
  const { balance } = s;
  assert.equal(triesLeft(s, 'drops'), B.MINI.tries);
  assert.equal(atStake(s), balance);
  assert.deepEqual(failMini(s, 'drops'), { left: 2, burnt: 0 });
  assert.deepEqual(failMini(s, 'drops'), { left: 1, burnt: 0 });
  assert.equal(s.balance, balance, 'пока есть попытки, ничего не горит');
  assert.deepEqual(failMini(s, 'drops'), { left: 0, burnt: balance });
  assert.equal(s.balance, 0);
  assert.deepEqual([s.scenes[A]!.levels, s.nezlamnist], [{ click: 7, auto: 3 }, 40]);
  assert.ok(!canOpenNext(s));
  assert.deepEqual([triesLeft(s, 'drops'), easeOf(s, 'drops')], [B.MINI.tries, 1], 'снова три попытки, и чуть легче');
});

test('миниигры: на карте сгорает только цена шага, лишнее остаётся', () => {
  const s = upTo(D);
  pay(s);
  const cost = goalCost(s)!.price * unit(D);
  close(atStake(s), cost);
  s.balance += 500 * unit(D);
  const points = [s.nezlamnist, s.hidnist];
  for (let i = 1; i < B.MINI.tries; i++) assert.equal(failMini(s, 'route').burnt, 0);
  close(failMini(s, 'route').burnt, cost);
  close(s.balance, 500 * unit(D));
  assert.deepEqual([s.nezlamnist, s.hidnist], points);
  assert.equal(s.step, 0);
});

test('миниигры: легче становится не больше трёх раз, а после победы всё с начала', () => {
  const s = upTo(P);
  for (let fire = 1; fire <= 6; fire++) {
    pay(s);
    for (let i = 0; i < B.MINI.tries; i++) failMini(s, 'field');
    assert.equal(easeOf(s, 'field'), Math.min(B.MINI.ease, fire));
  }
  failMini(s, 'field');
  passMini(s, 'field');
  assert.deepEqual([triesLeft(s, 'field'), easeOf(s, 'field')], [B.MINI.tries, 0]);
});

test('миниигры: пройдена — герой открывается, даже если за это время чего-то не хватило', () => {
  const s = upTo(A);
  pay(s);
  s.balance *= 0.5;
  assert.equal(openNext(s), false);
  assert.equal(openNext(s, true), true);
  assert.ok(s.balance >= 0);
  const map = upTo(D);
  assert.equal(takeStep(map), null);
  assert.equal(takeStep(map, true), 'mini');
  assert.ok(map.balance >= 0 && map.step === 1);
});

test('миниигры: потраченная попытка переживает перезагрузку, а в старых записях их просто нет', () => {
  const s = upTo(A);
  pay(s);
  failMini(s, 'drops');
  const again = deserialize(serialize(s, 1000), 1000)!.state;
  assert.equal(triesLeft(again, 'drops'), B.MINI.tries - 1);
  assert.ok(canOpenNext(again));
  const { minis, ...old } = JSON.parse(serialize(s, 1000)).state;
  assert.ok(minis);
  const before = JSON.parse(serialize(s, 1000));
  const loaded = deserialize(JSON.stringify({ ...before, state: old }), 1000)!.state;
  assert.equal(triesLeft(loaded, 'drops'), B.MINI.tries);
  assert.deepEqual(newGame().minis, {});
});

test('миниигры: новый круг начинается с полными попытками, и их можно пропустить', () => {
  const s = upTo(D);
  failMini(s, 'route');
  const next = newSeason(s);
  assert.equal(next.season, 1);
  assert.deepEqual(next.minis, {});
});

test('Міндіч сидит за шлагбаумом, что бы ни выходило на плёнках, и уезжает только с открытием карты', () => {
  const s = upTo(N);
  s.cases.tapes = 9;
  assert.equal(hasLeft(s), false);
  pay(s);
  assert.equal(miniAhead(s), 'coffee');
  assert.ok(openNext(s));
  assert.equal(hasLeft(s), true);
  assert.equal(hasLeft(upTo(W)), false);
});

test('миниигры: слова есть на всё, а подсказка влезает в одну строку телефона', () => {
  for (const [id, text] of Object.entries(MINI_TEXTS)) {
    assert.ok(text.title && text.how && text.won && Object.keys(text.miss).length, id);
    assert.ok(text.title.length <= 24, text.title);
    assert.ok(text.hint.length <= 44, text.hint);
    assert.ok(text.ready.length <= 26, `кнопка цели узкая: ${text.ready}`);
    assert.ok(text.how.length <= 104, `${id}: ${text.how.length}`);
    // Длинное тире и точка с запятой в игре не живут.
    for (const line of [text.title, text.how, text.hint, text.key ?? '', text.ready, text.won, ...Object.values(text.miss)]) assert.ok(!/[—–;]/.test(line), line);
  }
  for (const { id, mini } of B.REGIONS) {
    const { step } = MINI_TEXTS[mini];
    assert.ok(step?.done && step.name(REGION_TEXTS[id]).length <= 30, id);
  }
  assert.ok(MINI.ashes.length && MINI.left(1) !== MINI.left(2));
});

/* ---------- каждая игра ---------- */

test('поле: внимательный проходит за три попытки почти всегда, наугад — редко', () => {
  const play = (seed: number, careful: boolean) => {
    const random = seeded(seed * 7 + 3);
    const field = newField(random);
    while (!isDone(field)) {
      const closed = field.cells.flatMap(({ open }, i) => (open ? [] : [i]));
      // Где мины быть ещё могут, если верить подсказкам.
      const fits = careful ? closed.filter((at) => field.cells.every(({ open, find }, i) => {
        if (!open || find === 'mine') return true;
        const [dx, dy] = [Math.abs((i % B.FIELD.cols) - (at % B.FIELD.cols)), Math.abs(Math.floor(i / B.FIELD.cols) - Math.floor(at / B.FIELD.cols))];
        const heat = heatAt(field, i);
        return heat === 'hot' || Math.max(dx, dy) > (heat === 'warm' ? 1 : 2);
      })) : closed;
      const near = careful ? fits.filter((at) => field.cells.some(({ open, find }, i) => open && find !== 'mine' && heatAt(field, i) === 'hot'
        && Math.max(Math.abs((i % B.FIELD.cols) - (at % B.FIELD.cols)), Math.abs(Math.floor(i / B.FIELD.cols) - Math.floor(at / B.FIELD.cols))) === 1)) : [];
      const from = near.length ? near : fits.length ? fits : closed;
      sniff(field, from[Math.floor(random() * from.length)]!);
    }
    return foundAll(field);
  };
  const [careful, blind] = [share(1500, (i) => play(i + 1, true)), share(1500, (i) => play(i + 1, false))];
  assert.ok(careful > 0.5 && blind < 0.15, `${careful} ${blind}`);
});

test('«Арестовалол»: кто не капает, у того паника, кто капает без остановки, у того все спят', () => {
  const play = (seed: number, ease: number, pour: (at: number, time: number) => boolean) => {
    const game = newDrops(seeded(seed + 1), ease);
    for (;;) {
      const { end } = tickDrops(game, DT);
      if (end) return end;
      if (pour(game.at, game.time)) drip(game);
    }
  };
  for (let i = 0; i < 40; i++) {
    for (const ease of EASES) assert.equal(play(i, ease, () => false), 'panic');
    assert.equal(play(i, 0, (_, time) => time % 0.12 < DT), 'sleep');
  }
  // Видит стрелку с опозданием в четверть секунды и держит её посередине.
  let next = 0;
  const won = share(200, (i) => {
    next = 0;
    const past: number[] = [];
    return play(i, 0, (at, time) => {
      past.push(at);
      const pours = time > next && (past.at(-16) ?? at) > 0.52;
      if (pours) next = time + 0.36;
      return pours;
    }) === 'won';
  });
  assert.ok(won > 0.6, String(won));
  for (const { text, size } of NEWS_FLOOD) assert.ok(size in B.DROPS.news, text);
  for (const size of Object.keys(B.DROPS.news)) assert.ok(NEWS_FLOOD.filter((one) => one.size === size).length >= B.DROPS.show.places, 'иначе на экране две одинаковые');
});

test('«Арестовалол»: новость стоит на месте, пока её не прочли, и помещается в две короткие строки', () => {
  const { lead, stay, places } = B.DROPS.show;
  assert.ok(lead + stay >= 3);
  for (let i = 0; i < 300; i++) {
    const { news } = newDrops(seeded(i + 1));
    // Место займёт только новость, что вышла на places позже.
    for (const [k, { at }] of news.entries()) assert.ok((news[k + places]?.at ?? Infinity) - at > 1.9, `${i} ${k}`);
  }
  for (const { text } of NEWS_FLOOD) assert.ok([...text.matchAll(/ /g)].some(({ index }) => index <= 12 && text.length - index - 1 <= 12), text);
});

test('«Карти є»: тризуб едет ровно туда, куда его везут, а пары не повторяются подряд', () => {
  const ends = new Set<number>();
  for (let i = 1; i <= 300; i++) {
    for (const [round, { swaps }] of B.CARDS.rounds.entries()) {
      const { from, to, swaps: pairs, seconds } = newRound(seeded(i * 13 + round), round);
      assert.equal(pairs.length, swaps);
      let at = from;
      pairs.forEach(([a, b], k) => {
        assert.ok(a !== b && Math.min(a, b) >= 0 && Math.max(a, b) <= 2);
        if (k) assert.notDeepEqual(pairs[k - 1], [a, b]);
        at = at === a ? b : at === b ? a : at;
      });
      assert.equal(at, to);
      assert.ok(seconds > 0.2);
      ends.add(to);
      assert.ok(newRound(seeded(i), round, 3).seconds > seconds && newRound(seeded(i), round, 3).swaps.length <= swaps);
    }
  }
  assert.deepEqual([...ends].sort(), [0, 1, 2]);
  assert.equal(DECOYS.length, B.CARDS.rounds.length);
  assert.ok(DEALER.length >= B.CARDS.rounds.length);
});

test('«Піп»: первое слово хорошее, незручне надо запикать, а хорошее не трогать', () => {
  for (let i = 1; i <= 100; i++) {
    const show = newShow(seeded(i), ON_AIR);
    assert.equal(show.words.length, B.BEEP.good + B.BEEP.bad);
    assert.equal(show.words[0]!.bad, false);
    assert.equal(new Set(show.words.map(({ text }) => text)).size, show.words.length);
    show.words.forEach((word, k) => {
      if (k) assert.ok(word.at - word.text.length / 2 - (show.words[k - 1]!.at + show.words[k - 1]!.text.length / 2) > 2, 'слова не слипаются');
      if (k > 2) assert.ok(show.words.slice(k - 3, k + 1).some(({ bad }) => bad !== word.bad), 'четырёх одинаковых подряд нет');
    });
  }
  const play = (hit: (bad: boolean) => boolean) => {
    const show = newShow(seeded(4), ON_AIR);
    const log = { good: 0, passed: 0, empty: 0, won: false };
    if (!beep(show)) log.empty++;
    for (let t = 0; t < 60 && !log.won; t += DT) {
      const { passed, won } = tickShow(show, DT);
      if (passed) log.passed++;
      log.won = won;
      const word = show.words.find(({ at, done }) => !done && Math.abs(at - show.at) < 0.3);
      if (word && hit(word.bad) && beep(show)!.what === 'good') log.good++;
    }
    return log;
  };
  assert.deepEqual(play((bad) => bad), { good: 0, passed: 0, empty: 1, won: true });
  // «Дошла до конца» считается и без единого нажатия, но столько промахов не даст ни одна попытка.
  assert.equal(play(() => false).passed, B.BEEP.bad);
  assert.equal(play(() => true).good, B.BEEP.good);
  for (const word of [...ON_AIR.good, ...ON_AIR.bad]) assert.ok(word.length <= 14, word);
});

test('ВЛК: придатні все, кроме восьми, первые двое показывают правило, времени всё меньше', () => {
  assert.deepEqual(PATIENTS.filter(({ fit }) => !fit).map(({ id }) => id).sort(), ['arestovych', 'deputy', 'diplomat', 'judge', 'major', 'mindich', 'prosecutor', 'zelensky']);
  assert.equal(new Set(PATIENTS.map(({ id }) => id)).size, PATIENTS.length);
  for (const { name, why } of PATIENTS) assert.ok(name.length <= 14 && why.length <= 34, `${name}: ${why}`);
  for (let i = 1; i <= 60; i++) {
    const board = newBoard(seeded(i), PATIENTS);
    assert.equal(board.queue.length, B.BOARD.fit + B.BOARD.vip);
    assert.equal(new Set(board.queue).size, board.queue.length);
    assert.deepEqual(board.queue.slice(0, 2).map(({ fit }) => fit), [true, false]);
    let { limit } = board;
    for (;;) {
      const { fit } = board.queue[board.at]!;
      assert.equal(judge(board, fit), 'right');
      assert.equal(judge(board, !fit), fit ? 'fit' : 'vip');
      assert.ok(!tickBoard(board, limit * 0.9) && tickBoard(board, limit * 0.2));
      if (!callNext(board)) break;
      assert.ok(board.limit <= limit);
      ({ limit } = board);
    }
    close(limit, B.BOARD.seconds[1]);
  }
  const [slow, fast] = [newBoard(seeded(1), PATIENTS, 3), newBoard(seeded(1), PATIENTS)];
  assert.ok(slow.limit > fast.limit);
});

/** «Т♠ К♠ Д♠» → карты. */
const hand = (text: string): PlayingCard[] => text.split(' ').map((one) => ({
  rank: '..23456789ХВДКТ'.indexOf(one[0]!), suit: '♠♥♦♣'.indexOf(one[1]!),
}));

test('«Мініпокер»: комбинации по правилам трёхкарточного покера, стріт старше флеша', () => {
  const rows: [string, (typeof COMBOS)[number]][] = [
    ['Т♠ Д♥ 9♣', 'none'], ['8♠ 8♥ 2♣', 'pair'], ['8♠ 8♥ Т♣', 'pair'], ['9♠ 9♥ 2♣', 'pair'], ['Т♠ Т♥ К♣', 'pair'], ['7♦ 4♦ 2♦', 'flush'], ['Т♦ К♦ В♦', 'flush'],
    ['Т♠ 2♥ 3♣', 'straight'], ['2♠ 3♥ 4♣', 'straight'], ['Т♠ К♥ Д♣', 'straight'], ['2♠ 2♥ 2♣', 'trips'], ['Т♠ Т♥ Т♣', 'trips'], ['Т♥ 2♥ 3♥', 'both'], ['Т♥ К♥ Д♥', 'both'],
  ];
  rows.forEach(([text, combo], i) => {
    assert.equal(rate(hand(text)).combo, combo, text);
    if (i) assert.ok(rate(hand(text)).score > rate(hand(rows[i - 1]![0])).score, `${text} старше, чем ${rows[i - 1]![0]}`);
  });
  assert.equal(rate(hand('8♠ 8♥ Т♣')).top, 8, 'пара вісімок, а не тузів');
  assert.equal(rate(hand('Т♠ 2♥ 3♣')).top, 3);
  assert.equal(Object.keys(RANKS).length, 13);
  assert.deepEqual([RANKS[10]!.mark, RANKS[11]!.mark, RANKS[14]!.mark, RANKS[14]!.many], ['10', 'В', 'Т', 'тузів']);
});

test('«Мініпокер»: он выдаёт себя голосом: кричит — пусто, спокоен — пара, притих — сильный', () => {
  for (const id of Object.keys(PLANS) as PlanId[]) {
    for (let i = 1; i <= 120; i++) {
      const { mine, his, mood, open } = newDeal(seeded(i * 31), id);
      assert.equal(new Set([...mine, ...his].map(({ rank, suit }) => `${rank}/${suit}`)).size, 6, 'карта в колоде одна');
      assert.equal(rate(mine).score > rate(his).score, open);
      const { combo, top } = rate(his);
      if (mood === 'loud') assert.ok(combo === 'none' && top < 12);
      else assert.ok(mood === 'plain' ? combo === 'pair' : combo === 'flush' || combo === 'straight');
    }
  }
  for (const text of Object.values(POKER_SAID).flat()) assert.ok(text.length <= 38, text);
});

test('«Мініпокер»: кто слушает и смотрит в карты, выигрывает, кто открывает всё подряд — редко', () => {
  const play = (seed: number, think: (deal: Deal, random: () => number) => boolean) => {
    const random = seeded(seed * 7919 + 12345);
    const game = newPoker(random);
    for (let misses = 0; ;) {
      const { end } = decide(game, think(game.deal, random));
      if (end === 'won') return misses;
      if (end && ++misses === B.MINI.tries) return misses;
      nextDeal(game, random);
    }
  };
  const won = (think: (deal: Deal, random: () => number) => boolean, misses: number = B.MINI.tries) => share(600, (i) => play(i, think) < misses);
  const rank = (deal: Deal) => COMBOS.indexOf(rate(deal.mine).combo);
  assert.equal(won((deal) => deal.mood === 'loud' || rank(deal) >= 3 || (rank(deal) === 2 && deal.mood === 'plain'), 1), 1, 'правило работает всегда');
  assert.ok(won((deal, random) => (random() < 0.15 ? !deal.open : deal.open)) > 0.9);
  assert.ok(won(() => true) < 0.3, String(won(() => true)));
  assert.equal(won(() => false), 0);
  const game = newPoker(seeded(1), 3);
  let steps = 0;
  while (!tickPoker(game, DT)) steps++;
  assert.ok(steps * DT > B.POKER.seconds[0], 'после пожаров думать дают дольше');
  assert.equal(tickPoker(game, DT), false, 'время выходит один раз');
});

test('«Кава в Монако»: напролом не проехать, стоя кофе остынет, а кто ждёт — доедет', () => {
  for (let i = 1; i <= 60; i++) {
    const wild = newDrive(seeded(i), STOPS.length);
    let end = null;
    while (!end) end = tickDrive(wild, DT, true);
    assert.equal(end, 'hit');
    const lazy = newDrive(seeded(i), STOPS.length);
    for (end = null; !end;) end = tickDrive(lazy, DT, false);
    assert.equal(end, 'cold');
    close(Math.round(lazy.time), Math.round(lazy.warm));
  }
  // Тормозит перед стрелой и трогается, как только она встала.
  const won = share(150, (i) => {
    const drive = newDrive(seeded(i * 7919 + 12345), STOPS.length);
    for (;;) {
      const gate = drive.gates.find(({ x }) => drive.x - B.COFFEE.van < x);
      let go = true;
      if (gate && drive.x < gate.x) {
        const stop = drive.speed ** 2 / 2 / B.COFFEE.brake + 24;
        const at = (drive.time + gate.shift) % (gate.open + gate.closed);
        const need = (gate.x - drive.x + B.COFFEE.van) / Math.max(drive.speed, 330);
        if (gate.x - drive.x < stop + drive.speed * 0.12) go = lift(gate, drive.time) > 0.7 && !warns(gate, drive.time) && gate.open - at > need * 1.25;
      }
      const end = tickDrive(drive, DT, go);
      if (end) return end === 'won';
    }
  });
  assert.ok(won > 0.5, String(won));
  // После промаха машина стоит за последним пройденным шлагбаумом, и времени хватает.
  const drive = newDrive(seeded(9), STOPS.length);
  while (!tickDrive(drive, DT, true)) { /* до первой стрелы */ }
  backUp(drive);
  assert.equal(drive.speed, 0);
  assert.ok(drive.gates.every(({ x }) => drive.x <= x || drive.x - B.COFFEE.van > x), 'под стрелой не стоит');
  assert.ok(drive.warm - drive.time >= 6);
});

test('«Боброва гребля»: колода от края до опоры — мост, короче или длиннее — вода', () => {
  for (const ease of EASES) {
    for (let i = 1; i <= 60; i++) {
      const dam = newDam(seeded(i), ease);
      assert.equal(dam.spans.length, B.DAM.spans);
      for (const [k, { gap, pier }] of dam.spans.entries()) {
        const last: boolean = k === dam.spans.length - 1;
        for (const [log, how] of [[gap - 1, 'short'], [gap + 1, 'ok'], [gap + pier / 2, 'perfect'], [gap + pier - 1, 'ok'], [gap + pier + 1, last ? 'ok' : 'long']] as const) {
          dam.log = log;
          assert.equal(land(dam), how, `${log} ${gap} ${pier}`);
        }
        assert.ok(gap + pier < B.DAM.max, 'до опоры колода дорастёт');
        dam.log = gap + 10;
        assert.equal(cross(dam), last);
        assert.equal(dam.log, 0);
      }
    }
  }
  const dam = newDam(seeded(2));
  let steps = 0;
  while (!grow(dam, DT)) steps++;
  assert.ok(steps > 60 && dam.log === B.DAM.max);
});

test('«Демонтаж»: фламинго садится туда, куда долетел, и каждый пролёт можно сбить', () => {
  const strait: Strait = { spans: [0, 1, 2].map((i) => ({ from: 470 + i * 170, to: 640 + i * 170, up: true })), deck: 150, reach: 1180, slow: 1 };
  const [low, high] = B.FLAMINGO.angle;
  const [weak, strong] = B.FLAMINGO.power;
  for (let t = 0; t < 6; t += 0.05) {
    assert.ok(aimAt(t) >= low - 1e-9 && aimAt(t) <= high + 1e-9);
    assert.ok(pullAt(t) >= weak - 1e-9 && pullAt(t) <= strong + 1e-9);
  }
  const hits = new Set<number>();
  for (let angle = 40; angle <= 60; angle += 2) {
    for (let power = weak; power <= strong; power += 0.01) {
      const { span, time } = launch(strait, angle, power, -40);
      const { x, y } = flight(strait, angle, power, time);
      if (span < 0) { close(Math.round(y), -40); continue; }
      hits.add(span);
      close(Math.round(y), strait.deck);
      const { from, to } = strait.spans[span]!;
      assert.ok(x > from - B.FLAMINGO.body && x < to + B.FLAMINGO.body);
    }
  }
  assert.deepEqual([...hits].sort(), [0, 1, 2]);
  assert.equal(fallsTo(strait, 30, weak, 900), null, 'так высоко не поднимется');
  strait.spans[1]!.up = false;
  for (let power = weak; power <= strong; power += 0.01) assert.notEqual(launch(strait, 50, power, -40).span, 1, 'сбитого пролёта нет');
  assert.equal(BRIDGE_DOWN.length, strait.spans.length);
});

test('«Навігатор»: свободная полоса есть всегда, и до неё не дальше одной', () => {
  for (let i = 1; i <= 200; i++) {
    const { things } = newRoute(seeded(i), i % 4);
    const rows = [...new Set(things.filter(({ kind }) => kind !== 'bear').map(({ at }) => at))];
    assert.ok(rows.length > 12 && Math.max(...rows) < B.ROUTE.length);
    let from = [1];
    for (const at of rows) {
      const taken = things.filter((one) => one.at === at).map(({ lane }) => lane);
      const free = [0, 1, 2].filter((lane) => !taken.includes(lane) && from.some((one) => Math.abs(one - lane) < 2));
      assert.ok(free.length, 'проехать можно');
      from = free;
    }
  }
  assert.ok(SATNAV.length > 3);
});

test('«Навігатор»: кто смотрит на дорогу, доедет, кто не рулит — нет, а танк срезает углы', () => {
  /** react — через сколько секунд замечает, wait — ждёт ли, пока танк пройдёт прошлую заставу. */
  const play = (seed: number, react: number, wait: boolean) => {
    const game = newRoute(seeded(seed));
    const seen = new Map<number, number>();
    for (let misses = 0; ;) {
      const { end } = tickRoute(game, DT);
      if (end === 'won') return { misses, end: 'won' };
      if (end) { if (++misses === B.MINI.tries) return { misses, end }; clearRoute(game); }
      const rows = [...new Set(game.things.filter(({ kind, at }) => kind !== 'bear' && at + B.ROUTE.rope > game.way && at < game.way + 2.4).map(({ at }) => at))].sort((a, b) => a - b);
      const next = rows.find((at) => at > game.way);
      if (next === undefined) continue;
      const taken = game.things.filter(({ kind, at }) => kind !== 'bear' && at === next).map(({ lane }) => lane);
      if (!seen.has(next)) seen.set(next, game.time + react);
      if (!taken.includes(game.lane) || game.time < seen.get(next)! || (wait && rows[0]! <= game.way)) continue;
      const free = [0, 1, 2].filter((lane) => !taken.includes(lane)).sort((a, b) => Math.abs(a - game.lane) - Math.abs(b - game.lane))[0]!;
      steer(game, game.lane + Math.sign(free - game.lane));
    }
  };
  const won = (react: number, wait = true) => share(200, (i) => play(i * 7919 + 1, react, wait).end === 'won');
  assert.ok(won(0.4) > 0.95, String(won(0.4)));
  assert.ok(won(9) < 0.05, 'не рулил — не доехал');
  // Кто поворачивает, пока танк ещё у воронки, теряет танк.
  const hasty = Array.from({ length: 200 }, (_, i) => play(i * 7919 + 1, 0, false));
  assert.ok(hasty.every(({ end }) => end === 'won' || end === 'mine' || end === 'tank'));
  const game = newRoute(seeded(3));
  while (!tickRoute(game, DT).end) { /* прямо в первую же заставу */ }
  clearRoute(game);
  assert.ok(ahead(game) > 0.5 && !game.things.some(({ at }) => at > game.way && at < game.way + 1), 'после промаха впереди чисто');
  const corner = newRoute(seeded(1));
  corner.things = [{ at: 2, lane: 1, kind: 'hole', over: false }];
  corner.lane = corner.head = corner.tail = 0;
  let end = null;
  while (!end) { ({ end } = tickRoute(corner, DT)); if (corner.way > 2) steer(corner, 1); }
  assert.equal(end, 'tank', 'трактор объехал, а танк срезал угол');
});

/** Небо телефона лёжа, компьютера и телефона стоя. */
const SKIES = [500, 540, 800];

test('«Єнот летить додому»: просвет есть всегда, и дрон до него успевает', () => {
  const { body, wide, hat, fast, plan } = B.RACCOON;
  for (const high of SKIES) {
    for (let i = 1; i <= 100; i++) {
      const { gates, end } = newFlight(seeded(i), high, i % 4);
      assert.equal(gates.length, plan.length);
      let from = high / 2, at = 0;
      for (const [k, gate] of gates.entries()) {
        assert.ok(gate.bears || gate.net !== null, 'пустых помех нет');
        assert.ok(!gate.hats || gate.net === null, 'от шапок уходят вверх: сетка там не висит');
        assert.ok(gate.x - at > wide + body.w + (gate.hats ? hat.from - 60 : 0), 'пока летит прошлая помеха, шапок не кидают');
        // Самое узкое, что бывает за весь круг медведя и аэростата.
        const tight = Array.from({ length: 80 }, (_, t) => [topOf(gate, t / 10), Math.min(high, netOf(gate, t / 10))] as const);
        const [low, top] = [Math.max(...tight.map(([y]) => y)), Math.min(...tight.map(([, y]) => y))];
        assert.ok(top - low > body.h + 34, `${high}/${i}/${k}: ${Math.round(low)}…${Math.round(top)}`);
        // Самая близкая высота, на которой пролетит.
        const to = Math.max(low + body.h / 2, Math.min(top - body.h / 2, from));
        const seconds = (gate.x - at - wide - body.w) / B.RACCOON.speed[1];
        assert.ok(Math.abs(to - from) < seconds * fast * 0.7, `${high}/${i}/${k}: ${Math.round(from)} → ${Math.round(to)} за ${seconds.toFixed(2)} с`);
        from = to;
        at = gate.x;
      }
      assert.ok(end - at > 300 && metres({ end, x: 0 } as Flight) < 1000, 'до дома трёхзначное число');
      if (high === 800) assert.ok(gates.at(-1)!.bears > 4, 'на телефоне пирамида выше');
    }
  }
  assert.equal(RACCOON_SAID.passed.length, plan.filter(({ bears }) => bears).length, 'каждая пирамида падает со своими словами');
});

test('«Єнот летить додому»: кто следит, долетит, кто висит на кнопке или бросил её — нет', () => {
  const { body: { w, h }, wide, hat, speed } = B.RACCOON;
  /** react — на сколько секунд опаздывает, off — на сколько точек ошибается с высотой. */
  const play = (seed: number, high: number, react: number, off: number) => {
    const random = seeded(seed * 7919 + 3);
    const game = newFlight(random, high);
    const past: { time: number; hats: { x: number; y: number; vx: number; vy: number }[] }[] = [];
    let up = false, next = 0, wrong = 0, change = 0;
    for (let misses = 0; ;) {
      past.push({ time: game.time, hats: game.hats.map((one) => ({ ...one })) });
      if (game.time >= next) {
        next = game.time + 0.05;
        if (game.time > change) { change = game.time + 0.5; wrong = (random() * 2 - 1) * off; }
        const seen = past.at(-1 - Math.round(react / DT)) ?? past[0]!;
        const gate = nextGate(game);
        let to = high / 2;
        if (gate) {
          const low = tall(gate.bears) + gate.hop * 0.8, top = Math.min(high, netOf(gate, seen.time));
          to = gate.net === null ? Math.min(low + h / 2 + 70, high - h / 2) : (low + top) / 2;
        }
        const late = game.time - seen.time;
        const bad = seen.hats.flatMap((one) => {
          const [y, vy] = [one.y + one.vy * late - (hat.weight * late ** 2) / 2, one.vy - hat.weight * late];
          const t = (one.x + one.vx * late - game.x) / (game.speed + hat.speed);
          const room = (h + hat.h) / 2 + 14 + off * 0.7;
          const at = y + vy * t - (hat.weight * t ** 2) / 2;
          return t < -0.14 || t > 1.3 ? [] : [[at - room, at + room] as const];
        });
        if (bad.length) {
          const cost = (y: number) => Math.abs(y - game.y) + 0.3 * Math.abs(y - to);
          const free = [game.y, to, ...bad.flatMap(([a, b]) => [a - 1, b + 1])]
            .filter((y) => y >= h / 2 + 14 && y <= high - h / 2 && bad.every(([a, b]) => y <= a || y >= b)).sort((a, b) => cost(a) - cost(b));
          to = free[0] ?? to;
        }
        up = game.y + game.vy * 0.16 < to + wrong;
      }
      const { end } = tickFlight(game, DT, up, random);
      if (end === 'won') return misses;
      if (end && ++misses === B.MINI.tries) return misses;
      if (!end) continue;
      const gate = nextGate(game);
      backOff(game);
      assert.equal(nextGate(game), gate, 'снова перед той же помехой');
      assert.ok(game.gates.every(({ x }) => Math.abs(x - game.x) > (w + wide) / 2) && !game.hats.length);
      past.length = 0;
      next = change = 0;
    }
  };
  for (const high of SKIES) {
    const [keen, usual] = [[0.12, 10], [0.25, 34]].map(([react, off]) => Array.from({ length: 70 }, (_, i) => play(i + 1, high, react!, off!)));
    const won = (list: number[], misses: number) => list.filter((n) => n < misses).length / list.length;
    assert.ok(won(keen!, 1) > 0.88, `внимательный с первой: ${won(keen!, 1)}`);
    assert.ok(won(usual!, 1) > 0.45 && won(usual!, 1) < 0.9 && won(usual!, 3) > 0.8, `обычный: ${won(usual!, 1)} ${won(usual!, 3)}`);
    for (const hold of [true, false]) {
      for (let i = 1; i <= 20; i++) {
        const game = newFlight(seeded(i), high);
        let end = null;
        while (!end) ({ end } = tickFlight(game, DT, hold, seeded(i)));
        assert.ok(hold ? end === 'net' : end === 'bear' || end === 'water', String(end));
      }
    }
  }
  const game = newFlight(seeded(4), 540);
  tickFlight(game, 0.5, false, seeded(4));
  assert.equal(game.vy, 0, 'сначала дрон висит сам');
  assert.ok(game.speed >= speed[0] && metres(game) > metres({ ...game, x: game.end }));
});

test('«Склади мапу»: кусок встаёт только на своё место и только ровно', () => {
  const ids = B.REGIONS.map(({ id }) => id);
  for (let i = 1; i <= 100; i++) {
    const { pieces } = newJigsaw(seeded(i), ids);
    assert.deepEqual(pieces.map(({ id }) => id).sort(), [...ids, 'extra'].sort());
    assert.ok(pieces.filter(({ id, turn }) => id !== 'extra' && !turn).length <= 1, 'почти всё надо крутить');
  }
  const game = newJigsaw(seeded(5), ids);
  const extra = game.pieces.find(({ id }) => id === 'extra')!;
  const one = game.pieces.find(({ id }) => id === 'donetsk')!;
  one.turn = 3;
  assert.equal(dropPiece(game, extra, 0), 'extra');
  assert.equal(dropPiece(game, one, B.JIGSAW.near + 1), 'far');
  assert.equal(dropPiece(game, one, 5), 'turn');
  turnPiece(one);
  game.line = 0.5;
  assert.equal(dropPiece(game, one, 5), 'done');
  assert.ok(game.line < 0.5, 'поставил — маркер отступил');
  turnPiece(one);
  assert.equal(one.turn, 0, 'поставленный не крутится');
  slip(game);
  assert.ok(game.line > 0.5, 'промахнулся — маркер вырвался вперёд');
  for (const text of Object.values(PIECES)) assert.ok(text.length <= 14, text);
});

test('«Склади мапу»: маркер не ждёт, а после промаха времени хватает на то, что осталось', () => {
  const ids = B.REGIONS.map(({ id }) => id);
  /** each — секунд на одну область со всеми поворотами. */
  const play = (seed: number, each: number, ease = 0) => {
    const game = newJigsaw(seeded(seed), ids, ease);
    for (let misses = 0, busy = each; ;) {
      const end = tickJigsaw(game, DT);
      if (end === 'won') return misses;
      if (end && ++misses === B.MINI.tries) return misses;
      if (end) { wipe(game); assert.ok(game.line < 1 - B.JIGSAW.again + 1e-9); }
      busy -= DT;
      const one = game.pieces.find(({ id, done }) => id !== 'extra' && !done)!;
      if (busy > 0) continue;
      while (one.turn) turnPiece(one);
      dropPiece(game, one, 0);
      busy = each;
    }
  };
  assert.equal(play(1, 2.6), 0);
  assert.ok(play(1, 5) > 0 && play(1, 5) < B.MINI.tries, 'не спешил — вторая попытка');
  assert.equal(play(1, 99), B.MINI.tries);
  assert.ok(play(1, 4.2, 3) <= play(1, 4.2));
});

test('«Стіна»: чужим — по пальцам, своего не трогать, а готовность начинается с 51,4%', () => {
  const wall = newWall(seeded(1));
  assert.equal(laid(wall), B.WALL.start);
  assert.equal(percent(wall), 51.4);
  assert.ok(Math.max(...wall.cols) < B.WALL.rows);
  const reach = (kind: HandKind) => { wall.hands = [{ id: 1, kind, col: 2, stage: 'down', time: 0, hits: 0, brick: kind === 'mason' }]; return wall.hands[0]!; };
  const high = wall.cols[2]!;
  // Успел взять кирпич и получил по пальцам: кирпич падает обратно.
  let hand = reach('suit');
  wall.next = 99;
  while (!hand.brick) tickWall(wall, DT, seeded(1));
  assert.equal(wall.cols[2], high - 1);
  assert.equal(tapWall(wall, 2)?.did, 'slap');
  assert.equal(wall.cols[2], high);
  reach('rich');
  assert.deepEqual([tapWall(wall, 2)?.did, tapWall(wall, 2)?.did], ['shield', 'slap']);
  hand = reach('mason');
  while (wall.hands.length) tickWall(wall, DT, seeded(1));
  assert.equal(wall.cols[2], high + 1, 'свой положил сам');
  reach('mason');
  assert.equal(tapWall(wall, 2)?.did, 'friend');
  while (wall.hands.length) tickWall(wall, DT, seeded(1));
  assert.equal(wall.cols[2], high + 1, 'обиделся и унёс');
  wall.stock = 1;
  assert.deepEqual([tapWall(wall, 2)?.did, tapWall(wall, 3)?.did], ['lay', 'empty']);
  wall.cols[4] = B.WALL.rows;
  assert.equal(tapWall(wall, 4), null, 'выше некуда');
});

test('«Стіна»: кто бьёт по рукам, достраивает, кто только кладёт — не успевает', () => {
  /** react — через сколько секунд замечает руку, every — между касаниями. */
  const play = (seed: number, react: number, every: number) => {
    const random = seeded(seed);
    const wall = newWall(random);
    for (let misses = 0, busy = 0, time = 0; ;) {
      time += DT;
      const { end } = tickWall(wall, DT, random);
      if (end === 'won') return misses;
      if (end) { if (++misses === B.MINI.tries) return misses; extend(wall); assert.ok(wall.due - wall.time >= B.WALL.again + B.WALL.each * (FULL - laid(wall)) - 1e-9); }
      if (time < busy) continue;
      const bad = wall.hands.find(({ kind, stage, time: seen }) => kind !== 'mason' && stage !== 'ouch' && (stage !== 'down' || seen > react));
      const col = bad && react < 5 ? bad.col : wall.cols.findIndex((n, i) => n < B.WALL.rows && !wall.hands.some((one) => one.col === i && one.stage !== 'ouch'));
      if (col >= 0 && tapWall(wall, col)) busy = time + every;
    }
  };
  const first = (react: number, every: number) => share(150, (i) => play(i * 7919 + 1, react, every) === 0);
  assert.ok(first(0.45, 0.36) > 0.9, String(first(0.45, 0.36)));
  assert.ok(first(9, 0.36) < 0.2, String(first(9, 0.36)));
});

test('«Стіна»: курсор достаёт до чужой руки рядом, свою задевает только прямо под собой, кирпич кладёт на место под собой', () => {
  const wall = newWall(seeded(1), 0, true);
  wall.cols = [3, 2, 5, 5, 5, 2, 3];
  const reach = (kind: HandKind, col: number) => { wall.hands = [{ id: 1, kind, col, stage: 'down', time: 0, hits: 0, brick: kind === 'mason' }]; return spot(col, rowOf(wall, wall.hands[0]!)); };
  assert.equal(aim(wall, spot(1, 2))?.col, 1);
  assert.equal(aim(wall, 3.4), null, 'здесь стена уже до верха');
  let at = reach('suit', 5);
  assert.equal(aim(wall, at - 0.7)?.hand?.kind, 'suit');
  assert.equal(aim(wall, at - 0.9)?.hand ?? null, null);
  at = reach('mason', 5);
  assert.equal(aim(wall, at)?.hand?.kind, 'mason');
  assert.equal(aim(wall, at + 0.6)?.hand ?? null, null);
  // Между соседними свободными столбиками мёртвых мест нет.
  wall.hands = [];
  for (let n = 0; n < 40; n++) {
    wall.cols = Array.from({ length: B.WALL.cols }, (_, i) => Math.floor(seeded(n * 31 + i)() * B.WALL.rows));
    for (let x = 0.5; x < B.WALL.cols - 0.5; x += 0.05) assert.ok(aim(wall, x), `${wall.cols} ${x}`);
  }
});

test('«Стіна»: с тачпада проходится, хотя курсору до руки ещё ехать, а щёлкать не глядя бесполезно', () => {
  const { near } = B.WALL.cursor;
  /** Дорога курсора по закону Фиттса: bit — секунд на бит пути, tap — на само нажатие. react — когда замечает руку, think — выбирает следующую цель. */
  const play = (seed: number, { tap, bit, react, think }: { tap: number; bit: number; react: number; think: number }, blind = false) => {
    const [random, own] = [seeded(seed), seeded(seed + 77)];
    const wall = newWall(random, 0, true);
    const click = (x: number) => { const to = aim(wall, x); if (to) tapWall(wall, to.col); };
    for (let misses = 0, time = 0, busy = 0.4, at = 3.5, goal: number | null = null; ;) {
      time += DT;
      const { end } = tickWall(wall, DT, random);
      if (end === 'won') return misses;
      if (end) { if (++misses === B.MINI.tries) return misses; extend(wall); goal = null; busy = time + 0.6; }
      if (time < busy) continue;
      if (blind) { click(3.5); busy = time + 0.25; continue; }
      if (goal !== null) { at = goal + (own() - 0.5) * 0.3; click(at); goal = null; busy = time + think; continue; }
      // Ехать не до середины, а до края досягаемости.
      const stop = (x: number, far: number) => (Math.abs(x - at) <= far * 0.75 ? at : x - Math.sign(x - at) * far * 0.5);
      const road = (x: number) => tap + bit * Math.log2(Math.abs(x - at) + 1);
      const late = (hand: Hand) => (hand.stage === 'up' ? 0 : 10);
      const bad = wall.hands.filter(({ kind, stage, time: seen }) => kind !== 'mason' && stage !== 'ouch' && (stage !== 'down' || seen > react))
        .map((hand) => ({ x: stop(spot(hand.col, rowOf(wall, hand)), near), hand })).sort((a, b) => late(a.hand) + road(a.x) - late(b.hand) - road(b.x))[0];
      const free = wall.cols.flatMap((n, i) => (n >= B.WALL.rows || wall.hands.some((one) => one.col === i && one.stage !== 'ouch') ? [] : [stop(spot(i, n), 0.6)]));
      goal = bad?.x ?? (wall.stock && free.length ? free.reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a)) : null);
      if (goal !== null) busy = time + road(goal);
    }
  };
  const pad = { tap: 0.24, bit: 0.31, react: 0.4, think: 0.14 };
  const slow = { tap: 0.3, bit: 0.4, react: 0.5, think: 0.2 };
  const tries = (most: number, who: typeof pad, blind = false) => share(150, (i) => play(i * 7919 + 1, who, blind) <= most);
  assert.ok(tries(0, pad) > 0.65, `обычный с первой: ${tries(0, pad)}`);
  assert.ok(tries(2, pad) > 0.97, `обычный за три: ${tries(2, pad)}`);
  assert.ok(tries(2, slow) > 0.7, `медленный за три: ${tries(2, slow)}`);
  assert.ok(tries(2, pad, true) < 0.1, `не глядя: ${tries(2, pad, true)}`);
});

test('миниигры: пока идёт игра, автофарм копит, и цель не убегает', () => {
  const s = upTo(A);
  s.scenes[P]!.levels = { click: 5, auto: 8 };
  pay(s);
  tick(s, 40, true);
  assert.ok(canOpenNext(s));
  const map = upTo(D);
  pay(map);
  tick(map, 40, true);
  assert.ok(canTakeStep(map));
});
