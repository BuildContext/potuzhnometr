// Все числа игры. Меняешь что-то здесь — прогони `npm run bot`.

/** Единица каждой следующей сцены в 1000 раз больше прошлой. */
export const UNIT_STEP = 1000;

/** Множитель цен. Первый — разогрев с Патроном, дальше сцены 1-7 плана. */
export const SCENE_PRICE_MULT = [1, 1, 1.5, 2.2, 3.2, 4.5, 6, 8];

/** Четыре строки прокачки, общие для всех сцен. Цены — в единицах сцены.
 *  В плане клик 15 × 1,5 и ривок 1500. Дешёвый первый клик приближает первый попап,
 *  дорогой ривок держит открытие Зеленского в 4-7 минутах, подобрано ботом. */
export const CLICK = { base: 10, growth: 1.6 };
export const AUTO = { base: 40, growth: 1.35 };
export const CRIT = { base: 200, growth: 1.8, max: 10 };
export const DASH = { base: 3000, growth: 12, max: 2 };

/** Что дают эти строки. */
export const AUTO_RATE_BASE = 0.3;
export const AUTO_RATE_PER_LEVEL = 0.2;
export const CRIT_CHANCE_PER_LEVEL = 0.02;
export const CRIT_MULT = 10;
export const DASH_MULT = 3;

/** «Стрім 24/7»: автофарм при закрытой игре. */
export const OFFLINE_PRICES = [1000, 5000, 20000];
export const OFFLINE_SHARE = [0, 0.25, 0.5, 1];
export const OFFLINE_MAX_HOURS = 8;

/** «Пункт незламності». */
export const POINT = { base: 150, growth: 1.28 };
export const POINT_NEZLAMNIST_PER_SEC = 0.05;

/** Каждый уровень у любого другого героя: +1% к силе клика. */
export const LEGACY_PER_LEVEL = 0.01;

/** Шкала прибора: 100 → 250 → 1000 → 2500 → … */
export const SCALE_FIRST = 100;
export const SCALE_HALF_STEP = 2.5;
export const SHIFT_MULT = 1.1;

/** Бонусы за заполненную шкалу. «Ще потужніше» у всех один и тот же. Остальные каждый герой называет
 *  по-своему (texts.ts), и чем дальше герой, тем они немного больше: base — у Патрона,
 *  step — прибавка за каждого следующего. */
export const BONUS_MORE = 0.1;
/** К автофарму: 12, 15, 18%… */
export const BONUS_QUOTE = { base: 0.12, step: 0.03 };
/** Доля ближайшей цели по незламності: 8, 10, 12 очков. */
export const BONUS_NEZLAMNIST_SHARE = { base: 0.1, step: 0.025 };
/** «Транш» даёт долю того, что реально набрано за последнюю минуту: 90, 100, 110%…
 *  Если считать минуту вперёд по текущей скорости, в начале выходит в 7 раз больше
 *  всего набранного, и попапы сыплются цепочкой. */
export const BONUS_TRANCHE_SECONDS = 60;
export const BONUS_TRANCHE_SHARE = { base: 0.9, step: 0.1 };
export const BONUS_RUSH_MULT = 3;
/** 25, 30, 35 с… В плане 60. С ними бот открывает Зеленского раньше 4 минут. */
export const BONUS_RUSH_SECONDS = { base: 25, step: 5 };
/** 4, 5, 6 покупок… */
export const BONUS_SALE_BUYS = { base: 4, step: 1 };
export const BONUS_SALE_OFF = 0.2;
/** Первые два попапа за игру — по 2 варианта, дальше по 3. */
export const SMALL_OFFERS = 2;

/** Сколько стоит открыть следующую сцену, в единицах текущей. Разогрев короткий: минута-полторы. */
export const OPEN_ARESTOVYCH = 1500;
export const OPEN_ZELENSKY = 50_000;
export const OPEN_MARATHON = 400_000;
/** Ближайшее открытие, которому нужна незламність (ТЦК). От него считается «Перезимувати». */
export const NEXT_NEZLAMNIST_GOAL = 80;

/** Строка проявляется, когда набрана такая доля её цены. */
export const REVEAL_SHARE = 0.5;

/** Попап бонуса не реагирует столько миллисекунд после появления и после каждого клика по инерции. */
export const BONUS_LOCK_MS = 700;
/** Кто кликает редко, ждёт дольше: столько своих промежутков между кликами, но не больше предела.
 *  Иначе следующий клик придёт уже после блокировки и выберет бонус случайно. */
export const BONUS_LOCK_PACE = 1.4;
export const BONUS_LOCK_MAX_MS = 1800;

/** Реплика героя держится на экране не меньше этого. Выкрики на критах идут не чаще. */
export const SPEECH_HOLD_MS = 3500;
