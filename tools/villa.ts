// Сцена Міндіча: вилла на закате и роскошь вокруг него, без надписей. В игру идут готовые картинки:
// node tools/villa.ts <папка> кладёт туда bg_6.svg и riches.svg, дальше работает tools/villa.sh.
import { writeFileSync } from 'node:fs';
import { flat, range } from '../src/ui/places.ts';

const GOLD = '#f2b632';
const LIGHT = '#ffe28a';
const SHADE = '#cf8f22';
const DEEP = '#8f5a12';
const INK = '#2b1a14';

const sheet = (box: string, line: number, body: string) => {
  const [, , w, h] = box.split(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w}" height="${h}">`
    + `<g stroke="${INK}" stroke-width="${line}" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</g></svg>`;
};

/** Вилла. Дом сдвинут вправо: слева от героя стоит унитаз, а голова закрывает 700–910.
 *  На телефоне видно от 506 до 1094 и только верхние 320 точек, поэтому купол, фронтон и балкон — там. */
function villa(): string {
  const pane = (x: number, y: number, w: number, h: number) => {
    const r = w / 2;
    return `<path d="M${x - 9} ${y + h} V${y + r} A${r + 9} ${r + 9} 0 0 1 ${x + w + 9} ${y + r} V${y + h} Z" fill="#fffaf0"/>
      <path d="M${x} ${y + h} V${y + r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h} Z" fill="#ffd45e" stroke-width="4"/>
      ${flat(`M${x + 3} ${y + h - 2} V${y + r} Q${x + 5} ${y + 8} ${x + r} ${y + 4} Q${x + w * 0.4} ${y + h * 0.55} ${x + w * 0.22} ${y + h - 2} Z M${x + w - 3} ${y + h - 2} V${y + r} Q${x + w - 5} ${y + 8} ${x + r} ${y + 4} Q${x + w * 0.6} ${y + h * 0.55} ${x + w * 0.78} ${y + h - 2} Z`, '#c8452f')}
      <path d="M${x + r} ${y + 2} V${y + h} M${x} ${y + r + 6} H${x + w}" stroke-width="3.5"/>`;
  };
  const rail = (from: number, to: number, y: number, fill = '#fffaf0') => `${range(Math.round((to - from) / 17), (i) => `<path d="M${from + 6 + i * 17} ${y + 8} h7 v26 h-7 Z" fill="${fill}" stroke-width="3"/>`).join('')}
    <path d="M${from - 6} ${y} H${to + 6} V${y + 9} H${from - 6} Z M${from - 6} ${y + 33} H${to + 6} V${y + 42} H${from - 6} Z" fill="${fill}" stroke-width="4"/>`;
  const column = (x: number) => `<path d="M${x - 15} 312 H${x + 15} V574 H${x - 15} Z" fill="#fffaf0"/>${flat(`M${x + 4} 316 H${x + 12} V570 H${x + 4} Z`, '#dcc89e')}
    <path d="M${x - 24} 294 H${x + 24} L${x + 16} 314 H${x - 16} Z M${x - 22} 572 H${x + 22} V590 H${x - 22} Z" fill="${GOLD}"/>`;
  const cypress = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 C-48 -40 -42 -190 0 -300 C42 -190 48 -40 0 0 Z M0 0 V30" fill="#3f5d43"/>${flat('M-6 -34 C-32 -70 -28 -180 -4 -252 C-14 -170 -16 -100 -6 -34 Z', '#567a52')}</g>`;
  const palm = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-9 0 C-2 -80 -8 -160 6 -230 H18 C8 -150 12 -80 12 0 Z" fill="#8a5a36"/>
    ${[[-120, -176, -70, -262], [-104, -250, -46, -306], [-34, -322, -34, -272], [74, -318, 62, -262], [134, -244, 78, -300], [136, -168, 92, -262]].map(([a, b, c, d]) => `<path d="M12 -232 Q${c} ${d} ${a} ${b} Q${c! * 0.7} ${d! + 34} 12 -232 Z" fill="#4f7a4a"/>`).join('')}</g>`;
  const star = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff4c8" stroke="none"/>`;
  return sheet('0 0 1600 1000', 5.5, `
    <rect width="1600" height="1000" fill="#35566f" stroke="none"/>${flat('M0 150 C420 90 900 210 1600 120 V600 H0 Z', '#4b7389')}${flat('M0 300 C380 236 980 330 1600 262 V620 H0 Z', '#d98f68')}${flat('M0 392 C420 342 1000 420 1600 356 V640 H0 Z', '#f5c283')}
    ${[[330, 70, 4], [470, 40, 3], [610, 84, 3.5], [780, 46, 4], [1100, 60, 3], [1300, 110, 4], [1420, 70, 3.5], [1520, 150, 3], [250, 170, 3], [860, 110, 3]].map(([x, y, r]) => star(x!, y!, r!)).join('')}
    <g transform="translate(1142 128) rotate(-9) scale(-.74 .74)"><path d="M96 6 H420 M96 -6 H360" stroke="#dfeaea" stroke-width="7" opacity=".55"/><path d="M62 -10 L98 -52 H116 L100 -8 Z" fill="${GOLD}"/>
      <path d="M-92 4 C-78 -14 -48 -20 0 -20 H84 C102 -20 108 -8 100 2 C88 14 50 18 0 18 C-50 18 -82 16 -92 4 Z" fill="#fffaf0"/><path d="M-88 6 H102" stroke="${SHADE}" stroke-width="6"/><path d="M-6 6 L44 44 H66 L44 4 Z" fill="#e6dcc4"/>
      <path d="M-76 -8 L-62 -15 H-48 V-6 Z" fill="#4b7389" stroke-width="3"/>${range(5, (i) => `<circle cx="${-30 + i * 20}" cy="-8" r="4.500" fill="#4b7389" stroke-width="2.500"/>`).join('')}</g>
    <path d="M-10 520 C80 420 170 470 240 440 C330 400 420 460 520 430 C640 400 700 440 800 420 C1000 390 1220 440 1330 410 C1430 390 1520 440 1610 420 V640 H-10 Z" fill="#48624a"/>
    ${palm(300, 590, 1.05)}${palm(1486, 600, 1.15)}

    <path d="M1330 392 H1548 V592 H1330 Z" fill="#f3e2bd"/>${range(3, (i) => pane(1352 + i * 66, 446, 44, 144)).join('')}${rail(1336, 1546, 352)}
    <path d="M1226 140 H1262 V214 H1226 Z M704 140 H740 V214 H704 Z" fill="#fff1d6"/><path d="M1218 128 H1270 V146 H1218 Z M696 128 H748 V146 H696 Z" fill="${GOLD}"/>
    <path d="M622 274 L676 196 H1294 L1348 274 Z" fill="#9c4430"/>${flat('M1130 196 H1294 L1348 274 H1160 Z', '#7f3526')}<path d="M650 236 H1320 M700 214 L684 252 M780 214 L768 252 M860 214 L852 252 M1120 214 L1128 252 M1200 214 L1212 252 M1276 214 L1292 252" stroke="#6c2c20" stroke-width="4"/>
    <path d="M670 184 H1300 V200 H670 Z" fill="${GOLD}"/>
    <path d="M640 280 H1330 V592 H640 Z" fill="#fff1d6"/>${flat('M1132 283 H1327 V590 H1132 Z', '#f3dfb6')}<path d="M618 270 H1352 V292 H618 Z M632 424 H1338 V440 H632 Z" fill="#fffaf0"/>
    ${range(23, (i) => star(632 + i * 32, 300, 4.5)).join('')}
    ${[668, 764, 1158, 1254].map((x) => pane(x, 320, 50, 84) + pane(x - 3, 462, 56, 128)).join('')}
    ${rail(1150, 1322, 392, LIGHT)}${rail(656, 826, 392, LIGHT)}

    <path d="M926 170 H1044 V212 H926 Z" fill="#fff1d6"/>${range(4, (i) => `<path d="M${938 + i * 26} 212 V190 a8 8 0 0 1 16 0 V212 Z" fill="#ffd45e" stroke-width="3.500"/>`).join('')}
    <path d="M916 172 C916 62 1054 62 1054 172 Z" fill="${GOLD}"/>${flat('M1010 98 C1040 110 1050 140 1050 169 H1016 C1026 140 1024 116 1010 98 Z', SHADE)}<path d="M985 90 V170 M962 94 C944 116 940 146 942 170 M1008 94 C1026 116 1030 146 1028 170" stroke="${DEEP}" stroke-width="4"/>${flat('M932 154 C932 124 942 106 956 98 C946 116 942 136 942 156 Z', LIGHT)}
    <path d="M908 168 H1062 V182 H908 Z" fill="#fffaf0"/><path d="M976 92 V70 H994 V92 Z" fill="#fff1d6"/><path d="M985 70 V36" stroke-width="8"/><circle cx="985" cy="58" r="9" fill="${GOLD}"/><path d="M985 34 L1018 42 L985 52 Z" fill="#c8452f" stroke-width="4"/>
    <path d="M842 280 L985 200 L1128 280 Z" fill="#fffaf0"/><path d="M886 270 L985 215 L1084 270 Z" fill="#f3dfb6" stroke-width="4"/><circle cx="985" cy="250" r="19" fill="${GOLD}"/><path d="M978 258 L992 242" stroke-width="4"/><circle cx="979" cy="244" r="2.600" stroke-width="3.500"/><circle cx="991" cy="256" r="2.600" stroke-width="3.500"/>
    <path d="M846 276 H1124 V298 H846 Z" fill="#fffaf0"/><path d="M856 287 H1114" stroke="${SHADE}" stroke-width="5"/>
    ${pane(952, 318, 66, 86)}<path d="M940 456 H1030 V590 H940 Z" fill="#fffaf0"/><path d="M948 590 V500 A37 37 0 0 1 1022 500 V590 Z" fill="#7a3b26"/><path d="M985 464 V590 M948 508 H1022" stroke-width="4"/><circle cx="976" cy="546" r="5" fill="${GOLD}" stroke-width="3"/><circle cx="994" cy="546" r="5" fill="${GOLD}" stroke-width="3"/>
    ${rail(868, 1102, 396, GOLD)}${[874, 938, 1032, 1096].map(column).join('')}
    <path d="M838 588 H1132 L1146 606 H824 Z M824 606 H1146 L1162 626 H808 Z" fill="#fffaf0"/><path d="M948 588 H1022 L1040 630 H930 Z" fill="#c8452f"/>

    <path d="M-10 616 C300 596 640 622 820 622 H1160 C1300 610 1460 604 1610 616 V1010 H-10 Z" fill="#6f8d4d"/>${flat('M806 626 H1164 L1420 1010 H560 Z', '#ecd3a0')}
    <path d="M60 700 C60 650 480 650 480 700 C480 760 60 760 60 700 Z" fill="#fffaf0"/><path d="M84 700 C84 664 456 664 456 700 C456 744 84 744 84 700 Z" fill="#4fb0bf"/><path d="M150 694 q22 -10 44 0 t44 0 M290 712 q22 -10 44 0 t44 0" stroke="#c8ecec" stroke-width="5"/>
    ${cypress(462, 640, 1.1)}${cypress(604, 640, 1.16)}${cypress(530, 652, 1.36)}${cypress(398, 648, 0.86)}${cypress(1352, 640, 0.98)}
  `);
}

/** Высота кучи над полом: ломаная, между точками прямая. */
const height = (line: [number, number][], x: number) => {
  const i = line.findIndex(([at]) => at >= x);
  if (i < 1) return 900;
  const [[x0, y0], [x1, y1]] = [line[i - 1]!, line[i]!];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
};
/** Одинаковый «случай» при каждом запуске. */
const luck = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };

const LEFT: [number, number][] = [[-985, 890], [-900, 640], [-800, 400], [-700, 200], [-610, 60], [-530, -30], [-490, -58], [-150, -58], [-90, 0]];
const RIGHT: [number, number][] = [[160, 0], [230, -34], [560, -40], [690, 6], [820, 110], [930, 300], [1040, 580], [1130, 890]];

/** Куча пачек с деньгами, среди них слитки. За трибуной не видно ничего, там пусто. */
function heap(line: [number, number][]): string {
  const from = line[0]![0], to = line.at(-1)![0];
  const inner = range(24, (i) => from + 60 + ((to - from - 120) * i) / 23);
  let out = flat(`M${inner.map((x) => `${x.toFixed()} ${(Math.max(height(line, x - 60), height(line, x + 60)) + 40).toFixed()}`).join(' L')} V900 H${from + 60} Z`, '#4e5a34');
  for (let row = 0, y = -62; y < 880; row++, y += 42) {
    for (let x = from - (row % 2) * 54; x < to; x += 108) {
      const mid = x + 54, n = row * 31 + x;
      if (y < height(line, mid) - 24 || (y > 24 && Math.abs(mid - 60) < 200)) continue;
      const tilt = (luck(n) - 0.5) * 5;
      out += `<use href="#${luck(n + 7) < 0.2 ? 'b' : 'c'}" transform="translate(${x + 2} ${y}) rotate(${tilt.toFixed(1)})"/>`;
    }
  }
  return out;
}

/** Золотой унитаз на мраморе, вокруг сияние, вместо бумаги деньги. */
const toilet = () => `
  <g fill="#ffe9a8" stroke="none" opacity=".34">${range(14, (i) => `<path d="M0 0 L-24 -262 H24 Z" transform="translate(-330 -226) rotate(${(i * 360) / 14 + 8})"/>`).join('')}</g>
  <path d="M-478 -84 H-190 V-56 H-478 Z" fill="#fffaf0"/><path d="M-494 -58 H-174 V-22 H-494 Z" fill="#f0e6d2"/><path d="M-440 -72 q30 -8 60 4 M-300 -74 q34 10 70 0 M-460 -40 q50 -10 90 4 M-280 -38 q40 8 80 -2" stroke="#c9bda5" stroke-width="3.500"/>
  <g transform="translate(-330 -84)">
    <path d="M-128 -272 H-44 V-128 C-44 -112 -128 -112 -128 -128 Z" fill="${GOLD}"/>${flat('M-66 -268 H-47 V-128 C-47 -120 -56 -118 -66 -117 Z', SHADE)}<path d="M-112 -246 V-164" stroke="${LIGHT}" stroke-width="10"/>
    <path d="M-138 -290 C-138 -298 -134 -302 -126 -302 H-46 C-38 -302 -34 -298 -34 -290 V-270 H-138 Z" fill="${GOLD}"/><path d="M-124 -292 H-62" stroke="${LIGHT}" stroke-width="6"/><circle cx="-54" cy="-306" r="8" fill="#d4482d"/>
    <path d="M-44 -148 C-58 -214 -40 -296 4 -296 C48 -296 58 -214 40 -148 Z" fill="${GOLD}"/><path d="M-26 -156 C-36 -214 -22 -276 4 -276 C32 -276 38 -214 24 -156 Z" fill="${SHADE}" stroke-width="4"/>${flat('M-20 -170 C-26 -218 -16 -262 0 -268 C-8 -240 -10 -206 -6 -168 Z', LIGHT, 0.75)}
    <path d="M-80 -140 C-82 -98 -46 -78 -32 -58 C-27 -46 -28 -32 -34 -22 C-50 -18 -50 0 -36 0 H62 C78 0 76 -18 60 -22 C55 -36 57 -48 66 -60 C96 -76 118 -100 118 -140 Z" fill="${GOLD}"/>
    ${flat('M114 -136 C112 -104 92 -80 62 -64 C52 -50 50 -34 56 -20 C68 -16 70 -6 62 -3 H26 C34 -30 30 -52 44 -72 C62 -92 84 -108 88 -136 Z', SHADE)}<path d="M-62 -118 C-56 -98 -38 -88 -26 -76" stroke="${LIGHT}" stroke-width="10"/>
    <ellipse cx="19" cy="-142" rx="103" ry="22" fill="${LIGHT}"/><ellipse cx="19" cy="-143" rx="70" ry="12" fill="${DEEP}" stroke-width="4"/>${flat('M-28 -137 C-8 -130 46 -130 66 -137 C48 -146 -10 -146 -28 -137 Z', '#8fd0d8')}
    <path d="M-120 -344 H-66 V-302 H-120 C-132 -306 -132 -340 -120 -344 Z" fill="#a3b56f"/><ellipse cx="-66" cy="-323" rx="10" ry="21" fill="#fffaf0"/><ellipse cx="-66" cy="-323" rx="3.500" ry="8" fill="${DEEP}" stroke-width="3"/>
    <path d="M-122 -322 H-80 V-206 l-10.500 -9 l-10.500 9 l-10.500 -9 l-10.500 9 Z" fill="#a3b56f" stroke-width="4"/><path d="M-122 -284 H-80 M-122 -246 H-80" stroke-width="3" stroke-dasharray="5 6"/>${[-303, -265, -228].map((y) => `<circle cx="-101" cy="${y}" r="9" fill="#fff3d6" stroke-width="3"/><path d="M-116 ${y - 8} v16 M-86 ${y - 8} v16" stroke="#6b7a3c" stroke-width="3.500"/>`).join('')}
  </g>`;

/** Лев с виллы: сидит прямо, грива зубцами. */
const lion = (x: number, y: number, s: number) => {
  const mane = range(36, (i) => { const a = (i * Math.PI) / 18, r = i % 2 ? 55 : 66; return `${(Math.sin(a) * r).toFixed(1)} ${(-150 - Math.cos(a) * r).toFixed(1)}`; }).join(' L');
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-82 0 H82 V26 H-82 Z" fill="#fffaf0"/><path d="M52 -10 C104 -20 96 -84 74 -80" stroke-width="15"/><path d="M52 -10 C104 -20 96 -84 74 -80" stroke="${GOLD}" stroke-width="6"/>
    <path d="M-44 -112 C-66 -60 -70 -24 -66 0 H66 C70 -24 66 -60 44 -112 Z" fill="${GOLD}"/>${flat('M26 -112 H44 C64 -60 68 -24 64 -3 H34 C42 -40 38 -80 26 -112 Z', SHADE)}<path d="M-26 -70 V-6 M26 -70 V-6 M-52 -2 V-16 M-38 -2 V-14 M38 -2 V-14 M52 -2 V-16" stroke-width="4"/>
    <path d="M${mane} Z" fill="${SHADE}"/><circle cy="-146" r="41" fill="${GOLD}"/><circle cx="-31" cy="-181" r="11" fill="${GOLD}"/><circle cx="31" cy="-181" r="11" fill="${GOLD}"/>
    <path d="M-27 -156 q9 -9 18 0 M9 -156 q9 -9 18 0 M0 -134 V-124 M-15 -118 Q-7 -112 0 -122 Q7 -112 15 -118" stroke-width="4.500"/><path d="M-10 -142 H10 L0 -131 Z" fill="${INK}" stroke-width="3"/>${flat('M-30 -166 C-24 -178 -10 -184 2 -183 C-10 -178 -20 -172 -24 -162 Z', LIGHT)}</g>`;
};

const gem = (x: number, y: number, s: number, fill: string, light: string) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-26 -10 L-14 -26 H14 L26 -10 L0 24 Z" fill="${fill}"/><path d="M-26 -10 H26 M-10 -10 L0 22 L10 -10 L0 -26 Z" stroke-width="3"/>${flat('M-22 -11 L-12 -23 H-3 L-10 -11 Z', light)}</g>`;

/** Всё, что стоит вокруг героя. Начало координат — его середина и верх трибуны, 880 точек — его рост.
 *  На компьютере видно от −630 до 790, на телефоне по бокам трибуны только −450…−370 и 560…840. */
function riches(): string {
  return sheet('-1000 -560 2150 1460', 5, `
    <defs><g id="c" stroke="#4a4a28" stroke-width="3.500"><rect width="104" height="44" rx="6" fill="#8b9b55"/><path d="M12 12 H28 M12 32 H28 M76 12 H92 M76 32 H92" stroke="#73823f"/><path d="M39 0 H65 V44 H39 Z" fill="#e6dcb2"/><circle cx="52" cy="22" r="6" fill="#d9a53a" stroke-width="2.500"/></g>
      <g id="b" stroke="#5a3d14"><path d="M14 2 H90 L103 44 H1 Z" fill="${GOLD}" stroke-width="3.500"/><path d="M20 9 H84 L87 17 H17 Z" fill="${LIGHT}" stroke="none"/><path d="M34 31 H70" stroke="${DEEP}" stroke-width="4"/></g>
      <g id="o"><circle r="13" fill="${GOLD}" stroke-width="3.500"/><circle r="6.500" stroke="${DEEP}" stroke-width="2.500"/></g></defs>
    ${toilet()}${heap(LEFT)}${heap(RIGHT)}
    <path d="M-494 -58 H-174 V-22 H-494 Z" fill="#f0e6d2"/><path d="M-460 -40 q50 -10 90 4 M-280 -38 q40 8 80 -2" stroke="#c9bda5" stroke-width="3.500"/>

    <path d="M-604 62 L-664 88 V290 L-604 272 Z" fill="#8a949b"/><circle cx="-634" cy="180" r="20" fill="${GOLD}"/><path d="M-634 158 V202 M-655 184 L-613 176" stroke-width="4"/>
    <rect x="-606" y="52" width="230" height="228" rx="14" fill="#5d6870"/><rect x="-584" y="74" width="186" height="184" fill="#23292d"/><path d="M-584 164 H-398"/>
    ${[[-576, 120], [-486, 120], [-531, 84], [-576, 214], [-486, 214]].map(([x, y]) => `<use href="#b" transform="translate(${x} ${y}) scale(.84)"/>`).join('')}<use href="#c" transform="translate(-536 176) scale(.84)"/>
    <g transform="translate(-496 400) rotate(-6)"><path d="M-128 -96 H128 V96 H-128 Z" fill="${GOLD}"/><path d="M-104 -72 H104 V72 H-104 Z" fill="#8fc1cc"/>${flat('M-101 14 H101 V69 H-101 Z', '#3f7f97')}<path d="M-60 14 H70 L46 42 H-40 Z" fill="#fffaf0"/><path d="M-30 14 V-10 H26 L40 14 M-16 -10 V-28 H12 V-10" fill="#fffaf0"/><path d="M-20 2 H22" stroke="#3f7f97" stroke-width="6"/>
      <path d="M-116 -84 l14 14 M116 -84 l-14 14 M-116 84 l14 -14 M116 84 l-14 -14" stroke="${DEEP}"/>${flat('M-120 -90 H112 L104 -80 H-112 Z', LIGHT)}</g>
    ${[[-640, 640], [-530, 640], [-420, 640], [-585, 594], [-475, 594], [-530, 548]].map(([x, y]) => `<use href="#b" x="${x}" y="${y}"/>`).join('')}

    <g transform="translate(-24 0)"><path d="M190 -22 C182 -52 212 -56 262 -56 C312 -56 342 -52 334 -22 C344 6 306 6 262 6 C218 6 180 6 190 -22 Z" fill="#b8352a"/><path d="M214 -52 L204 -118 L238 -88 L262 -132 L286 -88 L320 -118 L310 -52 C290 -42 234 -42 214 -52 Z" fill="${GOLD}"/>${flat('M286 -84 L317 -112 L307 -53 C300 -50 292 -48 282 -47 Z', SHADE)}
    <circle cx="204" cy="-120" r="8" fill="#fffaf0"/><circle cx="262" cy="-134" r="9" fill="#d4482d"/><circle cx="320" cy="-120" r="8" fill="#fffaf0"/><circle cx="262" cy="-64" r="8" fill="#4f9bb0" stroke-width="4"/><circle cx="234" cy="-66" r="6" fill="#d4482d" stroke-width="4"/><circle cx="290" cy="-66" r="6" fill="#d4482d" stroke-width="4"/></g>
    <g transform="translate(548 -4)"><path d="M10 -84 L34 -176 L58 -170 L38 -78 Z" fill="#3f6b45"/><path d="M32 -176 L42 -210 L60 -205 L58 -168 Z" fill="${GOLD}"/><path d="M-50 -88 H50 L38 6 H-38 Z" fill="#cfd8da"/>${flat('M22 -86 H47 L36 3 H14 Z', '#9fabb0')}<path d="M-56 -100 H56 V-84 H-56 Z" fill="#e8eeee"/><path d="M-44 -100 L-32 -118 L-14 -102 L2 -120 L16 -100" fill="#d8f0f2" stroke-width="4"/></g>
    ${lion(690, 40, 1.02)}
    <path d="M400 268 C340 230 344 140 398 112 V84 H462 V112 C516 140 520 230 460 268 Z" fill="#fffaf0"/><path d="M388 76 H472 V92 H388 Z M394 262 H466 V282 H394 Z" fill="${GOLD}"/><path d="M362 178 q17 -20 34 0 t34 0 t34 0 t34 0 M366 206 q16 14 32 0 t32 0 t32 0 t32 0" stroke="#3a6f9c" stroke-width="7"/><path d="M430 124 C444 136 444 152 430 162 C416 152 416 136 430 124 Z" fill="#3a6f9c" stroke-width="3"/>
    <path d="M536 176 C530 96 760 96 754 176 Z" fill="#7a4a2c"/><path d="M572 116 L566 176 M718 116 L724 176" stroke="${GOLD}" stroke-width="12"/>
    <path d="M540 180 C560 142 606 150 622 138 C650 126 676 146 700 146 C730 150 744 164 750 180 Z" fill="${SHADE}"/>${[[562, 172], [590, 160], [618, 150], [646, 146], [674, 154], [702, 160], [728, 172], [604, 176], [634, 170], [664, 174], [694, 178]].map(([x, y]) => `<use href="#o" x="${x}" y="${y}"/>`).join('')}
    ${gem(576, 146, 0.8, '#d4482d', '#f29a86')}${gem(712, 142, 0.8, '#3f8f5a', '#9fd8ae')}
    <path d="M526 180 H764 V290 H526 Z" fill="#8f5a34"/><path d="M526 216 H764 M526 252 H764" stroke="#6b4026" stroke-width="4"/><path d="M526 180 H764 V198 H526 Z M560 180 H586 V290 H560 Z M704 180 H730 V290 H704 Z" fill="${GOLD}"/><path d="M626 188 H664 V232 H626 Z" fill="${GOLD}"/><circle cx="645" cy="206" r="6" fill="${INK}" stroke="none"/><path d="M645 206 V220"/>
    <path d="M600 184 C596 216 612 236 604 258 M604 258 C600 274 616 280 620 266" stroke="#fffaf0" stroke-width="9" stroke-dasharray=".1 11"/>
    <g transform="translate(660 400)"><path d="M-104 44 C-112 20 -60 12 0 12 C60 12 112 20 104 44 C114 74 60 78 0 78 C-60 78 -114 74 -104 44 Z" fill="#7d2f55"/><circle cy="8" r="46" stroke-width="22"/><circle cy="8" r="46" stroke="${GOLD}" stroke-width="13"/>${gem(0, -62, 2.1, '#bfeaf2', '#ffffff')}</g>
    <g transform="translate(588 566)"><path d="M-226 44 C-230 10 -200 -2 -156 -8 L-84 -54 C-58 -72 50 -74 84 -58 L142 -18 C192 -14 222 0 222 40 L214 62 H-218 Z" fill="${GOLD}"/>${flat('M-214 40 C-120 26 120 26 218 40 L210 58 H-214 Z', SHADE)}<path d="M-130 -10 L-74 -44 C-60 -54 -26 -56 -10 -56 V-10 Z M10 -56 C40 -56 66 -52 78 -44 L116 -10 H10 Z" fill="#35566f"/>${flat('M-112 -14 L-68 -40 H-50 L-88 -14 Z M24 -14 L38 -50 H54 L42 -14 Z', '#8fb4c4')}
      <path d="M0 -8 V56 M-20 8 H-40" stroke-width="4"/><path d="M-222 14 L-196 8 L-190 24 L-224 30 Z" fill="#fff4c8" stroke-width="4"/><path d="M196 4 H220 V20 H196 Z" fill="#d4482d" stroke-width="4"/>${flat('M-150 -2 C-60 -6 60 -6 180 0 L176 8 C60 2 -60 2 -160 8 Z', LIGHT)}
      ${[-142, 138].map((x) => `<circle cx="${x}" cy="60" r="40" fill="#2b2a2e"/><circle cx="${x}" cy="60" r="21" fill="${LIGHT}"/><path d="M${x} 40 V80 M${x - 20} 60 H${x + 20}" stroke-width="4"/>`).join('')}</g>
    ${[[-600, 40], [-388, 24], [-372, 300], [-640, 500], [350, 300], [500, 300], [790, 330], [800, 470], [340, 470], [-380, 510]].map(([x, y]) => `<use href="#o" x="${x}" y="${y}"/>`).join('')}
  `);
}

for (const [name, draw] of Object.entries({ bg_6: villa, riches })) writeFileSync(`${process.argv[2]}/${name}.svg`, draw());
