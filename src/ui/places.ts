// Фоны новых сцен 1600×1000, нарисованные кодом. На телефоне видно только середину, примерно от 400 до 1200.
const wrap = (body: string, ink: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" width="1600" height="1000">`
  + `<g stroke="${ink}" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</g></svg>`;
export const flat = (d: string, fill: string, opacity = 1) => `<path d="${d}" fill="${fill}" stroke="none"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
export const range = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));

/** Студия: на всех экранах одно и то же лицо, три пустых кресла, камера и софиты. */
function studio(): string {
  const tv = (x: number, y: number) => `<g transform="translate(${x} ${y})">
    <rect width="150" height="112" rx="12" fill="#1f3a49"/><rect x="11" y="11" width="128" height="90" rx="6" fill="#8fc1cc"/>
    <path d="M36 101 C36 70 114 70 114 101 Z" fill="#3a6f9c" stroke-width="4"/><path d="M68 72 L75 88 L82 72 Z" fill="#d4482d" stroke="none"/><ellipse cx="75" cy="47" rx="19" ry="23" fill="#f9bd94" stroke-width="4"/>
    <path d="M56 44 C52 14 98 14 94 44 C86 32 64 32 56 44 Z" fill="#4a2c1a" stroke-width="4"/><path d="M66 56 C71 62 79 62 84 56" stroke-width="3"/></g>`;
  const lamp = (x: number, tilt: number) => `<path d="M${x} 62 V92" stroke-width="9"/><g transform="translate(${x} 92) rotate(${tilt})">
    ${flat('M-30 52 L-150 620 H150 L30 52 Z', '#fff4c8', 0.1)}<path d="M-26 0 H26 L36 54 H-36 Z" fill="#1f3a49"/><ellipse cy="54" rx="36" ry="10" fill="#ffe9a8"/></g>`;
  const chair = (x: number) => `<g transform="translate(${x} 0)"><path d="M0 660 C0 628 108 628 108 660 V790 H0 Z" fill="#d4482d"/>
    <path d="M-12 730 C-12 714 14 714 14 730 V812 H-12 Z M94 730 C94 714 120 714 120 730 V812 H94 Z" fill="#a63f2a"/><path d="M8 766 H100 V816 H8 Z" fill="#e2654a"/><path d="M54 816 V876 M16 888 C30 870 78 870 92 888"/></g>`;
  return wrap(`
    <rect width="1600" height="1000" fill="#2f6174" stroke="none"/>
    ${range(9, (i) => flat(`M${i * 200 - 20} 0 H${i * 200 + 70} V690 H${i * 200 - 20} Z`, '#37708a', 0.7)).join('')}
    <rect y="690" width="1600" height="310" fill="#1f4252" stroke="none"/>${flat('M200 1000 L520 690 H1080 L1400 1000 Z', '#2b5a6e')}
    <path d="M0 690 H1600 M0 712 H1600"/>
    ${range(4, (i) => tv(96 + i * 168, 150)).join('')}${range(4, (i) => tv(850 + i * 168, 150)).join('')}
    ${range(3, (i) => tv(180 + i * 168, 288)).join('')}${range(3, (i) => tv(934 + i * 168, 288)).join('')}
    <path d="M60 462 H1540 V520 H60 Z" fill="#d4482d"/>
    ${range(16, (i) => `<path d="M${100 + i * 90 + (i % 3) * 8} 491 h${34 + (i * 17) % 30}" stroke="#ffd9b8" stroke-width="13"/>`).join('')}
    <path d="M-10 34 H1610 V62 H-10 Z" fill="#1f3a49"/>${lamp(330, -10)}${lamp(560, -4)}${lamp(1040, 4)}${lamp(1270, 10)}
    ${chair(1050)}${chair(1200)}${chair(1350)}
    <g><path d="M250 720 L176 960 M262 720 L346 960 M256 720 V930" stroke-width="13"/><path d="M160 588 H356 V720 H160 Z" fill="#3d4448"/><path d="M356 622 L430 590 V716 L356 688 Z" fill="#59636a"/>
      <circle cx="206" cy="560" r="36" fill="#6e7378"/><circle cx="296" cy="560" r="36" fill="#6e7378"/><circle cx="206" cy="560" r="8" fill="#14262f"/><circle cx="296" cy="560" r="8" fill="#14262f"/><circle cx="186" cy="616" r="11" fill="#ff6a4a"/></g>
  `, '#14262f');
}

/** Двор: панелька, белый бус с открытой дверью и билборд с улыбкой. */
function street(): string {
  const windows = range(5, (row) => range(6, (col) => {
    const [x, y] = [40 + col * 92, 150 + row * 108];
    const lit = (row * 5 + col * 3) % 7 === 0;
    return `<rect x="${x}" y="${y}" width="58" height="66" fill="${lit ? '#f2c14e' : '#7f9aa0'}"/><path d="M${x + 29} ${y} V${y + 66}" stroke-width="3.5"/>${(row + col) % 3 === 0 ? `<path d="M${x - 8} ${y + 44} H${x + 66} V${y + 80} H${x - 8} Z" fill="#b8a98a"/>` : ''}`;
  }).join('')).join('');
  const tree = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-14 0 L-10 -150 H12 L16 0 Z" fill="#7a5636"/>
    <path d="M0 -330 C70 -350 110 -290 86 -250 C130 -220 110 -140 50 -148 C20 -120 -40 -124 -56 -152 C-114 -148 -126 -222 -84 -250 C-104 -300 -58 -348 0 -330 Z" fill="#8a9a4e"/></g>`;
  return wrap(`
    <rect width="1600" height="1000" fill="#c4d3cc" stroke="none"/>
    ${flat('M1180 80 C1210 50 1270 60 1280 90 C1330 80 1350 130 1310 140 H1160 C1130 130 1140 86 1180 80 Z M700 60 C726 34 776 42 786 70 C826 62 842 104 808 112 H684 C660 102 666 66 700 60 Z', '#e6ece2')}
    <path d="M-10 96 H610 V760 H-10 Z" fill="#cdbf9f"/><path d="M-20 74 H628 V104 H-20 Z" fill="#a8987a"/>${windows}
    <path d="M250 690 H350 V760 H250 Z" fill="#6b5038"/>
    ${tree(690, 770, 0.95)}${tree(1010, 770, 0.8)}
    <g><path d="M1180 420 V780 M1420 420 V780" stroke-width="20"/><rect x="1050" y="130" width="500" height="296" rx="8" fill="#fff8ea"/><rect x="1072" y="150" width="456" height="256" fill="#8fc1cc"/>
      ${flat('M1072 330 C1180 280 1300 330 1528 260 V406 H1072 Z', '#a3b56f')}<circle cx="1160" cy="220" r="36" fill="#eda62b" stroke="none"/>
      <path d="M1290 406 C1290 330 1450 330 1450 406 Z" fill="#5f6a3c"/><circle cx="1370" cy="278" r="48" fill="#f9bd94"/><path d="M1318 262 C1320 200 1420 200 1422 262 C1390 246 1350 246 1318 262 Z" fill="#5f6a3c"/><path d="M1346 290 C1358 312 1384 312 1396 290 Z" fill="#fffaf2" stroke-width="4"/><path d="M1350 270 h2 M1388 270 h2" stroke-width="8"/></g>
    <rect y="756" width="1600" height="60" fill="#b9b2a0" stroke="none"/><rect y="812" width="1600" height="188" fill="#6c7070" stroke="none"/><path d="M0 756 H1600 M0 812 H1600"/>
    ${range(8, (i) => flat(`M${i * 220 + 30} 896 h120 l-14 20 h-120 Z`, '#e8e2cd')).join('')}
    <g><path d="M1010 852 V640 C1010 600 1034 580 1074 580 H1390 C1450 580 1482 620 1514 690 C1560 700 1572 724 1572 760 V852 Z" fill="#fff8ea"/>
      <path d="M1046 614 H1150 V700 H1046 Z" fill="#6f98a8"/><path d="M1180 606 H1326 V852 H1180 Z" fill="#33403f"/><path d="M1206 700 H1300 V742 H1206 Z" fill="#a63f2a"/><path d="M1394 614 C1434 616 1458 650 1476 696 H1394 Z" fill="#6f98a8"/>
      <path d="M1010 770 H1180 M1326 770 H1572" stroke-width="4"/><path d="M1354 744 H1378" stroke-width="8"/><circle cx="1550" cy="742" r="13" fill="#ffe08a"/>
      <circle cx="1098" cy="858" r="46" fill="#2c2f30"/><circle cx="1098" cy="858" r="17" fill="#b9bdc2"/><circle cx="1470" cy="858" r="46" fill="#2c2f30"/><circle cx="1470" cy="858" r="17" fill="#b9bdc2"/></g>
  `, '#3a3f36');
}

/** Зал: колонны, флаги, красная дорожка. */
function hall(): string {
  const column = (x: number) => `<path d="M${x} 130 H${x + 78} V700 H${x} Z" fill="#f4efe1"/><path d="M${x + 20} 150 V690 M${x + 39} 150 V690 M${x + 58} 150 V690" stroke-width="3" stroke="#c9c0a8"/>
    <path d="M${x - 16} 100 H${x + 94} V134 H${x - 16} Z M${x - 16} 690 H${x + 94} V726 H${x - 16} Z" fill="#e3dac3"/>`;
  const cloth = 'M0 0 C26 12 52 4 76 14 C70 80 88 150 74 226 C54 238 40 222 22 234 C12 238 4 234 0 230 Z';
  const flag = (x: number, stripes: string[] | null, i: number) => `<g transform="translate(${x} 270)">
    <path d="M0 -30 V500" stroke-width="10"/><circle cy="-38" r="11" fill="#eda62b"/>
    ${stripes ? `<clipPath id="f${i}"><path d="${cloth}"/></clipPath><g clip-path="url(#f${i})" stroke="none">${stripes.map((fill, k) => `<rect x="${(k * 80) / stripes.length}" width="${80 / stripes.length + 1}" height="250" fill="${fill}"/>`).join('')}</g><path d="${cloth}"/>`
    : `<path d="${cloth}" fill="#2f5f9e"/>${range(12, (k) => `<circle cx="${(38 + Math.cos((k * Math.PI) / 6) * 23).toFixed(1)}" cy="${(112 + Math.sin((k * Math.PI) / 6) * 23).toFixed(1)}" r="4" fill="#ffd45e" stroke="none"/>`).join('')}`}
    <path d="M26 20 C22 90 34 160 24 226 M52 12 C48 90 60 160 52 230" stroke-width="3" opacity=".45"/></g>`;
  return wrap(`
    <rect width="1600" height="1000" fill="#d8ded6" stroke="none"/><rect y="0" width="1600" height="96" fill="#c2cabf" stroke="none"/><path d="M0 96 H1600"/>
    ${range(5, (i) => `<path d="M${120 + i * 320} 180 H${260 + i * 320} V560 H${120 + i * 320} Z" fill="#a9c6d1"/><path d="M${190 + i * 320} 180 V560 M${120 + i * 320} 320 H${260 + i * 320}" stroke-width="4"/>`).join('')}
    ${[10, 330, 1194, 1512].map(column).join('')}
    <rect y="740" width="1600" height="260" fill="#b99a6b" stroke="none"/><path d="M0 740 H1600"/>${flat('M0 740 H1600 V764 H0 Z', '#9d7f52')}
    <path d="M560 740 H1040 L1330 1010 H270 Z" fill="#b8352a"/><path d="M596 740 L330 1010 M1004 740 L1270 1010" stroke="#eda62b" stroke-width="9"/>
    ${flag(440, ['#4f86ab', '#eda62b'], 1)}${flag(536, null, 2)}${flag(160, ['#fff8ea', '#d4482d'], 3)}${flag(256, ['#3a6f9c', '#fff8ea', '#d4482d'], 4)}
    ${flag(1000, null, 5)}${flag(1096, ['#5d8a4a', '#fff8ea', '#d4482d'], 6)}${flag(1300, ['#2e2a28', '#d4482d', '#eda62b'], 7)}${flag(1396, ['#d4482d', '#fff8ea', '#3a6f9c'], 8)}
    <g><path d="M800 0 V60" stroke-width="7"/><path d="M660 96 C690 150 910 150 940 96 Z" fill="#eda62b"/>${range(7, (i) => `<path d="M${668 + i * 44} 96 V66" stroke-width="6"/><path d="M${668 + i * 44} 64 c10 -12 6 -22 0 -30 c-6 8 -10 18 0 30 Z" fill="#fff4c8" stroke-width="3.5"/>`).join('')}</g>
    <g stroke-width="8">${[[470, 900], [380, 976], [1130, 900], [1220, 976]].map(([x, y]) => `<path d="M${x} ${y} V${y! - 150}"/><circle cx="${x}" cy="${y! - 158}" r="13" fill="#eda62b"/><path d="M${x! - 26} ${y} H${x! + 26}"/>`).join('')}
      <path d="M470 756 C440 830 400 840 380 832 M1130 756 C1160 830 1200 840 1220 832" stroke="#7d2230" stroke-width="13"/></g>
  `, '#3e4638');
}

/** Штаб: каменная стена, термос и бумаги. Карту поверх рисует map.ts. */
function mapRoom(): string {
  return wrap(`
    <rect width="1600" height="1000" fill="#8a7352" stroke="none"/>
    ${range(9, (i) => `${flat(`M0 ${i * 92} H1600 V${i * 92 + 90} H0 Z`, i % 2 ? '#94794f' : '#8a7049')}<path d="M0 ${i * 92 + 91} H1600" stroke-width="4"/>${range(4, (k) => `<path d="M${(k * 430 + i * 170) % 1600} ${i * 92} v90" stroke-width="4"/>`).join('')}`).join('')}
    <rect y="800" width="1600" height="200" fill="#5d4a35" stroke="none"/><path d="M0 800 H1600 M0 824 H1600"/>
    <g><path d="M80 760 H380 V800 H80 Z" fill="#a9793b"/><path d="M130 760 V640 C130 620 190 620 190 640 V760 Z" fill="#40698c"/><path d="M134 612 H186 V636 H134 Z" fill="#d9d0bb"/><path d="M240 760 V716 H300 V742 C300 754 290 760 280 760 Z" fill="#fff8ea"/><path d="M300 722 C322 722 322 748 300 748"/></g>
    <g><path d="M1290 760 H1560 V800 H1290 Z" fill="#a9793b"/><path d="M1330 760 L1350 700 H1490 L1470 760 Z" fill="#fff8ea"/><path d="M1356 722 H1464 M1350 740 H1440" stroke-width="4"/><path d="M1500 752 L1540 690" stroke="#d4482d" stroke-width="12"/></g>
  `, '#33271a');
}

/** Финал: утро у моря, гора-медведь, кипарисы. Герои и столик стоят поверх: milestone.ts. */
function coffee(): string {
  const cypress = (x: number, y: number, s: number) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0 C-44 -40 -38 -190 0 -300 C38 -190 44 -40 0 0 Z M0 0 V34" fill="#4f6b45"/>`;
  const gull = (x: number, y: number, s: number) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-40 -8 C-24 -26 -8 -18 0 0 C8 -18 24 -26 40 -8" stroke-width="7"/>`;
  return wrap(`
    <rect width="1600" height="1000" fill="#ffd9a0" stroke="none"/>${flat('M0 0 H1600 V150 C1100 220 500 90 0 190 Z', '#ffc07f')}${flat('M0 300 C420 250 900 340 1600 260 V520 H0 Z', '#ffe7bf')}
    <circle cx="1010" cy="380" r="104" fill="#fff4d2" stroke="none"/>
    <rect y="470" width="1600" height="300" fill="#4f9bb0" stroke="none"/><path d="M0 470 H1600"/>
    ${range(11, (i) => `<path d="M${(i * 283) % 1500 + 20} ${510 + (i * 37) % 190} q26 -14 52 0 t52 0" stroke="#bfe0e2" stroke-width="6"/>`).join('')}
    <path d="M-10 470 V300 C60 250 130 262 190 300 C270 220 420 210 470 300 C520 330 560 380 590 430 C640 434 676 452 690 470 Z" fill="#7e8a63"/><path d="M190 300 C230 340 240 400 236 466 M470 300 C440 350 430 410 440 466" stroke-width="4"/>
    <path d="M-10 770 C300 720 620 752 900 770 C1200 744 1420 740 1610 764 V1010 H-10 Z" fill="#e3c386"/>
    ${cypress(90, 800, 1.25)}${cypress(200, 820, 0.95)}${cypress(1500, 800, 1.3)}${cypress(1396, 824, 0.92)}
    ${gull(700, 200, 1)}${gull(800, 150, 0.7)}${gull(560, 130, 0.55)}
  `, '#3c2c1c');
}

/** Столик с двумя чашками, перед героями. */
function table(): string {
  const cup = (x: number, y: number) => `<g transform="translate(${x} ${y})"><path d="M-54 -20 C-50 -78 -20 -60 -26 -108 M0 -20 C6 -70 30 -62 22 -116" stroke="#fff8ea" stroke-width="9"/>
    <ellipse cy="64" rx="104" ry="17" fill="#fff8ea"/><path d="M-66 0 H66 C66 44 40 62 0 62 C-40 62 -66 44 -66 0 Z" fill="#fff8ea"/><path d="M-66 14 H66 V26 C66 30 65 33 64 36 H-64 C-65 33 -66 30 -66 26 Z" fill="#4f86ab" stroke="none"/><path d="M-64 36 H64 C62 42 59 47 55 50 H-55 C-59 47 -62 42 -64 36 Z" fill="#eda62b" stroke="none"/>
    <path d="M-66 0 H66 C66 44 40 62 0 62 C-40 62 -66 44 -66 0 Z"/><ellipse rx="66" ry="13" fill="#5b3420"/><path d="M66 12 C104 8 104 48 58 44" stroke-width="9"/></g>`;
  return wrap(`
    <path d="M430 880 C430 836 1170 836 1170 880 C1170 924 430 924 430 880 Z" fill="#c98343"/><path d="M430 880 V902 C430 946 1170 946 1170 902 V880" fill="#a9683a"/>
    ${cup(650, 818)}${cup(940, 818)}
  `, '#3c2c1c').replace('viewBox="0 0 1600 1000" width="1600" height="1000"', 'viewBox="420 690 760 262" width="760" height="262"');
}

export const PLACES: Record<string, () => string> = {
  bg_3: studio, bg_4: street, bg_5: hall, bg_7: mapRoom, final_coffee: coffee, final_table: table,
};
