// Замок сейфа Міндіча. Стрелки в середине нет, там колесо. Показывает красная буква V на внешнем крае, обод с цифрами
// крутится ей навстречу, а шкала идёт от бледного золота к густому. На полной шкале V встаёт между 10 и 15.
// Износ: царапины и трещина, ржавчина и погнутая V, дыра с дымом и погнутый луч. Заплатки: купюра, золотая латка,
// картонка с новым числом, вторая V.
import { arc, around, at, canvas, cardboard, crack, hole, hurt, number, patch, point, smoke, spread, type Dial } from './parts.ts';

/** Меньше, чем у других приборов: иначе «15» на полной шкале уезжает под табличку, а таблички ниже ставить нельзя, там кнопка ремонта. */
const SPAN = 100;
const angle = spread(SPAN);
const PIECES = 40;
const SHADES = ['#fbf6e4', '#f8ebbd', '#f6dc86', '#f5cd4e', '#f9bf1c', '#ffb200'];
const CHROME = '#cfd6db';

/** Шире делать нельзя: закроет «10» и «15». */
const VEE = 'M174 11 H191 L200 44 L209 11 H226 L206 77 H194 Z';
const BENT = 'M163 23 L178 12 L190 32 L201 47 L209 11 H226 L206 77 H194 L182 45 Z';

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Цвет шкалы на доле t. */
function shade(t: number): string {
  const spot = t * (SHADES.length - 1);
  const i = Math.min(SHADES.length - 2, Math.floor(spot));
  const [from, to] = [channels(SHADES[i]!), channels(SHADES[i + 1]!)];
  return `#${from.map((v, n) => Math.round(v + (to[n]! - v) * (spot - i)).toString(16).padStart(2, '0')).join('')}`;
}

const spark = (share: number, r: number) => {
  const [x, y] = point(122, angle(share)).map((n) => Math.round(n)) as [number, number];
  const k = r * 0.14;
  return `<path d="M${x} ${y - r} Q${x + k} ${y - k} ${x + r} ${y} Q${x + k} ${y + k} ${x} ${y + r} Q${x - k} ${y + k} ${x - r} ${y} Q${x - k} ${y - k} ${x} ${y - r} Z" fill="#fff" stroke="none"/>`;
};

const ball = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="14.5" fill="#e0ad2f" stroke-width="4.5"/><circle cx="${x - 4.6}" cy="${y - 5}" r="3.9" fill="#fff" stroke="none"/>`;
const spoke = `<path d="M-10 0 L-7.5 -58 H7.5 L10 0 Z" fill="${CHROME}" stroke-width="5"/><path d="M-3 -28 V-46" stroke="#fff" stroke-width="4"/>${ball(0, -62)}`;
const broken = `<path d="M-10 0 L-9 -36 L10 -57 L20 -46 L7 -31 L10 0 Z" fill="${CHROME}" stroke-width="5"/><path d="M-3 -14 V-31 L5 -40" stroke="#fff" stroke-width="4"/>${ball(24, -61)}`;

/** Пачка вместо таблички: число на бумажной ленте. */
const plate = (n: 'min' | 'max', x: number) => `<g transform="translate(${x} 311)"><rect x="-59" y="-19" width="118" height="38" rx="7" fill="#8fb87f" stroke-width="5"/>
  <path d="M-54 -6 H54 M-54 6 H54" stroke="#5f8a52" stroke-width="3"/><rect x="-46" y="-19" width="92" height="38" fill="#fff8ea" stroke-width="4"/>${number(n, 'y="7"')}</g>`;

const note = (x: number, y: number, turn: number) => `<g transform="translate(${x} ${y}) rotate(${turn})">
  <path d="M-47 -22 Q-18 -30 2 -23 T47 -24 V21 Q16 30 -4 22 T-47 23 Z" fill="#a4c993" stroke-width="4.5"/>
  <path d="M-38 -14 Q-16 -20 2 -15 T38 -16 V13 Q14 20 -4 14 T-38 15 Z" stroke="#5f8a52" stroke-width="3"/><circle r="10.5" fill="#dcedcd" stroke-width="3.6"/></g>`;
const golden = (x: number, y: number, turn: number) => `<g transform="translate(${x} ${y}) rotate(${turn})">
  <rect x="-43" y="-21" width="86" height="42" rx="7" fill="#ffc62e" stroke-width="4.5"/><path d="M-34 -13 H12" stroke="#fff3bd" stroke-width="4"/>
  ${[[-34, 12], [34, 12], [34, -12]].map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="4.6" fill="#a87c14" stroke-width="2.6"/>`).join('')}</g>`;

function draw(): string {
  const band = Array.from({ length: PIECES }, (_, i) =>
    `<path d="${arc(122, angle(i / PIECES) - (i ? 0.5 : 0), angle((i + 1) / PIECES))}" stroke="${shade(i / (PIECES - 1))}" stroke-width="24" stroke-linecap="butt"/>`).join('');
  const ticks = Array.from({ length: 21 }, (_, i) =>
    `<path d="M${at(104, angle(i / 20))} L${at(i % 5 ? 98 : 93, angle(i / 20))}" stroke="#e9dfc4" stroke-width="${i % 5 ? 3 : 5}"/>`).join('');
  const rust = `<g fill="#9a5526" stroke="none"><path d="M-22 2 q-6 -16 8 -20 q12 -5 20 2 q14 -2 16 10 q4 12 -10 13 q-8 8 -18 3 q-12 3 -16 -8 z"/><circle cx="31" cy="-10" r="4.5"/><circle cx="-31" cy="9" r="3.4"/>
    <path d="M-12 -4 q4 -8 12 -6 q8 0 8 6 q-2 7 -10 5 q-8 2 -10 -5 z" fill="#c77a39"/></g>`;
  const ring = `${around(12, 178, () => '<path d="M0 0 V9" stroke-width="5"/>', 15)}
    ${around(48, 178, (i) => (i % 4 ? '<path d="M0 0 V4" stroke-width="2.6"/>' : ''), 15)}
    ${hurt(2, [70, 187, 301].map((deg) => { const [x, y] = point(171, deg); return `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${deg})">${rust}</g>`; }).join(''))}
    ${around(12, 158, (i) => `<text class="lock__num${i === 2 || i === 3 ? ' lock__code' : ''}" text-anchor="middle" fill="var(--ink)" stroke="none">${i * 5}</text>`)}
    ${hurt(1, `<path d="${arc(184, 40, 41)} L${at(155, 47)} M${at(186, 46)} L${at(166, 50)} M${at(183, 219)} L${at(158, 226)} M${at(178, 225)} L${at(164, 229)}" stroke="#7c5a10" stroke-width="3.4"/>`)}`;
  return canvas(`${hurt(3, smoke())}<circle cx="200" cy="216" r="194" fill="var(--ink)" stroke="none"/>`, `
    <circle cx="200" cy="200" r="190" fill="#e0ad2f" stroke-width="8"/><circle cx="200" cy="200" r="181" stroke="#a87c14" stroke-width="5" stroke-dasharray="3 4.1"/>
    <g class="lock__ring">${ring}</g>
    <path d="${arc(186, -78, -38)}" stroke="#fff" stroke-opacity=".5" stroke-width="5"/>
    <circle cx="200" cy="200" r="149" fill="#343c43" stroke-width="7"/><circle cx="200" cy="200" r="142" stroke="#59656e" stroke-width="3"/>
    <path d="${arc(122, -SPAN - 1.5, SPAN + 1.5)}" stroke-width="33" stroke-linecap="butt"/>${band}
    <path d="${arc(129, angle(0.02), angle(0.98))}" stroke="#fff" stroke-opacity=".5" stroke-width="3.5"/>${ticks}
    ${spark(0.8, 9)}${spark(0.89, 12)}${spark(0.965, 15)}
    <circle cx="200" cy="200" r="81" fill="#22282d" stroke-width="5"/><circle cx="200" cy="200" r="75" stroke="#4b555d" stroke-width="3"/>
    <g class="lock__wheel">${around(3, 0, (i) => (i === 1 ? `<g class="lock__whole">${spoke}</g><g class="lock__broken">${broken}</g>` : spoke))}
      <circle cx="200" cy="200" r="29" fill="${CHROME}" stroke-width="5"/><path d="${arc(23, -80, -10)}" stroke="#fff" stroke-width="4.5"/><path d="${arc(23, 100, 160)}" stroke="#8d989f" stroke-width="4.5"/></g>
    <circle cx="200" cy="200" r="15" fill="#e0ad2f" stroke-width="5"/><circle cx="200" cy="196.5" r="4.6" fill="var(--ink)" stroke="none"/><path d="M198 197 L195.5 207.5 H204.5 L202 197 Z" fill="var(--ink)" stroke="none"/>
    <text class="gauge__word" x="200" y="300" text-anchor="middle" stroke="none"></text>
    <rect x="126" y="307" width="148" height="38" rx="9" fill="#17100b" stroke-width="5"/><text class="gauge__total" x="200" y="334" text-anchor="middle" fill="#ffc34d" stroke="none">0</text>
    <g class="gauge__hurt">${hurt(1, crack('M318 128 L292 134 L284 152 L262 158 M292 134 L280 118 M284 152 L298 166'))}
      ${hurt(2, `${crack('M280 118 L286 100 M298 166 L322 170')}${crack('M66 232 L92 226 L100 208 L118 204 M92 226 L104 240')}`)}
      ${hurt(3, hole('#fff'))}</g>
    ${patch(1, note(296, 132, -36))}
    ${patch(2, golden(104, 132, 36))}
    <g class="gauge__plates">${plate('min', 52)}${plate('max', 348)}</g>
    ${patch(3, cardboard(348, 313), 'gauge__card')}
    ${patch(4, `<g class="lock__second"><path d="${VEE}" fill="#40698c" stroke-width="6"/></g>`)}
    <g class="lock__vee"><g class="gauge__straight"><path class="lock__glow" d="${VEE}" stroke="#ffd45e" stroke-width="15"/><path class="lock__lamp" d="${VEE}" stroke-width="6"/></g>
      <g class="gauge__bent"><path class="lock__glow" d="${BENT}" stroke="#ffd45e" stroke-width="15"/><path class="lock__lamp" d="${BENT}" stroke-width="6"/></g></g>`);
}

export const lock: Dial = {
  id: 'lock',
  draw,
  full: 1,
  fixed: true,
  hands: [
    { part: 'lock__vee', from: -SPAN, to: SPAN, spring: [190, 17], kick: 260, beyond: [6, 4], nerve: 0.5, slip: -820 },
    // Начинает V между 55 и 0, а на полной шкале оказывается между 10 и 15.
    { part: 'lock__ring', from: 15 - SPAN, to: SPAN - 75 - 360, spring: [120, 12], kick: -310, nerve: -0.25, slip: 380 },
    { part: 'lock__wheel', from: 0, to: 300, spring: [85, 8], kick: 690, slip: -900 },
    { part: 'lock__second', from: -SPAN, to: SPAN, spring: [48, 4.5], behind: 26, nerve: -0.5, since: 4 },
  ],
};
