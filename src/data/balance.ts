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
/** «Кіт у мішку»: что внутри, видно только после выбора. Встаёт третьей карточкой, начиная с Зеленского.
 *  rare — во сколько раз чаще него выпадает обычная карточка, good — доля удач. sizes — сколько он приносит или скидывает:
 *  уровней строки, очков или минут дохода. Удача и беда одного размера, но ниже нуля ничего не уходит. */
export const CAT = {
  rare: 2, good: 0.6,
  sizes: [
    { chance: 0.6, levels: 10, points: 500, minutes: 1 },
    { chance: 0.3, levels: 25, points: 1000, minutes: 2 },
    { chance: 0.1, levels: 50, points: 2000, minutes: 5 },
  ],
} as const;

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

/** Миниигры: поле Патрона, «Арестовалол», «Карти є», «Піп», ВЛК, «Мініпокер», «Кава в Монако», а на карте «Навігатор»,
 *  «Боброва гребля», «Склади мапу», «Стіна» и «Демонтаж зайвого моста». Кто за кем — scenes.ts и REGIONS. */
export type MiniId = 'field' | 'drops' | 'cards' | 'beep' | 'board' | 'poker' | 'coffee' | 'route' | 'dam' | 'raccoon' | 'jigsaw' | 'wall' | 'bridge';
/** Ошибиться можно tries раз, потом сгорает всё, что шло на открытие. После каждого пожара игра чуть легче, но не больше ease раз. */
export const MINI = { tries: 3, ease: 3 } as const;

/** Карта. Область стоит все три вида очков, и они тратятся. Гідності просят меньше: кто на каждую плёнку
 *  отвечал «це монтаж», иначе по полчаса ждал бы её одну. */
export const REGIONS = [
  { id: 'kharkiv', price: 1_000_000, nezlamnist: 700, hidnist: 700, mini: 'route' },
  { id: 'zaporizhzhia', price: 6_500_000, nezlamnist: 2300, hidnist: 2100, mini: 'dam' },
  { id: 'kherson', price: 20_000_000, nezlamnist: 4000, hidnist: 3300, mini: 'raccoon' },
  { id: 'donetsk', price: 45_000_000, nezlamnist: 6000, hidnist: 4500, mini: 'jigsaw' },
  { id: 'luhansk', price: 85_000_000, nezlamnist: 7500, hidnist: 5700, mini: 'wall' },
  { id: 'crimea', price: 150_000_000, nezlamnist: 9000, hidnist: 6500, mini: 'bridge' },
] as const satisfies { id: string; price: number; nezlamnist: number; hidnist: number; mini: MiniId }[];
export type RegionId = (typeof REGIONS)[number]['id'];
/** Каждая область: во столько раз сильнее клик на карте. Прибавка делится на три шага поровну. */
export const REGION_MULT = 1.4;
/** Область возвращается за три шага: каждый берёт свою долю цены и свои очки. Вместе — ровно цена области. Первый — миниигра. */
export const STEPS = [
  { id: 'mini', price: 0.2, nezlamnist: 0, hidnist: 0 },
  { id: 'light', price: 0.35, nezlamnist: 1, hidnist: 0 },
  { id: 'train', price: 0.45, nezlamnist: 0, hidnist: 1 },
] as const;
export type StepId = (typeof STEPS)[number]['id'];

/** Поле, которое разминирует Патрон. tries — сколько раз можно понюхать, косточка добавляет ещё один, как и каждый прошлый пожар.
 *  Не нашёл всё — попытка сгорела, остальное Патрон находит сам: никто не взрывается.
 *  Нашёл все мины — доход в mult раз больше на seconds секунд, а на карте ещё деньги и очки. */
export const FIELD = { cols: 5, rows: 4, mines: 3, tries: 6, bones: 1, junk: 3, mult: 3, seconds: 60 } as const;

/* Числа миниигр. Пара [в начале, в конце] — игра разгоняется. easier — насколько легче после каждого пожара. Подобраны
   по придуманным игрокам в tests/minis.test.ts: внимательный проходит почти всегда, кто тычет наугад — нет. */

/** «Арестовалол». Стрелка от 0 (спит) до 1 (паника), продержаться seconds секунд. news — на сколько толкает новость, drop — капля.
 *  show — новость стоит на месте, чтобы её прочли: lead — за сколько секунд до толчка появилась, stay — сколько висит после, places — мест. */
export const DROPS = {
  seconds: 12, start: 0.45, calm: [0.24, 0.72], drift: 0.1,
  news: { low: 0.14, mid: 0.26, big: 0.42 }, every: [1.5, 0.95], shove: 0.45,
  drop: { size: 0.14, flight: 0.34, shove: 0.22 }, easier: 0.12, show: { lead: 0.5, stay: 2.6, places: 3 },
} as const;
/** «Карти є»: по раундам — сколько раз меняют карты местами и за сколько секунд каждую пару. */
export const CARDS = { rounds: [{ swaps: 5, seconds: 0.46 }, { swaps: 7, seconds: 0.35 }, { swaps: 9, seconds: 0.27 }], easier: 0.16 } as const;
/** «Піп». Лента считается в буквах: speed — букв в секунду, frame — полширины рамки, gap — просвет между словами. */
export const BEEP = { good: 6, bad: 8, speed: [8.5, 12.5], frame: 4.4, gap: 2.6, lead: 13, easier: 0.1 } as const;
/** ВЛК: сколько в очереди и сколько секунд на каждого. */
export const BOARD = { fit: 8, vip: 5, seconds: [3.2, 1.5], easier: 0.18 } as const;
/** «Мініпокер»: сколько раздач выиграть, сколько раз можно спасовать и сколько секунд думать, сначала и потом. */
export const POKER = { wins: 3, chips: 3, seconds: [10, 6.5], easier: 0.25 } as const;
/** «Кава в Монако». Точки дороги: машина длиной van, шлагбаумы через gap. open и closed — сколько секунд он поднят и опущен,
 *  swing — за сколько поворачивается. seconds — когда остынет кофе. */
export const COFFEE = {
  seconds: 18, speed: 560, gas: 1400, brake: 1900, van: 290, first: 620, gap: [700, 860], tail: 520,
  open: [2, 1.55], closed: [1.2, 1.5], swing: 0.3, easier: 0.13,
} as const;
/** «Боброва гребля»: просветы, ширина опор и как быстро растёт колода. perfect — насколько близко к середине значит «рівно». */
export const DAM = { spans: 5, gap: [140, 330], pier: [150, 96], grow: 340, max: 640, perfect: 13, easier: 20 } as const;
/** «Демонтаж». Углы в градусах, период — туда и обратно, секунды. power — от слабого до сильного броска, долей полной дальности. */
export const FLAMINGO = { angle: [24, 72], turn: 2.1, power: [0.5, 1.06], pull: 1.7, body: 16, easier: 0.16 } as const;

/** «Навігатор». Дорога меряется секундами спокойной езды, к концу едут в pace раз быстрее. gap — между заставами, two — как часто
 *  заняты две полосы из трёх, rope — насколько сзади танк, turn — полос в секунду, pull — как резво он тянется следом. */
export const ROUTE = {
  length: 25, pace: 1.65, first: 2.4, clear: 1.4, gap: [1.3, 1.08], two: [0.3, 0.85], bear: 0.4,
  turn: 4.4, rope: 0.22, pull: 9, wide: 0.62, easier: 0.12,
} as const;
/** «Склади мапу». seconds — за сколько рука ведёт линию, back и slip — на сколько её отбрасывает верный кусок и двигает неверный.
 *  near — на сколько точек карты можно промахнуться, again — с каким запасом начинается следующая попытка. */
export const JIGSAW = { seconds: 22, back: 0.04, slip: 0.06, near: 42, again: 0.3, easier: 0.16 } as const;
/** «Стіна». Готово start кирпичей из cols × rows: это и есть 51,4%. every — через сколько секунд новая рука, hand — сколько она
 *  тянется, держится и несёт. stock и supply — сколько кирпичей на поддоне и как часто подвозят. mason и rich — как часто приходит
 *  свой и недоторканный. again и each — новый срок после промаха. cursor — поблажки мыши и тачпаду: pace — во сколько раз всё
 *  медленнее, near и side — за сколько столбиков достаёт до руки и до пустого места, pity — во сколько раз тише руки после каждой
 *  кражи, но не больше most. */
export const WALL = {
  cols: 7, rows: 5, start: 18, seconds: 21, first: 0.8, every: [0.95, 0.5], hand: { down: 0.8, hold: 0.42, up: 0.6 }, hurry: 0.28,
  stock: 3, supply: 0.78, ouch: 0.5, mason: 0.2, rich: 0.24, again: 7, each: 0.95, easier: 0.14,
  cursor: { pace: 1.6, near: 0.75, side: 0.75, pity: 1.05, most: 1.25 },
} as const;

/** «Єнот летить додому». Точки мира, 0 — вода. lift и fall — как тянут дрон и земля, fast — быстрее не бывает, hang — сколько
 *  дрон висит сам в начале и после промаха. body — чем єнот с дроном цепляется, wide — ширина помехи. every — между помехами,
 *  gap — просвет, reach — на столько самое большее меняется высота. raft, bear и step — плот, медведь с сачком и на сколько выше
 *  каждый следующий. hat: from — с какого расстояния бросают, pair — между соседними шапками, hole — дыра в стене. plan — помехи
 *  по порядку. */
export const RACCOON = {
  speed: [335, 435], lift: 1150, fall: 900, fast: 330, hang: [1.6, 0.9], body: { w: 92, h: 110 }, wide: 92,
  first: 860, every: [620, 690], tail: 760, again: 560, gap: [262, 218], reach: 250,
  raft: 34, bear: 130, step: 64, most: 6, hop: [12, 38], sway: [10, 32], beat: { hop: 4.2, sway: 1.7 },
  hat: { from: 840, room: 360, reach: 34, speed: 330, weight: 200, w: 40, h: 26, pair: 104, hole: 232, away: [80, 150] },
  plan: [
    { bears: 1, net: false }, { bears: 0, net: true }, { bears: 2, net: false, hats: 1 }, { bears: 2, net: true }, { bears: 1, net: false, hats: 2 },
    { bears: 0, net: true }, { bears: 3, net: false, hats: 'wall' }, { bears: 4, net: true }, { bears: 6, net: true },
  ] as { bears: number; net: boolean; hats?: 0 | 1 | 2 | 'wall' }[],
  easier: 0.07,
} as const;

/** Круги: «2-3 неділі», «2-3 місяці», «2-3 роки». Во столько раз сильнее всё, чтобы второй раз шло быстрее. */
export const SEASON_MULT = [1, 5, 25] as const;
/** Концовка «Кава на паузі»: Конституція простояла на паузе хотя бы столько секунд. */
export const ENDING_PAUSED = 540;

/** Каждая медаль: +1% к силе клика везде. */
export const MEDAL_MULT = 0.01;

/** Строка проявляется, когда набрана такая доля её цены. */
export const REVEAL_SHARE = 0.5;

/** Столько секунд стрелку нового героя двигает только он сам, а доход прошлых идёт в баланс. Иначе они заполняли бы
 *  его первые шкалы ещё за завесой, и окно с бонусом вставало бы раньше, чем он поздоровается. */
export const OWN_START_SECONDS = 10;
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
