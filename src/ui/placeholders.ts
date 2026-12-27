// Рисунки кодом: значки прокачки и бонусов, шлагбаум, портрет карты, рты и веки. Плоские цвета, толстый контур.
// Каждый уступает место картинке, как только в assets/sprites появляется файл с его именем.
import { MAP_BOX, MAP_REGIONS, MAP_REST } from '../data/map.ts';
import { crowd } from './crowd.ts';
import { FACES } from './faces.ts';
import { NEW_ICONS } from './icons.ts';

const INK = '#2e2014';

const wrap = (w: number, h: number, body: string, stroke = 9, ink = INK) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`
  + `<g stroke="${ink}" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</g></svg>`;

/* ---------- шлагбаум ---------- */

/** Стрела: лежит на стойке справа, поднимается за левый край. Противовес у стойки. */
const boom = () => wrap(1100, 190, `
  <path d="M40 66 H930 V124 H40 C20 124 20 66 40 66 Z" fill="#fff8ea"/>
  <path d="M110 66 H190 L150 124 H70 Z M290 66 H370 L330 124 H250 Z M470 66 H550 L510 124 H430 Z M650 66 H730 L690 124 H610 Z M830 66 H910 L870 124 H790 Z" fill="#d4482d" stroke-width="6"/>
  <path d="M40 66 H930 V124 H40 C20 124 20 66 40 66 Z"/>
  <circle cx="56" cy="95" r="15" fill="#d4482d" stroke-width="7"/>
  <path d="M900 40 H1070 V150 H900 Z" fill="#757242"/><circle cx="964" cy="95" r="26" fill="#eda62b"/><circle cx="964" cy="95" r="7" fill="#2b1c12" stroke="none"/>
`, 11);

/** Ножки прибора, когда он стоит на земле. Ширина прибора здесь 400 точек, середина низа — 240;172. */
const stand = () => {
  const leg = '<path d="M96 0 L128 0 L74 152 L40 152 Z" fill="#8b8580"/><path d="M108 14 L66 134" stroke="#c9c2b6" stroke-width="6"/><path d="M22 150 H92 C98 150 100 156 100 162 V176 H14 V162 C14 156 16 150 22 150 Z" fill="#3d3a38"/>';
  return wrap(480, 184, `<path d="M70 118 H410 V142 H70 Z" fill="#6f6a64"/>${leg}<g transform="translate(480 0) scale(-1 1)">${leg}</g>`, 9);
};

/** Поле перед картой: лужок с межой, за ним пашня. Точки те же, что у вещей в data/decor.ts: 3200 в ширину, верх лужка на 455. */
const field = () => {
  const furrows = Array.from({ length: 33 }, (_, i) => `M${1600 + (i - 16) * 74} 112 L${1600 + (i - 16) * 190} 570`).join(' ');
  const tufts = Array.from({ length: 40 }, (_, i) => `M${i * 83 + 20} ${64 + (i * 37) % 26} l-7 -17 M${i * 83 + 20} ${64 + (i * 37) % 26} l1 -21 M${i * 83 + 20} ${64 + (i * 37) % 26} l9 -15`).join(' ');
  return wrap(3200, 570, `
    <path d="M-20 590 V34 C300 4 620 40 960 22 C1300 4 1500 34 1840 20 C2200 4 2520 42 2860 18 C3000 8 3120 20 3220 30 V590 Z" fill="#a3ad5e"/>
    <path d="${tufts}" stroke="#6f7a3a" stroke-width="5"/>
    <path d="M-20 590 V112 C260 92 560 124 900 108 C1300 92 1700 126 2100 108 C2500 92 2900 122 3220 106 V590 Z" fill="#b0793f"/>
    <path d="${furrows}" stroke="#8d5a2b" stroke-width="7"/>`, 9);
};

/* ---------- иконки 64×64 ---------- */

const icon = (body: string) => wrap(64, 64, body, 3.6);
const bolt = '<path d="M37 5 L14 36 H29 L25 59 L50 26 H34 Z" fill="#eda62b"/>';

const ICONS: Record<string, string> = {
  item_paw: '<path d="M20 62 V46 H44 V62 Z" fill="#fff6e0"/><path d="M32 6 C37 2 45 5 45 13 C52 12 57 19 54 26 C57 40 46 52 32 52 C18 52 7 40 10 26 C7 19 12 12 19 13 C19 5 27 2 32 6 Z" fill="#fff6e0"/><path d="M32 27 C40 27 45 35 40 40 C36 43 28 43 24 40 C19 35 24 27 32 27 Z" fill="#c9786c"/><g fill="#c9786c" stroke-width="2.6"><ellipse cx="17.5" cy="24" rx="3.6" ry="4.6"/><ellipse cx="26.5" cy="16.500" rx="3.6" ry="4.8"/><ellipse cx="37.500" cy="16.500" rx="3.6" ry="4.8"/><ellipse cx="46.500" cy="24" rx="3.6" ry="4.6"/></g>',
  item_nose: '<path d="M8 22 C8 10 20 6 32 6 C44 6 56 10 56 22 C56 33 45 38 38 41 L32 45 L26 41 C19 38 8 33 8 22 Z" fill="#3d3a38"/><path d="M18 14 C25 10.500 37 10.500 44 13" stroke="#8b8580" stroke-width="4"/><path d="M16 26 C16 20 25 20 26 27 C24 32 17 32 16 26 Z M48 26 C48 20 39 20 38 27 C40 32 47 32 48 26 Z" fill="#15100d" stroke="none"/><path d="M10 50 C14 45 18 55 22 50 M27 56 C31 51 35 61 39 56 M43 50 C47 45 51 55 55 50" stroke="#d4482d" stroke-width="4"/>',
  item_bark: '<path d="M15 13 L4 12 C2 22 5 30 13 33 Z M49 13 L60 12 C62 22 59 30 51 33 Z" fill="#a24e1f"/><path d="M12 26 C12 12 21 5 32 5 C43 5 52 12 52 26 C52 42 44 52 32 52 C20 52 12 42 12 26 Z" fill="#ca7534"/><path d="M29 6 H35 L39 26 H25 Z" fill="#fff6e0" stroke="none"/><path d="M18 34 C18 24 46 24 46 34 C46 46 41 52 32 52 C23 52 18 46 18 34 Z" fill="#fff6e0" stroke="none"/><circle cx="22" cy="21" r="3" fill="#2e2014" stroke="none"/><circle cx="42" cy="21" r="3" fill="#2e2014" stroke="none"/><path d="M26 27 C26 23.500 38 23.500 38 27 C38 30 34 32 32 32 C30 32 26 30 26 27 Z" fill="#2e2014"/><path d="M22 36 H42 C42 46 38 50 32 50 C26 50 22 46 22 36 Z" fill="#a8322a"/><path d="M27 48 C28 42 36 42 37 48" fill="#e8837b" stroke="none"/><path d="M12 26 C12 12 21 5 32 5 C43 5 52 12 52 26 C52 42 44 52 32 52 C20 52 12 42 12 26 Z"/><path d="M8 42 C6 47 7 53 11 58 M56 42 C58 47 57 53 53 58" stroke="#d4482d" stroke-width="4"/>',
  item_marker: '<rect x="8" y="7" width="38" height="36" rx="3" fill="#fff6e0"/><path d="M13 43 L8 58 M41 43 L46 58"/><path d="M14 34 L22 24 L28 29 L38 15 M31 15 H38 V22" stroke="#d4482d"/><path d="M40 52 L54 25 L60 28 L47 55 L40 58 Z" fill="#3d3a38"/>',
  item_stream: '<rect x="6" y="14" width="40" height="32" rx="6" fill="#d4482d"/><path d="M21 22 V38 L34 30 Z" fill="#fff6e0"/><path d="M46 26 L58 19 V41 L46 34 Z" fill="#757242"/><path d="M18 56 H36 M27 46 V56"/>',
  item_voice: '<path d="M8 12 H56 V44 H32 L20 56 V44 H8 Z" fill="#fff6e0"/><path d="M16 28 C20 22 24 22 28 28 C32 34 36 34 40 28 C43 24 46 24 48 28" stroke="#757242"/>',
  item_stream247: '<circle cx="32" cy="32" r="25" fill="#40586c"/><path d="M38 14 C24 18 22 40 38 47 C26 51 13 43 13 31 C13 20 26 11 38 14 Z" fill="#f6dfa4"/><path d="M36 24 V40 L50 32 Z" fill="#d4482d"/>',
  item_horizon: '<path d="M6 8 H58 V56 H6 Z" fill="#f6c878"/><circle cx="32" cy="36" r="12" fill="#e57a2c"/><path d="M6 38 H58 V56 H6 Z" fill="#757242"/><path d="M26 56 L31 38 H33 L38 56 Z" fill="#fff6e0"/><path d="M32 8 V22 M27 13 L32 8 L37 13" stroke="#d4482d"/>',
  item_address: '<rect x="6" y="20" width="34" height="24" rx="4" fill="#5b4433"/><path d="M40 28 L56 20 V44 L40 36 Z" fill="#eda62b"/><circle cx="15" cy="13" r="7" fill="#d9d0bb"/><circle cx="31" cy="13" r="7" fill="#d9d0bb"/><circle cx="14" cy="28" r="2.6" fill="#d4482d"/><path d="M23 44 L14 59 M23 44 L32 59"/>',
  item_video: '<rect x="18" y="5" width="28" height="48" rx="6" fill="#3d3a38"/><rect x="22" y="11" width="20" height="34" fill="#f6c878"/><circle cx="32" cy="24" r="6" fill="#fcd5a5"/><path d="M23 45 C23 34 41 34 41 45 Z" fill="#757242"/><path d="M12 60 C12 50 18 48 20 46 M52 60 C52 50 46 48 44 46" />',
  item_point: '<path d="M4 54 L32 12 L60 54 Z" fill="#e57a2c"/><path d="M32 12 L24 54 H40 Z" fill="#fff6e0"/><path d="M4 54 H60"/><path d="M32 12 V4 L42 8 L32 11" fill="#757242"/><path d="M28 44 H36 V52 H28 Z" fill="#d4482d"/>',
  item_strong: '<path d="M14 56 V38 C8 34 8 22 16 20 C18 12 28 12 30 17 C34 11 43 13 43 20 C50 19 54 27 50 33 C50 42 44 46 42 48 V56 Z" fill="#fcd5a5"/><path d="M30 17 V28 M43 20 V29 M17 21 C16 26 17 29 19 31 M20 37 C28 31 38 33 42 38"/>',
  item_look: '<path d="M22 8 L6 18 L12 32 L18 29 V56 H46 V29 L52 32 L58 18 L42 8 C38 16 26 16 22 8 Z" fill="#3d3a38"/><path d="M22 8 L32 24 L42 8" fill="#5b4433"/><path d="M32 24 V38"/>',
  icon_potuzhnist: bolt,
  icon_nezlamnist: '<path d="M32 5 L54 13 V31 C54 45 44 54 32 59 C20 54 10 45 10 31 V13 Z" fill="#757242"/><path d="M22 32 L29 39 L43 24" stroke="#fff6e0" stroke-width="5"/>',
  bonus_more: '<path d="M32 6 L54 30 H42 V56 H22 V30 H10 Z" fill="#eda62b"/><path d="M32 30 V46 M24 38 H40" stroke="#fff6e0" stroke-width="5"/>',
  bonus_quote_patron: '<path d="M5 50 C5 44 12 43 16 43 H48 C54 43 59 45 59 51 C59 57 54 59 48 59 H16 C10 59 5 57 5 50 Z" fill="#d4482d"/><path d="M16 48 C13 32 26 25 39 28 C51 30 56 39 53 48 Z" fill="#fff6e0"/><path d="M40 28 C50 30 55 37 53 48 H44 C47 41 45 34 40 28 Z" fill="#ca7534"/><path d="M8 40 C8 31 15 26 23 27 C31 28 35 34 33 41 C31 48 24 50 17 49 C11 48 8 45 8 40 Z" fill="#ca7534"/><path d="M27 28 C34 28 38 34 37 43 C32 43 28 38 27 28 Z" fill="#a24e1f"/><path d="M14 38 C16 41 20 41 22 38" stroke-width="3"/><circle cx="8.500" cy="42" r="3" fill="#2e2014"/><path d="M36 6 H46 L36 18 H46 M51 13 H58 L51 22 H58" stroke="#40698c" stroke-width="4"/>',
  bonus_nezlamnist_patron: '<path d="M11 28 H53 V59 H11 Z" fill="#c98343"/><path d="M11 39 H20 M11 49 H18 M53 39 H44 M53 49 H46" stroke-width="2.6"/><path d="M4 31 L32 6 L60 31 L55 37 L32 17 L9 37 Z" fill="#d4482d"/><path d="M20 59 V44 C20 29 44 29 44 44 V59 Z" fill="#2e2014"/><g stroke="none" fill="#ffd45e"><ellipse cx="27" cy="45" rx="3.4" ry="4.2"/><ellipse cx="37" cy="45" rx="3.4" ry="4.2"/></g><g stroke="none" fill="#2e2014"><circle cx="27.600" cy="45.600" r="1.700"/><circle cx="37.600" cy="45.600" r="1.700"/></g>',
  bonus_tranche_patron: '<g transform="translate(35 27) rotate(-62)"><path d="M-12 -4 H12 C12 -11 21 -12 21 -5 C26 -5 26 5 21 5 C21 12 12 11 12 4 H-12 C-12 11 -21 12 -21 5 C-26 5 -26 -5 -21 -5 C-21 -12 -12 -11 -12 -4 Z" fill="#fff6e0"/></g><circle cx="16" cy="37" r="8" fill="#eda62b"/><circle cx="16" cy="37" r="3.6" stroke-width="2.4"/><path d="M4 59 C7 49 14 47 19 48 C25 41 36 42 41 47 C50 45 58 50 60 59 Z" fill="#6b4a33"/><path d="M17 55 H22 M32 51 H36 M46 55 H50" stroke="#2e2014" stroke-width="3"/><path d="M50 8 L56 4 M54 17 H61 M12 14 L7 9 M9 22 H3" stroke="#d4482d"/>',
  bonus_rush_patron: '<path d="M5 35 L41 11 C52 13 59 22 59 35 Z" fill="#ffe08a"/><path d="M5 35 H59 V54 H5 Z" fill="#f2b83a"/><path d="M59 40 C53 40 53 49 59 49" fill="#fff8ea"/><circle cx="17" cy="45" r="4.4" fill="#c98a1e"/><circle cx="37" cy="43" r="5.400" fill="#c98a1e"/><path d="M24 54 C24 48 32 48 32 54" fill="#c98a1e"/><ellipse cx="41" cy="24" rx="5" ry="3.4" fill="#e0a52c"/>',
  bonus_sale_patron: '<g transform="translate(5 0) scale(.84)"><path d="M32 4 C37 0 45 3 45 11 C52 10 57 17 54 24 C57 38 48 52 44 56 H20 C16 52 7 38 10 24 C7 17 12 10 19 11 C19 3 27 0 32 4 Z" fill="#ca7534" stroke-width="4.300"/><path d="M32 25 C40 25 45 33 40 38 C36 41 28 41 24 38 C19 33 24 25 32 25 Z" fill="#fcd5c4" stroke-width="3"/><g fill="#fcd5c4" stroke-width="2.800"><ellipse cx="17.500" cy="22" rx="3.800" ry="4.800"/><ellipse cx="26.500" cy="14" rx="3.800" ry="5"/><ellipse cx="37.500" cy="14" rx="3.800" ry="5"/><ellipse cx="46.500" cy="22" rx="3.800" ry="4.800"/></g></g><g transform="translate(32 49) rotate(-9) scale(1.12)"><path d="M-12 -4 H12 C12 -11 21 -12 21 -5 C26 -5 26 5 21 5 C21 12 12 11 12 4 H-12 C-12 11 -21 12 -21 5 C-26 5 -26 -5 -21 -5 C-21 -12 -12 -11 -12 -4 Z" fill="#fff6e0"/></g>',
  bonus_quote_arestovych: '<path d="M7 18 C7 14 9 12 13 12 H51 C55 12 57 14 57 18 V54 C57 57 55 59 52 59 H12 C9 59 7 57 7 54 Z" fill="#fff6e0"/><path d="M7 27 V18 C7 14 9 12 13 12 H51 C55 12 57 14 57 18 V27 Z" fill="#d4482d"/><path d="M20 5 V18 M44 5 V18"/><path d="M20 43 L29 51 L45 35" stroke="#757242" stroke-width="6.500"/>',
  bonus_nezlamnist_arestovych: '<g stroke-width="10"><path d="M6 24 H37 C48 24 48 8 38 8 C33 8 30 11 30 15 M6 38 H50 C61 38 60 55 50 55 C45 55 42 52 42 48 M6 51 H27"/></g><g stroke="#8fb4cf" stroke-width="4"><path d="M6 24 H37 C48 24 48 8 38 8 C33 8 30 11 30 15 M6 38 H50 C61 38 60 55 50 55 C45 55 42 52 42 48 M6 51 H27"/></g>',
  bonus_tranche_arestovych: '<path d="M10 6 H54 C58 6 60 8 60 12 V38 C60 42 58 44 54 44 H34 L21 58 V44 H10 C6 44 4 42 4 38 V12 C4 8 6 6 10 6 Z" fill="#fff6e0"/><circle cx="32" cy="25" r="13.500" fill="#eda62b"/><path d="M32 33 C21 26 23 18 28 18.500 C30.500 18.800 32 21 32 22 C32 21 33.500 18.800 36 18.500 C41 18 43 26 32 33 Z" fill="#d4482d" stroke-width="2.600"/>',
  bonus_rush_arestovych: '<path d="M5 55 C12 45 18 63 26 54 C30 50 33 51 36 53" stroke="#d4482d" stroke-width="5"/><g transform="translate(37 28) rotate(38)"><path d="M-8 -26 H8 V14 H-8 Z" fill="#3d3a38"/><path d="M-8 -14 H8 V-4 H-8 Z" fill="#fff6e0"/><path d="M-6 14 H6 L3.500 23 H-3.500 Z" fill="#8b8580"/><path d="M-3 23 H3 L0 30 Z" fill="#d4482d"/></g><path d="M14 6 L16.200 11.800 L22 14 L16.200 16.200 L14 22 L11.800 16.200 L6 14 L11.800 11.800 Z" fill="#ffd45e" stroke-width="2.600"/><path d="M12 29 L13.500 32.500 L17 34 L13.500 35.500 L12 39 L10.500 35.500 L7 34 L10.500 32.500 Z" fill="#ffd45e" stroke-width="2.200"/>',
  bonus_sale_arestovych: '<g transform="rotate(-12 32 32)"><path d="M3 16 H61 V26 C54 26 54 38 61 38 V48 H3 V38 C10 38 10 26 3 26 Z" fill="#eda62b"/><path d="M44 18 V46" stroke-width="3" stroke-dasharray="3.500 5.500"/><path d="M18 41 L34 23" stroke-width="4.400"/><circle cx="19" cy="25" r="4.200" fill="#fff6e0"/><circle cx="33" cy="39" r="4.200" fill="#fff6e0"/></g>',
  bonus_quote_zelensky: '<path d="M8 14 H56 V46 H36 L24 58 V46 H8 Z" fill="#fff6e0"/><path d="M27 22 L20 30 L27 38 M41 22 L34 30 L41 38" stroke="#d4482d" stroke-width="5"/>',
  bonus_nezlamnist_zelensky: '<path d="M14 24 H42 V44 C42 52 36 57 28 57 C20 57 14 52 14 44 Z" fill="#d4482d"/><path d="M42 29 C54 27 54 44 42 43"/><path d="M22 18 C18 13 26 11 22 5 M34 18 C30 13 38 11 34 5"/>',
  bonus_tranche_zelensky: '<rect x="5" y="16" width="54" height="34" rx="4" fill="#8d9247"/><circle cx="32" cy="33" r="9" fill="#f6dfa4"/><path d="M12 24 V42 M52 24 V42"/><path d="M12 10 H52"/>',
  bonus_rush_zelensky: '<path d="M21 30 C7 38 8 60 23 60 H41 C56 60 57 38 43 30 Z" fill="#d4482d"/><path d="M21 30 L14 20 C20 23 25 17 32 20 C39 17 44 23 50 20 L43 30 Z" fill="#e57a2c"/><path d="M18 30 H46" stroke-width="5"/><path d="M32 35 L34.8 42.2 L42 45 L34.8 47.8 L32 55 L29.2 47.8 L22 45 L29.2 42.2 Z" fill="#ffd45e" stroke-width="2.6"/><path d="M54 1 L56.2 6.8 L62 9 L56.2 11.2 L54 17 L51.8 11.2 L46 9 L51.8 6.8 Z" fill="#ffd45e" stroke-width="2.6"/><path d="M12 2 L13.7 6.3 L18 8 L13.7 9.7 L12 14 L10.3 9.7 L6 8 L10.3 6.3 Z" fill="#ffd45e" stroke-width="2.6"/><path d="M33 2.5 L34.3 5.7 L37.5 7 L34.3 8.3 L33 11.5 L31.7 8.3 L28.5 7 L31.7 5.7 Z" fill="#ffd45e" stroke-width="2.2"/>',
  bonus_sale_zelensky: '<path d="M13 6 H51 V40 H13 Z" fill="#8d9247"/><circle cx="32" cy="19" r="7" fill="#f6dfa4"/><path d="M19 12 V24 M45 12 V24"/><path d="M5 25 L32 43 L59 25 V58 H5 Z" fill="#fff6e0"/><path d="M5 58 L25 39 M59 58 L39 39"/>',
};

/** Портрет карты: сама карта. */
const mapFace = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -260 ${MAP_BOX[0] + 120} ${MAP_BOX[1] + 520}" width="560" height="600">`
  + `<g fill="#eda62b" stroke="${INK}" stroke-width="16" stroke-linejoin="round">${[...MAP_REST, ...Object.values(MAP_REGIONS).map((r) => r.path)].map((d) => `<path d="${d}"/>`).join('')}</g></svg>`;

function draw(name: string): string {
  const body = ICONS[name] ?? NEW_ICONS[name];
  if (body) return icon(body);
  if (FACES[name]) return FACES[name];
  const [, hero, part] = /^(.+)_(idle|arm|body|head|mouth|lids)$/.exec(name) ?? [];
  const man = hero && part ? crowd(hero, part) : null;
  if (man) return man;
  if (name === 'map_face') return mapFace();
  if (name === 'boom') return boom();
  if (name === 'gauge_stand') return stand();
  if (name === 'map_field') return field();
  return icon('<rect x="8" y="8" width="48" height="48" rx="10" fill="#e4b05c"/><path d="M24 25 C24 16 40 16 40 26 C40 33 32 32 32 39 M32 47 V48" stroke-width="5"/>');
}

const cache = new Map<string, string>();

export function placeholder(name: string): string {
  let url = cache.get(name);
  if (!url) cache.set(name, url = `data:image/svg+xml,${encodeURIComponent(draw(name))}`);
  return url;
}
