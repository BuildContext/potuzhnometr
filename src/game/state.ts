import { CATCH, EVENT_EVERY, PETTY, QUIZ, TAPE_FIRST, type FolderKind, type MiniId, type PettyId } from '../data/balance.ts';
import type { MedalId } from './medals.ts';
import type { RowKind } from '../data/scenes.ts';
import { SCENES } from '../data/scenes.ts';

/** Что делает бонус. Называет его каждый герой по-своему, кроме more: texts.ts.
 *  Навсегда: more — сила клика, quote — автофарм, record — сила клика в обмен на часть гідності,
 *  nezlamnist и hidnist — эти очки прибывают быстрее, а герой заодно сильнее.
 *  Сразу: tranche — доход последней минуты.
 *  На время: rush — клики ×3, sale — несколько покупок дешевле.
 *  cat — «Кіт у мішку», один на всех: что внутри, решает случай. */
export type BonusId = 'more' | 'quote' | 'record' | 'nezlamnist' | 'hidnist' | 'tranche' | 'rush' | 'sale' | 'cat';

export interface Offer {
  options: BonusId[];
  /** Сколько потуг даст tranche. Считается при появлении, чтобы число не прыгало, пока читаешь. */
  tranche: number;
}

export interface SceneState {
  levels: Partial<Record<RowKind, number>>;
  /** Строки, которые уже проявились. */
  seen: RowKind[];
  /** Набрано с открытия сцены, в потугах. Замирает, когда открыта следующая. */
  earned: number;
  /** Сколько раз шкала уже сдвинута. */
  shifts: number;
  /** Сколько раз открывалось окно с бонусами. Несколько шкал подряд — одно окно и одна реплика, поэтому это не сдвиги. */
  offers: number;
  /** Сколько раз взяты постоянные бонусы. */
  more: number;
  quote: number;
  record: number;
  nezlamnist: number;
  hidnist: number;
  /** Сдвиги шкалы после последнего ремонта: от них прибор стареет. */
  wear: number;
  /** Сколько раз прибор чинили: столько на нём и заплаток. */
  repairs: number;
  /** Во что обойдётся ремонт, в потугах. Считается, когда сломалось сильнее, чтобы число не прыгало. */
  fix: number;
  /** Только что из ремонта, клики сильнее: сколько секунд осталось. */
  fresh: number;
  /** Клики ×3: сколько секунд осталось. */
  rush: number;
  /** Покупки дешевле: сколько осталось. */
  sale: number;
  offer: Offer | null;
}

/** Один уровень папки. quiet — плёнки ещё нет, tape — вышла и ждёт ответа,
 *  montage — игрок сказал «Це монтаж», seized — отдал НАБУ: ни пользы, ни вреда. */
export interface CaseItem {
  kind: FolderKind;
  status: 'quiet' | 'tape' | 'montage' | 'seized';
}

export interface Cases {
  /** В том порядке, в каком взяты. В том же порядке выходят и плёнки. */
  items: CaseItem[];
  /** Через сколько секунд выйдет следующая плёнка. */
  nextTape: number;
  /** Сколько плёнок уже вышло. */
  tapes: number;
  /** Плёнки, которые не вышли из-за закона: после отмены выйдут разом. */
  heldBack: number;
  /** «Хімпром» стучится после третьего уровня даха. */
  himprom: 'no' | 'offer' | 'taken' | 'refused';
  /** Мелкие папки: какая ждёт ответа, какие уже решены, через сколько секунд следующая. */
  petty: PettyId | null;
  pettyDone: PettyId[];
  nextPetty: number;
}

export type EventId = 'news' | 'blackout' | 'shashlyk' | 'beaver' | 'silence';

/** Событие на экране. left — сколько секунд осталось на решение. */
export interface ActiveEvent {
  id: EventId;
  left: number;
  /** Номер новости. */
  variant: number;
  /** Во время хвилини мовчання кликнули. */
  broken?: boolean;
}

/** Временное, в секундах до конца. Действует на все сцены сразу. */
export interface Timers {
  victory: number;
  shashlyk: number;
  himprom: number;
  blackout: number;
  /** Конституція на паузі. */
  pause: number;
  /** Поймал то, что летело мимо: клики сильнее. */
  caught: number;
  /** Нашёл на поле все мины сам: доход сильнее. */
  sapper: number;
}

/** Чем кончилось: clean — папки отдал, tape — «це монтаж», pause — Конституція стояла на паузе. */
export type EndingId = 'clean' | 'tape' | 'pause';

export interface GameState {
  version: number;
  /** В потугах. На экране делится на единицу сцены. */
  balance: number;
  /** Общие на всю игру, при переходе не обнуляются. */
  nezlamnist: number;
  hidnist: number;
  /** Гідність съели до нуля и она ещё не вернулась. */
  shame: boolean;
  /** Сколько областей уже на карте. */
  regions: number;
  /** Сколько шагов уже сделано в следующей области. */
  step: number;
  /** Миниигры, на которых ошибались в этом круге. fails — сколько попыток уже истрачено, lost — сколько раз всё сгорело. */
  minis: Partial<Record<MiniId, { fails: number; lost: number }>>;
  /** Финал досмотрен, дальше свободная игра. */
  free: boolean;
  /** Который круг: 0 — «2-3 неділі», 1 — «2-3 місяці», 2 — «2-3 роки». */
  season: number;
  /** Это остаётся и в новом круге. */
  medals: MedalId[];
  endings: EndingId[];
  /** Сколько секунд игрок не кликает. Для «Глибокого занепокоєння». */
  still: number;
  /** Открытые сцены по порядку. Последняя — текущий рубеж. */
  scenes: SceneState[];
  /** Какую сцену игрок сейчас видит. */
  view: number;
  timers: Timers;
  cases: Cases;
  /** Рычаги Зеленского. pauseIn — перезарядка паузы, law — сколько ещё продержится закон, 0 — его нет. */
  levers: { pauseIn: number; law: number; lawUsed: boolean };
  events: {
    /** Через сколько секунд следующее. */
    next: number;
    active: ActiveEvent | null;
    last: EventId | null;
    /** Через сколько секунд придёт счёт за беседку. null — нечего платить. */
    bill: number | null;
    /** Через сколько секунд снова можно хвилину мовчання. */
    silenceIn: number;
    /** Через сколько секунд мимо пролетит подарок. */
    flyIn: number;
  };
  /** «Було чи вигадали?»: next — через сколько секунд новая карточка, asked — имена вопросов с ответом. */
  quiz: { next: number; asked: string[]; right: number };
  /** Подсказку «Є що докупити» на телефоне уже показали: там она закрывает сцену, поэтому только раз. */
  hinted: boolean;
  /** О каких вещах игрок уже прочитал, откуда шутка: имена из data/lore.ts. */
  lore: string[];
  /** Слова «Звідки це?» у значка на вещи уже видел: дальше там только кружок с вопросом. */
  loreHinted: boolean;
  /** Сколько бонусов выбрано за игру. */
  offersTaken: number;
  /** Набрано примерно за последнюю минуту, в потугах. От этого считается tranche. */
  minute: number;
  stats: {
    seconds: number;
    clicks: number;
    crits: number;
    buys: number;
    /** Сколько раз игроку пообещали «2-3 неділі». Пригодится в финале. */
    promises: number;
    /** На какой секунде игры открыта каждая сцена. */
    openedAt: number[];
    /** На какой секунде вернули последнюю область. null — ещё нет. */
    finishedAt: number | null;
    /** На какой секунде партнери глубоко занепокоїлись. null — ещё нет. */
    worriedAt: number | null;
    /** Сколько часов наговорили на диктофон. */
    recorded: number;
    /** Сколько секунд Конституція стояла на паузі. */
    paused: number;
    /** Для медалей: сколько поймал, сколько хвилин промолчал, сколько раз встретил бобра, сколько счетов за беседку пришло. */
    caught: number;
    silences: number;
    beavers: number;
    bills: number;
    /** Сколько полей прошёл с первой попытки. */
    fields: number;
    /** Самый длинный стрим, пока игра была закрыта, и самая длинная пауза между кликами, в секундах. */
    away: number;
    still: number;
    /** Гідність хоть раз съели до нуля. */
    shamed: boolean;
  };
}

/** 2: перед Арестовичем появился Патрон, номера сцен сдвинулись. 3: гідність, карта и финал.
 *  4: перед картой Міндіч, плюс рычаги, события и викторина. */
export const SAVE_VERSION = 4;

export function newScene(): SceneState {
  return {
    levels: {}, seen: [], earned: 0, shifts: 0, offers: 0, more: 0, quote: 0, record: 0, nezlamnist: 0, hidnist: 0,
    wear: 0, repairs: 0, fix: 0, fresh: 0, rush: 0, sale: 0, offer: null,
  };
}

export function newGame(): GameState {
  return {
    version: SAVE_VERSION,
    balance: 0,
    nezlamnist: 0,
    hidnist: 0,
    shame: false,
    regions: 0,
    step: 0,
    minis: {},
    free: false,
    season: 0,
    medals: [],
    endings: [],
    still: 0,
    timers: { victory: 0, shashlyk: 0, himprom: 0, blackout: 0, pause: 0, caught: 0, sapper: 0 },
    cases: {
      items: [], nextTape: TAPE_FIRST, tapes: 0, heldBack: 0, himprom: 'no', petty: null, pettyDone: [], nextPetty: PETTY.first,
    },
    levers: { pauseIn: 0, law: 0, lawUsed: false },
    events: { next: EVENT_EVERY[0], active: null, last: null, bill: null, silenceIn: 0, flyIn: CATCH.first },
    quiz: { next: QUIZ.every, asked: [], right: 0 },
    scenes: [newScene()],
    view: 0,
    hinted: false,
    lore: [],
    loreHinted: false,
    offersTaken: 0,
    minute: 0,
    stats: {
      seconds: 0, clicks: 0, crits: 0, buys: 0, promises: 0, openedAt: [0], finishedAt: null, worriedAt: null, recorded: 0, paused: 0,
      caught: 0, silences: 0, beavers: 0, bills: 0, fields: 0, away: 0, still: 0, shamed: false,
    },
  };
}

export const sceneDef = (index: number) => SCENES[index]!;
export const sceneAt = (state: GameState, index: number) => state.scenes[index]!;
export const lastScene = (state: GameState) => state.scenes.length - 1;
export const level = (scene: SceneState, kind: RowKind) => scene.levels[kind] ?? 0;
