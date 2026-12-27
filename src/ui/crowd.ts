// Кресло, которое остаётся после Міндіча. Нарисовано кодом: те же части, холст 448×880 и суставы, что у героев из картинок.
// Появится картинка — возьмётся она.
const INK = '#0d0706';
export type Part = 'arm' | 'body' | 'head' | 'mouth' | 'lids';

const sheet = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 880" width="448" height="880">`
  + `<g stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</g></svg>`;

/** Заливка без контура: тени и блики. */
const tone = (d: string, fill: string, opacity = 1) => `<path d="${d}" fill="${fill}" stroke="none"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
const line = (d: string, width: number, color = INK) => `<path d="${d}" stroke-width="${width}" stroke="${color}"/>`;

/** «Виїхав»: пустое кресло, тёплый кофе и телефон на громкой связи.
 *  Вместо головы табличка на спинке, вместо руки чашка, вместо рта гудки. */
const gone: Record<Part, string> = {
  arm: `
    ${line('M66 470 C54 452 78 444 66 424 M92 470 C80 452 104 444 92 424', 5, '#8b8580')}
    <path d="M112 500 C146 496 146 556 106 552" stroke-width="12"/><path d="M112 500 C146 496 146 556 106 552" stroke="#fff8ea" stroke-width="5"/>
    <path d="M42 484 H116 V566 C116 588 42 588 42 566 Z" fill="#fff8ea"/><ellipse cx="79" cy="486" rx="37" ry="9" fill="#6b4a33"/>
    ${tone('M100 497 H113 V566 C113 576 104 580 94 582 C100 560 102 526 100 497 Z', '#d9d0bb')}`,
  body: `
    <path d="M206 640 H242 V880 H206 Z" fill="#3a3634"/>
    <path d="M118 250 C118 176 330 176 330 250 L344 560 C346 610 102 610 104 560 Z" fill="#3d3a38"/>
    ${tone('M300 214 C322 222 330 236 330 250 L344 560 C344 582 318 594 286 598 C306 480 310 330 300 214 Z', '#24201f')}
    <path d="M150 262 C150 222 298 222 298 262 L308 540 C308 566 140 566 140 540 Z" fill="#54504d"/>
    ${line('M146 340 H302 M143 430 H306', 4, '#24201f')}
    ${[[186, 300], [262, 300], [184, 385], [264, 385], [182, 478], [266, 478]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#24201f" stroke="none"/>`).join('')}
    <path d="M74 470 C74 452 118 452 118 470 V600 H74 Z M330 470 C330 452 374 452 374 470 V600 H330 Z" fill="#5b4433"/>
    <g transform="rotate(9 372 520)"><rect x="338" y="452" width="70" height="128" rx="13" fill="#24201f"/><rect x="346" y="464" width="54" height="92" rx="4" fill="#8fc1cc" stroke-width="3"/>
      <circle cx="373" cy="497" r="13" fill="#fff8ea" stroke-width="3"/><path d="M356 541 C356 517 390 517 390 541 Z" fill="#fff8ea" stroke-width="3"/><circle cx="373" cy="568" r="4.500" fill="#fff8ea" stroke="none"/></g>`,
  head: `
    ${line('M224 196 L158 298 M224 196 L290 298', 5)}<circle cx="224" cy="194" r="9" fill="#eda62b"/>
    <path d="M118 298 H330 V392 H118 Z" fill="#cda765"/>${tone('M121 380 H327 V389 H121 Z', '#a9834a')}
    <text x="224" y="362" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="46" fill="${INK}" stroke="none">Виїхав</text>`,
  mouth: `${line('M404 446 C420 440 430 428 434 412', 6, '#d4482d')}${line('M392 430 C402 426 408 418 411 408', 6, '#d4482d')}`,
  lids: '',
};

const CROWD: Record<string, Record<Part, string>> = { mindich_gone: gone };

/** Часть героя или он целиком (idle). null — такого типажа здесь нет. */
export function crowd(hero: string, part: string): string | null {
  const man = CROWD[hero];
  if (!man) return null;
  if (part === 'idle') return sheet(man.arm + man.body + man.head);
  return part in man ? sheet(man[part as Part]) : null;
}
