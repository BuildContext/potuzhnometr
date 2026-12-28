// Прибор партнёров: двенадцать звёзд по кругу, стрелка — золотой ключ. Зашкалило — звёзды загораются.
// Износ: звезда съехала; одна отвалилась, ключ погнут; дыра и дым. Заплатки: лента со звёздами, звезда из бумаги, картонка, перо.
import { arc, around, point } from './parts.ts';
import { round, shine } from './round.ts';

const star = (r: number) => `M${Array.from({ length: 10 }, (_, i) => {
  const a = ((i * 36 - 90) * Math.PI) / 180;
  const far = i % 2 ? r * 0.43 : r;
  return `${(far * Math.cos(a)).toFixed(1)} ${(far * Math.sin(a)).toFixed(1)}`;
}).join(' L')} Z`;
const golden = `<path class="gauge__lit" d="${star(14)}" fill="#ffd54a" stroke-width="3.500"/>`;
const spot = (deg: number, r = 169) => point(r, deg).map((n) => n.toFixed(1)).join(' ');
/** Место, с которого звезда отвалилась. */
const gone = (deg: number) => `<g transform="translate(${spot(deg)}) rotate(${deg})"><path d="${star(16)}" fill="#1c3568" stroke="#16294f" stroke-width="5"/><circle r="3" fill="#8b8580" stroke-width="2.500"/></g>`;

export const partners = round({
  id: 'stars',
  rim: `<circle cx="200" cy="200" r="188" fill="#2f55a4" stroke-width="8"/>${shine(181, 6, 0.4)}<circle class="gauge__glow" cx="200" cy="200" r="169" stroke="#8db4ff" stroke-width="30"/>
    <circle cx="200" cy="200" r="155" stroke="#d9a53a" stroke-width="5"/>${around(12, 169, () => golden)}`,
  hand: '<path d="M194 214 V84 Q200 66 206 84 V214 Q200 224 194 214 Z" fill="#eda62b"/><path d="M194 84 H173 V97 H182 V104 H173 V117 H194 Z" fill="#eda62b" stroke-width="4.500"/><path d="M202 92 V204" stroke="#ffe3a0" stroke-width="3.500"/>',
  bent: '<path d="M194 214 V150 L206 144 V214 Q200 224 194 214 Z" fill="#eda62b"/><path d="M198 160 V204" stroke="#ffe3a0" stroke-width="3.500"/><g transform="rotate(14 200 148)"><path d="M194 150 V84 Q200 66 206 84 V146 Z" fill="#eda62b"/><path d="M194 84 H173 V92 L182 97 V104 H178 L181 117 H194 Z" fill="#eda62b" stroke-width="4.500"/><path d="M198 92 V138" stroke="#ffe3a0" stroke-width="3.500"/></g>',
  hub: '#9fc0ee',
  // Табличка с фамилией, какие стоят на саммитах.
  plate: (text) => `<path d="M-48 -21 H48 L58 22 H-58 Z" fill="#fff8ea" stroke-width="5"/><path d="M-53 14 H53" stroke="#d9a53a" stroke-width="4.500"/><g transform="translate(0 -3)">${text}</g>`,
  hurts: [
    `<g transform="translate(${spot(60)}) rotate(60)"><circle r="17" fill="#2f55a4" stroke="none"/><g transform="translate(3 7) rotate(34)">${golden}</g><circle cx="-1" cy="-7" r="3" fill="#cfd3d6" stroke-width="2.500"/></g>`,
    gone(60) + `<g transform="translate(384 178) rotate(52)">${golden}</g>`,
    gone(300) + gone(330) + `<path d="${arc(169, 36, 52)}" stroke="#1c3568" stroke-width="22" stroke-linecap="butt"/>`,
  ],
  patches: [
    // Официальная клейкая лента.
    `<g transform="translate(294 134) rotate(-35)"><path d="M-52 -15 l5 7 l-5 8 l5 7 l-5 8 H52 l-5 -8 l5 -7 l-5 -8 l5 -7 Z" fill="#3f6cc4" stroke-width="4"/>${[-32, -11, 10, 31].map((x) => `<path transform="translate(${x} 0)" d="${star(7.5)}" fill="#ffd54a" stroke="none"/>`).join('')}</g>`,
    // Вместо отвалившейся звезды — вырезанная из блокнота.
    `<g transform="translate(${spot(300)}) rotate(-8)"><path d="${star(27)}" fill="#fffdf6" stroke-width="4.500"/><path d="${star(17)}" stroke="#d9a53a" stroke-width="3.500" stroke-dasharray="6 4"/><path d="M-4 -31 h11 v17 h-11 Z" fill="#f6e3a6" fill-opacity=".9" stroke="#b8964a" stroke-width="2.500"/></g>`,
  ],
  // Перо, которым ещё ничего не подписали.
  second: '<path d="M194 214 L195 118 H205 L206 214 Z" fill="#22314f"/><path d="M194 126 H206" stroke="#d9a53a" stroke-width="5"/><path d="M195 118 L200 78 L205 118 Z" fill="#eda62b"/><path d="M200 84 V106" stroke-width="2.500"/><circle cx="200" cy="108" r="2.500" fill="var(--ink)" stroke="none"/>',
});
