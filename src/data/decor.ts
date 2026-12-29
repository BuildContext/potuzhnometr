// Что стоит вокруг героя. У каждой вещи своя шутка и своя строка прокачки: ступень меняет вещь, а не ставит вторую такую же.
// Здесь только что и где, расставляет их ui/decor.ts, слова на них — words.ts, откуда шутка — lore.ts.
import { maxLevel, unit } from '../game/economy.ts';
import { level, type GameState } from '../game/state.ts';
import { REGIONS, type RegionId } from './balance.ts';
import type { LoreId } from './lore.ts';
import { SAFE_BITS } from './safe.ts';
import { SCENES, type RowKind, type SceneId } from './scenes.ts';
import { DECOR_TEXTS, REGION_TEXTS } from './texts.ts';

/** x — середина вещи от середины героя, y — её низ от верха трибуны, плюс вниз, w — ширина.
 *  Всё в точках героя: его рост 880, трибуна занимает примерно от −450 до 450. */
export type Spot = readonly [x: number, y: number, w: number];

export interface Prop {
  /** Имя места. Появилось новое или на старом другая картинка — экран это отметит. */
  id: string;
  /** Картинка из assets/sprites. */
  art: string;
  at?: Spot;
  /** Телефон стоя: места меньше, а ниже трибуны ничего не видно. Не указано — там вещи нет. */
  phone?: Spot;
  /** На телефоне стоя — от прибора: середина, ширина и высота над крышкой в его долях. Прибор там растёт не так, как герой, поэтому
   *  сюда то, что стоит на самой трибуне или выглядывает прямо из-за неё. План остаётся прежним. */
  perch?: readonly [x: number, w: number, up: number];
  /** Вместо этого на трибуне: середина, ширина и высота над крышкой в долях прибора. Растёт вместе с трибуной.
   *  Стоит за её краем, а с near — перед ней. */
  table?: readonly [x: number, w: number, up?: number];
  /** Стоит перед героем и перед трибуной. */
  near?: boolean;
  flip?: boolean;
  /** Слова на табличке. glow — та их часть, что светится или стоит отдельно. */
  text?: string;
  glow?: string;
  /** Бирка под вещью: что это за трофей. */
  tag?: string;
  /** Тень на земле: какую долю ширины вещи занимает. */
  shade?: number;
  /** На узкой сцене не заходит за край. */
  inside?: boolean;
  /** Стоит на этой вещи: отодвинулась она от края — отодвинулась и эта. */
  on?: Spot;
  /** Свет ещё не включили. */
  dim?: boolean;
  /** Лицо в телевизоре. */
  tv?: boolean;
  /** Поверх лента и печать. */
  sealed?: boolean;
  /** Меняется молча, без прыжка. */
  quiet?: boolean;
  /** Что расскажет, если на неё нажать: подпись из data/lore.ts. Нет — вещь молчит. */
  lore?: LoreId;
}

/** На каких уровнях строки вещь появляется и меняется. Последняя ступень — награда тому, кто к герою вернулся:
 *  пока сидишь у него, доходишь до 15-40 уровня. Проверено ботом. */
export const RUNGS = [5, 15, 40];
/** Вещи, у которых картинок или шагов больше трёх. */
const MANY = [5, 15, 25, 40, 70, 100];
/** У крита уровней всего десять, поэтому и ступени чаще. */
const CRITS = [3, 6, 10];
/** Міндіч и карта — конец игры: до сорокового уровня там почти никто не успевает. */
const LATE = [5, 15, 25];
/** Стрелка Арестовича. С третьего шага она уползает с листа, и это должно случиться ещё при нём. */
const ARROW = [5, 10, 15, 25, 50, 100];
/** Выше картинки уже не меняются. */
const TOP = 100;
/** Сколько из них уже пройдено. */
export const rung = (lvl: number, rungs = RUNGS) => rungs.filter((n) => lvl >= n).length;
/** Значение для этой ступени. Дальше последнего не растёт. */
const by = <V>(step: number, values: readonly V[]): V => values[Math.min(step, values.length) - 1]!;

type Levels = (kind: RowKind, scene?: SceneId) => number;
type Maybe = Prop | false;

/** Бусы ТЦК по порядку покупки для каждого образа: место на широком экране и на телефоне. */
const QUEUE: readonly (readonly (readonly [at: Spot, phone?: Spot])[])[] = [
  [[[640, 590, 290], [560, 640, 330]], [[470, 470, 200], [620, 460, 220]], [[610, 400, 150], [500, 380, 150]], [[490, 345, 110]], [[750, 655, 330]], [[590, 315, 88]], [[520, 290, 70]]],
  [[[-560, 560, 230]], [[700, 610, 260]]],
  [[[470, 395, 190]], [[705, 380, 180]], [[590, 335, 150]], [[425, 300, 100]], [[735, 650, 290]], [[655, 285, 90]], [[500, 270, 70]]],
];

/** Полка: по трофею за каждую возвращённую область. w и y — ширина вещи и насколько она ниже середины доски. */
const TROPHIES: Record<RegionId, { art: string; w: number; lore: LoreId; text?: string; glow?: string }> = {
  kharkiv: { art: 'trophy_concrete', w: 90, lore: 'concrete', text: DECOR_TEXTS.concrete },
  zaporizhzhia: { art: 'trophy_cherries', w: 68, lore: 'cherries' },
  kherson: { art: 'trophy_raccoon', w: 86, lore: 'raccoon', text: DECOR_TEXTS.home },
  donetsk: { art: 'trophy_salt', w: 68, lore: 'salt', text: DECOR_TEXTS.salt, glow: DECOR_TEXTS.soledar },
  luhansk: { art: 'trophy_marmot', w: 50, lore: 'marmot' },
  crimea: { art: 'cafe_table', w: 74, lore: 'yalta', text: DECOR_TEXTS.yalta },
};
/** Где висит полка и на какой высоте стоят вещи. Место на ней — это 93 точки. */
const SHELF: Spot = [464, -392, 584];
const SHELF_TOP = -448;
const SHELF_STEP = 93;

/** Двери Арестовича, от дальней к ближней. Последняя открыта. */
const EXITS: readonly (readonly [at: Spot, phone?: Spot])[] = [[[424, 346, 64]], [[500, 356, 78]], [[590, 372, 94]], [[706, 396, 140], [706, 392, 180]]];

/** Что есть у сцены, кроме уровней её строк. */
interface Extra {
  /** Дома «Династії» по порядку: опечатан или ещё нет. */
  houses: readonly boolean[];
  /** Сколько областей вернули. */
  regions: number;
  /** Сколько четвертей пути до следующего героя пройдено. */
  quarters: number;
  /** Сколько минут партнери уже глубоко занепокоєні. −1 — ещё нет. */
  worry: number;
}

/** n — уровень строки. */
const ROOMS: Record<SceneId, (n: Levels, extra: Extra) => Maybe[]> = {
  // Будка становится штабом, кот сдаётся, сыр растёт, а пёс идёт на выборы. Нюх находит міни, и не только в поле.
  // Награды настоящие, по одной за четверть пути.
  patron: (n, { quarters }) => {
    const house = rung(n('auto'), [8, 16, 30, 60]);
    const cheese = rung(n('click'), [4, 10, 20, 35, 70, 100]);
    const cat = rung(n('crit'), [2, 4, 7, 10]);
    const vote = rung(n('click'));
    const mina = rung(n('auto'));
    return [
      quarters > 0 && { id: 'board', art: `board_${quarters}`, lore: 'awards', at: [604, 176, 330], inside: true },
      vote > 0 && { id: 'vote', art: `vote_${vote}`, lore: 'vote', at: by(vote, [[-520, 340, 200], [-517, 340, 220], [-460, 340, 300]] as Spot[]), shade: by(vote, [0.3, 0.9, 0.4]), inside: true },
      // На телефоне намет не поместится: сначала картонка, потом сразу білборд. Столбы уходят за трибуну, на компьютере — за будку.
      vote > 0 && { id: 'vote_far', art: vote > 2 ? 'vote_3' : 'vote_1', lore: 'vote', perch: vote > 2 ? [0.5, 0.52, -0.52] : [0.36, 0.34, -0.21] },
      { id: 'house', art: by(house + 1, ['doghouse_1', 'hq_2', 'hq_3', 'hq_4']), lore: 'sapper', at: [by(house + 1, [-560, -580, -590, -590]), 520, by(house + 1, [280, 370, 350, 370, 400])], phone: [-345, 12, by(house + 1, [190, 240, 240, 260, 290])], shade: 0.9, inside: true },
      cheese > 0 && { id: 'cheese', art: `cheese_${Math.min(cheese, 4)}`, lore: 'cheese', at: [-385, 12, by(cheese, [120, 150, 180, 200, 215, 230])], phone: [742, 560, by(cheese, [140, 175, 205, 230])] },
      mina > 0 && { id: 'mina', art: `mina_${mina}`, near: true, at: by(mina, [[610, 590, 240], [606, 590, 310], [606, 590, 310]] as Spot[]), shade: 0.9, inside: true },
      cat > 0 && { id: 'cat', art: by(cat, ['cat_peek', 'cat_2', 'cat_3', 'cat_4']), table: [0.6, by(cat, [0.27, 0.3, 0.28, 0.37])] },
    ];
  },

  // Фліпчарт — это сама трибуна, стрелку с него рисует ui/arrow.ts. Дверь за каждый стрим, до тридцать третьей.
  arestovych: (n) => {
    const corner = n('offline');
    const calm = rung(n('crit'), [3, 8]);
    const last = Math.min(n('auto'), 33);
    return [
      ...EXITS.map(([at, phone], i): Maybe => {
        const number = last - EXITS.length + 1 + i, open = i === EXITS.length - 1;
        return number > 0 && { id: `exit_${i}`, art: open ? 'exit_open' : 'exit_shut', lore: 'exits', at, phone, text: String(number), quiet: !open, inside: open };
      }),
      corner > 0 && { id: 'corner', art: `corner_${corner}`, lore: 'stream', at: by(corner, [[-610, 556, 118], [-582, 560, 390], [-584, 566, 398]] as Spot[]), phone: by(corner, [[-300, 40, 90], [-330, 40, 260], [-330, 40, 280]] as Spot[]), shade: 0.9, inside: true },
      calm > 0 && { id: 'drops', art: `drops_${calm}`, lore: 'calm', at: by(calm, [[570, 650, 250], [530, 652, 240]] as Spot[]), phone: [742, 660, by(calm, [170, 180])], shade: by(calm, [0.9, 0.8]), inside: true },
      { id: 'calendar', art: `calendar_${n('dash') + 1}`, lore: 'horizon', table: [0.52, by(n('dash') + 1, [0.32, 0.374, 0.374])] },
    ];
  },

  // Стопка «дуже» растёт вверх, карты приходят по две, в кресле каждый раз новый гость.
  zelensky: (n) => {
    const very = rung(n('crit'), [2, 4, 6, 8, 9, 10]);
    const cards = rung(n('crit'), CRITS);
    const meet = rung(n('auto'));
    const nest = rung(n('point'));
    const decree = rung(n('click'));
    return [
      { id: 'wardrobe', art: `wardrobe_${n('dash') + 1}`, lore: 'suit', at: by(n('dash') + 1, [[-590, 250, 290], [-590, 250, 290], [-580, 270, 190]] as Spot[]), shade: 0.8, inside: true },
      nest > 0 && { id: 'nest', art: `flamingo_${nest}`, lore: 'flamingo', at: by(nest, [[640, 320, 170], [640, 330, 190], [650, 330, 250]] as Spot[]), phone: by(nest, [[690, 380, 160], [690, 380, 180], [690, 390, 220]] as Spot[]), shade: 0.8, inside: true },
      meet > 0 && { id: 'meet', art: `meet_${meet}`, lore: 'meeting', at: [-651, 566, 270], shade: 0.95, inside: true },
      decree > 0 && { id: 'decree', art: `parade_${decree}`, lore: 'parade', at: by(decree, [[664, 640, 170], [664, 640, 200], [664, 640, 200]] as Spot[]), shade: 0.8, inside: true },
      n('guest') > 0 && { id: 'guest', art: 'patron_idle', lore: 'medal', near: true, table: [-0.74, 0.35, -0.56] },
      ...Array.from({ length: very ? very + 1 : 0 }, (_, i): Prop => ({
        id: `very_${i}`, art: 'plaque', lore: 'potuzhno', table: [-0.62, 0.27, i * 0.092], text: i === 0 ? DECOR_TEXTS.potuzhno : i === very ? DECOR_TEXTS.veryBig : DECOR_TEXTS.very,
      })),
      cards > 0 && { id: 'cards', art: `cards_${cards}`, lore: 'cards', table: [0.6, 0.38] },
    ];
  },

  // Гость один на все кресла, на ушах локшина, графік довіри перевернули, донат полетів. Каналов больше, а новость и ведущая те же,
  // и за вікном все добре.
  marathon: (n) => {
    const seats = rung(n('auto'));
    const noodles = rung(n('click'));
    const trust = rung(n('crit'), CRITS);
    const donat = rung(n('volunteer'));
    const channels = n('dash');
    return [
      { id: 'window', art: `wallpaper_${channels + 1}`, at: [-452, -196, 350], phone: [400, -262, 260], inside: true },
      channels > 0 && { id: 'tv_1', art: 'host_head', lore: 'channel', tv: true, at: [560, -330, 200] },
      channels > 1 && { id: 'tv_2', art: 'host_head', lore: 'channel', tv: true, at: [350, -400, 170] },
      { id: 'vending', art: `vending_${channels + 1}`, lore: 'channel', at: [690, 128, 205], shade: 0.9, inside: true },
      { id: 'seats', art: `seats_${seats}`, lore: 'guests', at: [622, 320, 360], phone: [742, 640, 215], shade: 0.95, inside: true },
      n('guest') > 0 && { id: 'guest', art: 'chair_arestovych', lore: 'adviser', at: [-600, 540, 250], shade: 0.9 },
      trust > 0 && { id: 'trust', art: `trust_${trust}`, lore: 'poll', at: by(trust, [[686, 640, 176], [686, 640, 180], [684, 640, 200]] as Spot[]), shade: 0.8, inside: true },
      noodles > 0 && { id: 'noodles', art: `noodles_${noodles}`, lore: 'noodles', table: [-0.62, by(noodles, [0.4, 0.4, 0.5])] },
      donat > 0 && { id: 'donat', art: `donat_${donat}`, lore: 'satellite', table: [0.62, by(donat, [0.3, 0.42, 0.46])] },
    ];
  },

  // ТЦК стоит прямо на дороге, трибуны нет. Сколько места осталось вокруг, решает образ: 0 — один сбоку от прибора,
  // 1 — двое перед своим бусом, 2 — полиция на двух машинах.
  tck: (n) => {
    const look = n('dash');
    const line = rung(n('auto'), MANY);
    const phone = rung(n('click'));
    const fit = rung(n('crit'), CRITS);
    const cake = n('support') ? n('guest') + 1 : 0;
    // Очередь бусов, по порядку покупки. С 70 уровня подъезжает ближний, а хвост уходит до горизонта.
    const queue = QUEUE[look]!.slice(0, line + Math.max(0, line - 4))
      .map(([at, phone], i): Prop => ({ id: `bus_${i}`, art: 'bus_front', lore: 'bus', at, phone }))
      .sort((a, b) => a.at![1] - b.at![1]);
    const [posterAt, posterText] = by(Math.max(look, 1), [[[640, 20, 300], DECOR_TEXTS.choose], [[618, 80, 350], DECOR_TEXTS.chosen]] as [Spot, string][]);
    const signAt = by(look + 1, [[-430, -330, 320], [0, -305, 250], [-490, -335, 290]] as Spot[]);
    return [
      n('support') ? { id: 'sign', art: 'signboard_2', lore: 'discount', at: [signAt[0], signAt[1], signAt[2] * 1.08], phone: look ? undefined : [400, -290, 350] }
        : { id: 'sign', art: 'signboard', lore: 'support', at: signAt, phone: look ? undefined : [400, -290, 330], text: DECOR_TEXTS.tck, dim: true },
      look ? { id: 'poster', art: 'billboard', lore: 'choose', at: posterAt, text: posterText } : { id: 'poster', art: 'poster', lore: 'concert', at: [470, 250, 150], shade: 0.5 },
      ...(look === 2 ? queue : []),
      look === 1 && { id: 'van', art: 'tck_van', lore: 'bus', at: [30, 560, 1640], phone: [40, 600, 1700] },
      look === 2 && { id: 'car_left', art: 'tck_police_left', at: [-540, 545, 480], phone: [-600, 640, 640] },
      look === 2 && { id: 'car_right', art: 'tck_police_right', at: [540, 545, 480], phone: [620, 640, 640] },
      ...(look === 2 ? [] : queue),
      phone > 0 && { id: 'reserve', art: `reserve_${phone}`, lore: 'reserve', near: true, at: by(phone, [[-690, 560, 150], [-650, 560, 228], [-690, 560, 158]] as Spot[]), phone: by(phone, [[-650, 780, 170], [-610, 780, 270], [-650, 780, 190]] as Spot[]), shade: 0.8, inside: true },
      n('guest') > 0 && { id: 'guest', art: 'host_idle', lore: 'trust', near: true, at: look ? [-452, 655, 220] : [392, 606, 205] },
      cake > 0 && { id: 'cake', art: `cake_${cake}`, lore: 'cake', near: true, at: [430, 660, by(cake, [150, 150])], shade: 0.9 },
      fit > 0 && { id: 'fit', art: `fit_${fit}`, lore: 'fit', near: true, at: by(fit, [[660, 650, 130], [650, 650, 220], [640, 650, 290]] as Spot[]), shade: 0.9, inside: true },
      n('bodycam') > 0 && { id: 'bodycam', art: 'bodycam', lore: 'camera', table: [-0.42, 0.15, -0.34] },
    ];
  },

  // Одно рукопожатие на годы, один транш на улитке, пакет с пакетами и самолёт, который надо собрать самому.
  // Занепокоєння покупают один раз, поэтому дальше двери и рамки меняются сами, по очереди.
  partners: (n, { worry }) => {
    const visit = rung(n('crit'), CRITS);
    const snail = rung(n('auto'), MANY.slice(0, 4));
    const jet = rung(n('click'));
    const door = rung(worry, [0, 3, 6]);
    const frames = rung(worry, [1.5, 4.5, 7.5]);
    const look = by(n('dash', 'zelensky') + 1, ['zelensky_idle', 'zelensky_polo_idle', 'zelensky_notsuit_idle']);
    return [
      // На телефоне стена одна: картину сменяет рамка.
      visit > 0 && { id: 'visit', art: `visit_${visit}`, at: [-446, -228, 300], phone: frames ? undefined : [620, -366, 240], inside: true },
      frames > 0 && { id: 'frames', art: `frames_${frames}`, lore: 'frame', at: [570, -170, 320], phone: [620, -368, 260], inside: true },
      n('guest') > 0 && { id: 'guest', art: look, lore: 'thanks', at: [-524, 330, 190], phone: [345, 45, 220], shade: 0.45 },
      door > 0 && { id: 'door', art: `door_${door}`, lore: 'nato', at: by(door, [[650, 330, 200], [642, 330, 270], [642, 330, 270]] as Spot[]), phone: by(door, [[742, 340, 150], [742, 340, 200], [742, 340, 200]] as Spot[]), shade: 0.9, inside: true },
      jet > 0 && { id: 'jet', art: `gripen_${jet}`, lore: 'jet', at: by(jet, [[-616, 572, 310], [-616, 572, 320], [-634, 568, 296]] as Spot[]), shade: 0.95, inside: true },
      snail > 0 && { id: 'snail', near: true, art: by(snail, ['snail', 'snail', 'snail_3', 'snail_4']), lore: by(snail, ['shells', 'shells', 'shells', 'frozen'] as const), at: [by(snail, [560, 580, 600, 610]), 650, by(snail, [180, 250, 230, 300])], phone: by(snail, [[740, 560, 130], [740, 570, 170], [740, 580, 170], [740, 605, 200]] as Spot[]), shade: 0.9, inside: true },
      n('dash') > 0 && { id: 'bag', art: `bag_${n('dash')}`, lore: 'packages', table: [-0.6, by(n('dash'), [0.27, 0.33])] },
    ];
  },

  // Двор сначала пустой. Стиралка, киоск и ворожка приходят с папками, отданный НАБУ дом стоит опечатанный. Ворота, розпил и потоки
  // растут с покупками. Дома видно за воротами.
  mindich: (n, { houses }) => {
    const gates = rung(n('click'), LATE);
    const saw = rung(n('auto'), LATE);
    const flow = rung(n('crit'), CRITS);
    const oracle = rung(n('dynasty'), [1, 3, 5]);
    const PLOTS: [Spot, Spot][] = [
      [[-530, 0, 240], [-360, -80, 320]], [[530, 20, 260], [325, -80, 340]], [[-575, 140, 210], [730, 330, 230]],
      [[690, 160, 250], [580, -80, 270]], [[-345, -4, 150], [-235, -80, 190]],
    ];
    return [
      ...houses.map((sealed, i): Prop => ({ id: `house_${i}`, art: `house_${i + 1}`, lore: 'dynasty', at: PLOTS[i]![0], phone: PLOTS[i]![1], sealed })),
      gates > 0 && { id: 'gates', art: `gates_${gates}`, lore: 'gates', at: by(gates, [[620, 200, 250], [620, 200, 250], [620, 200, 330]] as Spot[]), shade: 0.95, inside: true },
      n('guest') > 0 && { id: 'guest', art: 'bus_front', lore: 'late', at: [-440, 250, 150], phone: [-345, 90, 240] },
      n('carthage') > 0 && { id: 'bank', art: `kiosk_${n('carthage')}`, lore: 'bank', at: [-548, 360, by(n('carthage'), [190, 195, 180])], phone: [742, 140, by(n('carthage'), [200, 205, 205])], shade: 0.8, inside: true },
      flow > 0 && { id: 'flow', art: `flow_${flow}`, lore: 'laundry', at: [616, 392, by(flow, [300, 330, 340])], shade: 0.95, inside: true },
      n('midas') > 0 && { id: 'laundry', art: `laundry_${n('midas')}`, lore: 'wash', at: [-636, 570, by(n('midas'), [170, 270, 270])], phone: [742, 740, by(n('midas'), [130, 210, 210])], shade: 0.85, inside: true },
      oracle > 0 && { id: 'oracle', art: `oracle_${oracle}`, lore: 'oracle', near: true, at: by(oracle, [[540, 652, 200], [534, 652, 270], [530, 652, 260]] as Spot[]), perch: [0.648, by(oracle, [0.26, 0.33, 0.3]), 0.19], shade: 0.9 },
      saw > 0 && { id: 'saw', art: `saw_${saw}`, lore: 'saw', near: true, at: by(saw, [[-398, 652, 220], [-394, 652, 250], [-394, 652, 280]] as Spot[]), shade: 0.9 },
    ];
  },

  // Кордон двигают бобры, трактор тянет трофей всё больше, бавовна растёт. За область на полку встаёт трофей, а на колію — поезд.
  border: (n, { regions }) => {
    const beavers = rung(n('click'), [5, 12, 18, 25]);
    const tow = rung(n('auto'), LATE);
    const cotton = rung(n('crit'), CRITS);
    return [
      { id: 'field', art: 'map_field', at: [0, 1000, 3200], phone: [0, 1560, 6400] },
      regions > 0 && { id: 'shelf', art: 'shelf', at: SHELF, inside: true },
      ...REGIONS.slice(0, regions).map(({ id }, i): Prop => {
        const { w, ...thing } = TROPHIES[id];
        return { id: `trophy_${id}`, ...thing, at: [SHELF[0] + (i - 2.5) * SHELF_STEP, SHELF_TOP, w], on: SHELF, tag: REGION_TEXTS[id].title };
      }),
      regions > 0 && { id: 'train', art: 'map_train', lore: 'ticket', at: [-530, 474, 186], text: DECOR_TEXTS.ticket, shade: 0.8 },
      cotton > 0 && { id: 'cotton', art: `cotton_${cotton}`, lore: 'cotton', at: [by(cotton, [600, 588, 592]), 486, by(cotton, [100, 158, 178])], phone: [by(cotton, [796, 776, 770]), 458, by(cotton, [88, 142, 150])], shade: by(cotton, [0.6, 0.45, 0.4]) },
      cotton > 1 && { id: 'no_smoking', art: 'no_smoking', lore: 'cotton', at: [722, 500, 92], text: DECOR_TEXTS.noSmoking, shade: 0.3, inside: true },
      beavers > 0 && { id: 'beavers', art: by(beavers, ['map_post', 'beaver_push', 'beaver_team', 'beaver_break']), lore: 'beavers', at: [by(beavers, [-610, -642, -650, -645]), 578, by(beavers, [110, 182, 276, 212])], phone: [by(beavers, [720, 746, 694, 746]), by(beavers, [560, 596, 596, 596]), by(beavers, [92, 176, 300, 190])], shade: 0.86 },
      tow > 0 && { id: 'tow', art: by(tow, ['map_tractor', 'tow_ship', 'tow_bridge']), lore: by(tow, ['tank', 'ship', 'bridge'] as const), at: [636, 648, by(tow, [310, 304, 326])], phone: [730, 712, by(tow, [264, 274, 290])], text: tow > 1 ? undefined : DECOR_TEXTS.declare, shade: 0.94, inside: true },
    ];
  },
};

const onlyReal = (props: Maybe[]) => props.filter((prop): prop is Prop => !!prop);

/** Сколько четвертей пути до следующего героя пройдено. Открыли его — все четыре. */
function quartersOf(state: GameState, index: number): number {
  const goal = SCENES[index]!.next, scene = state.scenes[index];
  if (!goal || !scene || state.scenes.length > index + 1) return 4;
  return Math.min(3, Math.floor((scene.earned / unit(index) / goal.price) * 4));
}

/** Все вещи сцены, от дальних к ближним. */
export function decorOf(state: GameState, index: number): Prop[] {
  const own = SCENES[index]!.id;
  const n: Levels = (kind, id = own) => {
    const scene = state.scenes[SCENES.findIndex((def) => def.id === id)];
    return scene ? level(scene, kind) : 0;
  };
  const houses = state.cases.items.filter(({ kind }) => kind === 'dynasty').map(({ status }) => status === 'seized');
  const { worriedAt, seconds } = state.stats;
  // Купили ещё до того, как двери и рамки появились: ждать заново незачем.
  const worry = n('concern') ? (seconds - (worriedAt ?? -Infinity)) / 60 : -1;
  return onlyReal(ROOMS[own](n, { houses, regions: state.regions, quarters: quartersOf(state, index), worry }));
}

/** Какие картинки понадобятся сцене, пока её прокачивают до уровня top. Их грузят заранее. */
export function artsOf(index: number, top = TOP): Set<string> {
  const { id, rows, podium } = SCENES[index]!;
  const names = new Set<string>(podium === 'safe' ? Object.keys(SAFE_BITS) : []);
  // На каждой ступени картинки свои, поэтому складываются все.
  for (let step = 0; step <= top; step++) {
    const n: Levels = (kind, scene = id) => {
      // В каком образе придёт гость, заранее не известно, зато его портрет уже на экране.
      const row = scene === id && rows.find((own) => own.kind === kind);
      return row ? Math.min(step, maxLevel(row)) : 0;
    };
    const extra = { houses: Array<boolean>(n('dynasty')).fill(false), regions: Math.min(step, REGIONS.length), quarters: Math.min(step, 4), worry: step };
    for (const { art } of onlyReal(ROOMS[id](n, extra))) names.add(art);
  }
  return names;
}

/** Докуда доползла стрелка Арестовича: 0 — её ещё нет. */
export function arrowOf(state: GameState, index: number): number {
  return SCENES[index]!.id === 'arestovych' ? rung(level(state.scenes[index]!, 'click'), ARROW) : 0;
}
