// Что стоит вокруг героя. Вещи приходят с покупками: на 1, 5, 10 и 15 уровне, а на 50 и 100 приходит большое,
// для тех, кто вернулся к старому герою. Здесь только что и где, расставляет их ui/decor.ts.
import { maxLevel } from '../game/economy.ts';
import { level, type GameState } from '../game/state.ts';
import { SCENES, type RowKind, type SceneId } from './scenes.ts';
import { DECOR_TEXTS } from './texts.ts';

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
  /** Вместо этого на крышке трибуны, перед героем: середина, ширина и высота над крышкой в долях прибора. */
  table?: readonly [x: number, w: number, up?: number];
  /** Стоит перед героем, а не за его спиной. */
  near?: boolean;
  flip?: boolean;
  /** Слова на табличке. glow — та их часть, что светится. */
  text?: string;
  glow?: string;
  /** Свет ещё не включили. */
  dim?: boolean;
  /** Лицо в телевизоре. */
  tv?: boolean;
  /** Поверх лента и печать. */
  sealed?: boolean;
}

/** Уровни, на которых что-то появляется. */
export const RUNGS = [1, 5, 10, 15, 50, 100];
/** У крита уровней всего десять, поэтому и ступени чаще. */
const CRITS = [1, 3, 5, 7, 9, 10];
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

/** n — уровень строки, houses — дома «Династії» по порядку: опечатан или ещё нет. */
const ROOMS: Record<SceneId, (n: Levels, houses: boolean[]) => Maybe[]> = {
  // Будка становится особняком, заначка сыра растёт, на «гав» выглядывают коты.
  patron: (n) => {
    const house = rung(n('click'), [5, 10, 15, 50]) + 1;
    const cheese = rung(n('auto'));
    const bark = rung(n('crit'), CRITS);
    return [
      { id: 'house', art: `doghouse_${Math.min(house, 4)}`, at: [by(house, [-530, -535, -545, -560, -580]), 400, by(house, [290, 320, 370, 410, 460])], phone: [-345, 12, by(house, [190, 200, 220, 240, 270])] },
      n('click') >= 100 && { id: 'car', art: 'rich_car', at: [-525, 560, 280] },
      cheese > 4 && { id: 'cheese_right', art: 'cheese_4', at: [345, 40, 420], phone: [330, 12, 300] },
      cheese > 5 && { id: 'cheese_left', art: 'cheese_4', at: [-330, 40, 420], phone: [-200, 12, 300] },
      cheese > 0 && { id: 'cheese', art: `cheese_${Math.min(cheese, 4)}`, at: [590, 430, by(cheese, [200, 260, 320, 380])], phone: [742, 560, by(cheese, [140, 175, 205, 230])] },
      bark > 0 && { id: 'cat_1', art: 'cat_peek', table: [0.62, 0.24] },
      bark > 1 && { id: 'cat_2', art: 'cat_peek', table: [-0.62, 0.22], flip: true },
      bark > 2 && { id: 'cat_3', art: 'cat_peek', table: [0.38, 0.18], flip: true },
      bark > 3 && { id: 'cat_4', art: 'cat_peek', table: [-0.38, 0.17] },
      // На крыше: она у каждой будки на своей высоте.
      bark > 4 && { id: 'cat_roof', art: 'cat_peek', at: [by(house, [-530, -535, -545, -560, -580]), by(house, [165, 110, 125, 55, 10]), 150] },
    ];
  },

  // Стрелку с фліпчарта рисует ui/arrow.ts. Стрим обрастает светом, камерой, чашками и котом.
  arestovych: (n) => {
    const stream = rung(n('auto'));
    return [
      n('click') > 0 && { id: 'flipchart', art: 'flipchart', at: [-505, 330, 330], phone: [-335, 40, 220] },
      stream > 4 && { id: 'lamp_2', art: 'stream_lamp', at: [-590, 540, 210] },
      stream > 0 && { id: 'lamp', art: 'stream_lamp', at: [590, 420, 250], phone: [355, 40, 150] },
      stream > 1 && { id: 'camera', art: 'stream_camera', at: [715, 520, 230], phone: [450, 40, 135] },
      stream > 5 && { id: 'camera_2', art: 'stream_camera', at: [500, 560, 220], phone: [742, 650, 200], flip: true },
      stream > 2 && { id: 'cups', art: 'stream_cups', table: [0.62, 0.13] },
      stream > 3 && { id: 'cat', art: 'stream_cat', table: [-0.58, 0.3] },
    ];
  },

  // Табличка «Дуже» растёт вверх, рядом пункт незламності.
  zelensky: (n) => {
    const very = rung(n('crit'), CRITS);
    const warm = rung(n('point'));
    return [
      warm > 4 && { id: 'tent_2', art: 'nezl_tent', at: [-545, 250, 330] },
      warm > 0 && { id: 'tent', art: 'nezl_tent', at: [615, 360, 320], phone: [738, 500, 230] },
      warm > 3 && { id: 'stove', art: 'nezl_stove', at: [-470, 430, 170] },
      warm > 1 && { id: 'kettle', art: 'nezl_kettle', at: [500, 530, 220], phone: [450, 12, 165] },
      warm > 2 && { id: 'generator', art: 'nezl_generator', at: [690, 580, 210], phone: [742, 640, 150] },
      warm > 5 && { id: 'tent_3', art: 'nezl_tent', at: [520, 660, 250], flip: true },
      n('guest') > 0 && { id: 'guest', art: 'patron_idle', at: [-560, 570, 270], phone: [275, 150, 200] },
      ...Array.from({ length: very ? very + 1 : 0 }, (_, i): Prop => ({
        id: `very_${i}`, art: 'plaque', table: [-0.62, 0.27, i * 0.092], text: i === 0 ? DECOR_TEXTS.potuzhno : i === very ? DECOR_TEXTS.veryBig : DECOR_TEXTS.very,
      })),
    ];
  },

  // Гость садится на все три кресла, волонтеры приносят своё, на экранах всё чаще одно лицо.
  marathon: (n) => {
    const guest = rung(n('auto'));
    const help = rung(n('volunteer'));
    const channels = n('dash');
    const chair = (i: number, at: Spot, phone: Spot): Prop =>
      ({ id: `chair_${i}`, art: guest >= i ? `chair_${i}` : 'chair_empty', at, phone });
    return [
      channels > 0 && { id: 'tv_1', art: 'host_idle', tv: true, at: [-520, -330, 180], phone: [330, -420, 150] },
      channels > 0 && { id: 'tv_2', art: 'host_idle', tv: true, at: [560, -330, 200], phone: [530, -420, 150] },
      channels > 1 && { id: 'tv_3', art: 'host_idle', tv: true, at: [-345, -400, 150] },
      channels > 1 && { id: 'tv_4', art: 'host_idle', tv: true, at: [350, -400, 170] },
      channels > 1 && { id: 'tv_5', art: 'host_idle', tv: true, at: [-530, -160, 160], phone: [730, -420, 150] },
      channels > 1 && { id: 'tv_6', art: 'host_idle', tv: true, at: [600, -150, 170] },
      chair(1, [460, 270, 144], [285, 25, 160]),
      chair(2, [584, 270, 144], [425, 25, 160]),
      chair(3, [708, 270, 144], [565, 25, 160]),
      help > 1 && { id: 'net', art: 'help_net', at: [680, 460, 190] },
      n('guest') > 0 && { id: 'guest', art: 'chair_arestovych', at: [-500, 440, 230], phone: [-335, 90, 190] },
      help > 0 && { id: 'boxes', art: 'help_boxes', at: [470, 480, 170], phone: [738, 410, 170] },
      help > 2 && { id: 'pickup', art: 'help_pickup', at: [580, 660, 250], phone: [740, 650, 205] },
      help > 3 && { id: 'drones', art: 'help_drones', at: [-520, 590, 250] },
    ];
  },

  // ТЦК стоит прямо на дороге, трибуны нет. Сколько места осталось вокруг, решает образ: 0 — один сбоку от прибора,
  // 1 — двое перед своим бусом, 2 — полиция на двух машинах.
  tck: (n) => {
    const look = n('dash');
    const line = rung(n('auto'));
    // Очередь бусов, по порядку покупки. С 50 уровня подъезжает ближний, а хвост уходит до горизонта.
    const queue = QUEUE[look]!.slice(0, line + Math.max(0, line - 4))
      .map(([at, phone], i): Prop => ({ id: `bus_${i}`, art: 'bus_front', at, phone }))
      .sort((a, b) => a.at![1] - b.at![1]);
    const [posterAt, posterText] = by(Math.max(look, 1), [[[640, 20, 300], DECOR_TEXTS.choose], [[618, 80, 350], DECOR_TEXTS.chosen]] as [Spot, string][]);
    return [
      { id: 'sign', art: 'signboard', at: by(look + 1, [[-430, -330, 320], [0, -305, 250], [-490, -335, 290]] as Spot[]), phone: look ? undefined : [400, -290, 330], text: DECOR_TEXTS.tck, glow: n('support') ? DECOR_TEXTS.sp : undefined, dim: !n('support') },
      look > 0 && { id: 'poster', art: 'billboard', at: posterAt, text: posterText },
      ...(look === 2 ? queue : []),
      look === 1 && { id: 'van', art: 'tck_van', at: [30, 560, 1640], phone: [40, 600, 1700] },
      look === 2 && { id: 'car_left', art: 'tck_police_left', at: [-540, 545, 480], phone: [-600, 640, 640] },
      look === 2 && { id: 'car_right', art: 'tck_police_right', at: [540, 545, 480], phone: [620, 640, 640] },
      ...(look === 2 ? [] : queue),
      n('guest') > 0 && { id: 'guest', art: 'host_idle', near: true, at: look ? [-500, 655, 220] : [400, 655, 205] },
      n('crit') > 4 && { id: 'plan', art: 'reports', near: true, at: [look ? 400 : -545, 650, by(rung(n('crit'), CRITS) - 2, [130, 150, 170, 190])] },
      n('bodycam') > 0 && { id: 'bodycam', art: 'bodycam', table: [-0.42, 0.15, -0.34] },
    ];
  },

  // Стена рукопожатий, транши на улитках, пакет в пакете.
  partners: (n) => {
    const photos = rung(n('crit'), CRITS);
    const snails = rung(n('auto'));
    const look = by(n('dash', 'zelensky') + 1, ['zelensky_idle', 'zelensky_polo_idle', 'zelensky_notsuit_idle']);
    return [
      photos > 0 && { id: 'photo_1', art: 'photo_1', at: [-525, -300, 210], phone: [330, -440, 170] },
      photos > 1 && { id: 'photo_2', art: 'photo_2', at: [600, -330, 170], phone: [500, -400, 120] },
      photos > 2 && { id: 'photo_3', art: 'photo_3', at: [630, -120, 230], phone: [680, -430, 170] },
      photos > 3 && { id: 'photo_4', art: 'photo_4', at: [-545, -90, 160] },
      photos > 4 && { id: 'photo_5', art: 'photo_2', at: [-345, -420, 120], flip: true },
      photos > 5 && { id: 'photo_6', art: 'photo_1', at: [390, -400, 180], flip: true },
      // Стоит за трибуной, ноги за крышкой.
      n('guest') > 0 && { id: 'guest', art: look, at: [-345, 75, 240], phone: [-340, 160, 220] },
      n('dash') > 0 && { id: 'bag', art: `bag_${n('dash')}`, at: [-505, 470, by(n('dash'), [210, 270])], phone: [740, 560, by(n('dash'), [160, 205])] },
      n('click') > 4 && { id: 'reports', art: 'reports', at: [600, 440, by(rung(n('click')) - 1, [170, 200, 230, 260])] },
      snails > 4 && { id: 'snail_big', art: 'snail', at: [650, 600, 240], flip: true },
      snails > 5 && { id: 'snail_huge', art: 'snail', at: [-550, 600, 270] },
      snails > 0 && { id: 'snail_1', art: 'snail', table: [0.64, 0.2] },
      snails > 1 && { id: 'snail_2', art: 'snail', table: [0.42, 0.17] },
      snails > 2 && { id: 'snail_3', art: 'snail', table: [-0.66, 0.19] },
      snails > 3 && { id: 'snail_4', art: 'snail', table: [-0.44, 0.16] },
    ];
  },

  // Двор сначала пустой. Дома и золото приходят с покупками, а отданный НАБУ дом стоит опечатанный.
  mindich: (n, houses) => {
    const gate = rung(n('click'));
    const share = rung(n('auto'));
    const cash = rung(n('crit'), CRITS);
    const PLOTS: [Spot, Spot][] = [
      [[-495, 0, 290], [-360, -80, 320]], [[555, 40, 320], [325, -80, 340]], [[-540, 290, 290], [730, 330, 230]],
      [[640, 250, 310], [580, -80, 270]], [[-300, 0, 180], [-235, -80, 190]],
    ];
    return [
      ...houses.map((sealed, i): Prop => ({ id: `house_${i}`, art: `house_${i + 1}`, at: PLOTS[i]![0], phone: PLOTS[i]![1], sealed })),
      gate > 2 && { id: 'toilet', art: 'rich_toilet', at: [-600, 460, 170] },
      cash > 3 && { id: 'safe', art: 'rich_safe', at: [-455, 460, 170] },
      cash > 0 && { id: 'cash', art: 'rich_cash', at: [570, 420, 240], phone: [738, 455, 200] },
      gate > 3 && { id: 'yacht', art: 'rich_yacht', at: [712, 392, 150] },
      gate > 1 && { id: 'lion_1', art: 'rich_lion', at: [-540, 590, 150] },
      gate > 1 && { id: 'lion_2', art: 'rich_lion', at: [470, 590, 150], flip: true },
      cash > 1 && { id: 'bars', art: 'rich_bars', at: [690, 520, 200] },
      cash > 2 && { id: 'chest', art: 'rich_chest', at: [610, 630, 200] },
      gate > 4 && { id: 'car', art: 'rich_car', at: [-480, 660, 280] },
      share > 0 && { id: 'champagne', art: 'rich_champagne', table: [0.36, 0.13] },
      share > 1 && { id: 'ring', art: 'rich_ring', table: [-0.42, 0.17] },
      share > 2 && { id: 'crown', art: 'rich_crown', table: [-0.66, 0.2] },
      share > 3 && { id: 'vase', art: 'rich_vase', at: [430, -5, 110] },
      n('guest') > 0 && { id: 'guest', art: 'bus_front', at: [-440, 170, 270], phone: [-345, 90, 240] },
    ];
  },

  // Перед картой поле: по нему трактора тянут трофеи к трибуне, на меже встают столбы, а на 100 уровне приходит поезд.
  border: (n) => {
    const tractors = rung(n('auto'));
    const posts = rung(n('click'));
    return [
      { id: 'field', art: 'map_field', at: [0, 1000, 3200] },
      posts > 5 && { id: 'train', art: 'map_train', at: [662, 500, 230] },
      posts > 0 && { id: 'post_1', art: 'map_post', at: [-440, 480, 104], phone: [585, 12, 80] },
      posts > 2 && { id: 'post_2', art: 'map_post', at: [-535, 474, 104] },
      posts > 3 && { id: 'post_3', art: 'map_post', at: [440, 480, 104], flip: true },
      posts > 4 && { id: 'post_4', art: 'map_post', at: [535, 474, 104], flip: true },
      tractors > 0 && { id: 'tractor_1', art: 'map_tractor', at: [-520, 562, 262], phone: [-345, 14, 235] },
      tractors > 1 && { id: 'tractor_2', art: 'map_tractor', at: [535, 562, 270], flip: true },
      tractors > 2 && { id: 'tractor_3', art: 'map_tractor', at: [-490, 655, 262] },
      tractors > 3 && { id: 'tractor_4', art: 'map_tractor', at: [540, 655, 280], flip: true },
    ];
  },
};

const onlyReal = (props: Maybe[]) => props.filter((prop): prop is Prop => !!prop);

/** Все вещи сцены, от дальних к ближним. */
export function decorOf(state: GameState, index: number): Prop[] {
  const own = SCENES[index]!.id;
  const n: Levels = (kind, id = own) => {
    const scene = state.scenes[SCENES.findIndex((def) => def.id === id)];
    return scene ? level(scene, kind) : 0;
  };
  const houses = state.cases.items.filter(({ kind }) => kind === 'dynasty').map(({ status }) => status === 'seized');
  return onlyReal(ROOMS[own](n, houses));
}

/** Какие картинки понадобятся сцене, пока её прокачивают до уровня top. Их грузят заранее. */
export function artsOf(index: number, top = Math.max(...RUNGS)): Set<string> {
  const { id, rows } = SCENES[index]!;
  const names = new Set<string>();
  // На каждой ступени картинки свои, поэтому складываются все.
  for (const step of [0, ...CRITS, ...RUNGS].filter((lvl) => lvl <= top)) {
    const n: Levels = (kind, scene = id) => {
      // В каком образе придёт гость, заранее не известно, зато его портрет уже на экране.
      const row = scene === id && rows.find((own) => own.kind === kind);
      return row ? Math.min(step, maxLevel(row)) : 0;
    };
    for (const { art } of onlyReal(ROOMS[id](n, Array(n('dynasty')).fill(false)))) names.add(art);
  }
  return names;
}

/** Докуда доползла стрелка Арестовича: 0 — её ещё нет. */
export function arrowOf(state: GameState, index: number): number {
  return SCENES[index]!.id === 'arestovych' ? rung(level(state.scenes[index]!, 'click')) : 0;
}
