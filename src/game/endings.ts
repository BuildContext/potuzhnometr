// Чем кончилась игра и как начать новый круг.
import * as B from '../data/balance.ts';
import { newGame, type EndingId, type GameState } from './state.ts';

export const ENDINGS: EndingId[] = ['clean', 'tape', 'pause'];

/** Считается по тому, что игрок делал с плёнками и рычагами. Пауза громче монтажа: её было видно всем. */
export function endingOf(state: GameState): EndingId {
  if (state.stats.paused >= B.ENDING_PAUSED) return 'pause';
  const { items } = state.cases;
  const given = items.filter(({ status }) => status === 'seized').length;
  // Плёнка без ответа — тоже ответ.
  const kept = items.filter(({ status }) => status === 'montage' || status === 'tape').length;
  return state.levers.lawUsed || kept > given ? 'tape' : 'clean';
}

/** Финал показан: эту концовку игрок уже видел. */
export function markEnding(state: GameState): EndingId {
  const ending = endingOf(state);
  if (!state.endings.includes(ending)) state.endings.push(ending);
  return ending;
}

export const lastSeason = B.SEASON_MULT.length - 1;

/** Новый круг: «2-3 місяці», потом «2-3 роки», и так до бесконечности. Всё с нуля, кроме медалей,
 *  концовок, вопросов, на которые уже ответили, прочитанных подписей к вещам и показанных подсказок. */
export function newSeason(state: GameState): GameState {
  const fresh = newGame();
  return {
    ...fresh,
    season: Math.min(state.season + 1, lastSeason),
    medals: state.medals,
    endings: state.endings,
    hinted: state.hinted,
    lore: state.lore,
    loreHinted: state.loreHinted,
    quiz: { ...state.quiz, next: fresh.quiz.next },
  };
}
