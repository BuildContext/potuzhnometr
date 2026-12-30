// Сцена — это данные. Новая сцена добавляется сюда, движок не меняется.
import * as B from './balance.ts';
import type { PodiumName } from './podiums.ts';

/** Что делает строка прокачки. Движок знает только эти виды.
 *  point и volunteer приносят очки, bodycam и support уменьшают аппетит своей сцены к гідності,
 *  concern усиливает клик после паузы, midas, dynasty и carthage — папки Міндіча,
 *  guest зовёт другого героя: фармят сильнее оба. */
export type RowKind =
  'click' | 'auto' | 'crit' | 'dash' | 'offline' | 'point' | 'volunteer' | 'bodycam' | 'support' | 'concern' | 'guest' | Folder;
export type Folder = Exclude<B.FolderKind, 'himprom'>;
/** Какие уровни папки ещё при деле, знает state.cases: часть может быть под арестом. */
export const isFolder = (kind: RowKind): kind is Folder => kind in B.FOLDERS;

export interface RowDef {
  kind: RowKind;
  /** Картинка без расширения: assets/sprites/<icon>.png. Нет файла — рисуется заглушка. */
  icon: string;
  /** Либо база и рост, либо готовый список цен по уровням. */
  price: { base: number; growth: number; max?: number } | { list: number[] };
  /** Сколько гідності в секунду съедает каждый уровень. Папки едят долю, а не число, и считаются отдельно. */
  eats?: number;
}

/** Чего стоит цель. Незламність и гідність нужны не каждой. */
export interface Cost {
  price: number;
  nezlamnist?: number;
  hidnist?: number;
}

export type SceneId = keyof typeof B.SCENE_PRICE_MULT;

/** voice — с чего начинаются имена его записей: assets/voice/<voice>_1.m4a. */
export interface CastMember { hero: string; voice: string }

export interface SceneDef {
  /** Он же имя трека: assets/music/<id>.m4a. Нет файла — на сцене тихо. */
  id: SceneId;
  /** Префикс картинок героя: <hero>_idle, _head, _body, _arm. */
  hero: string;
  /** На трибуне меняются люди: следующий выходит с каждым уровнем «Ривка». Их слова — SceneText.cast. */
  cast?: CastMember[];
  /** Картинка в кружке и у цели, если это не сам герой. */
  portrait?: string;
  /** Другой образ героя после каждого уровня «Ривка». */
  looks?: string[];
  /** С каждым кругом образ сдвигается: на «2-3 місяцях» он уже с бородой. */
  ages?: boolean;
  /** Кого можно позвать в гости строкой guest. */
  guest?: SceneId;
  /** Что пролетает мимо с крыльями. */
  flies: string;
  background: string;
  /** Трибуна. safe — сейф под шлагбаумом: он собран из частей, см. data/safe.ts. Нет — все стоят на земле. */
  podium?: PodiumName | 'safe';
  /** Речей не произносит, поэтому у карты не выступает. */
  silent?: boolean;
  rows: RowDef[];
  /** Без гідності сцена работает на треть. */
  needsHidnist?: boolean;
  /** Сколько стоит открыть следующую сцену, price в единицах этой. null — карта: вместо сцены области. */
  next: Cost | null;
  /** Миниигра, которую герой проходит, прежде чем выпустит следующего. */
  mini?: B.MiniId;
}

export const portrait = (scene: SceneDef) => scene.portrait ?? `${scene.hero}_idle`;

function folder(kind: Folder): RowDef {
  return { kind, icon: `case_${kind}`, price: B.FOLDERS[kind].price };
}

const guest = (icon: string): RowDef => ({ kind: 'guest', icon, price: { list: [B.GUEST_PRICE] } });

export const SCENES: SceneDef[] = [
  {
    // Разогрев: три строки и близкая цель.
    id: 'patron',
    hero: 'patron',
    flies: 'fly_cheese',
    background: 'bg_patron',
    podium: 'podium_patron',
    rows: [
      { kind: 'click', icon: 'item_paw', price: B.CLICK },
      { kind: 'auto', icon: 'item_nose', price: B.AUTO },
      { kind: 'crit', icon: 'item_bark', price: B.CRIT },
    ],
    next: B.OPEN.arestovych,
    mini: 'field',
  },
  {
    id: 'arestovych',
    hero: 'arestovych',
    looks: ['arestovych_stubble', 'arestovych_beard'],
    ages: true,
    flies: 'fly_jar',
    background: 'bg_1',
    podium: 'podium_arestovych',
    rows: [
      { kind: 'click', icon: 'item_marker', price: B.CLICK },
      { kind: 'auto', icon: 'item_stream', price: B.AUTO },
      { kind: 'crit', icon: 'item_voice', price: B.CRIT },
      { kind: 'offline', icon: 'item_stream247', price: { list: B.OFFLINE_PRICES } },
      { kind: 'dash', icon: 'item_horizon', price: B.DASH },
    ],
    next: B.OPEN.zelensky,
    mini: 'drops',
  },
  {
    id: 'zelensky',
    hero: 'zelensky',
    looks: ['zelensky_polo', 'zelensky_notsuit'],
    guest: 'patron',
    flies: 'fly_coffee',
    background: 'bg_2',
    podium: 'podium_zelensky',
    rows: [
      { kind: 'click', icon: 'item_address', price: B.CLICK },
      { kind: 'auto', icon: 'item_video', price: B.AUTO },
      { kind: 'point', icon: 'item_point', price: B.POINT },
      { kind: 'crit', icon: 'item_strong', price: B.CRIT },
      { kind: 'dash', icon: 'item_look', price: B.DASH },
      guest('patron_idle'),
    ],
    next: B.OPEN.marathon,
    mini: 'cards',
  },
  {
    id: 'marathon',
    hero: 'host',
    guest: 'arestovych',
    flies: 'fly_jar',
    background: 'bg_3',
    podium: 'podium_marathon',
    needsHidnist: true,
    rows: [
      { kind: 'click', icon: 'item_news', price: B.CLICK },
      { kind: 'auto', icon: 'item_chairs', price: B.AUTO },
      { kind: 'volunteer', icon: 'item_volunteers', price: B.VOLUNTEER },
      { kind: 'crit', icon: 'item_nocomment', price: B.CRIT },
      { kind: 'dash', icon: 'item_channel', price: B.DASH, eats: B.CHANNEL_EATS },
      guest('chair_arestovych'),
    ],
    next: B.OPEN.tck,
    mini: 'beep',
  },
  {
    id: 'tck',
    hero: 'officer',
    looks: ['officer_duo', 'officer_police'],
    guest: 'marathon',
    flies: 'fly_paper',
    background: 'bg_4',
    needsHidnist: true,
    rows: [
      { kind: 'click', icon: 'item_notice', price: B.CLICK },
      { kind: 'auto', icon: 'item_bus', price: B.AUTO, eats: B.BUS_EATS },
      { kind: 'crit', icon: 'item_plan', price: B.CRIT },
      { kind: 'bodycam', icon: 'item_bodycam', price: { list: [B.BODYCAM_PRICE] } },
      { kind: 'dash', icon: 'item_billboard', price: B.DASH },
      { kind: 'support', icon: 'item_support', price: { list: [B.SUPPORT_PRICE] } },
      guest('host_idle'),
    ],
    next: B.OPEN.partners,
    mini: 'board',
  },
  {
    id: 'partners',
    hero: 'johnson',
    // Между ними встанет Мерц, когда будет его картинка: пока за него дипломат.
    cast: [{ hero: 'johnson', voice: 'johnson' }, { hero: 'diplomat', voice: 'partners' }, { hero: 'trump', voice: 'trump' }],
    guest: 'zelensky',
    flies: 'fly_envelope',
    background: 'bg_5',
    podium: 'podium_partners',
    rows: [
      { kind: 'click', icon: 'item_thanks', price: B.CLICK },
      { kind: 'auto', icon: 'item_tranche', price: B.AUTO },
      { kind: 'crit', icon: 'item_visit', price: B.CRIT },
      { kind: 'concern', icon: 'item_concern', price: { list: [B.CONCERN_PRICE] } },
      { kind: 'dash', icon: 'item_package', price: B.DASH },
      guest('zelensky_idle'),
    ],
    next: B.OPEN.mindich,
    mini: 'poker',
  },
  {
    // Вместо трибуны сейф под шлагбаумом, вместо речей калькулятор, вместо «Ривка» папки.
    id: 'mindich',
    hero: 'mindich',
    guest: 'tck',
    flies: 'fly_envelope',
    background: 'bg_6',
    podium: 'safe',
    silent: true,
    rows: [
      { kind: 'click', icon: 'item_barrier', price: B.CLICK },
      { kind: 'auto', icon: 'item_percent', price: B.AUTO },
      { kind: 'crit', icon: 'item_cash', price: B.CRIT },
      folder('midas'),
      folder('dynasty'),
      folder('carthage'),
      guest('bus_front'),
    ],
    next: B.OPEN.border,
    mini: 'coffee',
  },
  {
    // Карта: за трибуной по очереди все, кого открыли, вместо «Ривка» области.
    id: 'border',
    hero: 'patron',
    portrait: 'map_face',
    flies: 'fly_melon',
    background: 'bg_7',
    podium: 'podium_border',
    rows: [
      { kind: 'click', icon: 'item_push', price: B.CLICK },
      { kind: 'auto', icon: 'item_tractors', price: B.AUTO },
      { kind: 'crit', icon: 'item_bavovna', price: B.CRIT },
    ],
    next: null,
  },
];
