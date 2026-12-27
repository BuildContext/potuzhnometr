// Шуточные медали. Каждая смотрит на счётчики, которые игра и так ведёт, и даёт +1% к клику.
// Названия и подписи — MEDAL_TEXTS в texts.ts, картинка — любой готовый значок игры.
import { REGIONS, type FolderKind } from '../data/balance.ts';
import { SCENES, type RowKind, type SceneId } from '../data/scenes.ts';
import { ENDINGS } from './endings.ts';
import { legacyLevels } from './economy.ts';
import { level, type CaseItem, type GameState } from './state.ts';

export type MedalId =
  | 'finger' | 'tireless' | 'very' | 'catcher' | 'cheese' | 'flipchart' | 'beard' | 'tape' | 'night' | 'calm'
  | 'promises' | 'costume' | 'heat' | 'chairs' | 'volunteers' | 'guests' | 'buses' | 'letters' | 'photos' | 'packages'
  | 'street' | 'nabu' | 'montage' | 'temporary' | 'vote' | 'memory' | 'beaver' | 'debt' | 'facts' | 'shame'
  | 'sapper' | 'borders' | 'coffees' | 'again';

export interface Medal {
  id: MedalId;
  icon: string;
  /** Сколько есть и сколько надо. Хватило — медаль твоя. */
  have(state: GameState): number;
  need: number;
}

const lvl = (id: SceneId, row: RowKind) => (state: GameState): number => {
  const scene = state.scenes[SCENES.findIndex((def) => def.id === id)];
  return scene ? level(scene, row) : 0;
};
const cases = (test: (item: CaseItem) => boolean) => (state: GameState) => state.cases.items.filter(test).length;
const folder = (kind: FolderKind) => cases((item) => item.kind === kind);
const yes = (test: (state: GameState) => boolean) => (state: GameState) => (test(state) ? 1 : 0);

export const MEDALS: Medal[] = [
  { id: 'finger', icon: 'item_paw', have: ({ stats }) => stats.clicks, need: 100 },
  { id: 'tireless', icon: 'item_push', have: ({ stats }) => stats.clicks, need: 3000 },
  { id: 'very', icon: 'item_strong', have: ({ stats }) => stats.crits, need: 150 },
  { id: 'catcher', icon: 'fly_paper', have: ({ stats }) => stats.caught, need: 10 },
  { id: 'cheese', icon: 'cheese_4', have: lvl('patron', 'auto'), need: 50 },
  { id: 'flipchart', icon: 'flipchart', have: lvl('arestovych', 'click'), need: 50 },
  { id: 'beard', icon: 'arestovych_beard_idle', have: lvl('arestovych', 'dash'), need: 2 },
  { id: 'night', icon: 'item_stream247', have: ({ stats }) => Math.floor(stats.away / 3600), need: 8 },
  { id: 'calm', icon: 'item_voice', have: ({ stats }) => Math.floor(stats.still / 60), need: 3 },
  { id: 'promises', icon: 'item_horizon', have: ({ stats }) => stats.promises, need: 23 },
  { id: 'tape', icon: 'cardboard', have: ({ scenes }) => Math.max(...scenes.map(({ shifts }) => shifts)), need: 12 },
  { id: 'costume', icon: 'zelensky_notsuit_idle', have: lvl('zelensky', 'dash'), need: 2 },
  { id: 'heat', icon: 'nezl_kettle', have: lvl('zelensky', 'point'), need: 50 },
  { id: 'chairs', icon: 'chair_3', have: lvl('marathon', 'auto'), need: 50 },
  { id: 'volunteers', icon: 'help_pickup', have: lvl('marathon', 'volunteer'), need: 50 },
  { id: 'guests', icon: 'chair_arestovych', have: ({ scenes }) => scenes.filter((scene) => level(scene, 'guest') > 0).length, need: SCENES.filter(({ guest }) => guest).length },
  { id: 'buses', icon: 'bus_front', have: lvl('tck', 'auto'), need: 50 },
  { id: 'letters', icon: 'signboard', have: lvl('tck', 'support'), need: 1 },
  { id: 'photos', icon: 'photo_3', have: lvl('partners', 'crit'), need: 10 },
  { id: 'packages', icon: 'bag_2', have: lvl('partners', 'dash'), need: 2 },
  { id: 'street', icon: 'house_4', have: folder('dynasty'), need: 5 },
  { id: 'nabu', icon: 'seal', have: cases(({ status }) => status === 'seized'), need: 5 },
  { id: 'montage', icon: 'tray_recorder', have: cases(({ status }) => status === 'montage'), need: 5 },
  { id: 'temporary', icon: 'lever_pause', have: ({ stats }) => Math.floor(stats.paused / 60), need: 9 },
  { id: 'vote', icon: 'lever_cardboard', have: yes(({ levers }) => levers.lawUsed && levers.law <= 0), need: 1 },
  { id: 'memory', icon: 'event_candle', have: ({ stats }) => stats.silences, need: 1 },
  { id: 'beaver', icon: 'event_beaver', have: ({ stats }) => stats.beavers, need: 3 },
  { id: 'debt', icon: 'event_shashlyk', have: ({ stats }) => stats.bills, need: 2 },
  { id: 'facts', icon: 'tray_quiz', have: ({ quiz }) => quiz.right, need: 7 },
  { id: 'shame', icon: 'icon_hidnist', have: yes(({ stats }) => stats.shamed), need: 1 },
  { id: 'sapper', icon: 'mine_found', have: ({ stats }) => stats.fields, need: 3 },
  { id: 'borders', icon: 'map_post', have: ({ regions, season }) => (season > 0 ? REGIONS.length : regions), need: REGIONS.length },
  { id: 'coffees', icon: 'cafe_table', have: ({ endings }) => endings.length, need: ENDINGS.length },
  { id: 'again', icon: 'icon_potuzhnist', have: yes(({ season }) => season > 0), need: 1 },
];

/** Медали, которые только что заслужили. Дальше они в state. */
export function newMedals(state: GameState): Medal[] {
  const fresh = MEDALS.filter(({ id, have, need }) => !state.medals.includes(id) && have(state) >= need);
  if (fresh.length) state.medals = [...state.medals, ...fresh.map(({ id }) => id)];
  return fresh;
}

/** Всего уровней прокачки: для карточки, которой хвастаются. */
export const allLevels = (state: GameState) => legacyLevels(state, -1);
