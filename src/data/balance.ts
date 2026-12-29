// Все числа игры. Меняешь что-то здесь — прогони `npm run bot`.

/** Единица каждой следующей сцены в 1000 раз больше прошлой. */
export const UNIT_STEP = 1000;

/** Множитель цен прокачки. У Патрона разогрев, дальше как в плане. */
export const SCENE_PRICE_MULT = {
  patron: 1, arestovych: 1, zelensky: 1.5, marathon: 2.2, tck: 3.2, partners: 4.5, mindich: 6, border: 8,
};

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

/** Гідність: приносят волонтеры, едят новые каналы марафону и бусы ТЦК. */
export const VOLUNTEER = { base: 150, growth: 1.25 };
export const VOLUNTEER_HIDNIST_PER_SEC = 0.05;
export const CHANNEL_EATS = 0.1;
export const BUS_EATS = 0.02;
/** «Бодікамера» оставляет половину аппетита ТЦК, «Соціальна підтримка» — ничего. */
export const BODYCAM_PRICE = 3000;
export const BODYCAM_LEAVES = 0.5;
export const SUPPORT_PRICE = 9000;
/** Гідність съели до нуля: телемарафон и ТЦК работают на треть, пока её не станет 10. */
export const SHAME_SHARE = 0.3;
export const SHAME_ENDS_AT = 10;

/** «Глибоке занепокоєння»: не кликал столько секунд — следующий клик во столько раз сильнее. */
export const CONCERN_PRICE = 2000;
export const CONCERN_WAIT = 5;
export const CONCERN_MULT = 10;

/** Гость на чужой сцене: и он у себя, и хозяин фармят во столько раз чаще. */
export const GUEST_PRICE = 9000;
export const GUEST_MULT = 1.5;

/** Папки Міндіча вместо «Ривка». Сила растёт, гідність утекает, и у каждого уровня потом своя плёнка. */
export const FOLDERS = {
  /** «Мідас»: шлагбаум. */
  midas: { price: { base: 300, growth: 4, max: 3 }, mult: 1.05 },
  /** Кооператив «Династія»: Р1-Р4 и Р0. */
  dynasty: { price: { base: 500, growth: 3, max: 5 }, mult: 1.25 },
  /** «Карфаген»: дах для кол-центрів. */
  carthage: { price: { base: 4000, growth: 2.5, max: 3 }, mult: 1.2 },
  /** «Хімпром» не покупают: он приходит сам после третьего уровня даха. */
  himprom: { mult: 1 },
} as const;
export type FolderKind = keyof typeof FOLDERS;
/** Каждая папка при деле уносит такую долю гідності, которую приносят волонтеры. Доля, а не число: иначе с новыми
 *  волонтерами папки становятся почти бесплатными. Папок не больше 12, так что даже весь монтаж ест меньше половины. */
export const FOLDER_EATS = 0.02;
/** «Це монтаж»: папка остаётся, но ест вдвое больше. */
export const MONTAGE_EATS = 2;
/** Первая плёнка через 4 минуты после первой папки, дальше по одной раз в 2,5 минуты. */
export const TAPE_FIRST = 240;
export const TAPE_EVERY = 150;
/** «Дати НАБУ працювати»: доля гідності, которой просит ближайшая цель. */
export const TAPE_REWARD = 0.1;
/** Диктофон крутит быстрее жизни: столько часов записи за секунду. К финалу выходит около тысячи. */
export const RECORDER_HOURS = 1 / 4;
/** Мелкие папки: через 4 минуты после открытия Міндіча и дальше раз в 6. */
export const PETTY = { first: 240, every: 360, minutes: 3, cost: 0.05, reward: 0.05 };
export const PETTY_IDS = ['eggs', 'envelopes', 'city', 'villa', 'msek'] as const;
export type PettyId = (typeof PETTY_IDS)[number];
/** «Хімпром»: согласился — доход ×2 на 5 минут за четверть гідності, отказался — гідність к ближайшей цели. */
export const HIMPROM = { mult: 2, seconds: 300, cost: 0.25, reward: 0.1 };

/** «⏸ Конституція на паузі»: всё сильнее в полтора раза, гідність стоит. Перезарядка идёт после паузы. */
export const PAUSE = { mult: 1.5, seconds: 180, cooldown: 900 };
/** «Ліквідація НАБУ і САП»: плёнки не выходят, картонки едят гідність, партнёры стоят.
 *  Само проходит через 9 минут: настоящий закон продержался 9 дней. */
export const LAW = { seconds: 540, eats: 1.5 };

/** События: раз в 2-4 минуты, начиная с Зеленского. На решение 15 секунд, игра не останавливается. */
export const EVENT_EVERY = [120, 240] as const;
export const EVENT_SECONDS = 15;
/** Каждый пункт незламності смягчает потери: 25 пунктов — на треть, 50 — вдвое. */
export const SOFTEN_PER_POINT = 0.02;
/** «Перемога»: доход ×2 на минуту, гідність −5%. «Як є»: гідність к ближайшей цели. */
export const NEWS = { mult: 2, seconds: 60, cost: 0.05, reward: 0.03 };
/** Світло вимкнули: автофарм слабее на половину. Пережил — незламність к ближайшей цели. */
export const BLACKOUT = { loss: 0.5, seconds: 60, reward: 0.05 };
/** Шашлики: доход ×3 на минуту, через 10 минут счёт — минута дохода, но не больше пятой части баланса. */
export const SHASHLYK = { mult: 3, seconds: 60, billIn: 600, billMinutes: 1, billMax: 0.2 };
/** Бобер: доход за минуту или очки к ближайшей цели. */
export const BEAVER = { minutes: 1, reward: 0.05 };
/** Хвилина мовчання: 10 секунд, не чаще раза в 20 минут. */
export const SILENCE = { seconds: 10, every: 1200, reward: 0.04 };

/** Подарок с крыльями пролетает мимо раз в минуту-две. Поймал — клики вдвое сильнее, но недолго. */
export const CATCH = { first: 50, every: [60, 120], flight: 8, mult: 2, seconds: 12 } as const;

/** «Було чи вигадали?»: новая карточка раз в 4 минуты, начиная с телемарафона. Ждёт сколько нужно. */
export const QUIZ = { every: 240, reward: 0.02 };

/** Каждый уровень у любого другого героя: +1% к силе клика. */
export const LEGACY_PER_LEVEL = 0.01;

/** Шкала прибора: 100 → 250 → 1000 → 2500 → … На карте отметки чаще: 100 → 200 → 500 → 1000,
 *  иначе между попапами там проходит по 10 минут. */
export const SCALE_FIRST = 100;
export const SCALE_MARKS = [1, 2.5];
export const SCALE_MARKS_MAP = [1, 2, 5];
export const SHIFT_MULT = 1.1;

/** Бонусы за заполненную шкалу. «Ще потужніше» у всех один и тот же. Остальные каждый герой называет
 *  по-своему (texts.ts), и чем дальше герой, тем они немного больше: base — у Патрона,
 *  step — прибавка за каждого следующего. */
export const BONUS_MORE = 0.1;
/** К автофарму: 12, 15, 18%… */
export const BONUS_QUOTE = { base: 0.12, step: 0.03 };
/** Бонус очков, навсегда. rate — насколько быстрее эти очки прибывают у всех героев вместе, side — что ещё получает этот герой:
 *  с незламністю автофарм, с гідністю силу клика. Разовая прибавка была невыгодной: брать её всегда выходило дольше. */
export const BONUS_POINTS = { rate: 0.05, side: 0.12 };
/** Рекорд любой ценой: к силе клика 25% у марафону и дальше больше, а накопленной гідності меньше на 10%. */
export const BONUS_RECORD = { base: 0.19, step: 0.02 };
export const BONUS_RECORD_COST = 0.1;
/** «Транш» даёт долю того, что реально набрано за последнюю минуту: 90, 100, 110%…
 *  Если считать минуту вперёд по текущей скорости, в начале выходит в 7 раз больше
 *  всего набранного, и попапы сыплются цепочкой. */
export const BONUS_TRANCHE_SECONDS = 60;
export const BONUS_TRANCHE_SHARE = { base: 0.9, step: 0.1 };
export const BONUS_RUSH_MULT = 3;
/** 25, 35, 45 с… Временные бонусы растут быстрее прежнего: рядом с бонусом очков, который теперь навсегда, их не брал бы никто. */
export const BONUS_RUSH_SECONDS = { base: 25, step: 10 };
/** 4, 6, 8 покупок… */
export const BONUS_SALE_BUYS = { base: 4, step: 2 };
export const BONUS_SALE_OFF = 0.2;
/** Первые два попапа за игру — по 2 варианта, дальше по 3. */
export const SMALL_OFFERS = 2;

/** Прибор стареет: каждые every сдвигов шкалы после ремонта — новая стадия, их три. На последней он ледве дише:
 *  клик и автофарм нынешнего героя слабее на loss. */
export const WEAR = { every: 2, loss: 0.3 } as const;
/** Ремонт. seconds — цена по стадиям, в секундах дохода. После него клики в mult раз сильнее, но недолго. */
export const REPAIR = { seconds: [5, 15, 45], mult: 2, lasts: 15 } as const;

/** Сколько стоит открыть сцену. price — в единицах прошлой сцены, забирает весь баланс.
 *  Незламність и гідність нужны, но не тратятся. Герой, у которого очки появились, сам же их и просит.
 *  У Міндіча цена выросла меньше остальных: кто не берёт папок, иначе сидел бы у него 35 минут. */
export const OPEN = {
  arestovych: { price: 15_000 },
  zelensky: { price: 125_000 },
  marathon: { price: 1_250_000, nezlamnist: 500 },
  tck: { price: 6_250_000, nezlamnist: 1500, hidnist: 500 },
  partners: { price: 22_500_000, nezlamnist: 3000, hidnist: 1000 },
  mindich: { price: 62_500_000, nezlamnist: 5000, hidnist: 2000 },
  border: { price: 15_000_000, nezlamnist: 8000, hidnist: 4000 },
};

/** Карта. Область стоит все три вида очков, и они тратятся. Гідності просят меньше: кто на каждую плёнку
 *  отвечал «це монтаж», иначе по полчаса ждал бы её одну. */
export const REGIONS = [
  { id: 'kharkiv', price: 1_000_000, nezlamnist: 700, hidnist: 700 },
  { id: 'zaporizhzhia', price: 6_500_000, nezlamnist: 2300, hidnist: 2100 },
  { id: 'kherson', price: 20_000_000, nezlamnist: 4000, hidnist: 3300 },
  { id: 'donetsk', price: 45_000_000, nezlamnist: 6000, hidnist: 4500 },
  { id: 'luhansk', price: 85_000_000, nezlamnist: 7500, hidnist: 5700 },
  { id: 'crimea', price: 150_000_000, nezlamnist: 9000, hidnist: 6500 },
] as const;
export type RegionId = (typeof REGIONS)[number]['id'];
/** Каждая область: во столько раз сильнее клик на карте. Прибавка делится на три шага поровну. */
export const REGION_MULT = 1.4;
/** Область возвращается за три шага: каждый берёт свою долю цены и свои очки. Вместе — ровно цена области. */
export const STEPS = [
  { id: 'mines', price: 0.2, nezlamnist: 0, hidnist: 0 },
  { id: 'light', price: 0.35, nezlamnist: 1, hidnist: 0 },
  { id: 'train', price: 0.45, nezlamnist: 0, hidnist: 1 },
] as const;
export type StepId = (typeof STEPS)[number]['id'];

/** Поле, которое разминирует Патрон. tries — сколько раз можно понюхать, косточка добавляет ещё один.
 *  Не нашёл всё — остальное Патрон найдёт сам, но награда меньше. Никто не взрывается.
 *  Нашёл все мины сам — доход в mult раз больше на seconds секунд. */
export const FIELD = { cols: 5, rows: 4, mines: 3, tries: 6, bones: 1, junk: 3, minutes: 1, reward: 0.05, mult: 3, seconds: 60 } as const;

/** Круги: «2-3 неділі», «2-3 місяці», «2-3 роки». Во столько раз сильнее всё, чтобы второй раз шло быстрее. */
export const SEASON_MULT = [1, 5, 25] as const;
/** Концовка «Кава на паузі»: Конституція простояла на паузе хотя бы столько секунд. */
export const ENDING_PAUSED = 540;

/** Каждая медаль: +1% к силе клика везде. */
export const MEDAL_MULT = 0.01;

/** Строка проявляется, когда набрана такая доля её цены. */
export const REVEAL_SHARE = 0.5;

/** Шкала заполнилась: столько миллисекунд герой радуется, потом встаёт попап бонуса. */
export const BONUS_AFTER_MS = 230;
/** Попап бонуса не реагирует столько миллисекунд после появления и после каждого клика по инерции. */
export const BONUS_LOCK_MS = 420;
/** Кто кликает редко, ждёт дольше: такую долю своего промежутка между кликами, но не больше предела. */
export const BONUS_LOCK_PACE = 0.84;
export const BONUS_LOCK_MAX_MS = 1080;
/** Его следующий клик по инерции приходит уже после блокировки и выбрал бы бонус случайно. Выдают такой клик то же
 *  место и тот же ритм: не позже стольких промежутков после прошлого. Дольше BONUS_GAP_MS — уже не ритм, а пауза. */
export const BONUS_INERTIA = 1.4;
export const BONUS_GAP_MS = 1800;

/** Реплика героя держится на экране не меньше этого. Выкрики на критах идут не чаще. */
export const SPEECH_HOLD_MS = 3500;
