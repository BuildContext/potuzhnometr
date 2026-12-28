// Сейф Міндіча по частям: дверь, нутро, крышка, цоколь, скотч и печать НАБУ. Рисует код, в картинки превращает rsvg-convert.
//   node tools/safe.ts            все части в assets/sprites
//   node tools/safe.ts <папка>    ещё и PNG туда, посмотреть
// Нужны rsvg-convert и magick. Размеры и места — в src/data/safe.ts. Деньги рисовала модель: сначала tools/sheet.sh sheet_cash.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { SAFE, SAFE_BITS } from '../src/data/safe.ts';

const INK = '#2b1c12';
/** Точек картинки на точку трибуны: хватает и экрану с двойной плотностью. */
const SCALE = 1.5;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const line = (d: string, color: string, width: number, more = '') => `<path d="${d}" stroke="${color}" stroke-width="${width}" ${more}/>`;
const shape = (d: string, fill: string, width: number) => `<path d="${d}" fill="${fill}" stroke-width="${width}"/>`;
const shade = (id: string, stops: [at: number, color: string][], flat = false) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${flat ? 1 : 0}" y2="${flat ? 0 : 1}">${stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('')}</linearGradient>`;

const DEFS = `<defs>
  ${shade('steel', [[0, '#8191a0'], [0.12, '#74838f'], [0.55, '#66747f'], [1, '#535f69']])}
  ${shade('panel', [[0, '#6f7e8a'], [0.5, '#64727d'], [1, '#515d67']])}
  ${shade('low', [[0, '#5f6d78'], [1, '#4c5761']])}
  ${shade('edge', [[0, '#a9b8c4'], [0.5, '#93a3af'], [1, '#7a8894']])}
  ${shade('gold', [[0, '#ffe08a'], [0.28, '#f0bb38'], [0.72, '#dba42a'], [1, '#b17d18']])}
  ${shade('lid', [[0, '#4a4758'], [0.3, '#363341'], [1, '#26242d']])}
  ${shade('dark', [[0, '#0e0907'], [0.45, '#1d1410'], [1, '#2c2019']], true)}
  ${shade('paper', [[0, '#fffefa'], [1, '#efe9dc']])}
  <linearGradient id="deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e0704" stop-opacity=".8"/><stop offset="1" stop-color="#0e0704" stop-opacity="0"/></linearGradient>
</defs>`;

const bolt = (x: number, y: number, r = 13, turn = 30) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="url(#gold)" stroke-width="7"/>
  <g transform="rotate(${turn})"><path d="M${-r * 0.55} 0 H${r * 0.55}" stroke-width="4.5"/></g><path d="M${-r * 0.5} ${-r * 0.42} q${r * 0.3} ${-r * 0.36} ${r * 0.7} ${-r * 0.2}" stroke="#fff6cf" stroke-width="3.5"/></g>`;

/** Петля: стакан на краю корпуса, накладка на двери. */
const hinge = (y: number) => `
  ${shape(`M60 ${y + 18} H122 Q132 ${y + 18} 132 ${y + 28} V${y + 78} Q132 ${y + 88} 122 ${y + 88} H60 Z`, 'url(#gold)', 9)}
  ${line(`M70 ${y + 30} H118`, '#fff0b8', 5)}${bolt(104, y + 58, 9, -20)}
  ${shape(`M22 ${y + 6} Q22 ${y - 2} 30 ${y - 2} H58 Q66 ${y - 2} 66 ${y + 6} V${y + 100} Q66 ${y + 108} 58 ${y + 108} H30 Q22 ${y + 108} 22 ${y + 100} Z`, 'url(#gold)', 11)}
  ${line(`M34 ${y + 12} V${y + 94}`, '#fff0b8', 7)}${line(`M22 ${y + 35} H66 M22 ${y + 71} H66`, INK, 7)}`;

/** Дверь. Правый край — её толщина: она видна, когда дверь приоткрыта. */
const door = () => `
  ${shape('M54 90 H846 V990 H54 Z', 'url(#steel)', 13)}
  ${shape('M822 96 H840 V990 H822 Z', 'url(#edge)', 0)}${line('M821 96 V990', INK, 6)}
  ${line('M66 102 H812', '#b3c1cb', 6, 'stroke-opacity=".8"')}${line('M66 104 V960', '#9dadb9', 6, 'stroke-opacity=".7"')}
  ${shape('M94 128 H784 V718 H94 Z', 'url(#panel)', 7)}
  ${line('M104 706 V138 H776', '#4a5660', 6)}${line('M778 142 V711 H108', '#93a4b0', 5, 'stroke-opacity=".8"')}
  ${shape('M94 756 H784 V938 H94 Z', 'url(#low)', 7)}
  ${line('M104 928 V766 H776', '#434e57', 6)}${line('M778 770 V931 H108', '#8797a3', 5, 'stroke-opacity=".8"')}
  ${[804, 847, 890].map((y) => `${line(`M196 ${y} H716`, INK, 21)}${line(`M196 ${y} H716`, '#5a6771', 12)}${line(`M198 ${y - 3.5} H714`, '#92a2ae', 4, 'stroke-opacity=".75"')}`).join('')}
  ${line('M124 170 H188 M124 184 H160', '#8a9aa6', 6, 'stroke-opacity=".55"')}
  ${line('M716 566 L748 528 M724 584 L742 562 M150 452 L172 424', '#8a9aa6', 5, 'stroke-opacity=".6"')}
  ${line('M719 568 L750 531 M153 454 L175 427', '#48535c', 3, 'stroke-opacity=".7"')}
  ${bolt(134, 212)}${bolt(748, 166, 13, -35)}${bolt(134, 640, 13, 70)}${bolt(748, 640, 13, 10)}
  ${hinge(262)}${hinge(530)}${hinge(798)}`;

/** Картинка денег из листа внутрь рисунка. */
const money = (n: number) => `data:image/png;base64,${execFileSync('magick', [`assets/sprites/safe_cash_${n}.webp`, 'png:-'], { maxBuffer: 1 << 24 }).toString('base64')}`;

/** Что за дверью: темнота, стопка до самого верха и правый косяк. Стопка из тех же пачек, что лезут наружу, только в тени. */
const inside = () => {
  const [w, h] = SAFE_BITS.safe_cash_3, step = 72;
  const pile = range(13).map((i) => `<use href="#pair" transform="translate(${700 + ((i * 37) % 23) - 10} ${980 - h - i * step}) rotate(${((i * 5) % 7) - 3} ${w / 2} ${h / 2})"/>`).join('');
  return `<defs><image id="pair" href="${money(3)}" width="${w}" height="${h}" preserveAspectRatio="none"/><clipPath id="slot"><path d="M736 90 H829 V974 H736 Z"/></clipPath></defs>
  ${shape('M736 90 H846 V990 H736 Z', 'url(#dark)', 0)}
  <g clip-path="url(#slot)">${pile}<path d="M736 90 H829 V990 H736 Z" fill="#1c0f08" fill-opacity=".42" stroke="none"/><path d="M736 90 H829 V150 H736 Z" fill="url(#deep)" stroke="none"/></g>
  ${shape('M828 96 H846 V990 H828 Z', 'url(#edge)', 0)}${line('M827 96 V990', INK, 6)}${line('M846 90 V990', INK, 13)}${line('M736 90 H846', INK, 13)}`;
};

const lid = () => `
  ${shape('M20 30 Q20 11 39 11 H861 Q880 11 880 30 V74 Q880 93 861 93 H39 Q20 93 20 74 Z', 'url(#lid)', 13)}
  <path d="M27 70 H873 V75 Q873 86.500 861 86.500 H39 Q27 86.500 27 75 Z" fill="url(#gold)" stroke="none"/>${line('M27 69 H873', INK, 5)}
  ${line('M48 27 H640 M664 27 H706', '#a9a5bd', 7, 'stroke-opacity=".75"')}
  <path d="M60 99.500 H840 L828 108 H72 Z" fill="#1a100a" fill-opacity=".45" stroke="none"/>`;

/** Низ: цоколь под стать крышке, две ножки и тень на земле. */
const base = () => `
  <ellipse cx="450" cy="1054" rx="436" ry="22" fill="${INK}" fill-opacity=".3" stroke="none"/>
  ${[96, 684].map((x) => `${shape(`M${x} 1018 H${x + 120} L${x + 110} 1050 Q${x + 108} 1056 ${x + 102} 1056 H${x + 18} Q${x + 12} 1056 ${x + 10} 1050 Z`, 'url(#lid)', 11)}${line(`M${x + 24} 1044 H${x + 60}`, '#8d8aa3', 5, 'stroke-opacity=".6"')}`).join('')}
  ${shape('M30 974 Q30 962 42 962 H858 Q870 962 870 974 V1014 Q870 1028 856 1028 H44 Q30 1028 30 1014 Z', 'url(#lid)', 13)}
  <path d="M37 975 Q37 968.500 44 968.500 H856 Q863 968.500 863 975 V984 H37 Z" fill="url(#gold)" stroke="none"/>${line('M37 985.500 H863', INK, 5)}
  ${line('M60 1003 H520 M546 1003 H590', '#a9a5bd', 6, 'stroke-opacity=".55"')}`;

const tape = () => `
  <path d="M11 14 l7 8 l-8 8 l8 8 l-7 9 Q60 51 96 47 T172 48 l-6 -9 l8 -8 l-8 -8 l7 -9 Q130 11 92 14 T11 14 Z" fill="#f1d98c" fill-opacity=".95" stroke="#7d5a1c" stroke-width="6"/>
  ${line('M26 21 Q70 18 104 21 M118 40 Q140 38 158 40', '#fff5cf', 4.5, 'stroke-opacity=".9"')}${line('M70 14 L62 47 M124 13 L130 47', '#c9a549', 3.5, 'stroke-opacity=".8"')}`;

/** Буквы печати: линиями, чтобы не зависеть от шрифтов. Высота 34, ширина буквы 24. */
const GLYPHS = { Н: 'M0 0 V34 M24 0 V34 M0 17 H24', А: 'M0 34 L12 0 L24 34 M5 23 H19', Б: 'M22 0 H1 V34 H13 Q24 34 24 24.500 Q24 15 13 15 H1', У: 'M0 0 L13 20 M25 0 L10 34 H4' } as const;
const stamp = (word: string, x: number, y: number) => [...word].map((letter, i) => `<path transform="translate(${x + i * 33} ${y})" d="${GLYPHS[letter as keyof typeof GLYPHS]}"/>`).join('');
const seal = () => `
  ${shape('M12 13 L58 10 L116 14 L202 10 V71 L150 74 L92 70 L12 73 Z', 'url(#paper)', 7)}
  <g stroke="#2f55a4" fill="none">${line('M22 22 L116 23.500 L194 20 M22 63 L92 61 L150 64 L194 62', '#2f55a4', 3.5)}
    <g stroke-width="8.500" stroke-linecap="butt" stroke-linejoin="miter">${stamp('НАБУ', 27, 26)}</g>
    <circle cx="176" cy="42" r="14.500" stroke-width="4.500"/>${line('M169 42 L175 48 L184 36', '#2f55a4', 4.500)}</g>`;

const DRAW: Record<string, () => string> = { safe_inside: inside, safe_door: door, safe_lid: lid, safe_base: base, safe_tape: tape, safe_seal: seal };
/** Деньги рисовала модель, они из листа sheet_cash. */
const BOXES: [string, readonly number[]][] = [...Object.entries(SAFE), ...Object.entries(SAFE_BITS).filter(([name]) => name in DRAW).map(([name, [w, h]]): [string, number[]] => [name, [0, 0, w, h]])];

const show = process.argv[2] && resolve(process.argv[2]);
process.chdir(new URL('..', import.meta.url).pathname);
const tmp = mkdtempSync(join(tmpdir(), 'safe-'));
try {
  for (const [name, [x, y, w, h]] of BOXES) {
    const size = `width="${Math.round(w! * SCALE)}" height="${Math.round(h! * SCALE)}"`;
    const picture = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" ${size}>${DEFS}<g stroke="${INK}" fill="none" stroke-linecap="round" stroke-linejoin="round">${DRAW[name]!()}</g></svg>`;
    const png = join(show ?? tmp, `${name}.png`);
    execFileSync('rsvg-convert', ['--unlimited', '-o', png], { input: picture });
    execFileSync('magick', [png, '-strip', '-quality', '90', '-define', 'webp:alpha-quality=100', '-define', 'webp:method=6', `assets/sprites/${name}.webp`]);
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
