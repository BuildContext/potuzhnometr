// Прибор Патрона: ошейник с пряжкой, стрелка — косточка с красным кончиком. Зашкалило — лапки на ошейнике светятся.
// Износ: выбились нитки; ошейник погрызен, а косточка треснула; ошейник порван. Заплатки: пластырь с лапкой, скрепки, сыр.
import { arc, around, crack, point } from './parts.ts';
import { round } from './round.ts';

const PAW = '<ellipse cy="5" rx="8" ry="6.500"/><circle cx="-9" cy="-4" r="3.600"/><circle cx="-3.400" cy="-9" r="3.800"/><circle cx="3.400" cy="-9" r="3.800"/><circle cx="9" cy="-4" r="3.600"/>';
/** Косточка: по две шишки с обоих концов, ось проходит сквозь неё. Куда показывает, видно по красному кончику. */
const BONE = 'M191.500 102.500 A13 13 0 1 1 200 85 A13 13 0 1 1 208.500 102.500 L208.500 223.500 A13 13 0 1 1 200 241 A13 13 0 1 1 191.500 223.500 Z';
const TIP = '<path d="M190 92 L200 58 L210 92 Z" fill="#d4482d"/>';
const HEAD = 'M191.500 150 L191.500 102.500 A13 13 0 1 1 200 85 A13 13 0 1 1 208.500 102.500 L208.500 146 L203 140 L199 149 L195 141 Z';
const TAIL = 'M191.500 156 L196 164 L200 155 L204 163 L208.500 153 L208.500 223.500 A13 13 0 1 1 200 241 A13 13 0 1 1 191.500 223.500 Z';

/** Кусок ошейника вырвали зубами: рваный край, под ним видно изнанку, торчат нитки. */
const bitten = (deg: number, wide: number) => {
  const at = (r: number, d: number) => point(r, d).map((n) => n.toFixed(1)).join(' ');
  const step = wide / 2;
  const teeth = [[181, -2], [167, -1.5], [172, -1], [158, -0.4], [165, 0.1], [157, 0.7], [170, 1.2], [166, 1.6], [182, 2]] as const;
  const edge = teeth.map(([r, k]) => `L${at(r, deg + k * step)}`).join(' ');
  const inner = teeth.slice(1, -1).map(([r, k]) => `L${at(r + 9, deg + k * step * 0.86)}`).join(' ');
  return `<path d="M${at(197, deg - wide * 1.06)} ${edge} L${at(197, deg + wide * 1.06)} Z" fill="#e9dcc0" stroke-width="4.500"/>
    <path d="M${at(200, deg - wide * 0.84)} ${inner} L${at(200, deg + wide * 0.84)} Z" fill="var(--ink)" stroke="none"/>
    <path d="${[-1.5, -0.7, 0.2, 1.1].map((k, i) => `M${at(166, deg + k * step)} Q${at(184, deg + k * step + 2)} ${at(194 + (i % 2) * 7, deg + k * step - 3)}`).join(' ')}" stroke="#7fb4e4" stroke-width="3.500"/>`;
};
const staple = (x: number, y: number, turn: number) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-21 9 V-3 Q-21 -8 -16 -8 H16 Q21 -8 21 -3 V9" stroke-width="12"/><path d="M-21 8 V-3 Q-21 -8 -16 -8 H16 Q21 -8 21 -3 V8" stroke="#d9dde0" stroke-width="5"/></g>`;

export const patron = round({
  id: 'collar',
  rim: `<circle cx="200" cy="200" r="188" fill="#3f86c9" stroke-width="8"/><path d="${arc(168, 116, 244)}" stroke="#2a5f94" stroke-opacity=".55" stroke-width="30" stroke-linecap="butt"/>
    <circle class="gauge__glow" cx="200" cy="200" r="168" stroke="#a6dcff" stroke-width="27"/>
    <circle cx="200" cy="200" r="178.500" stroke="#d3e8f8" stroke-width="3" stroke-dasharray="11 8"/><circle cx="200" cy="200" r="158" stroke="#d3e8f8" stroke-width="3" stroke-dasharray="11 8"/>
    <path d="${arc(183, -64, -28)}" stroke="#fff" stroke-opacity=".5" stroke-width="5"/>
    <g class="gauge__lit" fill="#fff8ea" stroke="none">${around(6, 168, () => PAW, 30)}</g>
    <path d="${arc(168, 13.5, 20.5)}" stroke-width="45" stroke-linecap="butt"/><path d="${arc(168, 14.6, 19.4)}" stroke="#2f6da8" stroke-width="36" stroke-linecap="butt"/>`,
  // Пряжка со шпеньком.
  front: `<rect x="157" y="4" width="86" height="51" rx="9" fill="#cfd3d6" stroke-width="7"/><path d="M165 12 H222" stroke="#fff" stroke-width="5"/><rect x="175" y="18" width="50" height="24" rx="3" fill="#3f86c9" stroke-width="5"/>
    <path d="M200 10 V47" stroke-width="12"/><path d="M200 11 V46" stroke="#eef1f3" stroke-width="5"/>`,
  hand: `${TIP}<path d="${BONE}" fill="#fff8ea"/><path d="M204 108 V218 M219 86 a8 8 0 0 1 -5 10 M219 232 a8 8 0 0 1 -4 9" stroke="#dcc79b" stroke-width="4"/><path d="M184 84 q3 -5 8 -4" stroke="#fff" stroke-width="4"/>`,
  // Перекусили пополам, держится на честном слове.
  bent: `<path d="${TAIL}" fill="#fff8ea"/><path d="M204 170 V218 M219 232 a8 8 0 0 1 -4 9" stroke="#dcc79b" stroke-width="4"/>
    <g transform="rotate(9 200 152)">${TIP}<path d="${HEAD}" fill="#fff8ea"/><path d="M204 108 V136 M219 86 a8 8 0 0 1 -5 10" stroke="#dcc79b" stroke-width="4"/><path d="M181 90 l6 3 M183 99 l6 1" stroke="#b79a63" stroke-width="3.500"/></g>`,
  hub: '#9fc6e2',
  plate: (text) => `<path d="M-40 -15 C-46 -30 -66 -22 -60 -6 C-72 4 -58 24 -42 15 H42 C58 24 72 4 60 -6 C66 -22 46 -30 40 -15 Z" fill="#fff8ea" stroke-width="5"/><path d="M-52 10 C-46 14 -44 10 -40 9 H40" stroke="#e2d0a6" stroke-width="3.500"/>${text}`,
  hurts: [
    '<path d="M365 158 q14 -7 12 -20 M371 170 q13 2 20 -7 M358 141 q4 -13 17 -13" stroke="#cfe6f7" stroke-width="3.500"/>',
    bitten(61, 10),
    bitten(292, 13),
  ],
  patches: [
    `<g transform="translate(297 132) rotate(-36)"><rect x="-47" y="-16" width="94" height="32" rx="16" fill="#f3cda4" stroke-width="4.500"/><rect x="-18" y="-16" width="36" height="32" fill="#fff4e0" stroke-width="3.500"/>
      <g transform="scale(.82)" fill="#d4482d" stroke="none">${PAW}</g><path d="M-36 -5 v.1 M-29 5 v.1 M29 -5 v.1 M36 5 v.1" stroke="#b98a58" stroke-width="4.500"/></g>`,
    `${crack('M74 88 L92 104')}${staple(73, 98, -52)}${staple(91, 79, -44)}${staple(58, 119, -60)}`,
  ],
  // Сыр на палочке: на него и смотрит.
  second: '<path d="M200 214 V104" stroke-width="11"/><path d="M200 213 V104" stroke="#d9b777" stroke-width="5"/><path d="M200 72 L222 116 H178 Z" fill="#f5c84a"/><circle cx="196" cy="104" r="4.500" fill="#cf9a24" stroke="none"/><circle cx="207" cy="109" r="3.200" fill="#cf9a24" stroke="none"/><circle cx="201" cy="92" r="2.800" fill="#cf9a24" stroke="none"/>',
});
