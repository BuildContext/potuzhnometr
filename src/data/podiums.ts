// Трибуны героев: где лежит картинка. Сами картинки режет tools/sheet.sh, команда stand печатает эти же числа.
// Сейф Міндіча собран из частей, он в data/safe.ts.
import type { Box } from './safe.ts';

/** Всё в точках трибуны: крышка от 20 до 880, её верх — ноль. Прибор закрывает круг радиусом 271 с серединой в 450;341.
 *  Стоят на земле: на телефоне со свёрнутым списком видно и низ, и тень под ним. */
export const PODIUMS = {
  podium_patron: [-42, 2, 985, 1067],
  podium_arestovych: [9, 1, 882, 1068],
  podium_zelensky: [-150, -127, 1199, 1197],
  podium_marathon: [-21, 1, 943, 1068],
  podium_partners: [-122, -143, 1143, 1233],
  podium_border: [-110, -160, 1122, 1040],
} as const satisfies Record<string, Box>;

export type PodiumName = keyof typeof PODIUMS;
