// Заглушки: рисуются кодом в том же стиле, что и спрайты (плоские цвета, толстый контур).
// Каждая пропадает сама, как только в assets/sprites появляется файл с её именем.
import { MAP_BOX, MAP_REGIONS, MAP_REST } from '../data/map.ts';
import { crowd } from './crowd.ts';
import { FACES } from './faces.ts';
import { NEW_ICONS } from './icons.ts';
import { PLACES } from './places.ts';

const INK = '#2e2014';

const wrap = (w: number, h: number, body: string, stroke = 9, ink = INK) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`
  + `<g stroke="${ink}" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</g></svg>`;

/* ---------- фоны 1600×1000 ---------- */

/** Двор Патрона: забор, будка, лента сапёров, м'яч и миска с сыром. */
function yard(): string {
  const planks = Array.from({ length: 21 }, (_, i) => {
    const [x, y] = [i * 80 - 24, 430 + (i * 7 % 3) * 9];
    return `<path d="M${x} 700 V${y + 30} L${x + 38} ${y} L${x + 76} ${y + 30} V700 Z" fill="${i % 2 ? '#e3bd84' : '#d9ae72'}"/>`;
  }).join('');
  const cloud = (x: number, y: number, s: number) =>
    `<path transform="translate(${x} ${y}) scale(${s})" d="M0 60 C-46 60 -46 6 0 8 C8 -36 78 -40 92 -4 C126 -22 164 8 146 34 C168 46 156 62 136 60 Z" fill="#f7efd9" stroke="none"/>`;
  const stake = (x: number) => `<path d="M${x} 640 L${x + 14} 636 L${x + 18} 872 H${x + 2} Z" fill="#fff6e0"/><path d="M${x + 1} 668 L${x + 15} 664 L${x + 16} 700 L${x + 1} 704 Z M${x + 2} 742 L${x + 16} 738 L${x + 17} 776 L${x + 2} 780 Z" fill="#d4482d" stroke="none"/>`;
  const tape = (x0: number, x1: number, y: number) => {
    const n = 7;
    const at = (i: number) => [x0 + ((x1 - x0) * i) / n, y + Math.sin((i / n) * Math.PI) * 20] as const;
    return Array.from({ length: n }, (_, i) => {
      const [[ax, ay], [bx, by]] = [at(i), at(i + 1)];
      return `<path d="M${ax} ${ay} L${bx} ${by} V${by + 24} L${ax} ${ay + 24} Z" fill="${i % 2 ? '#fff6e0' : '#d4482d'}" stroke-width="4"/>`;
    }).join('');
  };
  const tuft = (x: number, y: number) => `<path d="M${x} ${y} q3 -18 -7 -28 M${x + 7} ${y} q0 -20 4 -34 M${x + 14} ${y} q0 -14 10 -24" stroke="#6d7f3a" stroke-width="6"/>`;
  return wrap(1600, 1000, `
    <rect width="1600" height="1000" fill="#a9d0d3" stroke="none"/>
    ${cloud(210, 190, 1.15)}${cloud(1130, 130, 1.35)}${cloud(640, 96, 0.8)}
    <path d="M-10 470 C180 360 360 380 560 440 C800 350 1010 380 1180 430 C1340 370 1480 390 1610 440 V720 H-10 Z" fill="#a3b56f" stroke="none"/>
    <g><path d="M1420 640 C1432 540 1424 470 1436 380 H1484 C1486 470 1492 550 1512 640 Z" fill="#8a5a33"/>
      <path d="M1290 330 C1236 300 1254 214 1322 214 C1322 130 1436 96 1488 154 C1556 116 1640 176 1616 250 C1660 300 1622 384 1548 372 C1510 416 1430 414 1402 376 C1360 396 1298 380 1290 330 Z" fill="#82974a"/></g>
    ${planks}<path d="M-10 520 H1610 V552 H-10 Z M-10 640 H1610 V670 H-10 Z" fill="#c9985a"/>
    <path d="M-10 690 C300 672 700 700 1000 684 C1300 672 1480 694 1610 684 V1010 H-10 Z" fill="#8fa24f"/>
    <path d="M250 930 C420 850 1160 846 1350 926 C1420 960 1390 1010 1340 1010 H260 C200 1000 200 954 250 930 Z" fill="#cda765" stroke="none"/>
    <g><path d="M270 500 H560 V806 H270 Z" fill="#e9bf73"/><path d="M270 560 H560 M270 622 H560 M270 684 H560 M270 746 H560" stroke-width="4" stroke="#a9793b"/>
      <path d="M228 520 L415 352 L602 520 L574 548 L415 406 L256 548 Z" fill="#d4482d"/>
      <path d="M338 806 V664 C338 560 492 560 492 664 V806 Z" fill="#3d2a1c"/>
      <path d="M378 482 C364 470 382 452 393 466 H437 C448 452 466 470 452 482 C466 494 448 512 437 498 H393 C382 512 364 494 378 482 Z" fill="#fff6e0"/></g>
    ${stake(1090)}${stake(1370)}${tape(1104, 1372, 676)}${tape(1384, 1640, 676)}
    <g><circle cx="1156" cy="890" r="38" fill="#d4482d"/><path d="M1121 876 C1144 892 1168 892 1191 876 M1121 904 C1144 888 1168 888 1191 904" stroke="#fff6e0" stroke-width="7"/><circle cx="1156" cy="890" r="38"/></g>
    <g><path d="M1262 868 L1320 838 L1338 874 Z" fill="#f2c14e"/><circle cx="1316" cy="860" r="5" fill="#c98a2c" stroke="none"/><circle cx="1300" cy="864" r="4" fill="#c98a2c" stroke="none"/><path d="M1232 872 H1368 L1348 926 H1252 Z" fill="#40698c"/></g>
    ${tuft(620, 742)}${tuft(1030, 760)}${tuft(196, 772)}${tuft(1452, 930)}${tuft(120, 936)}
  `, 5.5, '#4b4527');
}

function studio(): string {
  const stripes = Array.from({ length: 10 }, (_, i) =>
    `<rect x="${i * 160}" y="0" width="80" height="640" fill="#e4b05c" stroke="none"/>`).join('');
  const books = ['#a63f2a', '#757242', '#d99a35', '#5b4433', '#c9583a', '#8d8a52', '#e0b468'].map((fill, i) =>
    `<rect x="${1330 + i * 32}" y="${330 - (i % 3) * 16}" width="30" height="${130 + (i % 3) * 16}" fill="${fill}"/>`).join('');
  return wrap(1600, 1000, `
    <rect width="1600" height="1000" fill="#ebbd6c" stroke="none"/>${stripes}
    <rect y="640" width="1600" height="360" fill="#b97a38" stroke="none"/>
    <path d="M0 640 H1600 M0 664 H1600" />
    <g>
      <path d="M392 640 L350 960 M650 640 L692 960 M520 640 L520 930"/>
      <rect x="332" y="170" width="378" height="452" rx="10" fill="#fff6e0"/>
      <rect x="318" y="150" width="406" height="40" rx="12" fill="#8a4f2a"/>
      <path d="M376 556 L446 452 L500 500 L566 372 L604 414 L660 268" stroke="#d4482d" stroke-width="13"/>
      <path d="M620 284 L664 262 L672 312" stroke="#d4482d" stroke-width="13"/>
      <circle cx="446" cy="452" r="30" stroke="#757242" stroke-width="10"/>
      <path d="M392 258 L426 292 M426 258 L392 292 M390 340 L420 370 M420 340 L390 370" stroke-width="10"/>
      <path d="M600 520 C630 500 660 520 640 550 C626 572 600 566 604 544" stroke="#757242" stroke-width="9"/>
    </g>
    <g>
      <path d="M1236 500 V900 M1236 820 L1170 960 M1236 820 L1302 960" stroke-width="11"/>
      <circle cx="1236" cy="400" r="100" fill="#fff8e6"/>
      <circle cx="1236" cy="400" r="62" fill="#e4b05c"/>
      <rect x="1208" y="350" width="56" height="100" rx="12" fill="#5b4433"/>
    </g>
    <g transform="translate(0 -170)"><rect x="1300" y="460" width="280" height="26" fill="#8a4f2a"/>${books}</g>
    <g><path d="M150 640 C110 560 60 520 70 440 C120 460 140 500 152 548 C150 470 160 400 210 360 C226 430 200 500 176 556 C200 510 240 490 272 494 C262 560 210 590 176 640 Z" fill="#757242"/>
    <path d="M98 636 H230 L212 780 H116 Z" fill="#c9583a"/></g>
  `, 5.5, '#7b4a22');
}

function cabinet(): string {
  const lights = [[330, 470], [352, 500], [420, 440], [420, 480], [478, 510], [500, 420], [560, 470], [582, 500], [300, 520]]
    .map(([x, y]) => `<rect x="${x}" y="${y}" width="13" height="16" fill="#f0b445" stroke="none"/>`).join('');
  const panels = [0, 720, 1060, 1390].map((x) =>
    `<rect x="${x + 30}" y="60" width="${x === 0 ? 150 : 170}" height="520" rx="6" stroke="#3a4a34" stroke-width="7" fill="#58694a"/>`).join('');
  return wrap(1600, 1000, `
    <rect width="1600" height="1000" fill="#4d5d41" stroke="none"/>${panels}
    <rect y="650" width="1600" height="350" fill="#6b3f26" stroke="none"/><path d="M0 650 H1600 M0 676 H1600"/>
    <rect x="250" y="90" width="400" height="500" fill="#22384c"/>
    <circle cx="560" cy="180" r="40" fill="#f6dfa4"/>
    <path d="M250 590 V440 H300 V400 H350 V460 H400 V380 L426 350 L452 380 V430 H490 V390 H540 V440 H600 V420 H650 V590 Z" fill="#152633"/>${lights}
    <path d="M450 90 V590 M250 330 H650" stroke-width="12"/>
    <path d="M220 70 H680 V104 H220 Z" fill="#c08a35"/>
    <path d="M226 104 H330 C326 260 300 420 236 620 H206 Z" fill="#a63f2a"/><path d="M674 104 H570 C574 260 600 420 664 620 H694 Z" fill="#a63f2a"/>
    <path d="M262 104 C262 260 250 420 222 600 M298 104 C296 240 284 360 256 500 M638 104 C638 260 650 420 678 600 M602 104 C604 240 616 360 644 500" stroke-width="6"/>
    <g><path d="M1014 120 V900" stroke-width="14"/><circle cx="1014" cy="108" r="16" fill="#eda62b"/>
      <path d="M1014 140 C1060 150 1090 180 1140 176 C1120 300 1140 420 1120 520 C1084 540 1050 520 1014 540 Z" fill="#e6b13a"/>
      <path d="M1014 140 C1060 150 1090 180 1140 176 C1132 230 1128 290 1128 344 C1090 350 1050 330 1014 340 Z" fill="#40698c"/></g>
    <g><rect x="1290" y="600" width="300" height="34" fill="#8a4f2a"/>
      <path d="M1440 600 V470" stroke-width="14"/><path d="M1370 470 L1400 380 H1480 L1510 470 Z" fill="#eda62b"/>
      <path d="M1360 480 L1300 600 H1580 L1520 480 Z" fill="#f6dfa4" opacity=".35" stroke="none"/><path d="M1400 600 H1480"/></g>
  `, 5.5, '#26301f');
}

/* ---------- трибуна 900×1500, прибор ставится кодом поверх ---------- */

const podium = () => wrap(900, 1500, `
  <path d="M96 78 H804 L758 1510 H142 Z" fill="#b06c34"/>
  <path d="M96 78 H176 L212 1510 H142 Z M804 78 H724 L688 1510 H758 Z" fill="#8f5227"/>
  <path d="M176 78 L212 1510 M724 78 L688 1510"/>
  <path d="M240 150 V300 M660 150 V340 M262 760 V980 M640 780 V940 M450 800 V1040 M340 1090 V1300 M560 1060 V1240" stroke="#8f5227" stroke-width="8"/>
  <rect x="34" y="14" width="832" height="74" rx="20" fill="#c98343"/>
  <path d="M70 38 H560" stroke="#e5a868" stroke-width="10"/>
`, 11);

/** Сторожка Міндіча вместо трибуны: те же размеры, прибор встаёт туда же. Стрела шлагбаума отдельно, она двигается. */
const booth = () => wrap(900, 1500, `
  <path d="M96 78 H804 L770 1510 H130 Z" fill="#6e7378"/>
  <path d="M96 78 H176 L204 1510 H130 Z M804 78 H724 L696 1510 H770 Z" fill="#565b60"/>
  <path d="M176 78 L204 1510 M724 78 L696 1510"/>
  <path d="M250 100 V1500 M350 100 V1500 M450 100 V1500 M550 100 V1500 M650 100 V1500" stroke="#565b60" stroke-width="8"/>
  <path d="M130 1290 H770 V1400 H130 Z" fill="#eda62b"/>
  <path d="M150 1400 L220 1290 H300 L230 1400 Z M330 1400 L400 1290 H480 L410 1400 Z M510 1400 L580 1290 H660 L590 1400 Z" fill="#2b1c12" stroke="none"/>
  <path d="M130 1290 H770 V1400 H130 Z"/>
  <rect x="34" y="14" width="832" height="74" rx="14" fill="#8b9096"/>
  <path d="M70 38 H560" stroke="#b9bdc2" stroke-width="10"/>
`, 11);

/** Стрела: лежит на стойке справа, поднимается за левый край. Противовес у стойки. */
const boom = () => wrap(1100, 190, `
  <path d="M40 66 H930 V124 H40 C20 124 20 66 40 66 Z" fill="#fff8ea"/>
  <path d="M110 66 H190 L150 124 H70 Z M290 66 H370 L330 124 H250 Z M470 66 H550 L510 124 H430 Z M650 66 H730 L690 124 H610 Z M830 66 H910 L870 124 H790 Z" fill="#d4482d" stroke-width="6"/>
  <path d="M40 66 H930 V124 H40 C20 124 20 66 40 66 Z"/>
  <circle cx="56" cy="95" r="15" fill="#d4482d" stroke-width="7"/>
  <path d="M900 40 H1070 V150 H900 Z" fill="#757242"/><circle cx="964" cy="95" r="26" fill="#eda62b"/><circle cx="964" cy="95" r="7" fill="#2b1c12" stroke="none"/>
`, 11);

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
  if (PLACES[name]) return PLACES[name]();
  if (name === 'map_face') return mapFace();
  if (name === 'bg_patron') return yard();
  if (name === 'bg_1') return studio();
  if (name === 'bg_2') return cabinet();
  if (name === 'podium') return podium();
  if (name === 'podium_barrier') return booth();
  if (name === 'boom') return boom();
  return icon('<rect x="8" y="8" width="48" height="48" rx="10" fill="#e4b05c"/><path d="M24 25 C24 16 40 16 40 26 C40 33 32 32 32 39 M32 47 V48" stroke-width="5"/>');
}

const cache = new Map<string, string>();

export function placeholder(name: string): string {
  let url = cache.get(name);
  if (!url) cache.set(name, url = `data:image/svg+xml,${encodeURIComponent(draw(name))}`);
  return url;
}
