// Все миниигры по именам. Порядок и цена — в balance.ts и scenes.ts, слова — в data/minis.ts.
import type { MiniId } from '../../data/balance.ts';
import type { GameKind } from '../mini.ts';
import { beep } from './beep.ts';
import { board } from './board.ts';
import { bridge } from './bridge.ts';
import { cards } from './cards.ts';
import { coffee } from './coffee.ts';
import { dam } from './dam.ts';
import { drops } from './drops.ts';
import { field } from './field.ts';
import { jigsaw } from './jigsaw.ts';
import { poker } from './poker.ts';
import { raccoon } from './raccoon.ts';
import { route } from './route.ts';
import { wall } from './wall.ts';

export const GAMES: Record<MiniId, GameKind> = { field, drops, cards, beep, board, poker, coffee, route, dam, raccoon, jigsaw, wall, bridge };
