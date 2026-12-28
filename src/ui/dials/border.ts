// Прибор карты: латунный компас, таблички — дорожные указатели. Зашкалило — светятся стороны света.
// Износ: царапины; вмятина и гнутая стрелка; дыра и дым. Заплатки: синяя изолента, верёвка, картонка, колосок.
import { DIAL_TEXTS } from '../../data/texts.ts';
import { around, at, crack, point } from './parts.ts';
import { round, shine } from './round.ts';

const [n, e, s, w] = DIAL_TEXTS.sides;
const side = (word: string, deg: number) => { const [x, y] = point(169, deg); return `<text class="compass__side" x="${x.toFixed(1)}" y="${(y + 6.5).toFixed(1)}" text-anchor="middle" fill="var(--ink)" stroke="none">${word}</text>`; };
const NORTH = 'M184 200 L200 66 L216 200 Z';

export const border = round({
  id: 'compass',
  behind: '<circle cx="200" cy="-30" r="24" stroke-width="19"/><circle cx="200" cy="-30" r="24" stroke="#c79a3b" stroke-width="8"/><path d="M185 -46 A24 24 0 0 1 198 -54" stroke="#ffe9b0" stroke-width="4"/><path d="M172 18 L178 -12 H222 L228 18 Z" fill="#b98a2e" stroke-width="7"/><path d="M185 -4 H206" stroke="#ffe9b0" stroke-width="5"/>',
  rim: `<circle cx="200" cy="200" r="188" fill="#c79a3b" stroke-width="8"/>${shine(181, 7, 0.55)}<circle class="gauge__glow" cx="200" cy="200" r="169" stroke="#fff0b0" stroke-width="28"/>
    <circle cx="200" cy="200" r="184" stroke="#7a5a18" stroke-width="5" stroke-dasharray="2.500 7.135"/>${around(8, 169, (i) => (i % 2 ? '<path d="M0 -9 L6 0 L0 9 L-6 0 Z" fill="#8a6418" stroke-width="3"/>' : ''))}<circle cx="200" cy="200" r="155" stroke="#8a6418" stroke-width="4"/>
    ${side(n!, 0)}${side(e!, 90)}${side(s!, 180)}${side(w!, 270)}`,
  hand: `<path d="${NORTH}" fill="#d4482d"/><path d="M184 200 L200 264 L216 200 Z" fill="#fff8ea"/><path d="M200 84 V194" stroke="#8f2a17" stroke-width="3.500"/><path d="M200 208 V246" stroke="#cbbd9b" stroke-width="3.500"/>`,
  bent: '<path d="M184 200 L191 148 L213 142 L216 200 Z" fill="#d4482d"/><path d="M191 148 L212 66 L213 142 Z" fill="#d4482d"/><path d="M191 148 L213 142" stroke-width="4"/><path d="M184 200 L200 264 L216 200 Z" fill="#fff8ea"/><path d="M200 208 V246" stroke="#cbbd9b" stroke-width="3.500"/>',
  hub: '#ffd45e',
  plate: (text) => `<rect x="-58" y="-21" width="116" height="42" rx="8" fill="#2f6fb5" stroke-width="5"/><rect x="-51.500" y="-14.500" width="103" height="29" rx="5" stroke="#fff" stroke-width="2.800"/>${text}`,
  hurts: [
    `<path d="M${at(184, 52)} L${at(160, 58)} M${at(182, 57)} L${at(166, 61)} M${at(184, 68)} L${at(172, 71)}" stroke="#7a5a18" stroke-width="3.500"/>`,
    `<path d="M${at(191, 38)} Q${at(163, 46)} ${at(191, 55)} Z" fill="var(--ink)" stroke-width="4"/><path d="M${at(180, 36)} Q${at(155, 46)} ${at(180, 57)}" stroke="#7a5a18" stroke-width="5"/>`,
    `${crack(`M${at(188, 292)} L${at(172, 296)} L${at(178, 301)} L${at(157, 304)}`)}<path d="M${at(188, 304)} L${at(168, 310)} M${at(180, 314)} L${at(162, 318)}" stroke="#7a5a18" stroke-width="3.500"/>`,
  ],
  patches: [
    '<g transform="translate(296 132) rotate(-35)"><rect x="-50" y="-14" width="100" height="28" fill="#2f6fb5" stroke-width="4.500"/><path d="M-42 -6 H34" stroke="#8fc0ec" stroke-width="4"/></g><g transform="translate(282 116) rotate(-22)"><rect x="-36" y="-12" width="72" height="24" fill="#ffd54a" stroke-width="4.500"/><path d="M-28 -5 H20" stroke="#fff3bd" stroke-width="4"/></g>',
    // Верёвка узлом: на селе чинят так.
    `${[-52, -47, -42].map((deg) => `<path d="M${at(193, deg)} L${at(148, deg + 1)}" stroke-width="13"/><path d="M${at(192, deg)} L${at(149, deg + 1)}" stroke="#d9b777" stroke-width="7" stroke-dasharray="6 3"/>`).join('')}<path d="M${at(170, -47)} q-24 -14 -30 4 q0 14 30 -4 q-20 16 -10 28 q12 6 10 -28" fill="#d9b777" stroke-width="4.500"/>`,
  ],
  second: '<path d="M200 214 V104" stroke-width="10"/><path d="M200 214 V104" stroke="#eda62b" stroke-width="5"/><path d="M200 122 C188 116 188 104 200 100 C212 104 212 116 200 122 Z M200 106 C189 100 189 88 200 84 C211 88 211 100 200 106 Z M200 92 C191 86 192 74 200 66 C208 74 209 86 200 92 Z" fill="#f2c14e"/>',
});
